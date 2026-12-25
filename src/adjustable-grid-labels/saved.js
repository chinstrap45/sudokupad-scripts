import { savedHex } from '../../lib/color-math.js'
import { isPlainObject } from '../../lib/basics.js'
import { loadIndexed, saveIndexed, forgetIndexed } from '../../lib/puzzle-index.js'
import { savedBoolean, tableKeys, tableDefaults, readTable, copiedTable, pasteReaders, saveRow, saveTable, saveChangedTable } from '../../lib/settings-table.js'
import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { SIDES } from './labels.js'
/** @typedef {import('./labels.js').Cell} Cell */
/** @typedef {import('./labels.js').LabelledRange} LabelledRange */

const KEY_PREFIX = 'AdjustableGridLabels_'
// A pick is the cell's own row and column, not a shift from SudokuPad's rule, so it stays right when the rule changes; a range is its two corner cells. Each index keeps the newest 50 puzzles (lib/puzzle-index.js).
export const PICK_PREFIX = `${KEY_PREFIX}pick_`
export const PICK_INDEX_KEY = `${KEY_PREFIX}pickIndex`
export const RANGE_PREFIX = `${KEY_PREFIX}range_`
export const RANGE_INDEX_KEY = `${KEY_PREFIX}rangeIndex`
/** @param {number} n */
const isGridIndex = (n) => Number.isInteger(n) && n >= 0
/** @param {any} data */
export const savedPick = (data) => (isPlainObject(data) && Object.keys(data).length === 2 && isGridIndex(data.row) && isGridIndex(data.col) ? { row: data.row, col: data.col } : undefined)
const RANGE_KEYS = ['row1', 'col1', 'row2', 'col2']
/** @param {any} data */
export const savedLabelledRange = (data) => (isPlainObject(data) && Object.keys(data).length === 4 && RANGE_KEYS.every((key) => isGridIndex(data[key])) && data.row1 <= data.row2 && data.col1 <= data.col2
  ? Object.fromEntries(RANGE_KEYS.map((key) => [key, data[key]]))
  : undefined)
const PICK_KIND = { prefix: PICK_PREFIX, indexKey: PICK_INDEX_KEY, read: savedPick }
const LABELLED_KIND = { prefix: RANGE_PREFIX, indexKey: RANGE_INDEX_KEY, read: savedLabelledRange }
/**
 * @param {Store} store
 * @param {string} puzzle
 */
export const loadPick = (store, puzzle) => loadIndexed(store, PICK_KIND, puzzle)
/**
 * @param {Store} store
 * @param {string} puzzle
 * @param {Cell} pick
 */
export const savePick = (store, puzzle, pick) => saveIndexed(store, PICK_KIND, puzzle, pick)
/**
 * @param {Store} store
 * @param {string} puzzle
 */
export const forgetPick = (store, puzzle) => forgetIndexed(store, PICK_KIND, puzzle)
/**
 * @param {Store} store
 * @param {string} puzzle
 */
export const loadLabelledRange = (store, puzzle) => loadIndexed(store, LABELLED_KIND, puzzle)
/**
 * @param {Store} store
 * @param {string} puzzle
 * @param {LabelledRange} range
 */
export const saveLabelledRange = (store, puzzle, range) => saveIndexed(store, LABELLED_KIND, puzzle, range)
/**
 * @param {Store} store
 * @param {string} puzzle
 */
export const forgetLabelledRange = (store, puzzle) => forgetIndexed(store, LABELLED_KIND, puzzle)

