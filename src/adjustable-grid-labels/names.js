import { GRID_LABELS_CLASS_PREFIX, GRID_LABELS_GROUP_ID } from '../../lib/grid-labels-marks.js'
export const SCRIPT_NAME = 'Adjustable Grid Labels'
export const CLASS_PREFIX = GRID_LABELS_CLASS_PREFIX
export const STYLE_ID = `${CLASS_PREFIX}style`
// The label group and its two r1c1 attributes are read by the stream rig (caneff/twitch-rules-scroller): fixed in
// docs/adjustable-grid-labels.md, and changed only with a note there.
export const GROUP_ID = GRID_LABELS_GROUP_ID
export const R1C1_ROW_ATTR = 'data-r1c1-row'
export const R1C1_COL_ATTR = 'data-r1c1-col'
// SudokuPad's own Show Row/Col Labels group (docs/research/sudokupad-row-col-labels.md).
export const SUDOKUPAD_LABELS_ID = 'labels-rowcol'
// The board SVG's layers that hold the solver's own marks, not the puzzle's drawing: a pen stroke or a digit never moves the labels.
export const SOLVER_LAYER_IDS = ['cell-highlights', 'cell-errors', 'cell-pen', 'cell-pencilmarks', 'cell-candidates', 'cell-values']
// The board SVG's layer of the puzzle's givens, which also holds an outside clue's text.
export const GIVENS_LAYER_ID = 'cell-givens'
// UI Tweaks' layer of the digit halo in the board SVG, which holds copies of the puzzle's texts (test/adjustable-grid-labels.test.js checks it against UI Tweaks').
export const HALO_LAYER_ID = 'ui-tweaks-halo-layer'
export const SVG_NS = 'http://www.w3.org/2000/svg'
