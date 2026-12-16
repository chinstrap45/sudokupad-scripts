/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

// What the script is called, and the names its stylesheet and layers share.
// A plain string constant, so the built file holds it as a `SCRIPT_ID = "<id>"` line that guardId matches.
export const SCRIPT_ID = 'pen-tool-extras'
export const SCRIPT_NAME = 'Pen Tool Extras'
export const CLASS_PREFIX = 'pen-tool-extras-'
export const STYLE_ID = `${CLASS_PREFIX}style`
export const GRID_SELECTOR = '#svgrenderer'
export const PEN_LAYER = '#cell-pen'
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/**
 * The live pieces one page load holds, which the modules take as their first argument: the guard, its install steps, the saved data, the dialogs, and four functions
 * whose modules import the ones that call them, so they are handed in here.
 * @param {Guard} guard
 * @param {{ version: string, restyle: (runtime: any) => void, saveDraft: (runtime: any, draft: Record<string, any>) => void, syncPanel: (runtime: any) => void, openSettingsDialog: (runtime: any) => void }} entry
 */
export function createRuntime (guard, { version, restyle, saveDraft, syncPanel, openSettingsDialog }) {
  const steps = guard.features
  const runtime = {
    guard,
    scriptVersion: version,
    steps,
    // The saved data is read and written only here: with the saved settings off nothing is read, so the defaults show, and nothing is kept.
    savedData: guard.storeFor(steps.saved),
    dialogs: guard.dialogsFor(steps.settings),
    /** Writes the stylesheet from the settings and pen colors in force. */
    restyle: () => restyle(runtime),
    /** Saves a settings draft, runs the effects of what changed and writes the style. @type {(draft: Record<string, any>) => void} */
    saveDraft: (draft) => saveDraft(runtime, draft),
    /** Brings the pen panel in step with the page. */
    syncPanel: () => syncPanel(runtime),
    /** Opens the settings dialog when the settings step is on. */
    openSettingsDialog: () => openSettingsDialog(runtime)
  }
  return runtime
}

/** @typedef {ReturnType<typeof createRuntime>} Runtime */
