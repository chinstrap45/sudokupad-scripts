import { isPlainObject } from '../../lib/basics.js'
import { changedRows, readTable, saveChangedTable, savedBoolean, tableDefaults } from '../../lib/settings-table.js'
import { savedSliderValue } from '../../lib/panel.js'

// SudokuPad draws free lines, the cell circle and the cross 5 wide (in cell units, a cell being 64) and the edge X 2.5 wide. The slider's value is the first width
// and everything else scales with it.
export const THICKNESS = { min: 1, max: 16, step: 0.5, fallback: 5 }

// A page 2 dash's length in line widths; 0 draws dots.
export const DASH = { min: 0, max: 8, step: 1, fallback: 3 }

// Scales the distance between two page 3 arrows' middles (see `arrowGapOf`); 5 gives a run of arrows rather than a solid row.
export const ARROW_SPACING = { min: 3, max: 12, step: 1, fallback: 5 }

// SudokuPad draws every pen mark with `.cell-pen { opacity: 0.8 }` (tool-pen.css), so 80 leaves the marks as they are; 20 is the floor where a mark still shows.
export const OPACITY = { min: 20, max: 100, step: 5, fallback: 80 }

export const OPACITY_LABEL = 'Opacity'

// The outline's width on each side of the pen layer's shape, in cell units. It does not scale with the thickness; 1 shows over a colored cell and a digit without covering the digits beside a line, and nobody wants more than 4 (Chris, 2026-12-01).
export const OUTLINE_WIDTH = { min: 0.5, max: 4, step: 0.5, fallback: 1 }

// Data saved before a name existed reads as true.
/**
 * @param {string[]} names
 * @param {any} [data] Saved data, whatever it holds.
 * @returns {Record<string, boolean>}
 */
function decodeFlags (names, data) {
  const saved = isPlainObject(data) ? data : {}
  return Object.fromEntries(names.map((name) => [name, saved[name] !== false]))
}

const OLD_MARK_NAMES = { circle: 'dot', cornerCircle: 'cornerDot' }

/** @typedef {{ label?: string, section?: string, box?: string, under?: string, title?: string, labels?: Record<string, string> }} DialogRow A settings row's place in the dialog. */
// A row's effect, run once `inForce` holds its new value, belongs to `effects.js`.
/**
 * @param {string} key
 * @param {SliderRange & { fallback: number }} range
 * @param {DialogRow} [dialog]
 */
export function slider (key, range, dialog) {
  return { key, fallback: range.fallback, read: (/** @type {any} */ data) => savedSliderValue(range, data), range, dialog }
}

/**
 * @param {string} key
 * @param {DialogRow} [dialog]
 */
export function flag (key, dialog) {
  return { key, fallback: true, read: savedBoolean, dialog }
}

/**
 * @param {string} key
 * @param {string[]} names
 * @param {DialogRow} [dialog]
 * @param {{ normalize?: (data: any) => Record<string, boolean>, legacyNames?: string[] }} [options]
 */
export function flags (key, names, dialog, { normalize = (/** @type {any} */ data) => decodeFlags(names, data), legacyNames = [] } = {}) {
  /** @param {any} data Saved data, whatever it holds. */
  const accepts = (data) => isPlainObject(data) && Object.keys(data).length > 0 && Object.entries(data).every(([name, value]) => (names.includes(name) || legacyNames.includes(name)) && typeof value === 'boolean')
  return { key, fallback: decodeFlags(names), read: (/** @type {any} */ data) => accepts(data) ? normalize(data) : undefined, dialog }
}

