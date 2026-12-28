import { MINIMAP_CORNERS } from './minimap-geometry.js'
import { savedBoolean, oneOf, settingsOf } from '../../lib/settings-table.js'

// The settings: Speed fixes, one switch for every speed-up of the script, Two-finger scroll (a wheel or a touchpad moves the zoomed board, off at first), and the minimap's: its switch, the window corner it sits in and its longer side in px. Each is kept under its own key, which is also its name in Copy settings.
export const SPEED_FIXES = 'speedFixes'
export const SPEED_FIXES_DEFAULT = true
export const MINIMAP = 'minimap'
export const MINIMAP_CORNER = 'minimapCorner'
export const MINIMAP_SIZE = 'minimapSize'
export const MINIMAP_SIZE_RANGE = { min: 120, max: 400, step: 10 }
export const MINIMAP_SIZES = Array.from({ length: (MINIMAP_SIZE_RANGE.max - MINIMAP_SIZE_RANGE.min) / MINIMAP_SIZE_RANGE.step + 1 }, (_, i) => MINIMAP_SIZE_RANGE.min + i * MINIMAP_SIZE_RANGE.step)
export const WHEEL_MOVES = 'wheelMoves'
export const WHEEL_MOVES_DEFAULT = false
export const MINIMAP_DEFAULT = true
export const MINIMAP_CORNER_DEFAULT = 'bottom-left'
export const MINIMAP_SIZE_DEFAULT = 200
const savedMinimapSize = oneOf(MINIMAP_SIZES)
const savedMinimapCorner = oneOf(MINIMAP_CORNERS)
/** The readout beside the size slider. @param {number} value */
export const sizeText = (value) => `${value} px`

export const OPTION_ROWS = [
  { name: SPEED_FIXES, key: 'LargePuzzleTools_speedFixes', fallback: SPEED_FIXES_DEFAULT, read: savedBoolean },
  { name: WHEEL_MOVES, key: 'LargePuzzleTools_wheelMoves', fallback: WHEEL_MOVES_DEFAULT, read: savedBoolean },
  { name: MINIMAP, key: 'LargePuzzleTools_minimap', fallback: MINIMAP_DEFAULT, read: savedBoolean },
  { name: MINIMAP_CORNER, key: 'LargePuzzleTools_minimapCorner', fallback: MINIMAP_CORNER_DEFAULT, read: savedMinimapCorner },
  { name: MINIMAP_SIZE, key: 'LargePuzzleTools_minimapSize', fallback: MINIMAP_SIZE_DEFAULT, read: savedMinimapSize }
]
export const optionsTable = settingsOf(OPTION_ROWS)
export const DEFAULT_OPTIONS = optionsTable.defaults
export const { read: readOptions, readers: READERS, copied: copiedSettings, pasted: pastedOptions } = optionsTable
