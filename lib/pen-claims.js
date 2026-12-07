/* eslint-disable no-unused-vars */
// Every pen value (the first character of a pen entry) that is spoken for, so no two claim one: a cell holds one entry per value. A script that stores a new value claims
// it here and reads it from here. Which characters work as a value: docs/research/sudokupad-pen-edge-marks.md § Pen values past `z`.
// A value stays lowercase, because SudokuPad lowercases a pen value when it undoes or replays one. SudokuPad's own stop at `g`.
const PEN_CLAIMS = {
  // SudokuPad's own lines, edge X marks and cell circle and cross.
  sudokuPad: { values: ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'g'] },
  // Pen Tool Extras: the marks it adds on a cell's right, bottom, left and top edge, on a grid corner (lib/pen-marks.js says what each position means) and in a cell's middle.
  edgeRight: { values: ['h', 'i', 'j'] },
  edgeBottom: { values: ['k', 'l', 'm'] },
  edgeLeft: { values: ['n', 'o', 'p'] },
  edgeTop: { values: ['q', 'r', 's'] },
  cornerTopLeft: { values: ['t', 'w'] },
  cornerBottomRight: { values: ['u', 'x'] },
  cornerFar: { values: ['v', 'y'] },
  cellDot: { values: ['z'] },
  // Text Anywhere's undo mark (lib/undo-marks.js), always on r1c1. SudokuPad stores it and draws nothing.
  textAnywhereUndoMark: { values: ['ß'], row: 0, col: 0 }
}
