import { keyOfDigitMap, sharedKey } from './groups.js'

/** @typedef {import('./types.js').Group} Group */

// The group color of a cell, or undefined: none where the player put a color of their own, and none for a given the fog hides.
/**
 * @param {SudokuCell} cell
 * @param {Record<string, string>} keyOfDigit
 */
export function autoKey (cell, keyOfDigit) {
  if ((cell.colours || []).length > 0) return undefined
  const placed = (cell.hideclue === true ? '' : String(cell.given || '')) || String(cell.value || '')
  // Read as SudokuPad's SolverTool.getCellOptions does: no centre marks when the cell hides them, as a given does.
  return placed === '' ? sharedKey(cell.propVisible('centre') ? cell.propGet('centre') : [], keyOfDigit) : keyOfDigit[placed]
}

export { keyOfDigitMap }
