// What a red live test leaves behind (#1211): a screenshot of the page and a Playwright trace, saved to LIVE_EVIDENCE_DIR when the run sets it.
// Unset, nothing is traced. The trace keeps no page snapshots and no sources, and the saved zip is scrubbed of every body the harness served
// with route.fulfill (#1318): Playwright records each call with its body, which is SudokuPad's own code (live/README.md § The daily watch).
// A zip that cannot be scrubbed is deleted, never kept. Not a check itself.
import { createRequire } from 'node:module'
import { createWriteStream } from 'node:fs'
import { rename, rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'

// Playwright's own zip reader and writer: no new dependency, and the version that wrote the trace reads it.
const { yauzl, yazl } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')

export const evidenceDir = (env = process.env) => env.LIVE_EVIDENCE_DIR || null

export const evidenceName = (name) => name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

// Never throws: the evidence must not fail the test it is about.
export async function startEvidence (context, dir) {
  if (!dir) return
  try { await context.tracing.start({ screenshots: true, snapshots: false, sources: false }) } catch {}
}

// The trace's lines with every fulfill call's body dropped: the call, its status and headers stay, so the trace still shows what was served.
export const scrubTraceText = (text) => text.split('\n').map((line) => {
  if (!line.includes('"method":"fulfill"')) return line
  try {
    const record = JSON.parse(line)
    if (record.params) record.params = { ...record.params, body: '', isBase64: false }
    return JSON.stringify(record)
  } catch { return '' }
}).join('\n')

const readEntries = (file) => new Promise((resolve, reject) => {
  yauzl.open(file, { lazyEntries: true }, (err, zip) => {
    if (err) return reject(err)
    const entries = []
    zip.on('error', reject)
    zip.on('end', () => resolve(entries))
    zip.on('entry', (entry) => {
      if (entry.fileName.endsWith('/')) return zip.readEntry()
      zip.openReadStream(entry, (e, stream) => {
        if (e) return reject(e)
        const chunks = []
        stream.on('data', (c) => chunks.push(c))
        stream.on('error', reject)
        stream.on('end', () => { entries.push([entry.fileName, Buffer.concat(chunks)]); zip.readEntry() })
      })
    })
    zip.readEntry()
  })
})

// Rewrites the zip in place with trace.trace scrubbed. Throws when it cannot.
export async function scrubTraceZip (file) {
  const out = new yazl.ZipFile()
  const tmp = `${file}.scrubbed`
  const written = pipeline(out.outputStream, createWriteStream(tmp))
  for (const [name, data] of await readEntries(file)) {
    out.addBuffer(name === 'trace.trace' ? Buffer.from(scrubTraceText(data.toString('utf8'))) : data, name)
  }
  out.end()
  await written
  await rename(tmp, file)
}

// Stops the trace, keeping it and a screenshot of `page` only when the test did not pass. Never throws, for the same reason.
export async function finishEvidence (context, page, dir, testName, passed) {
  if (!dir) return
  const base = `${dir}/${evidenceName(testName)}`
  try {
    if (passed) return await context.tracing.stop()
    await page?.screenshot({ path: `${base}.png` }).catch(() => {})
    await context.tracing.stop({ path: `${base}.zip` })
    try { await scrubTraceZip(`${base}.zip`) } catch { await rm(`${base}.zip`, { force: true }); await rm(`${base}.zip.scrubbed`, { force: true }) }
  } catch {}
}
