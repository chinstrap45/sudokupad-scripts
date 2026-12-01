# Tampermonkey nightly failures (#1322)

Two different failures of `npm run test:tampermonkey` filed under one ticket (Chris, 2026-12-01). Neither is a script that does not install.

## 11-30, run 46494044817: the install click

`text-anywhere.user.js`'s install test died in `clickAction` (`live/tampermonkey/tampermonkey.mjs`) on
`locator.click: Target page, context or browser has been closed`. Tampermonkey closes the install tab as the click lands, so the click can
reject after the page is gone. Fixed: the awaited `close` event is the success signal, and a click failure on a page that is still open is
still thrown (`live/tampermonkey/tampermonkey.test.mjs`).

## 11-29, run 46279448133: `adjustable-grid-labels.user.js runs on the puzzle page` timed out

Not fixed: no cause is known, and Chris ruled no fix by guess.

What the log shows (`gh run view 46279448133 --log`):

- The failure is `locator.waitFor: Timeout 30000ms exceeded` waiting for `#adjustable-grid-labels text`, at `ready` (`live/scripts.mjs`), so the script's labels never appeared on the puzzle page after Start Puzzle.
- The page raised no error before it (the `errors` assertion is after `ready`, so it never ran).
- The install tests all passed, adjustable-grid-labels's first at 6.3 s, as in every run. The six scripts run before it on the puzzle page all passed; it ran last of seven.
- The same run's earlier full live suite (the injected path, no Tampermonkey) passed its adjustable-grid-labels tests.

Repro attempt, 2026-12-01: `npm run test:tampermonkey` on this checkout, 20 of 20 passed, the script's puzzle-page test in 0.87 s. So the failure is intermittent or CI-only, and one failure in the nightly history has not repeated (11-30's run failed earlier, in the install click, before this test could run).

What would tell more: if it fails again, the next report needs the page's console output and a screenshot at the timeout. `live/tampermonkey/install.tampermonkey.mjs` records neither, and adding that recording is the next step if the failure returns.
