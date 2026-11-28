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
