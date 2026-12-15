# A spotlight on every cell that holds one digit

No script highlights every cell holding digit N as a placed digit, a centre mark or a corner mark.

## Why this is out of scope

Chris dropped it on 2026-12-15 (triage of #1687), after triage had confirmed the demand: it is row 1 of
`docs/research/sudokupad-user-requests.md` (5 people over 5 years), and SudokuPad's smart select (a double click) only selects
cells whose whole centre-mark or corner-mark set matches the clicked one (`docs/research/other-sudokupad-userscripts.md`).

What was settled before it was dropped, so a reopening starts there: N could not be picked by holding a digit key, because while
solving the digit keys enter digits (`docs/agents/keys.md`); the proposal on the table was a new standalone script with a bottom-row
button and a 1–9 menu.

## Prior requests

- #1687 — "Add Candidate / Pencil-Mark Spotlight overlay (highlight cells with digit N)"
