# The old install address is removed

Status: accepted, 2026-12-07 (Chris, 2026-12-07; #1605). Supersedes the handover half of
`docs/adr/0003-scripts-stay-at-the-root-the-old-install-address-is-a-frozen-handover.md`. Its other half stands: every
`*.user.js` stays at the repo root.

`draw-tool.user.js`, Text Anywhere's install address before #711 and frozen at 0.45.1 since #800, is deleted, with the registry
entry and the tests that held it.

What it costs: a copy installed from that address that has not checked for updates since 0.45.1 (2026-11-10) gets a 404 and
stops updating. Installing Text Anywhere again brings it up to date. Reverting the commit that deleted the file restores the
address.

The start no longer copies the notice bar's dismissal saved under the old script id. A dismissal holds for one SudokuPad version,
so one saved before the rename hides nothing now. The saved notes and settings under `DrawTool_` keys are still copied.
