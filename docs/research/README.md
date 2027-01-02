# Research index

One line per note: title, date, the question and the verdict. A note sits in the folder of what it is about: SudokuPad itself at
the top of `docs/research/`, one script's notes in that script's folder, the repo's own tooling (fuzz, Tampermonkey, shared code,
hosting) in `docs/research/tooling/`, the site's own mockups in `docs/research/site/`, and a planned feature's research in its own
folder (`docs/research/setter-hints/`, `docs/research/sudokumaker/`). Paths below are from the repo root;
`test/doc-paths.test.js` fails when one is missing. A note that is `see`-linked to another chains or overlaps with it.

## SudokuPad itself

- `docs/research/sudokupad-already-solved-dialog.md` — What SudokuPad shows on a reload of a solved puzzle (2026-11-26): an
  "already solved" dialog in place of the intro, so no Start Puzzle button (#1212). Picture:
  [sudokupad-already-solved-dialog.png](https://github.com/chinstrap45/sudokupad-scripts/blob/eaccac6a9f86802869764750c7fe85aeab662e29/docs/research/sudokupad-already-solved-dialog.png).
- `docs/research/sudokupad-settings-groups.md` — SudokuPad's settings groups (2026-12-03, #1469). How a script adds a section to the settings
  dialog, and why it must stand before the `hidden` group. Read from framework.js and run live.
- `docs/research/digit-outline-halo/README.md` — Digit outlines as one SVG filter halo per text layer (2026-12-12, #1630). A wide stroke eats center
  marks from inside their own element. Verdict: keep the stroke and halo only the center marks.
- `docs/research/center-marks-on-colored-cells/README.md` — Reading center marks on colored cells (2026-12-12, #1635). Color is the
  cause, not the outline or crowding: the mid-blue marks are under 4.5:1 on 26 of 27 cell colors. Verdict: a UI Tweaks option for
  black center marks with a 2px outline.
- `docs/research/sudokupad-digit-size.md` — The font size of givens, entered digits and marks on the board (2026-12-11): one CSS rule each, and what Large digits changes.
- `docs/research/sudokupad-text-stroke.md` — The white stroke SudokuPad gives text in the board SVG (2026-11-28): `#svgrenderer text`'s `stroke`, `stroke-width` and `paint-order`, and its Outlines on digits setting that gives the width.
- `docs/research/sudokupad-board-text-groups.md` — Which SVG group holds each kind of board text, read on SudokuPad 0.616.0 (2026-12-13): the cell groups hold only text, while `#cages`, `#overlay` and `#underlay` hold their text beside rects and lines, and a cage total sits on an opaque white label box.
- `docs/research/sudokupad-0.620.0-changes.md` — What changed from SudokuPad 0.616.0 to 0.620.0 (2026-12-13): fog color and sharp edges as puzzle properties, `initFog` calling `getElem` first, anti-king and anti-knight checked against the solution, hidden clues counted as solved digits.
- `docs/research/sudokupad-color-tool.md` — SudokuPad's color tool, for a script that colors cells (2026-11-02). What a cell
  stores and how the color tool paints it, read from 0.611.0's source. Read only; also see
  `docs/research/sudokupad-color-tool-paging.md`.
- `docs/research/sudokupad-color-tool-paging.md` — How SudokuPad's color tool turns its pages (2026-11-04). Which click, wheel and
  key moves the palette page. Read from tool-color.js.
- `docs/research/sudokupad-custom-tool.md` — A custom tool in SudokuPad (2026-11-06, #269). How `Framework.addTool` registers a
  tool and what a tool receives. Run on the page; Text Anywhere's findings.
- `docs/research/sudokupad-dialog-press.md` — A press that closes a SudokuPad dialog reaches the board (2026-12-03, #1474). Why it selects every cell with
  the digit under the button 500 ms later, and where a double click's second press lands.
- `docs/research/sudokupad-dialog-slide-in.md` — SudokuPad's dialogs slide in (2026-11-07, #441). A dialog is mid-slide for 0.2 s,
  so a point read then is stale. Verdict: wait out the slide before reading.
- `docs/research/sudokupad-killer-calculator.md` — SudokuPad's Killer Calculator (2026-11-03). How a script hooks into it. Read
  from tool-calculator.js, some items run live.
- `docs/research/sudokupad-letter-tool.md` — SudokuPad's letter mode stays on between puzzles (2026-11-03). What `toolletter`
  saves and why the mode survives. Basis of UI Tweaks' No Tab Letters part. Releasing a held Alt saves `"undefined"`, which loads as letters (2026-12-02).
- `docs/research/sudokupad-mark-ink-centre.md` — Where a SudokuPad mark's digit sits (2026-11-03). Measured baseline and ink
  centre of a corner mark.
- `docs/research/sudokupad-page-layers.md` — SudokuPad's page: where presses go and what stacks over what (#406). Read from
  script.js, framework.js and style.css for Text Annotation's notes beside the board.
- `docs/research/sudokupad-pen-edge-marks.md` — SudokuPad pen marks on cell edges (2026-11-03). What a pen value is and which
  values draw what. Has § Pen values past `z`, the answer to "are pen values scarce" (no).
- `docs/research/sudokupad-pen-line-mode.md` — SudokuPad's pen line mode (2026-11-06). What line mode does to a drag: it decides
  where the ends snap and stores a line of one of several kinds.
- `docs/research/sudokupad-pen-tool.md` — SudokuPad pen tool colors (2026-11-03). The nine pen colors, their CSS variables and the
  pen layer's opacity. See `docs/research/pen-tool-extras/pen-tool-extras-opacity.md`.
- `docs/research/sudokupad-screenshot-tool.md` — What SudokuPad's screenshot tool copies (2026-11-30). The whole board SVG, so a
  script's group in it is in every screenshot; a `<style>` in the group scoped by `svg:not(#svgrenderer)` hides it there only. Run live.
- `docs/research/sudokupad-replay-files.md` — Replay files under every script (#98). What breaks when a saved replay plays with
  the scripts. Verdict: one script breakage (Dark Page's readout, #100), one SudokuPad limitation (#101). Files in
  `docs/research/replay-files/`. See `docs/research/sudokupad-replay-tool.md`.
- `docs/research/sudokupad-replay-tool.md` — SudokuPad's replay tool (#313). How it is turned on, its button, its key and how it
  plays. Covers the tool, `docs/research/sudokupad-replay-files.md` covers files.
- `docs/research/sudokupad-theme-colors.md` — SudokuPad theme colors (2026-11-03). The CSS variables that hold the theme. Basis of
  Dark Page.
- `docs/research/sudokupad-version-signal.md` — SudokuPad's version signal (2026-11-05, #140). What names the served version with
  one plain request. Verdict: the `?v=` of the assets in the puzzle page's HTML.
- `docs/research/large-puzzle-ui-right-drag.md` — SudokuPad's "Test Large Puzzle UI" takes the right-button drag (2026-11-07). Why
  no feature relies on a right-drag (ruled; `AGENTS.md`).
- `docs/research/large-puzzle-speed.md` — What makes SudokuPad slow on very large puzzles (2026-12-23). Verdict: the conflict check, repeated for
  every saved move on a reload, and the repainting of every mark; a script can fix both. Also what our own scripts add (#1924 to #1928), what UI Tweaks'
  halo still costs (the second halo audit, 2026-12-25; probe `docs/research/script-costs/halo-audit.mjs`, tried changes `docs/research/script-costs/halo-audit-what-if.mjs`),
  and the times in Chrome on Windows with each set of scripts (`docs/agents/large-puzzle-timing.md`).
- `docs/research/sudokupad-row-col-labels.md` — SudokuPad's Show Row/Col Labels (2026-11-28). What it draws, which cell it
  calls 1 (`getMinMaxRC`), and the Penpa UI's four-sided labels; read for Adjustable Grid Labels (#1264), then run live for #1266:
  label 1, the labels' color and margin, a script's own group through a puzzle load, and the rule that hides them; also that fog's
  `initFog` calls `getElem` on a fog-less puzzle from 0.620.0 (#1660).
- `docs/research/pen-reload-color.md` — A quick reload brings pen strokes back in color 1 (#681). Verdict (#1557): the reload beat
  SudokuPad's late settings save, and SudokuPad replays pen strokes in color 1 with the pen tool off; no script changes the color.
- `docs/research/sudokubank-to-sudokupad.md` — SudokuBank to SudokuPad: is a translator feasible? (2026-11-03). Dropped by Chris's
  ruling after SudokuBank's terms; reopening starts from those terms.
- `docs/research/other-sudokupad-userscripts.md` — Other SudokuPad userscripts, and SudokuPad's own features (2026-11-06). What
  exists, to keep a new script idea from repeating one. Search results only. See
  `docs/research/pen-tool-extras/puzzle-ui-pen-tools.md`.
- `docs/research/sudokupad-user-requests.md` — What SudokuPad solvers ask for, ranked by how often it recurs (2026-11-29). From
  Sven's issue repo, Steam, Reddit, store reviews and Logic Masters comments. Verdict: highlighting every cell whose marks hold
  a digit (5 askers) and keeping progress safe (7, 4 of them in the native apps) lead; most other asks have one or two people.
  See `docs/research/other-sudokupad-userscripts.md`.
- `docs/research/js-to-css-candidates.md` — Script code that CSS could replace (2026-11-07). Which JS in the scripts a stylesheet
  rule could do instead; candidate 1 (the bottom row) was taken (#376). See `docs/research/ui-tweaks/bottom-row-css-wrap.md`.

Loose probe scripts at this level: `docs/research/sudokupad-pen-alphabet-probe.mjs`, `docs/research/sudokupad-replay-files.mjs`
and `docs/research/settings-dialog-version-screenshot.mjs`.

- `docs/research/script-costs/README.md` — What each installed userscript costs in main-thread JavaScript on Sudokuvania 2 at load, idle, per entry and per zoom redraw, from a CPU profile in Chris's Windows Chrome (#1678, 2026-12-15); `docs/research/script-costs/script-costs-trace.mjs` takes it and `docs/research/script-costs/script-costs-attribute.mjs` charges native calls to their script.

## Per script

The six micro-interaction polish notes (No Tab Letters' under UI Tweaks) are one pass of 2026-11-08 over every script of the time: read them
together.

### Adjustable Grid Labels

- `docs/research/adjustable-grid-labels/box-and-bands.md` — The board's box and the label bands (2026-11-28, #1304). SudokuPad fits the viewBox in 16-unit steps 4 clear of what is drawn; a band to the box's edge is fitted out again, a wide stroke past the grid's end is not counted. Run live.
- `docs/research/adjustable-grid-labels/transparent-shapes.md` — A shape that paints nothing moved the labels out (2026-12-26, #2170). Not found what adds the transparent `board-position` rect; computed style alone also reads what SudokuPad's Hide Colours hides; judging each shape costs about 45 ms a redraw at worst on a 70 by 70 board with 5,000 shapes past the grid.
- `docs/research/adjustable-grid-labels/selection-and-the-pen.md` — Following SudokuPad's selection and where the pen puts a press (2026-11-29, #1326). `act` fires after the selection changes; every pen mark ends in a deselect; a click's mark value and a line's `currentPath[0]` give the snapped edge or corner. Read from the source and run live.
- `docs/research/adjustable-grid-labels/hover-highlight-in-other-uis.md` — How other UIs highlight a row or column header (2026-11-29). Spreadsheets tie it to the selected cell; hover highlights elsewhere are fainter (about 5% to 8%) and often opt-in. Web research, not run.
- `docs/research/adjustable-grid-labels/adjustable-grid-labels-screenshot.mjs` — Takes the site's four slides (#1266-#1268, #1282, #1336): a plain 9x9 with r3c5
  selected and named in the corner, the button's menu, an 11x11 with an outer ring after a pick, and the 9x9 on Dark Page.

### Auto Rules Resizer

- `docs/research/auto-rules-resizer/micro-interaction-polish.md` — Small polish touches for the fitted rules (2026-11-08).
  Research only; candidate touches for 0.3.16.
- `docs/research/auto-rules-resizer/page-room-for-the-pane.md` — Does the page leave the rules pane more height than the fit uses?
  (#602, 2026-11-08). Yes, about 260 px, and the fit cannot take it.

### Color by Digit

- `docs/research/auto-color-cells/auto-color-cells-profiles-notes.md` — What the profiles work found in SudokuPad (2026-11-04). Live
  findings from building #105.
- `docs/research/auto-color-cells/auto-color-cells-redraw-cost.md` — What a redraw costs per event (#432, 2026-11-07). Measured before
  and after 0.22.3. See `docs/research/pen-tool-extras/pen-tool-extras-redraw-cost.md`.
- `docs/research/auto-color-cells/micro-interaction-polish.md` — Small touches that would make it feel more polished (2026-11-08).
  Research only; read against 0.23.0.
- `docs/research/auto-color-cells/auto-color-cells-109/README.md` — v0.5.0 dialog and button (#109). Screenshots.
- `docs/research/auto-color-cells/auto-color-cells-112/README.md` — 0.5.1 auto box label (#112). Screenshot of the dialog.
- `docs/research/auto-color-cells/auto-color-cells-115/README.md` — 0.5.2 the group's red × (#115). Screenshots.
- `docs/research/auto-color-cells/auto-color-cells-six-profiles/README.md` — Six profiles (#237, 2026-11-06). `MAX_PROFILES` 4 to 6,
  checked at two sizes.
- `docs/research/auto-color-cells/auto-color-cells-live-check/README.md` — Live check (2026-11-02). Scratch scripts against 0.611.0;
  nothing imports them.

### Dark Page

- `docs/research/dark-page/dark-page-saved-color.md` — Reading a saved color before the first paint (2026-11-03). Tested with the
  script injected.
- `docs/research/dark-page/load-flash.md` — The white flash before the dark page applies on load (#544, 2026-11-08). Probed under
  real Tampermonkey; fixed in 0.6.0 and 0.7.0. And the white frame from a stale `:has()` restyle (#1660), fixed in 0.7.101.
- `docs/research/dark-page/micro-interaction-polish.md` — Small touches that would make it feel more polished (2026-11-08).
  Research only.

### Logic Masters Puzzle Preview

`docs/research/logic-masters-puzzle-preview/juggler-original-1.0.user.js` is juggler's original, kept as the source of
the first version.

- `docs/research/logic-masters-puzzle-preview/pages-with-puzzle-links.md` — Which portal pages hold many puzzle links
  (2026-12-01). Verdict: only a search's overview page lists puzzles without paging (every result on one page); the user,
  search and observation lists page at 20. So the overview is the one page to exclude (#1354).
- `docs/research/logic-masters-puzzle-preview/preview-sizes.md` — What size the portal's preview pictures are (2026-12-03).
  Verdict: six checked were square or wider than tall, so Puzzle Preview holds 100 pixels of height (#1417).

### Logic Masters List Tools

- `docs/research/logic-masters-list-tools/observation-list-page.md` — The observation list page's address, markup and
  paging (2026-12-01). Verdict: one `table.rp_raetselliste` of 20 rows a page, each with a `list_<id>` checkbox and a
  `zeigen.php?id=<id>` link; more pages are `start=20`, `start=40`, … and page 1 does not give the count. The search's overview page
  (`Statistik/uebersicht.php?suchliste=beobachtung`) lists the whole list in one request, solved state included; its
  `sort=zufall` is not random. Ignore, Stop observing and the search's batch actions are plain `GET` links to
  the site's `listen.php?list=…` (`aktion=add`, `delete`, `massadd`, `massdel`).

`docs/research/logic-masters-list-tools/logic-masters-list-tools-screenshot.mjs` takes the two pictures its details page shows, from made-up pages:
`docs/research/logic-masters-list-tools/logic-masters-list-tools.png` and `docs/research/logic-masters-list-tools/inline-add.png`.

### Pen Tool Extras

- `docs/research/pen-tool-extras/puzzle-ui-pen-tools.md` — Pen, line and mark features in other puzzle UIs (2026-11-03). Which
  features SudokuPad's pen lacks, for choosing new ones. See `docs/research/other-sudokupad-userscripts.md`.
- `docs/research/pen-tool-extras/pen-tool-extras-feature-cost.md` — What each feature costs in lines (2026-11-05). Which features
  cost the most, to keep, shrink or drop on cost.
- `docs/research/pen-tool-extras/pen-tool-extras-opacity.md` — Pen mark opacity (2026-11-03). Superseded in part by #71: opacity
  is on the pen layer. See `docs/research/sudokupad-pen-tool.md`.
- `docs/research/pen-tool-extras/pen-line-join-nub.md` — Darker edge pixels where centre-line segments join (2026-11-05). Ruled
  left alone, too small to fix.
- `docs/research/pen-tool-extras/pen-tool-extras-redraw-cost.md` — What a pen drag costs (#432, 2026-11-07). Nothing measured
  slow; no change.
- `docs/research/pen-tool-extras/micro-interaction-polish.md` — Small touches that would make drawing feel polished (2026-11-08).
  Research only.
- `docs/research/pen-tool-extras/line-icon-grid-scaling.md` — Line mode icon grid at 1.25x and 1.5x (#955, 2026-11-17). Not as the
  ticket proposed; 1.5x cannot be crisp without breaking the icon's ink size.
- `docs/research/pen-tool-extras/cycle-erase-not-reproduced-1065.md` — A last-shape click that leaves the mark shown (#1065,
  2026-11-21). Not reproduced.
- `docs/research/pen-tool-extras/delete-key-erases-pen-marks-1063.md` — What the Delete key erases in highlighted cells (#1063,
  2026-11-23). Stock SudokuPad clears one layer per press (the pen layer first in the Pen tool, last in the
  others), Pen Tool Extras' marks too; the script changes nothing. No code change.
- `docs/research/pen-tool-extras/pen-tool-extras-dialog/README.md` — 1.13.0 the settings dialog (#107). Screenshots.

### Text Anywhere

The script was Draw Tool, then Text Annotation (`GLOSSARY.md`).

- `docs/research/text-anywhere/penpa-plus-text-anywhere.md` — Text Anywhere on Penpa+ (#1057, 2026-11-23). A userscript or support in
  the penpa-edit fork? Verdict: build it into the fork; first version about 1,300 lines over four or five tickets. One headless
  run, the rest read from source.
- `docs/research/text-anywhere/discord-markdown.md` — Discord's text formatting (2026-11-08). The syntax table the notes'
  formatting follows.
- `docs/research/text-anywhere/gdc-notes-vs-text-anywhere.md` — gdc's Puzzle Notes versus Text Anywhere (2026-11-08). What else
  would replace gdc's notes extension.
- `docs/research/text-anywhere/live-test-overlap-audit.md` — Which of Text Anywhere's 509 live tests check the same thing twice (#1279,
  2026-11-28). Verdict: 25 proposed for removal or merging (6 sure), saving about 20 s of a 129 s run; nothing deleted, Chris rules first.
- `docs/research/text-anywhere/clear-all-live-timeouts.md` — Clear all's live tests timing out under load (#1087, 2026-11-22). The wait
  that times out follows a missed press at the point `buttonOverBoard` read; with `stable` the file passed 13 of 13 under load, not
  checked at load 50.
- `docs/research/text-anywhere/drag-feedback-other-apps.md` — How other editors show a text box being dragged (2026-11-08). Asked
  after Chris disliked a lift on a dragged note.
- `docs/research/text-anywhere/halo-text-shadow-ring.md` — The halo as a `text-shadow` ring (#423, 2026-11-07). Cause of the odd
  letters and the fix.
- `docs/research/text-anywhere/micro-interaction-polish.md` — Small touches other editors have that Text Anywhere lacks
  (2026-11-08). Mostly keyboard and the ends of a gesture.
- `docs/research/text-anywhere/render-timing.md` — Work per pointer move, before and after #426 (2026-11-07). Measured by a live test.
- `docs/research/text-anywhere/undo-marker.md` — Notes on SudokuPad's undo stack through a marker step (2026-12-06). Can the notes
  follow Undo with no script code in Undo's path? Yes: an invisible pen stroke is one Undo step and the notes read off the stack
  followed Undo, Redo, reload, Restart and the pen setting off; the markers land in the replay, which reverses ADR 0004 if taken.
  Run on the recording with `docs/research/text-anywhere/undo-marker-probe.mjs`.
- `docs/research/text-anywhere/undo-marks-in-shared-replays.md` — Scrubbing Text Anywhere's undo marks from a shared replay
  only (2026-12-06). Yes for the replay file: wrap `FeatureReplaySave.createPayload` and hollow each mark group to `gs, ge`, which
  played back the same in 32 runs; the clone view, Project 9x9, Download All Replays and a research upload stay unscrubbed. Run
  with `docs/research/text-anywhere/undo-marks-scrub-probe.js` through `npm run look --eval`.
- `docs/research/text-anywhere/tampermonkey-name-change.md` — Does an `@name` change break Tampermonkey's update of Draw Tool?
  (#404, 2026-11-07). Question on renaming the shown name only.

### UI Tweaks

Includes No Tab Letters, once its own script.

- `docs/research/ui-tweaks/bottom-row-css-wrap.md` — Bottom row: a CSS-only second row (2026-11-07). SudokuPad's own stylesheet
  already wraps the row; the rule carries `!important` since #738. See `docs/research/js-to-css-candidates.md`.
- `docs/research/ui-tweaks/digit-pad-size.md` — Digit pad size: how SudokuPad lays out the controls (#1045, 2026-11-18). Read from
  `Framework.app.resize`.
- `docs/research/ui-tweaks/no-tab-letters-micro-interaction-polish.md` — No Tab Letters: small touches (2026-11-08). Research
  only, against 0.1.4. See `docs/research/sudokupad-letter-tool.md`.
- `docs/research/ui-tweaks/sample-board-geometry.md` — Where SudokuPad 0.620.0 puts its board text, corner marks, killer cage and cage total (2026-12-14, #1668), the figures UI Tweaks' sample board is drawn from.
- `docs/research/ui-tweaks/slow-board-text-choices.md` — Which Board text choices add more than 100 ms to an entry's redraw on Sudokuvania 2 (#1652, 2026-12-13): the table of each choice's added time, how it was taken, and why it is an upper bound.
- `docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs` — Takes that timing: an entry until the board is painted, with each choice saved alone, one page load from sudokupad.app.
- `docs/research/ui-tweaks/ui-tweaks-marks-screenshot.mjs` — Takes the Halo size pictures (#1645, #1644):
  `marks-halo-<size>-page-<n>.png`, each size (2 to 8 px, at 70%) on each of SudokuPad's three palette pages, `marks-halo-strength-<percent>-page-1.png` for each strength at 4 px, `marks-halo-board-<size>.png` and `marks-halo-board-strength-<percent>.png` on a puzzle with cages, an overlay and an underlay carrying text, and `docs/research/ui-tweaks/marks-halo-dark-page.png`.
- `docs/research/ui-tweaks/ui-tweaks-halo-compare-screenshot.mjs` — Takes `docs/research/ui-tweaks/marks-halo-compare.png`, the first slide of UI Tweaks' page: nine cell colors without and with the halo at 4 px.
- `docs/research/ui-tweaks/ui-tweaks-minimap-screenshot.mjs` — Takes the minimap pictures of #1711: `docs/research/ui-tweaks/ui-tweaks-minimap-wide.png` (1200x900) and
  `docs/research/ui-tweaks/ui-tweaks-minimap-narrow.png` (700x500), a zoomed 20 by 20 made-up board with the map at its default corner, and `docs/research/ui-tweaks/ui-tweaks-minimap-dialog.png`, the dialog's Minimap section.
- `docs/research/ui-tweaks/ui-tweaks-minimap-timing.mjs` — Times one redraw of UI Tweaks' minimap (#1711, 2026-12-24) on a made-up board of a given size: entry to picture, SudokuPad's own SVG, the board's bounds, drawing the image, and the longest task the page was blocked for. On the recording's SudokuPad in headless Chromium: 60 by 60 (3,600 cells) about 50 ms with no task over 50 ms; 100 by 100 (10,000 cells) 150 to 200 ms, the longest task 60 to 100 ms.
- `docs/research/ui-tweaks/ui-tweaks-mark-sizes-screenshot.mjs` — Takes the Center mark size and Corner mark size pictures
  (#1646): `marks-size-<percent>.png`, a cell with a 9-digit center mark and 8 corner marks at 100, 110, 120, 130 and 150%.
- `docs/research/ui-tweaks/ui-tweaks-sample-screenshot.mjs` — Takes `docs/research/ui-tweaks/marks-sample-vs-board.png` (#1653): the sample board in
  Board text above the real board's first row set up the same way, at Halo size 6 px, Halo strength 85% and both mark sizes 120%.

- `docs/research/puzzle-history/puzzle-history-list-screenshot.mjs` — Takes `docs/research/puzzle-history/puzzle-history-list.png`, the
  site's picture of the list, of four invented puzzles (#1891).

## Co-op room

The research tickets of the co-op room map (#1159), a planned script for one shared grid across machines.

- `docs/research/co-op-room/sudokupad-actions-for-co-op.md` — How SudokuPad applies an action, and what a remote action would
  break (2026-11-23, #1160). Read from 0.616.0's source, not run. Verdict: through `act` a remote action keeps the replay, saved
  progress and timer, but shares the one undo stack (Undo takes whoever acted last) and needs its cells selected; outside `act`
  the next Undo wipes it. SudokuPad's own CloneView relays one host's actions.
- `docs/research/co-op-room/sudokupad-streaming-tools.md` — What SudokuPad's Streaming Tools and CloneView already send (#1161,
  2026-11-23). Verdict: a host-only WebSocket mirror to Sven's server, on SudokuCon puzzle ids only; nothing to reuse or collide with,
  but its shape (act strings, a replay to catch up, a board-relative pointer) is the one to copy. Read from 0.616.0, partly run with
  `docs/research/co-op-room/sudokupad-state-probe.mjs`.
- `docs/research/co-op-room/transports-for-co-op.md` — What can carry actions between browsers, and what each costs (#1162,
  2026-11-23). sudokupad.app sends no CSP and no `X-Frame-Options`; an owner-run relay on Cloudflare Durable Objects or Fly.io
  is single dollars a month at 1,000 rooms a day, hosted services tens to thousands. Facts only; the pick is a later ticket.
- `docs/research/co-op-room/other-ways-to-a-room.md` — Every way to a co-op room besides a Tampermonkey script (#1175,
  2026-11-28). Verdict: a SudokuPad user plugin added by one pasted line or bookmarklet click runs on every later load with no
  extension; the Project 9x9 frame API mirrors every entry out but writes only digits in; SudokuPad's own scripts boot on another
  origin, but the code is Sven's and not licensed for reuse. Read from 0.616.0, partly run with
  `docs/research/co-op-room/other-ways-probe.mjs`.

## Setter hints

Research for the setter-hints map (#1167): a format for a setter's own progressive hints and a script that shows them.

- `docs/research/setter-hints/how-hints-are-given-today.md` — How setters give hints today, and the progressive-hint formats that
  exist (#1169, 2026-11-23). Setters hide numbered hint lists in Logic Masters descriptions and Discord spoilers; no sudoku tool
  has a hint field. Systems elsewhere reach the right hint by order, by a question list, by a human, or by reading progress.
- `docs/research/setter-hints/what-a-puzzle-link-can-carry.md` — What a SudokuPad puzzle link can carry besides the puzzle
  (2026-11-23, #1170). Which keys survive loading, the rules text, link length and the short link, what setting tools fill in.
  Verdict: a custom `metadata` key survives `scl` and `fpuz` and is readable by a script but drawn nowhere. Any `scl` or `fpuz`
  body of 1000 or more characters becomes a short link that anyone can read back. Read from 0.616.0, some run; the probe is
  `docs/research/setter-hints/what-a-puzzle-link-can-carry-probe.mjs`.

## Planned: scripts for SudokuMaker

- `docs/research/sudokumaker-linked-cosmetics/` — the two pictures of the script's details page and `docs/research/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics-screenshot.mjs`, which takes them from the recorded SudokuMaker (spec #1977).
- `docs/research/sudokumaker/linked-cosmetics-prior-art.md` — How others link a custom constraint's cells to a drawing in SudokuMaker (2026-12-24).
  Both directions exist: SudokuBank and WiggelMc fill the cells from the drawing, and export hooks draw from the cells. No script was found that draws
  live from the cells. Undo is the main trap (modeled, not run live).

## Designer audit

- `docs/research/designer-audit/designer-audit.md` — What a designer would change before calling the scripts ready (2026-12-03): 29 opinions
  from one run of `/polish-audit designer`, with pictures in `docs/research/designer-audit/pics/`. Every finding has a ticket or a ruling (2026-12-05); the
  status table at its top says which.

## Code quality audit

- `docs/research/2026-12-20-code-quality-audit-rereview.md` — Adversarial re-review by Gemini of Claude's verdicts on the 2026-12-20
  code-quality audit (`67f1d571`, checked on `5b43529d`): re-derives the proved bugs (2, 6.1c, 7.2) and 0/88 `KINDS` swap digests
  (8), overturns four rejections (5.5, 6.1f, 7.3a `cellUnder`, 13.2b), fixes flawed remedies (3.2a, 3.3, 10.1, 10.2, 12.2), adds
  6 new findings and re-orders the ticket plan around `lib/` rebuild boundaries.
- `docs/research/2026-12-20-code-quality-audit-rereview-2.md` — Claude's answer to Gemini's re-review: confirms the new `keyup`
  undo-mark split (C1) and the three flawed fixes (3.2a, 3.3, 10.2 `close()`), keeps 6.1f as cleanup and 13.2b as a twin-parity
  `buttons` check, rates the `fuzz-score` abort (4, C2) low, and corrects the `lib/basics.js` rebuild count to 9.
- `docs/research/2026-12-20-code-quality-audit-rereview-3.md` — Gemini's round-3 answer: proves from installed `playwright-core`
  that a single renderer crash rejects `closeRouted` and aborts `fuzz-score` at `live/fuzz/mutants-stats.mjs:103` (C2, C10),
  concedes `lib/basics.js` = 9, Wave 3 overlap, 6.1f history and normal off-window `pointerup`, keeps `blur` + re-entry guard in
  13.2b and `menuBusy` over `running` in 10.2.
- `docs/research/2026-12-20-code-quality-audit-rereview-4.md` — Claude's round 4: a Chromium probe proves one crashed renderer
  makes `closeRouted` reject (C2 Strong, fix in `closeRouted`), and concedes `blur` + re-entry guard (13.2b) and `menuBusy` (10.2).
  No item left contested.

## Tooling

- `docs/research/tooling/twitch-chat-from-a-userscript.md` — Reading a Twitch channel's chat from a userscript, without a login
  (2026-11-28, #1257, map #1256). Verdict: an anonymous `justinfan` IRC login works in practice but is undocumented; the documented
  route is EventSub over WebSocket with the streamer's token. The map moved to caneff/twitch-rules-scroller#1563.
- `docs/research/tooling/greenheat-video-clicks.md` — GreenHeat: what a click on the stream video gives the streamer (2026-11-28,
  #1258, map #1256). Each fact marked read or run.
- `docs/research/tooling/redraw-probe.mjs` — Times each handler a script runs and counts the page's mutations,
  for the two redraw-cost measurements (#432, 2026-11-07).
- `docs/research/tooling/key-press-test.html` — A page that logs each key press with how long it was held and the gap since the last release
  (2026-12-27). A gap under 60 ms marks a keyboard that sends one press as several, which SudokuPad shows as a mark going on and off.
- `docs/research/tooling/progress-backup-storage-limit.md` — How much can one script keep with `GM_setValue`? (2026-12-15, #1693).
  About 64 MB; past it the script no longer runs at all. See `docs/research/tooling/progress-backup-more-storage.md`.
- `docs/research/tooling/progress-backup-storage-probe.mjs` — Takes that measurement in a real Tampermonkey.
- `docs/research/tooling/progress-backup-more-storage.md` — Can Progress Backup keep more than 64 MB? (2026-12-21). In Chrome the 64 MB is
  shared by every script on the page, and past it none runs; Firefox has no such limit up to 240 MB. It holds about 11,700 ordinary solves
  (SudokuPad's own store: about 930). Verdict: a budget of about 40 MB, no second store. Follows the note above.
- `docs/research/tooling/progress-backup-shared-limit-probe.mjs` — Two storing scripts and a plain one in a real Tampermonkey: which run past
  64 MB, in Chromium, Firefox and the "Dynamic" setting.
- `docs/research/tooling/progress-backup-size-measure.mjs` — Sizes of saved progress, and what recompressing gains, from a folder of `.replay` files.
- `docs/research/tooling/tampermonkey-nightly-failures-1322.md` — Two nightly Tampermonkey test failures (2026-11-29, 11-30):
  the install click that raced the closing tab (fixed), and an `adjustable-grid-labels` puzzle-page timeout that does not repeat
  (evidence only).
- `docs/research/tooling/unused-shared-code.md` — How much copied shared code each script never calls (2026-12-15): 192 of
  14,193 copied lines, about 1%. Counted for #1681 and #1056.
- `docs/research/tooling/firefox-in-playwright.md` — Can the live tests and the Tampermonkey test run in Firefox? (2026-12-19).
  Playwright's Firefox 157 runs every Playwright call the live tests use (probed); it loads no extension, so Tampermonkey needs an
  unsupported route. Run: it installs (pre-placed xpi or policy file) and stays; Playwright cannot drive its pages, but Firefox's
  remote debugging protocol clicks Install, and the userscript runs.
- `docs/research/tooling/tampermonkey-shared-code.md` — Can the userscripts share code? (2026-11-05). What Tampermonkey offers for
  shared code. Led to the `lib/` copies; see `docs/research/tooling/shared-code-inventory.md`.
- `docs/research/tooling/press-claim-1249.md` — A press that only closes a layer (2026-11-28). Why Pen Tool Extras' erase and mark fallback stand down on a shared `<html>` marker, and why the closers did not move to `window` capture.
- `docs/research/tooling/attack-78-control-pen-1211.md` — Attack 78 fails waiting for `#control-pen` on GitHub (2026-11-28). Which nights, why #1061 and #1210 are cleared, and the cause (#1269): a reload sooner than SudokuPad's 500 ms settings save loses the pen tool.
- `docs/research/tooling/shared-code-inventory.md` — Shared code inventory (2026-11-07). What is duplicated across the scripts, as
  candidates for `lib/`.
- `docs/research/tooling/repeated-code-across-scripts.md` — What is still written more than once in `src/` (2026-12-26)? The saved settings and
  their dialogs, about 170 lines, which have drifted: Pen Tool Extras' Restore defaults and Paste miss a setting another tab saved.
- `docs/research/tooling/tampermonkey-control-other-scripts.md` — Can one userscript switch off or remove another? (2026-12-24). No, so a separate copy
  must look for the Megapack and not start. Also the size of a bundle of all eight SudokuPad scripts: 669 KB against 1,090 KB.
- `docs/research/tooling/tampermonkey-in-playwright.md` — Can a test install the scripts into a real Tampermonkey? (2026-11-07).
  Yes; the recipe behind `npm run test:tampermonkey`.
- `docs/research/tooling/ui-fuzz-tools.md` — Tools for randomized UI break-it tests (2026-11-08). Which tool drives the fuzz
  (fast-check). Chains to `docs/research/tooling/fuzz-hit-rate.md`, then `docs/research/tooling/fuzz-planted-bugs.md`.
- `docs/research/tooling/fuzz-hit-rate.md` — Raising the fuzz's hit rate (2026-11-09). Ranked changes by gain per effort.
- `docs/research/tooling/fuzz-planted-bugs.md` — What the fuzz catches: planted bugs (2026-11-09, #678). Run-by-run record; the
  baseline for `npm run fuzz:plants`.
- `docs/research/tooling/fuzz-missed-mutants/reload-settings-935.md` — Reload rules read the saved pen and note settings (#935).
  The rule added after the missed mutants; the folder holds the measure script and runs.
- `docs/research/tooling/fuzz-timeouts-1067-1068.md` — Two nightly fuzz timeouts no replay repeats (2026-11-23, #1067, #1068). What
  was run, the cause not found, and the harness change that presses again where a moved target is.
- `docs/research/tooling/test-cost-1740.md` — What the fuzz, the site test and `.audit-ignore.md` cost and catch (2026-12-15,
  #1740). The fuzz found 5 real script bugs in 33 reports; the site test caught 1 defect in 147 commits.
- `docs/research/tooling/fuzz-stable-hooks.md` — Would stable `data-role` hooks have spared feature PRs their fuzz edits (2026-12-19,
  #1751)? No: none of 41 commits read would have gone without its `live/fuzz/` edit. Follows `docs/research/tooling/test-cost-1740.md`.
- `docs/research/tooling/test-cut/which-tests-to-keep.md` — Which tests deserve to exist (2026-12-24, #2014). Outside evidence and a short list of
  questions for judging one check. Verdict: never failing is no reason to delete; proof is another check going red for the same break.
- `docs/research/tooling/test-cut/which-tests-caught-bugs.md` — How the 218 bug issues were found, and which tests are proven (2026-12-24, #2014). Lists the
  files not to cut without an exact replacement, and what the record cannot show.
- `docs/research/tooling/test-cut/better-ways-to-test.md` — Whether another tool would shrink the tests (2026-12-24, #2014). Verdict: no new dependency; planted
  faults, one page helper, shared behaviour tested once.
- `docs/research/tooling/test-cut/trial-planted-faults.md` — Can planted faults name the redundant unit tests (2026-12-24, #2014)? Not alone: 8 of 20 it named
  were worth keeping. One file still shrank by 37%, read by hand and checked with the faults.
- `docs/research/tooling/test-cut/trial-use-page.md` — Does a page helper with parameterized cases shrink the live tests (2026-12-24, #2014)? Little: 35% on a
  repetitive file, 18% on a median one, about 10% expected elsewhere and almost no time. Of 27 planted faults, one was caught by no test (B5, the menu after an erase drag on Windows).
- `docs/research/tooling/test-cut/review-adjustable-grid-labels.md` — Which Adjustable Grid Labels tests are redundant, and which
  bugs none catch (2026-12-24, #2014, #2047)? Of 54 planted bugs 4 got through and now have tests; 54 tests are deleted, each with
  what covers it, and every bug planted again without them is still caught.
- `docs/research/tooling/test-cut/review-text-anywhere.md` — Which Text Anywhere tests are redundant, and which bugs its tests miss
  (2026-12-25, #2077): 125 bugs planted, 9 missed and now covered, 39 tests deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-pen-tool-extras.md` — Which Pen Tool Extras tests are redundant, and which bugs its tests miss
  (2026-12-25, #2132): 176 bugs planted, 18 missed and now covered, 44 tests deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-puzzle-history.md` — Which Puzzle History tests are redundant, and which bugs its tests miss
  (2026-12-26, #2156): 224 bugs planted, 27 missed and now covered, 14 tests and 2 rows deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-ui-tweaks.md` — Which UI Tweaks tests are redundant, and which bugs its tests miss
  (2026-12-26, #2193): 88 bugs planted, 18 missed and now covered, 9 tests and 5 rows deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-auto-rules-resizer.md` — Which Auto Rules Resizer tests are redundant, and which bugs its tests miss
  (2026-12-26, #2212): 110 bugs planted, 9 missed and now covered, 5 tests and 27 rows deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-logic-masters.md` — Which Logic Masters List Tools and Puzzle Preview tests are redundant, and which bugs
  their tests miss (2026-12-29, #2320): 163 bugs planted, 26 missed and now covered, 11 tests and 5 rows deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-auto-color-cells.md` — Which Auto Color Cells tests are redundant, and which bugs its tests miss
  (2026-12-25, #2130): 154 bugs planted, 13 missed and now covered, 37 entries deleted, each with the test that still covers it.
- `docs/research/tooling/test-cut/review-dark-page-and-penpa-redirect.md` — Which Dark Page and Penpa+ Redirect tests are redundant, and
  which bugs their tests miss (2026-12-29, #2319): 133 bugs planted, 16 missed and now covered, 12 tests and 14 rows deleted, each with the
  test that still covers it.

## The site

- `docs/research/site/site-preview-card-screenshot.mjs` — The homepage's link-preview card (2026-11-23, #1151). Takes
  `docs/research/site/site-preview-card.png` (1200×630): the title and the first slides of Pen Tool Extras, Text Anywhere
  and Color by Digit, cropped tight; also a 400 px copy to check it.
- `docs/research/site/site-homepage-compare-screenshot.mjs` — The two pictures the homepage's divider compares (2026-12-24, #1939): one
  made-up board without scripts, then with five on. Run it again when one of the five changes what they show.
- `docs/research/site/chinstrap-theme/README.md` — The ChinStrap theme mockup (2026-11-10). The site restyled in the look of
  Chris's stream, as approved in round 14 of the mockup loop; `theme.css` is the spec the build folded into `site/style.css`.

## Published pictures: do not move

The pages of `site/` name these by repo path, and the site builder copies them into the deployed site: move one only together
with the pages and `site/slideshows.json` that name it.
Every path:

- `docs/research/adjustable-grid-labels/adjustable-grid-labels-slide-1-plain.png`
- `docs/research/adjustable-grid-labels/adjustable-grid-labels-slide-3-pick.png`
- `docs/research/adjustable-grid-labels/adjustable-grid-labels-slide-4-dark.png`
- `docs/research/adjustable-grid-labels/adjustable-grid-labels-slide-5-letters.png`
- `docs/research/auto-rules-resizer/auto-rules-resizer.png`
- `docs/research/auto-color-cells/auto-color-cells-dialog-annotated.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-1-start.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-2-type.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-3-marks.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-4-add.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-8-menu.png`
- `docs/research/auto-color-cells/auto-color-cells-slide-9-modular.png`
- `docs/research/dark-page/dark-page-color.png`
- `docs/research/dark-page/dark-page.png`
- `docs/research/large-puzzle-tools/large-puzzle-tools.png`
- `docs/research/logic-masters-list-tools/inline-add.png`
- `docs/research/logic-masters-list-tools/logic-masters-list-tools.png`
- `docs/research/logic-masters-puzzle-preview/logic-masters-puzzle-preview.png`
- `docs/research/sudokumaker-linked-cosmetics/linked-cosmetics-list.png`
- `docs/research/sudokumaker-linked-cosmetics/linked-cosmetics-picked.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-1-solve.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-2-guess.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-3-pins.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-4-mouse.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-5-cards.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-6-unsolved.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-7-coordinates.png`
- `docs/research/penpa-redirect/penpa-redirect-slide-8-setter.png`
- `docs/research/puzzle-history/puzzle-history-list.png`
- `docs/research/pen-tool-extras/pen-tool-extras-panel-annotated.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-1-color.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-1-color.webp`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-11-outline.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-11-outline.webp`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-12-erase.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-12-erase.webp`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-13-settings.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-4-dashed.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-5-arrow.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-6-edges.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-7-corner.png`
- `docs/research/pen-tool-extras/pen-tool-extras-slide-8-center.png`
- `docs/research/site/site-homepage-with.png`
- `docs/research/site/site-homepage-without.png`
- `docs/research/site/site-preview-card.png`
- `docs/research/text-anywhere/text-anywhere-formatting-raw.png`
- `docs/research/text-anywhere/text-anywhere-formatting.png`
- `docs/research/text-anywhere/text-anywhere-panel-annotated.png`
- `docs/research/text-anywhere/text-anywhere-slide-1-type.png`
- `docs/research/text-anywhere/text-anywhere-slide-2-format.png`
- `docs/research/text-anywhere/text-anywhere-slide-2-format.webp`
- `docs/research/text-anywhere/text-anywhere-slide-3-style.png`
- `docs/research/text-anywhere/text-anywhere-slide-4-background.png`
- `docs/research/text-anywhere/text-anywhere-slide-5-select.png`
- `docs/research/text-anywhere/text-anywhere-slide-5-select.webp`
- `docs/research/text-anywhere/text-anywhere-slide-6-long.png`
- `docs/research/text-anywhere/text-anywhere-slide-6-long.webp`
- `docs/research/text-anywhere/text-anywhere-slide-7-hide.png`
- `docs/research/text-anywhere/text-anywhere-slide-7-hide.webp`
- `docs/research/text-anywhere/text-anywhere-slide-8-erase.png`
- `docs/research/text-anywhere/text-anywhere-slide-8-erase.webp`
- `docs/research/text-anywhere/text-anywhere-slide-9-settings.png`
- `docs/research/ui-tweaks/marks-halo-compare.png`
- `docs/research/ui-tweaks/ui-tweaks.png`
