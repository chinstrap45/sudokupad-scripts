# Text Anywhere's notes on SudokuPad's undo stack, through a marker step

Date: 2026-12-06. Question: can Text Anywhere's notes follow SudokuPad's Undo and Redo without any script code in Undo's path,
by sending a marker step that SudokuPad stores and undoes like any other? This is the prototype Chris approved after ADR 0004
(`docs/adr/0004-text-anywhere-notes-stay-off-the-undo-stack.md`) was questioned. Run on the recorded SudokuPad (version of the
recording in `~/.cache/sudokupad-scripts/live/` on this date) through the harness, with
`node docs/research/text-anywhere/undo-marker-probe.mjs` from the repo root, plus one `npm run look --eval` for saved progress.

**Verdict: the design works.** A marker step is one invisible Undo step. The notes, read off the stack after each `act`, followed
Undo, Redo, reload, Restart, the Undo after Restart and the pen tool setting turned off. No page error and no skip line, with stock
SudokuPad or with Pen Tool Extras. ADR 0004's other cost stands: the markers are in the replay. The design reverses that ADR, and
that call is Chris's.

## The design tried

- **The marker.** One note change sends the group the pen tool sends for a stroke: `gs, ds, sl:r1c1, pe:ß1, ds, ge`. `ß` is a pen
  value SudokuPad stores but draws nothing for (`docs/research/sudokupad-pen-edge-marks.md` § Pen values past `z`). Each marker
  toggles it on r1c1.
- **The notes.** The script saves a snapshot of every note, keyed by the index of the marker's `pe:ß` entry in `undoStack`.
- **The lookup.** After any `act`, the notes shown are the snapshot of the topmost `pe:ß` entry in `undoStack`, or none when there is
  none. Nothing wraps `act`, Undo or Redo.

## What was run, and what happened

1. **One Undo step, invisible.** The marker is stored (`r1c1` pen `["ß1"]`) and drawn as a path with no `d`. Digit 5, marker B,
   digit 6, then Undo: Undo stepped back through digit 6 first, then the whole marker group B, with notes going from `[A, B]` to
   `[A]` at that step. The digits were not touched by the marker's Undo. Redo brought marker B and its notes back. A new marker
   empties SudokuPad's Redo stack, as any action does.
2. **Reload.** SudokuPad rebuilt the stack from the replay with every marker at the same index, so the notes came back right. The
   stack's text differs after a reload (`ds` comes back as `ds:r1c1`), so the lookup must match `pe:ß` by prefix and position, not
   compare whole stacks.
3. **Restart.** The stack empties, so the notes show none. The Undo after Restart brings back the stack from before it, markers
   included, so the notes come back. That would replace Text Anywhere's own Restart handling (`TextAnywhere_restarted_*`).
4. **Pen tool setting off.** The marker still stores, undoes, redoes and survives a reload. #101's loss is the `pc` step of a
   colored stroke; the marker sends no `pc`.
5. **Delete on the marker's cell.** In the pen tool Delete clears the marker (`cl:4`), and in the normal tool too when r1c1 holds
   nothing else (`cl:0`). The notes do not change, because the marker's entry is still on the stack below the clear. The player
   sees a Delete press that does nothing, and it costs an Undo step.
6. **Pen Tool Extras.** With it loaded the marker draws nothing, undoes, and logs no error or skip line.
7. **Saved progress.** One marker on an empty stack writes the puzzle's saved progress (`progress_<puzzle id>`) within 3 s. So a
   note made on an unplayed puzzle counts as playing it: the reload resumes instead of showing Start Puzzle. Color by Digit met the
   same problem and works around it (`createOpening`).

## What a real version still has to settle

- **The player's selection.** The marker deselects whatever was selected. A real version would restore the selection in the
  same group, as Color by Digit's `inOneUndoStep` does.
- **Two Undo presses that did nothing visible.** After digit 6, the first `act({type: 'undo'})` changed nothing at all (same
  stack, empty Redo, nothing logged to the replay); the cause was not found. The second undid only the helper's trailing deselect,
  which stock SudokuPad undoes on its own. Neither touched a marker, but a real version should check the first on a clicked Undo.
- **Replays.** A shared replay carries the markers. Someone without the script plays invisible strokes and sees no notes; someone
  with it but without the snapshots sees no notes either. The snapshots are in localStorage only.
- **One marker per gesture.** A drag or typing session should send one marker at its end, not one per pointer move, or the replay
  and the Undo steps grow with every move.
- **A cell for the marker.** r1c1 always exists, but a puzzle that fogs or hides it was not tried.
- **Not run.** A real Tampermonkey install, the replay tool playing the markers, a saved replay file, Color by Digit on the same
  page, and a puzzle whose r1c1 has pen marks of its own.

## Beside the other scripts (#1578)

Date: 2026-12-06, run on the recording with every script, as `live/text-anywhere/text-anywhere-undo-marks-clash.live.mjs`. All of it holds, with no fix to the script:

- **A fogged r1c1.** The mark stores on the fogged cell, undoes and redoes, and the cell stays fogged. The pen layer holds one element for it, a path with no `d`, which draws nothing.
- **Delete on an empty r1c1.** In the pen tool it clears the mark (one Undo step brings it back, the notes stay). In the normal tool it clears no pen value: the mark stays and the notes stay. (That run had Auto Color Cells' color on r1c1, which Delete took first. Since #2283 that color is not in the cell, and Delete clears the mark in any tool.)
- **Pen Tool Extras' right-drag erase** (corrected from the item 5 reading above) finds nothing to erase in an r1c1 that holds only the mark: the mark stays and no step is added. It reaches only the values it knows how to hit, so `ß` is never taken. Over r1c1's own line it erases the line, leaves the mark, and one Undo brings the line back with its color.
- **r1c1's own pen marks** keep their values and colors through marks, Undo, Redo and a reload.
- **Replays.** A replay with marks plays in a page without the script with no page error and nothing drawn; with the script the notes follow.
