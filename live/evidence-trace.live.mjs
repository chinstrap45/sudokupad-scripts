// The saved failure evidence holds none of SudokuPad's served files (#1318). A real Playwright trace of a page the harness serves the way it serves
// SudokuPad (a recording replayed with `routeFromHAR`, whose answers are `route.fulfill` calls), saved by `finishEvidence`, then every file of the zip read for the served text.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { finishEvidence, readZipEntries, startEvidence } from './evidence.mjs'
import { useBrowser } from './session.mjs'

const browser = useBrowser()

const SECRETS = ['SERVED_SCRIPT_TEXT', 'SERVED_PAGE_MARKER', 'SERVED_BINARY_TEXT']
const PAGE = '<!-- SERVED_PAGE_MARKER --><script src="/a.js"></script><button id="b">go</button>'
const entry = (url, mimeType, text, encoding) => ({
  request: { method: 'GET', url, headers: [] },
  response: { status: 200, headers: [{ name: 'content-type', value: mimeType }], content: { mimeType, text, ...(encoding ? { encoding } : {}) } }
})

describe('a saved trace of a served page', () => {
  it('holds no served body in any file, raw or base64, and still lists the calls and the actions', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'evidence-trace-'))
    try {
      const har = join(dir, 'served.har')
      const script = 'window.SERVED_SCRIPT_TEXT = 1'
      const binary = 'SERVED_BINARY_TEXT and more bytes'
      const harEntries = [
        entry('http://served.test/', 'text/html', PAGE),
        entry('http://served.test/a.js', 'application/javascript', script),
        entry('http://served.test/b.bin', 'application/octet-stream', Buffer.from(binary).toString('base64'), 'base64')
      ]
      const log = { version: '1.2', creator: { name: 'test', version: '1' }, entries: harEntries }
      writeFileSync(har, JSON.stringify({ log }))
      const context = await browser().newContext()
      try {
        await startEvidence(context, dir)
        await context.routeFromHAR(har, { notFound: 'abort' })
        const page = await context.newPage()
        await page.goto('http://served.test/')
        await page.evaluate(() => fetch('/b.bin').then((r) => r.arrayBuffer()))
        await page.click('#b')
        await finishEvidence(context, page, dir, 'served', false)
      } finally {
        await context.close()
      }
      const entries = await readZipEntries(join(dir, 'served.zip'))
      const bodies = [PAGE, script, binary]
      const needles = [...SECRETS, ...bodies.flatMap((b) => [b, Buffer.from(b).toString('base64')])]
      for (const [name, data] of entries) {
        const text = data.toString('latin1')
        for (const needle of needles) assert.ok(!text.includes(needle), `"${needle.slice(0, 30)}" reached ${name}`)
      }
      const trace = entries.find(([name]) => name === 'trace.trace')[1].toString()
      const served = trace.split('"method":"fulfill"').length - 1
      assert.ok(served >= 3, `the served calls are still listed (found ${served})`)
      assert.ok(trace.includes('"method":"click"'), 'the actions are still listed')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
