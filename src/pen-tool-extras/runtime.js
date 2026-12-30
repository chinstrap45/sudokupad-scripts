import { SUDOKUPAD_SET } from '../../lib/pen-presets.js'
import { settingDefaults } from './settings.js'

/** @typedef {ReturnType<typeof createRuntime>} Runtime The live pieces of one page load. */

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
 * The live pieces of one page load, which the modules take as their first argument.
 * @param {Guard} guard
 * @param {{ version: string }} entry
 */
export function createRuntime (guard, { version }) {
  /** @type {Record<string, Feature>} */
  const steps = guard.features
  return {
    guard,
    scriptVersion: version,
    steps,
    // The only place saved data is read and written: with the saved settings off the defaults show and nothing is kept.
    savedData: guard.storeFor(steps.saved),
    dialogs: guard.dialogsFor(steps.settings),
    inForce: settingDefaults(),
    // The pen color set in force. Until the install save it is SudokuPad's own, which is what the page shows with no override.
    active: { ...SUDOKUPAD_SET, preset: UNSAVED, fromPreset: UNSAVED },
    // A page change before the pickers are installed has no edit mode to end.
    endPenEditMode: () => {},
    // SudokuPad calls `clickCell` on the release, with no event, so the button is read from the pointer events before it.
    lastButton: 0,
    // The pen of the line the current press started on, which the drag draws in instead of the selected pen; else null.
    /** @type {string | null} */
    lentPen: null,
    // Whether Undo's key cancelled the line of the press that is on now, whose release then makes no mark either.
    lineCancelled: false
  }
}
