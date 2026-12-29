import { keyOfDigitMap, sharedKey } from './groups.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').PlanCell} PlanCell */

// A given the fog hides is not a digit the solver can see. The center marks are read as SudokuPad's SolverTool.getCellOptions does: none when the cell hides them, as a given does.
/** @param {SudokuCell} cell */
export function toPlanCell (cell) {
  const given = cell.hideclue === true ? '' : String(cell.given || '')
  return { digit: given || String(cell.value || ''), colours: cell.colours || [], centre: cell.propVisible('centre') ? cell.propGet('centre') : [] }
}

/**
 * @param {Pick<PlanCell, 'digit' | 'centre'>} cell
 * @param {Record<string, string>} keyOfDigit
 */
const groupColor = ({ digit, centre }, keyOfDigit) => digit === '' ? sharedKey(centre, keyOfDigit) : keyOfDigit[digit]

// The color the script shows on each cell, by index. A cell with a visible color of the player's shows the player's alone; transparent ones count as none.
/**
 * @param {PlanCell[]} cells
 * @param {Group[]} groups
 * @param {(key: string) => boolean} isVisible
 * @returns {Array<string | undefined>}
 */
export function shownColors (cells, groups, isVisible) {
  const keyOfDigit = keyOfDigitMap(groups)
  return cells.map((cell) => cell.colours.some(isVisible) ? undefined : groupColor(cell, keyOfDigit))
}

// The index of the profile whose colors the board's digits hold, or -1. A profile counts the cells it gives a color: it fits when most of them hold it, so one color taken off by hand
// does not hide it, and one color put on by hand does not make it. Of profiles that fit equally (two that color a board alike), the active one wins, else the first listed.
/**
 * @param {Array<{ groups: Group[] }>} profiles
 * @param {number} active
 * @param {PlanCell[]} cells
 */
export function profileOfBoard (profiles, active, cells) {
  /** @param {Group[]} groups */
  const margin = (groups) => {
    const keyOfDigit = keyOfDigitMap(groups)
    let total = 0
    for (const cell of cells) {
      const want = groupColor(cell, keyOfDigit)
      if (want !== undefined) total += cell.colours.includes(want) ? 1 : -1
    }
    return total
  }
  let found = -1
  let best = 0
  ;[active, ...profiles.map((_, i) => i).filter((i) => i !== active)].forEach((index) => {
    const score = profiles[index] ? margin(profiles[index].groups) : 0
    if (score > best) { best = score; found = index }
  })
  return found
}

// SudokuPad's actions that take the colors an earlier version of the script put on the cells off a board it colored; none when no profile fits the board.
// A cell is cleared and its other color put back, and not toggled: with Multi-color off a toggle first clears a cell that holds two (SudokuPad's Cell.toggleColour), and an Undo or a reload plays the actions again under whatever the setting is by then.
/**
 * @param {Array<{ groups: Group[] }>} profiles
 * @param {number} active
 * @param {PlanCell[]} cells
 * @returns {Array<{ type: string, arg: string, indices: number[] }>}
 */
export function oldColorSteps (profiles, active, cells) {
  const found = profileOfBoard(profiles, active, cells)
  if (found < 0) return []
  const keyOfDigit = keyOfDigitMap(profiles[found].groups)
  const cleared = cells.flatMap((cell, index) => {
    const key = groupColor(cell, keyOfDigit)
    return key !== undefined && cell.colours.includes(key) ? [{ index, others: cell.colours.filter((other) => other !== key) }] : []
  })
  /** @type {Map<string, number[]>} */
  const putBack = new Map()
  cleared.forEach(({ index, others }) => others.forEach((key) => putBack.set(key, [...(putBack.get(key) || []), index])))
  return [
    { type: 'clear', arg: 'colour', indices: cleared.map(({ index }) => index) },
    ...[...putBack].map(([key, indices]) => ({ type: 'colour', arg: key, indices }))
  ]
}
