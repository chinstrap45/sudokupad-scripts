import { savedHex } from '../../lib/color-math.js'
import { isPlainObject } from '../../lib/basics.js'
import { loadIndexed, saveIndexed, forgetIndexed } from '../../lib/puzzle-index.js'
import { savedBoolean, tableKeys, tableDefaults, readTable, copiedTable, pasteReaders, saveRow, saveTable } from '../../lib/settings-table.js'
import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { SIDES } from './labels.js'
/** @typedef {import('./labels.js').Cell} Cell */
/** @typedef {import('./labels.js').LabelledRange} LabelledRange */

const KEY_PREFIX = 'AdjustableGridLabels_'
// The pick and the labelled range, each per puzzle. A pick is the picked cell's own row and column in the grid, not a shift from SudokuPad's rule, so it stays right whatever the rule says; a range is
// its two corner cells' rows and columns. A puzzle with none has no saved row. Each index keeps the newest 50 puzzles' rows (lib/puzzle-index.js).
export const PICK_PREFIX = `${KEY_PREFIX}pick_`
export const PICK_INDEX_KEY = `${KEY_PREFIX}pickIndex`
export const RANGE_PREFIX = `${KEY_PREFIX}range_`
export const RANGE_INDEX_KEY = `${KEY_PREFIX}rangeIndex`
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

