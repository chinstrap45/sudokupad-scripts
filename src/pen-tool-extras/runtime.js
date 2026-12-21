import { SUDOKUPAD_SET } from '../../lib/pen-presets.js'
import { settingDefaults } from './settings.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

// What the script is called, and the names its stylesheet and layers share.
// A plain string constant on its own line, which guardId matches.
export const SCRIPT_ID = 'pen-tool-extras'
export const SCRIPT_NAME = 'Pen Tool Extras'
export const CLASS_PREFIX = 'pen-tool-extras-'
export const STYLE_ID = `${CLASS_PREFIX}style`
export const GRID_SELECTOR = '#svgrenderer'
export const PEN_LAYER = '#cell-pen'
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

// A pen color set's `preset` before the install save: SudokuPad's own colors, never saved.
export const UNSAVED = 'unsaved'

/**
 * The live pieces one page load holds, which the modules take as their first argument: the guard, its install steps, the saved data and the dialogs, and the page state that changes: the settings in force, the pen color set, the end of pen edit mode and the pen buttons' state.
 * @param {Guard} guard
 * @param {{ version: string }} entry
 */
export function createRuntime (guard, { version }) {
  const steps = guard.features
  return {
    guard,
    scriptVersion: version,
    steps,
    // The saved data is read and written only here: with the saved settings off nothing is read, so the defaults show, and nothing is kept.
    savedData: guard.storeFor(steps.saved),
    dialogs: guard.dialogsFor(steps.settings),
    // The settings in force, read from the saved data at start and changed on each save.
    inForce: settingDefaults(),
    // The pen color set in force. Until the install save it is SudokuPad's own, which is what the page shows with no override.
    active: { ...SUDOKUPAD_SET, preset: UNSAVED, fromPreset: UNSAVED },
    // A page change before the pickers are installed has no edit mode to end.
    endPenEditMode: () => {},
    // SudokuPad calls `clickCell` on the release, with no event, so the button is read from the pointer events before it.
    lastButton: 0,
    // The pen of the line the current press started on, which the drag draws in instead of the selected pen; else null.
    /** @type {string | null} */
    lentPen: null
  }
}
