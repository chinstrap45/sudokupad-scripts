// What a red live test leaves behind (#1211): a screenshot of the page and a Playwright trace, saved to LIVE_EVIDENCE_DIR when the run sets it.
// Unset, nothing is traced. The trace keeps no page snapshots and no sources, and the saved zip is scrubbed of every body the harness served
// with route.fulfill (#1318): Playwright records each call with its body, which is SudokuPad's own code (live/README.md § The daily watch).
// A zip that cannot be scrubbed is deleted, never kept. Not a check itself.
import { createRequire } from 'node:module'
import { createWriteStream } from 'node:fs'
import { rename, rm } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'

/** @typedef {{ tracing: { start: (options: { screenshots?: boolean, snapshots?: boolean, sources?: boolean }) => Promise<unknown> } }} TraceStarter a browser context, as far as `startEvidence` reads one */
/** @typedef {{ tracing: { stop: (options?: { path?: string }) => Promise<unknown> } }} TraceStopper a browser context, as far as `finishEvidence` reads one */
/** @typedef {{ screenshot: (options: { path: string }) => Promise<unknown> }} Shooter a page, as far as `finishEvidence` reads one */

// Playwright's own zip reader and writer: no new dependency, and the version that wrote the trace reads it. Loaded when a trace is scrubbed, not
// when this file is, so an upgrade that moves them costs the trace (it is dropped, below) and never a live file's start.
const zipLibraries = () => createRequire(import.meta.url)('playwright-core/lib/utilsBundle')

/** @param {NodeJS.ProcessEnv} [env] */
export const evidenceDir = (env = process.env) => env.LIVE_EVIDENCE_DIR || null

/** @param {string} name */
export const evidenceName = (name) => name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

// Never throws: the evidence must not fail the test it is about.
/** @param {TraceStarter} context @param {string | null | undefined} dir */
export async function startEvidence (context, dir) {
  if (!dir) return
  try { await context.tracing.start({ screenshots: true, snapshots: false, sources: false }) } catch {}
}

// The trace's lines with every call's body emptied. Any record whose params carry a non-empty `body` is one (a fulfill call's, today), so a renamed
// method still scrubs; the call, its status and headers stay, so the trace still shows what was served. A line that is not JSON is dropped:
// it cannot be told from a body. Throws when no line is a record at all, which is a format this scrub does not know.
/** @param {string} text */
export const scrubTraceText = (text) => {
  let records = 0
  const scrubbed = text.split('\n').map((line) => {
    if (!line) return line
    try {
      const record = JSON.parse(line)
      records++
      if (typeof record.params?.body === 'string' && record.params.body) record.params = { ...record.params, body: '', isBase64: false }
      return JSON.stringify(record)
    } catch { return '' }
  }).join('\n')
  if (!records) throw new Error('trace.trace holds no record this scrub can read')
  return scrubbed
}

// Every file of the zip as [name, Buffer].
/** @param {string} file @returns {Promise<Array<[string, Buffer]>>} */
export const readZipEntries = (file) => new Promise((resolve, reject) => {
  zipLibraries().yauzl.open(file, { lazyEntries: true }, (err, zip) => {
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

// Rewrites the zip in place with trace.trace scrubbed. Throws when it cannot, and when the zip has no trace.trace to scrub.
/** @param {string} file */
export async function scrubTraceZip (file) {
  const entries = await readZipEntries(file)
  if (!entries.some(([name]) => name === 'trace.trace')) throw new Error('the zip has no trace.trace')
  const out = new (zipLibraries().yazl.ZipFile)()
  const tmp = `${file}.scrubbed`
  const written = pipeline(out.outputStream, createWriteStream(tmp))
  for (const [name, data] of entries) {
    out.addBuffer(name === 'trace.trace' ? Buffer.from(scrubTraceText(data.toString('utf8'))) : data, name)
  }
  out.end()
  await written
  await rename(tmp, file)
}

// Stops the trace, keeping it and a screenshot of `page` only when the test did not pass. Never throws, for the same reason.
/** @param {TraceStopper} context @param {Shooter | null | undefined} page @param {string | null | undefined} dir @param {string} testName @param {boolean} passed */
export async function finishEvidence (context, page, dir, testName, passed) {
  if (!dir) return
  const base = `${dir}/${evidenceName(testName)}`
  try {
    if (passed) return await context.tracing.stop()
    await page?.screenshot({ path: `${base}.png` }).catch(() => {})
    await context.tracing.stop({ path: `${base}.zip` })
    try { await scrubTraceZip(`${base}.zip`) } catch (e) {
      await rm(`${base}.zip`, { force: true })
      await rm(`${base}.zip.scrubbed`, { force: true })
      console.error(`evidence: trace of "${testName}" dropped, it could not be scrubbed of served bodies (${e.message})`)
    }
  } catch {}
}
