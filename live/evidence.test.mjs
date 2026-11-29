// The failure evidence helper (#1211), run against fake contexts and hand-made zips so no browser is needed. The real trace of a served page is
// live/evidence-trace.live.mjs (#1318).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createWriteStream, existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pipeline } from 'node:stream/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { evidenceDir, evidenceName, startEvidence, finishEvidence, scrubTraceText, scrubTraceZip, readZipEntries } from './evidence.mjs'

const dir = () => mkdtempSync(join(tmpdir(), 'evidence-'))
const fake = () => {
  const calls = []
  const context = { tracing: { start: async (o) => calls.push(['start', o]), stop: async (o) => calls.push(['stop', o]) } }
  const page = { screenshot: async (o) => calls.push(['shot', o]) }
  return { calls, context, page }
}

describe('evidence', () => {
  it('is off unless LIVE_EVIDENCE_DIR is set and not empty', () => {
    assert.equal(evidenceDir({}), null)
    assert.equal(evidenceDir({ LIVE_EVIDENCE_DIR: '' }), null)
    assert.equal(evidenceDir({ LIVE_EVIDENCE_DIR: '/x' }), '/x')
  })

  it('names a test as a safe file name', () => {
    assert.equal(evidenceName('attack 78: 200 notes, a grid/full'), 'attack-78-200-notes-a-grid-full')
    assert.equal(evidenceName('x'.repeat(200)).length, 80)
    assert.equal(evidenceName(': a b :'), 'a-b')
  })

  it('does nothing with no directory', async () => {
    const { calls, context, page } = fake()
    await startEvidence(context, null)
    await finishEvidence(context, page, null, 'a', false)
    assert.deepEqual(calls, [])
  })

  it('a trace that cannot start does not throw', async () => {
    await startEvidence({ tracing: { start: async () => { throw new Error('no tracing') } } }, '/x')
  })

  it('starts a trace, and on a failure saves a screenshot and the trace', async () => {
    const { calls, context, page } = fake()
    const d = dir()
    await startEvidence(context, d)
    await finishEvidence(context, page, d, 'attack 78: b', false)
    assert.equal(calls[0][0], 'start')
    assert.deepEqual(calls.slice(1), [['shot', { path: `${d}/attack-78-b.png` }], ['stop', { path: `${d}/attack-78-b.zip` }]])
  })

  it('on a pass, stops the trace and keeps nothing', async () => {
    const { calls, context, page } = fake()
    const d = dir()
    await startEvidence(context, d)
    await finishEvidence(context, page, d, 'a', true)
    assert.deepEqual(calls.slice(1), [['stop', undefined]])
  })

  it('a screenshot that fails (page already gone) still saves the trace', async () => {
    const { calls, context } = fake()
    const d = dir()
    await finishEvidence(context, { screenshot: async () => { throw new Error('closed') } }, d, 'a', false)
    assert.deepEqual(calls, [['stop', { path: `${d}/a.zip` }]])
  })
})

const line = (o) => JSON.stringify(o)
const FULFILL = { type: 'before', class: 'Route', method: 'fulfill', params: { status: 200, headers: [], body: 'SECRET-BODY', isBase64: false } }
const CLICK = { type: 'before', class: 'Frame', method: 'click', params: { selector: '#b' } }

describe('scrubbing a trace (#1318)', () => {
  it('empties every body and keeps the calls', () => {
    const text = [line(FULFILL), line(CLICK), line({ ...FULFILL, params: { ...FULFILL.params, body: 'AAAA', isBase64: true } })].join('\n') + '\n'
    const out = scrubTraceText(text)
    assert.ok(!out.includes('SECRET-BODY') && !out.includes('AAAA'))
    assert.equal(out.split('"method":"fulfill"').length - 1, 2)
    assert.ok(out.includes('"selector":"#b"'))
    assert.ok(out.endsWith('\n'))
  })

  it('empties a body whatever its method is called', () => {
    assert.ok(!scrubTraceText(line({ ...FULFILL, method: 'fulfillRenamed' })).includes('SECRET-BODY'))
  })

  it('drops a line that is not JSON, since it could be a body', () => {
    assert.equal(scrubTraceText([line(CLICK), '{"method":"fulfill","params":{"body":"SECRET-BODY"'].join('\n')).includes('SECRET-BODY'), false)
  })

  it('refuses text with no record in it', () => {
    assert.throws(() => scrubTraceText('not json\n'))
  })

  const zipWith = async (file, files) => {
    const { yazl } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
    const zip = new yazl.ZipFile()
    for (const [name, text] of Object.entries(files)) zip.addBuffer(Buffer.from(text), name)
    zip.end()
    await pipeline(zip.outputStream, createWriteStream(file))
  }

  it('rewrites the zip with trace.trace scrubbed and every other file as it was', async () => {
    const file = join(dir(), 'a.zip')
    await zipWith(file, { 'trace.trace': line(FULFILL), 'trace.network': 'net', 'resources/x': 'SECRET-BODY-FILE' })
    await scrubTraceZip(file)
    const entries = Object.fromEntries((await readZipEntries(file)).map(([name, data]) => [name, data.toString()]))
    assert.ok(!entries['trace.trace'].includes('SECRET-BODY'))
    assert.equal(entries['trace.network'], 'net')
    assert.equal(entries['resources/x'], 'SECRET-BODY-FILE')
  })

  it('refuses a zip with no trace.trace, and one whose trace.trace has no record', async () => {
    const d = dir()
    await zipWith(`${d}/a.zip`, { 'trace.network': 'net' })
    await assert.rejects(scrubTraceZip(`${d}/a.zip`))
    await zipWith(`${d}/b.zip`, { 'trace.trace': 'garbage' })
    await assert.rejects(scrubTraceZip(`${d}/b.zip`))
  })

  it('finishEvidence deletes a zip whose trace it cannot scrub, and says so', async () => {
    const d = dir()
    const context = { tracing: { start: async () => {}, stop: async ({ path }) => zipWith(path, { 'trace.network': 'net' }) } }
    const error = console.error
    const said = []
    console.error = (m) => said.push(m)
    try { await finishEvidence(context, null, d, 'bad', false) } finally { console.error = error }
    assert.equal(existsSync(`${d}/bad.zip`), false)
    assert.equal(existsSync(`${d}/bad.zip.scrubbed`), false)
    assert.match(said.join('\n'), /dropped/)
  })

  it('a zip that cannot be read is not kept', async () => {
    const d = dir()
    const context = { tracing: { start: async () => {}, stop: async ({ path }) => writeFileSync(path, 'not a zip') } }
    const error = console.error
    console.error = () => {}
    try { await finishEvidence(context, null, d, 'bad', false) } finally { console.error = error }
    assert.equal(existsSync(`${d}/bad.zip`), false)
  })
})
