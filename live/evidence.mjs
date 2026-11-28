// What a red live test leaves behind on GitHub (#1211): a screenshot of the page and a Playwright trace, saved to LIVE_EVIDENCE_DIR when the run sets it
// (the nightly watch does, and `watch.yml` uploads the folder as an artifact). Unset, nothing is traced. Not a check itself.
import { mkdirSync } from 'node:fs'

export const evidenceDir = (env = process.env) => env.LIVE_EVIDENCE_DIR || null

// A test's name as a file name.
export const evidenceName = (name) => name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

export async function startEvidence (context, dir) {
  if (!dir) return
  await context.tracing.start({ screenshots: true, snapshots: true })
}

// Stops the trace, keeping it and a screenshot of `page` only when the test did not pass. Never throws: the evidence must not hide the failure it is about.
export async function finishEvidence (context, page, dir, testName, passed) {
  if (!dir) return
  const base = `${dir}/${evidenceName(testName)}`
  try {
    if (passed) return await context.tracing.stop()
    mkdirSync(dir, { recursive: true })
    await page?.screenshot({ path: `${base}.png` }).catch(() => {})
    await context.tracing.stop({ path: `${base}.zip` })
  } catch {}
}
