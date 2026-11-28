// What a red live test leaves behind (#1211): a screenshot of the page and a Playwright trace, saved to LIVE_EVIDENCE_DIR when the run sets it.
// Unset, nothing is traced. The trace keeps no page snapshots and no sources: those would copy SudokuPad's own code into what is uploaded
// (live/README.md § The daily watch). Not a check itself.

export const evidenceDir = (env = process.env) => env.LIVE_EVIDENCE_DIR || null

export const evidenceName = (name) => name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)

// Never throws: the evidence must not fail the test it is about.
export async function startEvidence (context, dir) {
  if (!dir) return
  try { await context.tracing.start({ screenshots: true, snapshots: false, sources: false }) } catch {}
}

// Stops the trace, keeping it and a screenshot of `page` only when the test did not pass. Never throws, for the same reason.
export async function finishEvidence (context, page, dir, testName, passed) {
  if (!dir) return
  const base = `${dir}/${evidenceName(testName)}`
  try {
    if (passed) return await context.tracing.stop()
    await page?.screenshot({ path: `${base}.png` }).catch(() => {})
    await context.tracing.stop({ path: `${base}.zip` })
  } catch {}
}
