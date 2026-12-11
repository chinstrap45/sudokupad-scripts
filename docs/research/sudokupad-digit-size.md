# The size of digits and marks on SudokuPad's board

Read from SudokuPad 0.616.0's `style.css` in the live recording (2026-12-11). Each size is one plain CSS rule on a class of the
board's SVG text, so a script can override it with a rule of higher specificity.

| Text | Rule | With Large digits on (`.setting-largedigits`) |
|---|---|---|
| Given | `.cell-given { font-size: 3rem; }` | `3rem`, unchanged |
| Entered digit | `.cell-value { font-size: 3rem; }` | `3rem`, unchanged |
| Center mark | `.cell-candidate { font-size: 1.2rem; }` | `1.3rem` |
| Corner mark | `.cell-pencilmark { font-size: 1.1rem; }` | `1.3rem` |

- SudokuPad's **Large digits** setting grows only the marks: givens and entered digits stay `3rem` either way.
- Center marks shrink with their count: `.cell-candidate[data-count="6"]` is `97%`, 7 is `90%`, 8 `80%`, 9 `70%`, 10 `65%`.
- At the page's 16px root, `3rem` is 48 board units, and a cell is 64 (`docs/research/sudokupad-row-col-labels.md`), so a digit is
  three quarters of a cell's height.
- The white stroke behind the same text is `docs/research/sudokupad-text-stroke.md`.
