# Attack 78 fails waiting for `#control-pen` on GitHub (#1211)

Read 2026-11-28 from the nightly watch's logs (`gh run view <id> --log-failed`) and from SudokuPad 0.616.0's recorded source.
The cause is not found; this is what is known.

- **The failure.** `page.click: Timeout 30000ms exceeded`, with only `waiting for locator('#control-pen')` in the call log, from
  `pickTool(p, 'pen')` (attack 78 in `live/attacks-display.live.mjs`) after the reload with 200 notes and `pickTool(p,
  'textanywhere')`. The log has no "locator resolved" or "intercepts pointer events" line, so the button is **not in the page**,
  not covered or hidden.
- **Nights that failed this way** (run ids from `gh run list --workflow watch.yml`): 44121586777 (2026-11-17), 45453024950
  (11-24), 45863489964 (11-26), 46160701519 (11-28). The 11-17 failure is the same wait, in the older test name ("stay inside
  the time budget"), six days before 5aff7c5 (11-23) and seven before 7aa5c2a (11-24). **Those two commits are not the cause.**
  44763924111 (11-20) timed out the same way on `#control-colorbydigit`, so a button missing after a reload is not specific to
  the pen.
- **It does not reproduce locally**: with 200 notes planted, a reload and `pickTool(p, 'textanywhere')`, `#control-pen` is in
  the page at once and stays, also with the page's CPU throttled six times (`Emulation.setCPUThrottlingRate`).
- **Where the button comes from.** `tool-pen.js` (a deferred script of SudokuPad's bundle) adds it with
  `Framework.addControlButton`, as `control-pen`; a button whose script did not finish is simply absent.
- **Evidence.** `live/evidence.mjs`: a failing test in `attacks-display.live.mjs` saves `<test name>.png` and a Playwright trace
  `<test name>.zip` in `LIVE_EVIDENCE_DIR`, which `watch.yml` sets and uploads as the `live-evidence` artifact. The next red
  night shows which controls the page had and what it loaded.
- **What is left.** Finding the cause and fixing it is #1269.
