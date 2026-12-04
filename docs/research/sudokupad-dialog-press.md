# A press that closes a SudokuPad dialog reaches the board, 2026-12-03 (v0.616.0, #1474)

Read in the recording's `framework.js` and `script.js`, and run on the page in `live/dialog-press-keeps-board.live.mjs`. The release and the pen marks it
left are in `docs/research/sudokupad-pen-edge-marks.md`; this is the press itself.

- SudokuPad runs a dialog button's handler on `mousedown`. `Framework.showDialog` takes the board's listeners off (`app.pauseInteractionHandlers`) and
  `Framework.closeDialog` puts them back (`app.unpauseInteractionHandlers`), the board's `mousedown` listener on the `window` among them.
- A handler that calls `closeDialog()` therefore puts that listener back while its own `mousedown` is still bubbling toward the window, so the board gets it.
- `App.handleInputdown` then starts the long-press timer (`App.LongInputTimeout`, 500 ms). It starts no drag, since the target is a `BUTTON`, which is why
  nothing shows at once. A `mouseup` clears the timer. With the release dropped, as the scripts drop it for the pen's sake, nothing does, and
  `handleSpecialInput` selects every cell with the digit under the pointer (`smartSelectCell`), however short the press was.
- `smartSelectCell` leaves the selection alone when its selector finds no cell, which is why an empty cell under the button showed nothing.
- SudokuPad's own buttons stop their press (`Framework.handleButton`, `closeDialog(event)`, `handleDialogCancel` on the overlay), so the board never sees it.
- The second press of a double click lands on whatever the first one left there: the bare board, or the dialog that opened in its place. SudokuPad's own
  dialogs have this too. Its own double click is 500 ms and 6 px (`App.DoubleInputTimeout`, `App.DoubleInputDistance`).
- The fix is in `lib/settings-dialog.js`: the handler stops its press before it closes the dialog, and the second press is dropped.
- Not run: a touch screen, Windows, Firefox.