// Penpa's coordinate size is half a cell (19px on 38px; penpa-edit docs/ui/desk.css, `.ui-grid-coordinate`): 32 of SudokuPad's 64 units, so `2rem`.
export const PENPA_LABEL_REM = 2
export const SIZE_RANGE = { min: 20, max: 120, step: 5 }
export const DEFAULT_SIZE = 60
// The slider once ran 50 to 200 by 10: such a size loads as the maximum; any other value above it is set aside as unreadable (ADR 0008).
const OLD_MAX_SIZE = 200
/** @param {any} data whatever storage holds */
const savedOldSize = (data) => Number.isInteger(data) && data > SIZE_RANGE.max && data <= OLD_MAX_SIZE && data % 10 === 0
/** @param {any} data whatever storage holds */
const savedInRange = (data) => Number.isInteger(data) && data >= SIZE_RANGE.min && data <= SIZE_RANGE.max && (data - SIZE_RANGE.min) % SIZE_RANGE.step === 0
/** @param {any} data whatever storage holds */
const savedSize = (data) => (savedOldSize(data) ? SIZE_RANGE.max : savedInRange(data) ? data : undefined)
// '' is no color chosen: the numbers take the page's text color, the highlight its band's tint.
/** @param {any} data whatever storage holds */
const savedColor = (data) => (data === '' ? '' : savedHex(data))
// The numbers' default: gray on a light page, white on Dark Page's frame. '' is the default before it, the page's text color, which older installs keep.
export const QUIET_COLOR = 'quiet'
export const QUIET_GRAY = '#8a8a8a'
/** @param {unknown} data */
const savedLabelColor = (data) => (data === QUIET_COLOR ? QUIET_COLOR : savedColor(data))
// undefined for a setting that names no hex: the default, or the page's text color.
/** @param {any} color a saved setting, which may be none */
export const chosenHex = (color) => savedHex(color)
const ENVELOPE = { load: loadEnveloped, save: saveEnveloped }
export const SIDE_CHOICES = [2, 4]
/** @param {any} data whatever storage holds */
const savedSides = (data) => (SIDE_CHOICES.includes(data) ? data : undefined)
/** @param {number} count */
export const sidesOn = (count) => ({ top: true, left: true, bottom: count === 4, right: count === 4 })
const SIDES_KEY = `${KEY_PREFIX}sides`
export const FRAME_CHOICES = ['dark', 'light']
/** @param {any} data whatever storage holds */
const savedFrame = (data) => (FRAME_CHOICES.includes(data) ? data : undefined)
// A light band defaults to the page's white, so none shows.
const BAND_BLENDED = '#ffffff'
export const SETTING_ROWS = [
  { name: 'show', key: `${KEY_PREFIX}show`, read: savedBoolean, fallback: true },
  { name: 'sides', key: SIDES_KEY, read: savedSides, fallback: 2 },
  { name: 'size', key: `${KEY_PREFIX}fontSize`, read: savedSize, fallback: DEFAULT_SIZE },
  { name: 'color', key: `${KEY_PREFIX}color`, read: savedLabelColor, fallback: QUIET_COLOR },
  { name: 'bold', key: `${KEY_PREFIX}bold`, read: savedBoolean, fallback: false },
  // Highlight on hover's old key, so a saved choice carries over.
  { name: 'highlight', key: `${KEY_PREFIX}highlight`, read: savedBoolean, fallback: true },
  { name: 'nameSelected', key: `${KEY_PREFIX}nameSelected`, read: savedBoolean, fallback: false },
  { name: 'letters', key: `${KEY_PREFIX}letters`, read: savedBoolean, fallback: false },
  { name: 'frame', key: `${KEY_PREFIX}frame`, read: savedFrame, fallback: 'dark' },
  { name: 'band', key: `${KEY_PREFIX}bandColor`, read: savedHex, fallback: BAND_BLENDED },
  { name: 'highlightColor', key: `${KEY_PREFIX}highlightColor`, read: savedColor, fallback: '' }
].map((row) => ({ ...row, envelope: ENVELOPE }))
export const OPTION_NAMES = { bold: 'Bold', highlight: 'Highlight selected rows and columns', nameSelected: 'Name selected cells in the top-left corner', letters: 'Letters for the labels before 1' }
export const DEFAULT_SETTINGS = tableDefaults(SETTING_ROWS)
/** @param {Store} store */
export const readSettings = (store) => readTable(SETTING_ROWS, store)
/**
 * @param {Store} store
 * @param {Record<string, unknown>} settings
 */
export const saveSettings = (store, settings) => saveTable(store, SETTING_ROWS, settings)
// Only the settings changed in this tab, and `forced` (a paste's, Restore defaults'), so one another tab saved since is left as it is.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} settings
 * @param {Record<string, unknown>} current
 * @param {Set<string>} [forced]
 */
export const saveChangedSettings = (store, settings, current, forced) => saveChangedTable(store, SETTING_ROWS, settings, current, forced)
export const READERS = pasteReaders(SETTING_ROWS)