// The font size is a percent of Penpa's coordinate size: 19px on its default 38px cell (penpa-edit docs/ui/desk.css, `.ui-grid-coordinate`), half a cell,
// which is 32 units on SudokuPad's cell of 64 and so `2rem`, the board SVG's user unit being its CSS pixel.
export const PENPA_LABEL_REM = 2
export const SIZE_RANGE = { min: 20, max: 120, step: 5 }
export const DEFAULT_SIZE = 60
// The slider once ran 50 to 200 by 10, so only a multiple of 10 up to 200 was ever saved above the new maximum; such a size loads as the maximum.
// Any other value above it is no size this script saved, and is set aside as unreadable like every other bad value (ADR 0008).
const OLD_MAX_SIZE = 200
const savedOldSize = (data) => Number.isInteger(data) && data > SIZE_RANGE.max && data <= OLD_MAX_SIZE && data % 10 === 0
const savedInRange = (data) => Number.isInteger(data) && data >= SIZE_RANGE.min && data <= SIZE_RANGE.max && (data - SIZE_RANGE.min) % SIZE_RANGE.step === 0
const savedSize = (data) => (savedOldSize(data) ? SIZE_RANGE.max : savedInRange(data) ? data : undefined)
// The empty string is a color not chosen, which follows the page that Dark Page changes: for the numbers the page's text color, for the highlight its band's tint,
// which is the highlight's default and so saved as no key.
const savedColor = (data) => (data === '' ? '' : savedHex(data))
// The numbers' default (#1519) is a third thing a color can be, gray on a light page and white on Dark Page's frame; the empty string is the page's text color,
// the default before it, which an install from then keeps.
export const QUIET_COLOR = 'quiet'
export const QUIET_GRAY = '#8a8a8a'
/** @param {unknown} data */
const savedLabelColor = (data) => (data === QUIET_COLOR ? QUIET_COLOR : savedColor(data))
// The hex a color setting names, or undefined for one that names none: the default, or the page's text color.
export const chosenHex = (color) => savedHex(color)
const ENVELOPE = { load: loadEnveloped, save: saveEnveloped }
export const SIDE_CHOICES = [2, 4]
const savedSides = (data) => (SIDE_CHOICES.includes(data) ? data : undefined)
/** @param {number} count */
export const sidesOn = (count) => ({ top: true, left: true, bottom: count === 4, right: count === 4 })
const SIDES_KEY = `${KEY_PREFIX}sides`
export const FRAME_CHOICES = ['dark', 'light']
const savedFrame = (data) => (FRAME_CHOICES.includes(data) ? data : undefined)
// A light band's default is the page's own white, so there is no band to see (#1519).
const BAND_BLENDED = '#ffffff'
export const SETTING_ROWS = [
  { name: 'show', key: `${KEY_PREFIX}show`, read: savedBoolean, fallback: true },
  { name: 'sides', key: SIDES_KEY, read: savedSides, fallback: 2 },
  { name: 'size', key: `${KEY_PREFIX}fontSize`, read: savedSize, fallback: DEFAULT_SIZE },
  { name: 'color', key: `${KEY_PREFIX}color`, read: savedLabelColor, fallback: QUIET_COLOR },
  { name: 'bold', key: `${KEY_PREFIX}bold`, read: savedBoolean, fallback: false },
  // The selection highlight's key is the one Highlight on hover saved under, so a solver's saved choice carries over.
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
export const READERS = pasteReaders(SETTING_ROWS)

// Before the choice, each side had a key of its own. A copy that holds any of them is read once: all four on (a side missing is on), or none, is 4 sides, and
// anything else is 2. The old keys go, and a choice already there stands.
const OLD_SIDE_KEYS = SIDES.map((side) => KEY_PREFIX + side)
const sidesFromOld = (isOn) => (SIDES.every(isOn) ? 4 : 2)
// Saves the old keys' choice as `SIDES_KEY`; true when the choice is saved (a choice already there, or one that reads back), so the old keys are safe to remove; false when there were no old keys or the write was refused. A write the browser
// refused leaves them, and the next load reads the choice again.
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
const dropOldSides = (store) => OLD_SIDE_KEYS.forEach((key) => store.removeData(key))
/** @param {Store} store */
export function migrateSides (store) {
  if (moveSides(store)) dropOldSides(store)
}

// A new install's look is quiet (#1519), and an install from before it keeps the one it had: on the first run of that version, a browser that holds any
// earlier key of the script has the earlier defaults (Penpa's look, on all four sides) written for each of them it never saved. The mark says the run is done.
export const LOOK_KEY = `${KEY_PREFIX}quietDefaults`
export const EARLIER_LOOK = { sides: 4, size: 100, color: '', bold: true, band: '#e4e1d8' }
const EARLIER_KEYS = [...tableKeys(SETTING_ROWS).flatMap((key) => [key, `${key}_unreadable`]), ...OLD_SIDE_KEYS, PICK_INDEX_KEY, RANGE_INDEX_KEY]
// A row with no saved value, or one that cannot be read, which the earlier version showed as its own default: its copy is set aside first (ADR 0008), and a
// value whose copy the browser refused stays where it is.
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
  const holds = (key) => store.getData(key) != null
  // Asked before `dropOldSides`, which removes the old side keys; once the mark is there, nothing is an earlier install.
  const earlier = !holds(LOOK_KEY) && EARLIER_KEYS.some(holds)
  // `moveSides` saves the old side keys' choice itself, as no key when it is the default.
  const hadOldSides = OLD_SIDE_KEYS.some(holds)
  const sidesSaved = moveSides(store)
  if (earlier) {
    const rows = SETTING_ROWS.filter((row) => row.name in EARLIER_LOOK && !(hadOldSides && row.name === 'sides'))
    rows.filter((row) => neverChosen(store, row)).forEach((row) => saveRow(store, row, EARLIER_LOOK[row.name]))
    // A write or a copy the browser refused leaves a row with nothing to read, and the mark off, so the next load tries it again.
    if (!rows.every((row) => loadEnveloped(store, row).value !== undefined)) return
  }
  saveEnveloped(store, LOOK_KEY, true)
  // The old keys go once the choice and the mark both landed: a refused mark runs the upgrade again, which still needs them.
  if (sidesSaved && loadEnveloped(store, { key: LOOK_KEY, read: Boolean }).value === true) dropOldSides(store)
}

// The same rule for pasted text, whose old keys hold plain values.
/** @param {Record<string, any>} data */
export function upgradedSides (data) {
  if (!OLD_SIDE_KEYS.some((key) => key in data)) return data
  const rest = Object.fromEntries(Object.entries(data).filter(([key]) => !OLD_SIDE_KEYS.includes(key)))
  if (SIDES_KEY in rest) return rest
  // A value that is neither true nor false is handed on as the choice, which the reader refuses, so the paste skips and counts it.
  const malformed = OLD_SIDE_KEYS.find((key) => key in data && typeof data[key] !== 'boolean')
  return { ...rest, [SIDES_KEY]: malformed ? data[malformed] ?? null : sidesFromOld((side) => data[KEY_PREFIX + side] !== false) }
}
/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(SETTING_ROWS, store))
