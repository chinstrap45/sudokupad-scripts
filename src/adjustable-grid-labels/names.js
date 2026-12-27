import { GRID_LABELS_CLASS_PREFIX, GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID } from '../../lib/grid-labels-marks.js'
export const SCRIPT_NAME = 'Adjustable Grid Labels'
export const CLASS_PREFIX = GRID_LABELS_CLASS_PREFIX
export const STYLE_ID = `${CLASS_PREFIX}style`
// The label group and its two r1c1 attributes are read by the stream rig (caneff/twitch-rules-scroller): fixed in
// docs/adjustable-grid-labels.md, and changed only with a note there.
export const GROUP_ID = GRID_LABELS_GROUP_ID
// The numbers and the corner name, in a group of their own: `labelGroup` (board.js) says why.
export const NUMBERS_ID = GRID_LABELS_NUMBERS_ID
export const R1C1_ROW_ATTR = 'data-r1c1-row'
export const R1C1_COL_ATTR = 'data-r1c1-col'
// SudokuPad's own Show Row/Col Labels group (docs/research/sudokupad-row-col-labels.md).
export const SUDOKUPAD_LABELS_ID = 'labels-rowcol'
// The board SVG's layer of the pen's marks: the label bands go under it.
export const PEN_LAYER_ID = 'cell-pen'
// The board SVG's layers that hold the solver's own marks, not the puzzle's drawing: a pen stroke or a digit never moves the labels.
export const SOLVER_LAYER_IDS = ['cell-highlights', 'cell-errors', PEN_LAYER_ID, 'cell-pencilmarks', 'cell-candidates', 'cell-values']
// The board SVG's layer of the puzzle's givens, which also holds an outside clue's text.
export const GIVENS_LAYER_ID = 'cell-givens'
// The board SVG's layer of the grid lines, the outer border among them.
export const GRID_LAYER_ID = 'cell-grids'
export const SVG_NS = 'http://www.w3.org/2000/svg'