// Older versions saved a key per side, read once: all four on (a missing side is on) is 4 sides, anything else 2. A choice already saved stands.
const OLD_SIDE_KEYS = SIDES.map((side) => KEY_PREFIX + side)
/** @param {(side: import('./labels.js').Side) => boolean} isOn */
const sidesFromOld = (isOn) => (SIDES.every(isOn) ? 4 : 2)
// True when the choice is saved (already there, or it reads back), so the old keys are safe to remove; false with no old keys or a refused write, which the next load retries.
/** @param {Store} store */
function moveSides (store) {
  if (!OLD_SIDE_KEYS.some((key) => store.getData(key) != null)) return false
  if (store.getData(SIDES_KEY) != null) return true
  const row = SETTING_ROWS.find((one) => one.key === SIDES_KEY)
  const on = Object.fromEntries(SIDES.map((side) => [side, loadEnveloped(store, { key: KEY_PREFIX + side, read: savedBoolean }).value ?? true]))
  const chosen = sidesFromOld((side) => on[side])
  saveRow(store, row, chosen)
  return chosen === row.fallback || loadEnveloped(store, row).value === chosen
}
/** @param {Store} store */
const dropOldSides = (store) => OLD_SIDE_KEYS.forEach((key) => store.removeData(key))
/** @param {Store} store */
export function migrateSides (store) {
  if (moveSides(store)) dropOldSides(store)
}

// A new install's look is quiet. A browser holding any earlier key keeps its look: once, the earlier defaults are written for each setting it never saved, and LOOK_KEY marks that done.
export const LOOK_KEY = `${KEY_PREFIX}quietDefaults`
/** @type {Record<string, string | number | boolean>} */
export const EARLIER_LOOK = { sides: 4, size: 100, color: '', bold: true, band: '#e4e1d8' }
const EARLIER_KEYS = [...tableKeys(SETTING_ROWS).flatMap((key) => [key, `${key}_unreadable`]), ...OLD_SIDE_KEYS, PICK_INDEX_KEY, RANGE_INDEX_KEY]
// No saved value, or an unreadable one, whose copy is set aside first (ADR 0008); a value whose copy the browser refused stays.
/**
 * @param {Store} store
 * @param {SettingsRow} row
 */
function neverChosen (store, row) {
  const { value, unreadable, slot } = loadEnveloped(store, row)
  return value === undefined && (unreadable === undefined || slot !== undefined)
}
/** @param {Store} store */
export function upgradeSaved (store) {
  /** @param {string} key */
  const holds = (key) => store.getData(key) != null
  // Asked before `dropOldSides` removes the old side keys.
  const earlier = !holds(LOOK_KEY) && EARLIER_KEYS.some(holds)
  // `moveSides` saves the old side keys' choice itself, as no key when it is the default.
  const hadOldSides = OLD_SIDE_KEYS.some(holds)
  const sidesSaved = moveSides(store)
  if (earlier) {
    const rows = SETTING_ROWS.filter((row) => row.name in EARLIER_LOOK && !(hadOldSides && row.name === 'sides'))
    rows.filter((row) => neverChosen(store, row)).forEach((row) => saveRow(store, row, EARLIER_LOOK[row.name]))
    // A refused write or copy leaves a row unreadable: the mark stays off and the next load retries.
    if (!rows.every((row) => loadEnveloped(store, row).value !== undefined)) return
  }
  saveEnveloped(store, LOOK_KEY, true)
  // Only once the choice and the mark both landed: a refused mark reruns the upgrade, which still needs the old keys.
  if (sidesSaved && loadEnveloped(store, { key: LOOK_KEY, read: Boolean }).value === true) dropOldSides(store)
}

// The same rule for pasted text, whose old keys hold plain values.
/** @param {Record<string, any>} data */
export function upgradedSides (data) {
  if (!OLD_SIDE_KEYS.some((key) => key in data)) return data
  const rest = Object.fromEntries(Object.entries(data).filter(([key]) => !OLD_SIDE_KEYS.includes(key)))
  if (SIDES_KEY in rest) return rest
  // A non-boolean is handed on as the choice, which the reader refuses, so the paste skips and counts it.
  const malformed = OLD_SIDE_KEYS.find((key) => key in data && typeof data[key] !== 'boolean')
  return { ...rest, [SIDES_KEY]: malformed ? data[malformed] ?? null : sidesFromOld((side) => data[KEY_PREFIX + side] !== false) }
}
/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(SETTING_ROWS, store))
