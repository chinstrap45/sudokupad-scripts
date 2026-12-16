import { CUSTOM, copiedSettingsWithColors, editedColorSet, pastedColorSet, presetColorSet, savedColorSet, storedColorSet } from '../../lib/color-set.js'
import { installHoldToEdit, refreshPickers } from '../../lib/hold-to-edit.js'
import { readPalettePages, readyColorTool } from '../../lib/palette.js'
import { PAGE_PRESETS, PALETTE_PRESET_LABELS, SUDOKUPAD_PRESET, SUDOKUPAD_SET } from '../../lib/pen-presets.js'
import { pasteReaders } from '../../lib/settings-table.js'
import { whenReady } from './pen-tool.js'
import { CLASS_PREFIX, SCRIPT_ID } from './runtime.js'
import { SETTING_ROWS } from './settings.js'

// The saved pen colors' key, from a script this one replaced, kept so its saved data still reads.
export const COLORS_KEY = 'PenColor_colors'

const COLOR_TOOL_TIMEOUT_MS = 10000

export function waitForColorTool () {
  return whenReady(readyColorTool, { timeoutMs: COLOR_TOOL_TIMEOUT_MS, what: 'the color tool' })
}

// A pen color preset's id is saved beside the colors under `preset`; a set with none, or one not in SAVED_PRESETS, is Custom. UNSAVED is SudokuPad's own colors before the install save, never saved.
const SAVED_PRESETS = [...PAGE_PRESETS, SUDOKUPAD_PRESET]

const UNSAVED = 'unsaved'

// null means the install save is still owed.
/** @param {any} data */
export const readPenColors = (data) => savedColorSet(data, SAVED_PRESETS)

export const READERS = {
  ...pasteReaders(SETTING_ROWS),
  [COLORS_KEY]: (data) => pastedColorSet(data, SAVED_PRESETS)
}

/** @param {Store} store */
export const copiedSettings = (store) => copiedSettingsWithColors(SETTING_ROWS, store, COLORS_KEY, SAVED_PRESETS)

// Only the install save (`wait`, then page 1 darkened, or `save` with no color tool at all) changes the colors without the user.
/**
 * @param {any} data
 * @param {boolean} hasColorTool
 */
export function startupPenColors (data, hasColorTool) {
  const saved = readPenColors(data)
  if (saved) return { load: saved }
  return hasColorTool ? { wait: true } : { save: SUDOKUPAD_COLOR_SET }
}

// SudokuPad's own colors read no page, so their set needs no color tool.
export const SUDOKUPAD_COLOR_SET = presetColorSet(SUDOKUPAD_PRESET, [], () => undefined)

export const PRESET_LABELS = {
  ...PALETTE_PRESET_LABELS,
  [CUSTOM]: 'Custom',
  [UNSAVED]: 'SudokuPad (unsaved)'
}

// Strokes (`.pencolor-N`) and the tool's button swatches both read these variables; the eraser has its own fixed color and no variable.
// SudokuPad's `tool-pen.css` loads when the pen tool is enabled, so a plain `:root` rule would lose to it by coming first; `:root:root` outranks it whichever loads last.
export const penColorVar = (n) => `--puzzle-pencolor-${n}`

// The set in force. Until the install save it is SudokuPad's own, which is what the page shows with no override.
export let active = { ...SUDOKUPAD_SET, preset: UNSAVED, fromPreset: UNSAVED }

// Read once per dialog open, as Text Anywhere's dialog does, so a bad palette warns once and not on every redraw.
export function dialogPalette (runtime) {
  const { steps } = runtime
  return steps.colors.off ? { pages: [], note: '' } : readPalettePages(SCRIPT_ID)
}

export function adoptColors (runtime, set) {
  const { restyle } = runtime
  active = set
  restyle()
  refreshPickers(CLASS_PREFIX, (n) => set.colors[n])
}

export function saveColors (runtime, set) {
  const { savedData } = runtime
  savedData.setData(COLORS_KEY, storedColorSet(set))
  adoptColors(runtime, set)
}

function savePenColor (runtime, pen, value) {
  saveColors(runtime, editedColorSet(active, pen, value))
}

// A page change before the pickers are installed has no edit mode to end.
export let endPenEditMode = () => {}

export function installPenPickers (runtime) {
  const { steps } = runtime
  endPenEditMode = installHoldToEdit({ prefix: CLASS_PREFIX, tool: 'pen', label: 'Pen color', colorOf: (n) => active.colors[n], save: (pen, value) => savePenColor(runtime, pen, value), guard: (toggle) => steps.colors.run(toggle) }).endEditMode
}
