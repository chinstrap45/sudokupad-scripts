# SudokuPad's letter mode stays on between puzzles

Read 2026-11-03 from SudokuPad's served `tool-letter.js` and run on `/blank` in headless
Chromium. Not read from a real player's browser.

- The setting `toolletter` ("Enable Letter Tool") adds a toggle button before the delete button
  (`button[data-control="toggleletter"]`, title `/`).
- `setLetterMode` saves the mode with `Framework.setData('ToolLetter_letterMode', letterMode)`,
  which lands in `localStorage` as `svencodes_ToolLetter_letterMode`. A temporary switch from a
  held hotkey is not saved.
- `ToolLetter.keyHandlers` binds both `/` and `Tab` to the same toggle, so a stray Tab turns the
  mode on and saves it, and it is still on after a refresh (Chris hit this in play; read from
  source, the Tab press itself not run here).
- `ToolLetter.init` reads that key back, so the mode applies to every puzzle in that browser
  profile. It is not stored per puzzle.

Run live, with the tool enabled, reopening `/blank` after each step:

| Step | Saved | Number pad after reopening |
| --- | --- | --- |
| Tool on, toggle untouched | `null` | `1234567890` |
| Toggle clicked once | `true` | `ABCDEFGHIO` |
| Toggle clicked again | `false` | `1234567890` |

The Project 9x9 profiles `project9x9-8` and `project9x9-8r` also turn `toolletter` on, which
enables the tool but does not set the saved mode. Only No Tab Letters mentions letters.

## How the Tab binding is registered

Read 2026-11-03 from `tool-letter.js` and `script.js` of v0.611.0, and run live.

- `ToolLetter` is a top-level `const` of `tool-letter.js`, so a userscript reaches it by its bare
  name (not `window.ToolLetter`). Its `tool` is one object, made when the file loads.
- `P.keyHandlers` is an array on the tool's prototype, `{ key, handler }` entries: `/` and `Tab`
  both with `handleToggleKey`, then a catch-all (`key: () => true`) that types letters.
- `script.js` `App.handleToolKeyHandlers` reads `tool.keyHandlers` of every tool in `app.tools` at
  each keydown, so a list set on the tool object takes effect at once.
- The "Enable Letter Tool" setting calls `Framework.makeToolToggler(ToolLetter)`, which adds and
  removes that same `ToolLetter.tool` object. A list set on it holds across switching the tool off
  and on, and across a reload of the setting.
- `handleToggleKey` calls `preventDefault` on the keydown, which is why a Tab that toggles also does
  not move focus in play. A Tab with the entry dropped would move focus to the app menu button; the
  script keeps the entry and swaps its handler for one that only calls `preventDefault`. In a dialog Tab moved
  focus with the script off (live run), so the toggle does not act there and the swap leaves it alone.
- `Framework.getApp()` resolves after `tool-letter.js` has loaded, so `ToolLetter` exists by then at
  each of the three injection times.

`no-tab-letters.user.js` sets `ToolLetter.tool.keyHandlers` to the list with the Tab entry's handler
replaced by one that only calls `preventDefault`.

## Holding Alt for letters is SudokuPad's own setting (read 2026-11-04 from `tool-letter.js`; not run)

- The setting `toolletter_mode`, shown as "Letter Tool Hotkey" in the `advanced` settings group, defaults to `altletter`,
  "1. ALT for letters (SHIFT for corner marks)". In that mode, `canTempSwitch` makes holding Alt switch to letters for as
  long as it's held. The switch itself isn't saved, but releasing Alt saves `undefined` (next section).
- Only `altletter` switches on Alt. `shiftletter` switches on Shift. `althotkey`, `shifthotkey` and `nohotkey` ("5. Toggle
  ("/") for letters") don't switch on either.
- `handleKey` gates letter entry only for `althotkey` and `shifthotkey`, so `nohotkey` enters letters the same way as
  `altletter` once letter mode is on.
- The setting also moves the corner mark modifier (`getAltShift`): Shift in `altletter` and `althotkey`, Alt in `shiftletter`
  and `shifthotkey`, and either in `nohotkey`. So in `nohotkey`, holding Alt gives temporary corner marks.

## Releasing a held Alt saves `undefined`, and every later page opens in letters (read 2026-12-02 from v0.616.0; not run)

Read from `tool-letter.js`, `framework.js` and `script.js` of v0.616.0. The saved value was read from the stream profile's
`Local Storage` (a copy of its leveldb, Chrome left running), and a stored `undefined` was there. The sequence itself was not run on a page.

- `handleKeydown` sets `this.tempSwitch = true` and then calls `setLetterMode(true, true)`. `setLetterMode` records
  `prevMode` only when `tempSwitch && !this.tempSwitch`, which is now false, so `prevMode` is never assigned and stays
  `undefined` (the constructor never sets it).
- On the Alt keyup, `handleKeyup` calls `setLetterMode()`. The unswitch branch sets `letterMode = this.prevMode`, which is
  `undefined`, and, since this call is not a temporary switch, saves it: `Framework.setData('ToolLetter_letterMode',
  undefined)`. `setData` stringifies only objects, so `localStorage.setItem` stores the string `"undefined"`.
- On the page the mode then reads `undefined`, which is falsy, so the pad shows digits again and nothing looks wrong.
- On the next load `ToolLetter.init` reads `Framework.getData('ToolLetter_letterMode')`. `JSON.parse("undefined")` throws,
  and `getData` keeps the raw string, so `letterMode` is `"undefined"`, which is truthy. `handleToolEnter` then shows the
  letters: **every page opens in letter mode** until a toggle (`/`, Tab or the button) saves `false`. The next Alt press and
  release saves `"undefined"` again.
- Any Alt press on the page does it under `altletter`, the default, Alt+Tab included (the Alt keydown reaches the page
  before Windows takes the switch). `althotkey`, `shifthotkey` and `nohotkey` never temp-switch, so they never save it;
  `shiftletter` does the same with Shift.
- The stream profile, 2026-12-02: `toolletter: true`, `toolletter_mode: "altletter"`. Its LevelDB log held an
  `svencodes_ToolLetter_letterMode` = `undefined` record, but the live value read through `localStorage` the same day was
  `false`: an earlier release saved `undefined` and a later toggle saved `false`. The profile was then set to `nohotkey`.
- Not the mouse: the iCUE profile's side keys send only `Keypad0`-`Keypad9`, PageUp, PageDown and Mouse5, and no Alt, Tab or
  `/`. `App.updateKeys` rebuilds `altPressed` from every key event's `altKey` and `handleBlur` clears the keys, so a stale
  Alt from leaving the window is not it either.
- A temp switch still on when the window loses focus stays on: the letter tool has no blur handler, so the pad shows letters
  after an Alt+Tab until the next keyup unswitches it.

`ui-tweaks.user.js` (#1419) records `prevMode` itself, undoes a temporary switch on a window blur, and reads a saved
`"undefined"` as off at startup, all under its "Tab never switches to letters" option; `live/ui-tweaks/ui-tweaks-letters.live.mjs`
runs each on the recording.
