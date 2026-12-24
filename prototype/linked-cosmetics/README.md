# PROTOTYPE: Linked Cosmetics for SudokuMaker

Throwaway, never merged. Question: does "you draw the line or cage, the script fills in the constraint's cells" feel right, and can Ctrl+Z work with it?

- Undo works (recorded app and live v2026.11.08): the script knows its own step by the state before and after it, and undoes or redoes it with the setter's.
- The link is a key in both elements' `config.style`, and survives reopening the puzzle's address.
- A symbol in a cell gives that cell, on an edge the two beside it, on a corner the four around it; symbols at one point are one group, and a text symbol's text is the value. A symbols element has no saved style, so its key sits in one symbol's params.
- While linked, one list replaces the group tabs and the Value box: each row has its value, and a cage's value is written on the cage too. It shows five rows and scrolls.
- Pressing a row or a line on the board picks that group; a press never edits cells while linked. Deleting a group deletes its line or cage.
- A group keeps its direction and its value when its line changes.
- Not tried: other scripts running beside it, changing the line's look in the app, Playtest and SudokuPad export, a duplicated element, very large puzzles.

Checks: `node undo.mjs [--live]`, `node panel.mjs [--live]`, `node pick.mjs [--live]`, `node reload.mjs`, `node symbols.mjs [--live]`, `node many.mjs [--live]`, `node typing.mjs [--live]`, `node demo.mjs`. They need `~/src/sudokumaker-custom-constraints`.
Prior art: `docs/research/sudokumaker/linked-cosmetics-prior-art.md`.

## Rulings for the real script (Chris, 2026-12-24)

- It ships in chunks: lines only, then symbols, then outside clues and "escape the grid" (meaning not yet confirmed).
- A symbols link has one setting, "Each symbol takes": the cells it touches, the whole line inward, or the first two cells inward (Up to N's marker). Not the cells around it.
- Whole rows and columns means clues beside a row or column, one group per clue. Not rules with no clue.
- Outside clues: click beside a row or column, type the clue, and the script draws the text.
- Ring boards (Skyscraper, Numbered Rooms): clicking a ring cell makes a group of that cell and its line, and nothing is drawn. Ring cells have region -1 in the type 1 element's `config.regions`.
- Diagonals: a clue starts straight, and a button on its row switches between straight and the two diagonals. The script draws the arrow. An arrow symbol's `angle` is in degrees, 0 to the right and 90 down.
- A clue outside the grid is a type 2002 symbol at a position beyond the grid, such as x 9.7 on a 9x9 (`examples/paired-diagonals` in sudokumaker-custom-constraints).
