# A quick reload brings pen strokes back in color 1 (#681)

**Finding: the pen tool is off when SudokuPad replays the saved progress. No script changes the color.**

## The cause (2026-12-07, #1557)

Read from SudokuPad 0.616.0 and run live.

- `Framework.setSetting` saves through a throttle (`saveSettingsMinDelay` 500 ms, `saveSettingsMaxDelay` 2000 ms), and
  leaving the page does not flush it. Progress is saved on the way out, so it survives where the setting does not.
- A reload inside that window loads without the `toolpen` setting, so `app.tools.pen` does not exist while the progress
  replays. The replay's `pencolor` action does nothing, and `togglePen` falls back to `color = 1`.
- The saved replay keeps the real color. A later reload with the pen tool on shows it again, which is why the color
  seemed to change a second time across a later reload (#1557).

With no script installed, on the recording: turn the pen tool on, make a mark in color 2 and reload at once. It reads
color 1 and the pen tool is off. The same steps with `Framework.saveSettings()` before the reload keep color 2. Both
outcomes came out the same in two runs each.

The fuzz turns the pen tool on itself and reloaded sooner than a player would. Its reload now saves the settings first,
as `reloadWith` of `live/session.mjs` already did (#1269), and `live/fuzz/reload-settings.live.mjs` pins it. The two rule
exceptions #681 added are gone, so a stroke that changes color across a reload fails again, color 1 included.

## First evidence (2026-11-09, #681)

The fuzz rule `reload-changes-nothing` (#677) failed when the page was reloaded within about half a second of a pen
stroke: every stroke came back as `pencolor-1` (before: `pen-2 pencolor-4`, `pen-e pencolor-7`; after: the same
shapes, all `pencolor-1`). A 600 ms wait before the reload kept the color (ticket comment, #679).

Replay: `npm run test:fuzz -- --seed 4 --path 40@:` (the "outside clues 9x9" puzzle: click r5c3, a pen drag in color 7,
a pen drag in color 4 with a right button down and up, reload). With a temporary env filter in `installAll`
(not committed), up to four runs each:

| Scripts installed | Result |
| --- | --- |
| all six | failed 3 of 4 runs, in 2 s |
| all but Pen Tool Extras | failed 3 of 3, the same colors |
| all but Color by Digit, Dark Page, Text Anywhere, Auto Rules Resizer or UI Tweaks (one at a time) | failed 3 of 3 each |

Not done: a replay with every script off. The fuzz's page setup waits for the scripts' controls, so the replay cannot start without them. A
scripts-off probe (a stroke in color 7 and one in color 4, then an immediate reload, on the same puzzle) kept the colors, so it did not
reach the timing; the leave-one-out runs above are the evidence. They show no single script is needed; the argument that Pen Tool
Extras is the only script touching strokes is an inference. Only the outside-clues puzzle is recorded here (the ticket's comments say the
6x6 shows it too).
