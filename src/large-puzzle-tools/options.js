import { MINIMAP_CORNERS } from './minimap-geometry.js'
import { savedBoolean, tableDefaults, readTable, copiedTable, pasteReaders, withPasted, saveTable, saveChangedTable } from '../../lib/settings-table.js'

// The settings: Speed fixes, one switch for every speed-up of the script, and the minimap's: its switch, the window corner it sits in and its longer side in px. Each is kept under its own key, which is also its name in Copy settings.
export const SPEED_FIXES = 'speedFixes'
export const SPEED_FIXES_DEFAULT = true
export const MINIMAP = 'minimap'
export const MINIMAP_CORNER = 'minimapCorner'
export const MINIMAP_SIZE = 'minimapSize'
export const MINIMAP_SIZE_RANGE = { min: 120, max: 400, step: 10 }
export const MINIMAP_SIZES = Array.from({ length: (MINIMAP_SIZE_RANGE.max - MINIMAP_SIZE_RANGE.min) / MINIMAP_SIZE_RANGE.step + 1 }, (_, i) => MINIMAP_SIZE_RANGE.min + i * MINIMAP_SIZE_RANGE.step)
export const MINIMAP_DEFAULT = true
export const MINIMAP_CORNER_DEFAULT = 'bottom-left'
export const MINIMAP_SIZE_DEFAULT = 200
/** @param {any} data the saved value, whatever it is */
const savedMinimapSize = (data) => (MINIMAP_SIZES.includes(data) ? data : undefined)
/** @param {any} data the saved value, whatever it is */
const savedMinimapCorner = (data) => (MINIMAP_CORNERS.includes(data) ? data : undefined)
/** The readout beside the size slider. @param {number} value */
export const sizeText = (value) => `${value} px`

export const OPTION_ROWS = [
  { name: SPEED_FIXES, key: 'LargePuzzleTools_speedFixes', fallback: SPEED_FIXES_DEFAULT, read: savedBoolean },
  { name: MINIMAP, key: 'LargePuzzleTools_minimap', fallback: MINIMAP_DEFAULT, read: savedBoolean },
  { name: MINIMAP_CORNER, key: 'LargePuzzleTools_minimapCorner', fallback: MINIMAP_CORNER_DEFAULT, read: savedMinimapCorner },
  { name: MINIMAP_SIZE, key: 'LargePuzzleTools_minimapSize', fallback: MINIMAP_SIZE_DEFAULT, read: savedMinimapSize }
]
export const DEFAULT_OPTIONS = tableDefaults(OPTION_ROWS)

/** @param {Store} store */
export const readOptions = (store) => readTable(OPTION_ROWS, store)

// An option at its default leaves no key, so a default that changes later reaches everyone who never chose another.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} options
 */
export const saveOptions = (store, options) => saveTable(store, OPTION_ROWS, options)

// A Save writes only the options changed in this tab, and those Restore defaults set, so an option another tab saved is left as it is.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} draft
 * @param {Record<string, unknown>} current
 * @param {Set<string>} [restored]
 */
export const saveChangedOptions = (store, draft, current, restored) => saveChangedTable(store, OPTION_ROWS, draft, current, restored)

export const READERS = pasteReaders(OPTION_ROWS)

/** @param {Store} store */
export const copiedSettings = (store) => JSON.stringify(copiedTable(OPTION_ROWS, store))

// What a paste leaves in force: the options now saved, with only the pasted ones changed, so a box ticked in the dialog and not saved is not saved by it.
/**
 * @param {Record<string, unknown>} current
 * @param {Record<string, unknown>} values
 */
export const pastedOptions = (current, values) => withPasted(OPTION_ROWS, current, values)
