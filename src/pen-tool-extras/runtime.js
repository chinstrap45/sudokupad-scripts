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

// The live pieces the entry file makes once (`bindRuntime`) and every module reads when it runs, never when it loads: the guard, its install steps, the saved data and
// the dialogs. The four functions below are defined in modules that import the ones calling them, so a call goes through here and not through an import cycle.
/** @type {Guard} */
export let guard
/** @type {Guard['features']} */
export let steps
/** @type {ReturnType<Guard['storeFor']>} */
export let savedData
/** @type {ReturnType<Guard['dialogsFor']>} */
export let dialogs
/** @type {string} */
export let scriptVersion
/** Writes the stylesheet from the settings and pen colors in force. */
export let restyle = () => {}
/** Saves a settings draft, runs the effects of what changed and writes the style. @type {(draft: Record<string, any>) => void} */
export let saveDraft = () => {}
/** Brings the pen panel in step with the page. */
export let syncPanel = () => {}
/** Opens the settings dialog when the settings step is on. */
export let openSettingsDialog = () => {}

/**
 * @param {{ guard: typeof guard, version: string, applyStyle: () => void, saveSettings: (draft: Record<string, any>) => void, syncPenPanel: () => void, openSettings: () => void }} live
 */
export function bindRuntime (live) {
  guard = live.guard
  scriptVersion = live.version
  steps = guard.features
  // The saved data is read and written only here: with the saved settings off nothing is read, so the defaults show, and nothing is kept.
  savedData = guard.storeFor(steps.saved)
  dialogs = guard.dialogsFor(steps.settings)
  restyle = live.applyStyle
  saveDraft = live.saveSettings
  syncPanel = live.syncPenPanel
  openSettingsDialog = live.openSettings
}
