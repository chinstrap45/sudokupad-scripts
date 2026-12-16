import { hasChord } from '../../lib/basics.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { ACTIVE_CLASS, LAYER_ID, PANEL_STYLE_ID, SETTINGS_CLASS, TOOL_NAME } from './constants.js'

// SudokuPad gives the tools the keys Z X C V B N M by their place in getToolNames(). Leaving Text Anywhere out of the
// list while a keydown is dispatched gives it no key, and keeps every other tool's key where it is without it.
/**
 * @param {string[]} names
 * @param {any} event
 */
export const toolNamesFor = (names, event) => event && event.type === 'keydown' && event.eventPhase !== 0
  ? names.filter((name) => name !== TOOL_NAME)
  : names

// SudokuPad marks .controls-main with this class while its Letter tool is on, and the number pad and keys then type letters.
export const LETTER_MODE_CLASS = 'input-letter'
const TEXT_KEY = 't'

// T makes Text Anywhere current, except where T is typed. An open note needs no test: only Text Anywhere opens one.
/**
 * @param {KeyboardEvent} event
 * @param {{ tool: string, letterMode: boolean, dialogOpen: boolean, inField: boolean }} state
 */
export const wantsTextTool = (event, { tool, letterMode, dialogOpen, inField }) =>
  typeof event.key === 'string' && event.key.toLowerCase() === TEXT_KEY && !hasChord(event) && !event.isComposing &&
  tool !== TOOL_NAME && !letterMode && !dialogOpen && !inField

// What a skipped feature undoes on the page lives in the runtime, which sets these when it starts: the declarations below are read before it runs (by tests, and by
// the guard's probe), and `onSkip` only runs after it has.
export const skipHooks = { grayToolButton () {}, hidePanel () {} }

// Each feature with the SudokuPad internals it cannot work without. A path's first part is a root of `guard.probe`: `Framework`, or `app`, which is what
// `Framework.getApp` resolves to. Not declared, because a check at startup cannot tell them from "not there yet": `Framework.app.puzzle.puzzleId` and
// `currentPuzzle` (a puzzle not loaded has neither), and `Framework.app.tool`, a name and not a kind the guard checks.
/** @type {FeatureDeclaration['needs']} */
const BOARD = { 'Framework.getApp': 'function', 'Framework.app.svgRenderer.getElem': 'function', 'Framework.app.puzzle': 'object', 'app.puzzle.on': 'function', 'app.on': 'function' }
/** @type {Record<string, FeatureDeclaration>} */
export const FEATURES = {
  saved: { label: 'saved notes and settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  notes: {
    label: 'notes on the board',
    needs: BOARD,
    onSkip () {
      document.getElementById(LAYER_ID)?.remove()
    }
  },
  tool: {
    label: 'Text Anywhere tool',
    needs: { ...BOARD, 'Framework.addTool': 'function', 'Framework.showDialog': 'function', 'app.getToolNames': 'function', 'Framework.app.grid.rows': 'integer', 'Framework.app.grid.cols': 'integer' },
    onSkip () {
      skipHooks.grayToolButton()
      document.getElementById(LAYER_ID)?.classList.remove(ACTIVE_CLASS)
      document.getElementById(PANEL_STYLE_ID)?.remove()
      skipHooks.hidePanel()
    }
  },
  settings: {
    label: 'settings',
    needs: SETTINGS_DIALOG_NEEDS,
    onSkip () {
      document.querySelector(`.${SETTINGS_CLASS}`)?.remove()
      Framework.closeDialog()
    }
  },
  // A finished change to the notes puts one undo mark on SudokuPad's undo stack, and the notes shown follow the marks still on it (docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md).
  undoMarks: { label: 'note undo', needs: { 'app.act': 'function', 'Framework.app.puzzle': 'object', 'Framework.app.puzzle.undoStack': 'array', 'app.puzzle.on': 'function' } },
  presets: { label: 'color presets', needs: { 'Framework.app.tools.colour': 'object' } }
}
