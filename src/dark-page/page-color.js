import { savedHex } from '../../lib/color-math.js'
import { readTable, pasteReaders, copiedTable } from '../../lib/settings-table.js'

export const DATA_KEY = 'DarkPage_color'
export const DEFAULT_COLOR = '#000000'
// Black and five dark colors of distinct hue, each dark enough that the page takes light text.
export const PAGE_SWATCHES = [
  { name: 'Black', color: DEFAULT_COLOR },
  { name: 'Navy', color: '#14264d' },
  { name: 'Green', color: '#0f3a1f' },
  { name: 'Plum', color: '#471a52' },
  { name: 'Brown', color: '#4a2c14' },
  { name: 'Slate', color: '#38424f' }
]
/**
 * The index in PAGE_SWATCHES of the swatch a color is, or -1 for a color that is none (the Custom button is marked).
 * @param {string} color
 */
export const swatchIndexOf = (color) => PAGE_SWATCHES.findIndex((swatch) => swatch.color === color.toLowerCase())

export const SETTING_ROWS = [{ name: 'color', key: DATA_KEY, fallback: DEFAULT_COLOR, read: (/** @type {any} */ data) => savedHex(data) }]

// Throws when storage cannot be read.
/** @param {Store} store */
export const readPageColor = (store) => readTable(SETTING_ROWS, store).color

// Framework keeps its saved data in localStorage under `<Framework.LocalDataPrefix>_<name>` (`makeDataKey`), a color as
// the plain string: the live checks in the `at document-start` block of `live/dark-page/dark-page.live.mjs` fail if SudokuPad changes either.
export const LOCAL_DATA_KEY = `svencodes_${DATA_KEY}`
// Read straight from storage, for when Framework does not exist yet. Throws when storage is blocked.
/** @param {Pick<Storage, 'getItem'>} storage */
export const earlyColor = (storage) => savedHex(storage.getItem(LOCAL_DATA_KEY)) ?? null

export const READERS = pasteReaders(SETTING_ROWS)

// The color in force, the default included, so a paste can put a page back to the default.
/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(SETTING_ROWS, store))
