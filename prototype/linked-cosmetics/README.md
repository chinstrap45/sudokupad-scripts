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
