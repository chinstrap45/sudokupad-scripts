# Text Anywhere's notes follow SudokuPad's Undo through undo marks

Status: accepted, 2026-12-06 (Chris, 2026-12-06, in the grilling after the prototype of #1572).

A finished change to the notes puts one **undo mark** on SudokuPad's undo stack: an invisible pen stroke (pen value `ß` on r1c1) in
a group of its own, sent through `app.act`. SudokuPad stores, undoes, redoes, saves and replays it as it does any pen stroke.
Text Anywhere wraps no Undo. After each action it shows the starting set of notes with the changes of the undo marks still on
`undoStack` applied in order (`src/text-anywhere/undo-marks.js`; the prototype is `docs/research/text-anywhere/undo-marker.md`).

Why: this design has no script code in Undo's path: a bug in Text Anywhere's reading of the stack shows the wrong notes, and
cannot change a digit. Ctrl+Z, the Undo button and Redo now cover a note change, in order with the digits.

Rules this ADR fixes:

- The notes shown are read by the entry's prefix and position (`pe:ß`), never by comparing whole stack text: a reload writes `ds`
  as `ds:r1c1`.
- The per-`act` work is constant: the position of the top mark and the mark count are kept, an Undo or Redo applies one change, and
  a full rebuild runs only for a puzzle load, `progressloaded` and the Undo after Restart.
- `TextAnywhere_notes_<puzzle>` keeps its shape and holds the current notes, so an older Text Anywhere still reads them. The new key
  `TextAnywhere_changes_<puzzle>` (the version-0 envelope of ADR 0008) holds the starting set and each mark's change, and follows
  the 50-puzzle index with the notes key. Notes saved before this ADR are the starting set.
- The undo marks are one feature in Text Anywhere's `FEATURES` table. When SudokuPad lacks what they need, they turn off with a
  skip line and "Off because SudokuPad changed", and notes save off the stack as before.

Costs, accepted:

- A shared replay carries the undo marks as invisible strokes. Someone playing it sees no notes, with the script or without. The marks are
  not scrubbed from it (Chris, 2026-12-06, #1573). A scrub is possible only for the replay file, by replacing
  `FeatureReplaySave.createPayload` and emptying each mark group to `gs, ge`, and even then one empty Undo step per mark stays. It
  misses the stream tool's clone view, Project 9x9, Download All Replays and SudokuPad's own replay upload, and it replaces a SudokuPad
  method that fails silently, with no checksum to tell it. The reading is in
  `docs/research/text-anywhere/undo-marks-in-shared-replays.md`.
- A note change on a puzzle not yet played counts as a move: SudokuPad saves its progress, and the puzzle no longer opens on Start
  Puzzle.
- Delete over an otherwise empty r1c1, in any tool, removes the mark's stroke, shows nothing and costs one Undo step. The notes
  stay right, because the mark's entry stays on the stack below the clear. Pen Tool Extras' erase finds
  no pen value there and leaves the mark as it is (measured, #1578; `docs/research/text-anywhere/undo-marker.md`).

Restart empties the starting set for what follows, and the Undo after Restart brings back the starting set from before it along with
SudokuPad's stack, so every note returns with the board (Chris, 2026-12-06). Notes that no undo mark carries (saved by an older Text Anywhere, or by a
reload that came before SudokuPad saved a gesture's mark) are part of the starting set. A reload's change to one older note, or its removal, joins
the last applied mark's change instead (Chris, 2026-12-29, #2311).

## Considered Options

- **Notes kept off SudokuPad's undo stack** (accepted 2026-11-10, Chris; dropped 2026-12-06): the only design known then put the
  script's code in front of every Undo, where a bug in the interleaving could damage the solver's digits. Undo marks removed that risk.