// The line mode is saved its own way. A row `under` a box is hidden while that box is unticked.
/** @type {Record<string, { key: string, fallback: any, read: Reader, range?: SliderRange, dialog?: DialogRow }>} */
const SETTING_TABLE = {
  thickness: slider('PenColor_thickness', THICKNESS, { label: 'Thickness', section: 'Line settings', box: 'show' }),
  opacity: slider('PenColor_opacity', OPACITY, { label: OPACITY_LABEL, section: 'Line settings', box: 'show' }),
  dash: slider('PenColor_dash', DASH, { label: 'Dash length', under: 'lineStyles.dashed' }),
  arrowSpacing: slider('PenColor_arrowspacing', ARROW_SPACING, { label: 'Arrow spacing', under: 'lineStyles.arrows' }),
  outlineWidth: slider('PenColor_outlinewidth', OUTLINE_WIDTH, { label: 'Outline width', under: 'outline' }),
  outline: flag('PenColor_outline', { label: 'White outlines', section: 'Other' }),
  // The saved key predates the right click: it keeps its name so old saves read the same.
  eraseClicks: flag('PenColor_middleerase', { label: 'Right click erase', section: 'Other' }),
  dragColor: { ...flag('PenColor_dragcolor', { label: 'Drag from a line uses its color', section: 'Other' }), fallback: false },
  lineStyles: flags('PenColor_linestyles', ['dashed', 'arrows'],
    { section: 'Line styles', labels: { dashed: 'Dashed lines', arrows: 'Directional arrow lines' } }),
  show: flags('PenColor_sliders', ['thickness', 'opacity'], { title: 'Show this slider in the pen panel' }),
  // The marks table is built by hand in the dialog, so this row has no section.
  marks: flags('EdgeMarks_marks', ['x', 'directions', 'circle', 'cornerX', 'cornerCircle', 'cellCircle', 'cellCross', 'cellDot'], {}, { normalize: normalizeMarkSettings, legacyNames: Object.values(OLD_MARK_NAMES) })
}

export const SETTING_NAMES = Object.keys(SETTING_TABLE)

export const SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { name, ...SETTING_TABLE[name] }]))

export const SETTING_ROWS = Object.values(SETTINGS)

/**
 * @param {Record<string, any>} draft
 * @param {string} path
 * @param {boolean} checked
 */
export function draftWithBox (draft, path, checked) {
  const [name, flagName, ...rest] = path.split('.')
  const fallback = Object.hasOwn(SETTINGS, name) ? SETTINGS[name].fallback : undefined
  const known = rest.length === 0 && (flagName === undefined ? typeof fallback === 'boolean' : isPlainObject(fallback) && Object.hasOwn(fallback, flagName))
  if (!known) throw new Error(`pen-tool-extras: the dialog box path "${path}" names no box of the settings table`)
  return { ...draft, [name]: flagName === undefined ? checked : { ...draft[name], [flagName]: checked } }
}

export const settingDefaults = () => tableDefaults(SETTING_ROWS)

/** @param {Store} store */
export const readSettings = (store) => readTable(SETTING_ROWS, store)

/**
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} current
 */
export const changedSettings = (draft, current) => changedRows(SETTING_ROWS, draft, current).map((row) => row.name)

// A write that throws leaves `current` as it was, so a retry finds the same settings changed and their effects still run.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} current
 * @param {Set<string>} [forced] written whether changed or not: a paste's, Restore defaults'
 */
export function saveChangedSettings (store, draft, current, forced) {
  const changed = saveChangedTable(store, SETTING_ROWS, draft, current, forced).map((row) => row.name)
  changed.forEach((name) => { current[name] = draft[name] })
  return changed
}

// Data saved before the corner boxes or the cell boxes existed has no entry for them, so they read as ticked. A circle box saved under its old name reads as the new one, which wins when both are
// there; the result holds only the new names, so the next save writes those.
/**
 * @param {any} data Saved data, whatever it holds.
 * @returns {Record<string, boolean>}
 */
export function normalizeMarkSettings (data) {
  const saved = isPlainObject(data) ? data : {}
  const underOldNames = Object.fromEntries(Object.entries(OLD_MARK_NAMES).map(([name, old]) => [name, saved[old]]))
  return decodeFlags(Object.keys(SETTINGS.marks.fallback), { ...underOldNames, ...saved })
}
