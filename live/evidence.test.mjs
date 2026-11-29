// The failure evidence helper (#1211), run against fake contexts so no browser is needed.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { evidenceDir, evidenceName, startEvidence, finishEvidence } from './evidence.mjs'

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

// The real thing (#1318): a real Playwright trace of a page served by route.fulfill, as the harness serves SudokuPad.
describe('evidence against a real trace', () => {
  it('no file in a saved trace holds a served body, raw or base64, and the calls and actions are still listed', async () => {
    const { chromium } = await import('playwright')
    const { readFileSync, readdirSync, statSync } = await import('node:fs')
    const { execFileSync } = await import('node:child_process')
    const { createServer } = await import('node:http')
    const d = dir()
    // The harness serves with route.fulfill({ body }) and, for the fonts, route.fulfill({ response }); both are tried.
    const origin = createServer((req, res) => res.end('window.FETCHED_SECRET_BODY = 2')).listen(0)
    await new Promise((resolve) => origin.once('listening', resolve))
    const browser = await chromium.launch()
    try {
      const context = await browser.newContext()
      await startEvidence(context, d)
      const page = await context.newPage()
      await page.route('http://served.test/**', (route) => route.fulfill({
        status: 200,
        contentType: route.request().url().endsWith('.js') ? 'application/javascript' : 'text/html',
        body: route.request().url().endsWith('.js') ? 'window.SERVED_SECRET_BODY = 1' : '<!-- SERVED_PAGE_MARKER --><script src="/a.js"></script><script src="http://fetched.test/b.js"></script><button id="b">go</button>'
      }))
      await page.route('http://fetched.test/**', async (route) => {
        const response = await route.fetch({ url: `http://localhost:${origin.address().port}/b.js` })
        await route.fulfill({ response })
      })
      await page.goto('http://served.test/')
      await page.click('#b')
      await finishEvidence(context, page, d, 'real', false)
    } finally {
      await browser.close()
      origin.close()
    }
    const out = `${d}/x`
    execFileSync('unzip', ['-q', `${d}/real.zip`, '-d', out])
    const files = (dirPath) => readdirSync(dirPath).flatMap((f) => statSync(`${dirPath}/${f}`).isDirectory() ? files(`${dirPath}/${f}`) : [`${dirPath}/${f}`])
    for (const secret of ['SERVED_SECRET_BODY', 'FETCHED_SECRET_BODY', 'SERVED_PAGE_MARKER']) {
      const forms = [Buffer.from(secret), Buffer.from(secret).toString('base64').slice(0, 16)]
      for (const file of files(out)) {
        const bytes = readFileSync(file).toString('latin1')
        for (const form of forms) assert.ok(!bytes.includes(form), `${secret} reached ${file.slice(out.length)}`)
      }
    }
    const trace = readFileSync(`${out}/trace.trace`, 'utf8')
    assert.equal(trace.split('"method":"fulfill"').length - 1 >= 3, true, 'the served calls are still listed')
    assert.ok(trace.includes('"method":"click"'), 'the actions are still listed')
  })

  it('a zip that cannot be scrubbed is not kept', async () => {
    const { existsSync, writeFileSync } = await import('node:fs')
    const d = dir()
    const context = { tracing: { start: async () => {}, stop: async ({ path }) => writeFileSync(path, 'not a zip') } }
    await finishEvidence(context, null, d, 'bad', false)
    assert.equal(existsSync(`${d}/bad.zip`), false)
  })
})
