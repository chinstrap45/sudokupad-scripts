# A pen value is saved data, claimed once

Status: accepted, 2026-11-04 (audit sweep run-20261104-144940); the one list since #1580 (2026-12-06).

Every pen value a script stores is claimed once, in `lib/pen-claims.js`, and `lib/pen-claims.test.js` fails on a value claimed
twice. A mark is one character on a cell in SudokuPad's own puzzle state (`docs/research/sudokupad-pen-edge-marks.md`), so a saved
puzzle, a replay and an undo step all hold it: a value's character, and its place in Pen Tool Extras' tables
(`src/pen-tool-extras/mark-rules.js`), change only with a migration of saved values.

## Considered Options

- **Pen Tool Extras' parallel tables as the only record** (2026-11-04): kept the order fixed but let a second script claim a
  value Pen Tool Extras used. #1580 moved every value into one claims list, which the tables read.
- **One table that derives the values from its order**: a reorder would draw a different mark for a value already stored.
