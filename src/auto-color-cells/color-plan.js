import { groupKeys, keyOfDigitMap, sharedKey } from './groups.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').PlanCell} PlanCell */
/** @typedef {import('./types.js').ColorOp} ColorOp */
/** @typedef {import('./types.js').SudokuCell} SudokuCell */

/** @param {Pick<PlanCell, 'given' | 'value'>} cell */
const placedDigit = (cell) => cell.given || cell.value

/**
 * @param {PlanCell} cell
 * @param {Record<string, string>} keyOfDigit
 */
function pureKey (cell, keyOfDigit) {
  const placed = placedDigit(cell)
  return placed === '' ? sharedKey(cell.centre, keyOfDigit) : keyOfDigit[placed]
}

/** @param {unknown[]} cells */
const everyIndex = (cells) => cells.map((_, i) => i)

// An empty cell with no centre marks is left alone, so a group color painted by hand stays; a fogged given is not: a color put on it before the fog was honored comes off.
/** @param {PlanCell[]} cells */
export const enteredIndices = (cells) => cells.flatMap((cell, index) => (!cell.fogged && placedDigit(cell) === '' && cell.centre.length === 0 ? [] : [index]))

// SudokuPad's action names: `value` (digit), `candidates` (centre mark), `pencilmarks` (corner mark).
/** @param {any} action */
export function isEntryAction (action) {
  if (!action) return false
  if (action.type === 'value' || action.type === 'candidates') return true
  return action.type === 'clear' && action.arg !== 'colour' && action.arg !== 'pen'
}

/** @param {PlanCell} cell */
export const entrySignature = (cell) => JSON.stringify([cell.value, [...cell.centre].sort()])

/**
 * @param {unknown[]} before
 * @param {unknown[]} after
 */
export const changedIndices = (before, after) => before.flatMap((sig, i) => (sig === after[i] ? [] : [i]))

// A replay entry SudokuPad counts as selection, an unpause among them: not a move.
/** @param {string} entry */
export const isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry)

// An unplayed puzzle's replay holds these alone: selections, the Undos and Redos of them, and the wait a Restart with Keep Time logs.
/** @param {string} entry */
export const isNoMove = (entry) => isSelectionEntry(entry) || /^(ud|rd|wt)(?![a-z])/.test(entry)

/** @param {string} entry */
const isUndoOrRedoEntry = (entry) => /^(ud|rd)(?![a-z])/.test(entry)
/** @param {string} entry */
const isPause = (entry) => /^(up|wt)(?![a-z])/.test(entry)
/** @param {string} entry */
const elapsedOf = (entry) => Number(entry.split('/')[1])

// The replay (entries of `act/elapsed`) once an unplayed puzzle's `coloring` goes back under the first move. Behind it an Undo of a selection would take the coloring too, so with one in `replay` only the selections that stand, on `undoStack`, are kept.
// The coloring's first entry takes the time the others took, so the timer reads the same: a wait entry would, but a reload makes an undo step of it.
/**
 * @param {string[]} coloring
 * @param {string[]} replay
 * @param {string[]} undoStack
 * @returns {string[]}
 */
export function replayFromOpening (coloring, replay, undoStack) {
  if (coloring.length === 0 || !replay.some(isUndoOrRedoEntry)) return [...coloring, ...replay]
  const [first, ...rest] = coloring
  const time = [first, ...replay.filter((entry) => !isPause(entry))].reduce((sum, entry) => sum + elapsedOf(entry), 0)
  const standing = undoStack.map(String).filter((act) => !isPause(act)).map((act) => `${act}/0`)
  return [`${first.split('/')[0]}/${time}`, ...rest, ...replay.filter(isPause), ...standing]
}

// `managedKeys` is wider than the groups' keys when a Save drops an old group whose color must come off too, and `alsoAt` names more colors to manage on one cell.
/**
 * @param {PlanCell[]} cells
 * @param {Group[]} groups
 * @param {number[]} indices
 * @param {string[]} [managedKeys]
 * @param {(index: number) => string[]} [alsoAt]
 */
export function planCellColors (cells, groups, indices, managedKeys = groupKeys(groups), alsoAt = () => []) {
  const keyOfDigit = keyOfDigitMap(groups)
  const removals = new Map()
  const additions = new Map()
  /**
   * @param {Map<string, number[]>} map
   * @param {string} key
   * @param {number} index
   */
  const push = (map, key, index) => map.set(key, [...(map.get(key) || []), index])
  indices.forEach((index) => {
    const cell = cells[index]
    const want = pureKey(cell, keyOfDigit)
    const held = cell.colours
    new Set([...managedKeys, ...alsoAt(index)].filter((key) => key !== want && held.includes(key))).forEach((key) => push(removals, key, index))
    if (want !== undefined && !held.includes(want)) push(additions, want, index)
  })
  return [
    ...[...removals].map(([key, list]) => ({ action: 'remove', key, indices: list })),
    ...[...additions].map(([key, list]) => ({ action: 'add', key, indices: list }))
  ]
}

/**
 * @param {PlanCell[]} cells
 * @param {string[]} keys
 * @param {(index: number) => string[]} [alsoAt]
 */
export const planClear = (cells, keys, alsoAt) => planCellColors(cells, [], everyIndex(cells), keys, alsoAt)

// With Multi-color off a color toggle first clears a cell that holds another color (SudokuPad's Cell.toggleColour), so a cell losing a color is cleared and has its kept colors put back: the same actions leave the same cell under either setting, so undo and redo do too. Removals come first, as planned.
/**
 * @param {Array<Pick<PlanCell, 'colours'>>} cells
 * @param {ColorOp[]} ops
 * @returns {Array<{ type: string, arg: string, indices: number[] }>}
 */
export function colorSteps (cells, ops) {
  const removed = new Map()
  ops.filter((op) => op.action === 'remove').forEach(({ key, indices }) => indices.forEach((i) => removed.set(i, [...(removed.get(i) || []), key])))
  const cleared = [...removed.keys()]
  const putBack = new Map()
  cleared.forEach((i) => cells[i].colours.filter((key) => !removed.get(i).includes(key)).forEach((key) => putBack.set(key, [...(putBack.get(key) || []), i])))
  return [
    ...(cleared.length > 0 ? [{ type: 'clear', arg: 'colour', indices: cleared }] : []),
    ...[...putBack].map(([key, indices]) => ({ type: 'colour', arg: key, indices })),
    ...ops.filter((op) => op.action === 'add').map(({ key, indices }) => ({ type: 'colour', arg: key, indices }))
  ]
}

// Read as SudokuPad's SolverTool.getCellOptions does: none when the cell hides them, as a given does.
/** @param {SudokuCell} cell */
export function readCentreMarks (cell) {
  return cell.propVisible('centre') ? cell.propGet('centre') : []
}

/** @param {SudokuCell} cell */
export const isFogged = (cell) => cell.hideclue === true

// A given the fog hides is not a digit the solver can see, so it takes no color.
/** @param {SudokuCell} cell */
export function toPlanCell (cell) {
  const fogged = isFogged(cell)
  return { fogged, given: fogged ? '' : String(cell.given || ''), value: String(cell.value || ''), colours: cell.colours || [], centre: readCentreMarks(cell) }
}

/**
 * @param {PlanCell[]} cells
 * @param {Group[]} oldGroups
 * @param {Group[]} newGroups
 * @param {(index: number) => string[]} [alsoAt]
 */
export function planSwitch (cells, oldGroups, newGroups, alsoAt) {
  return planCellColors(cells, newGroups, everyIndex(cells), [...new Set([...groupKeys(oldGroups), ...groupKeys(newGroups)])], alsoAt)
}

// The index of the profile whose colors the board's digits hold, or -1. A profile counts the cells it gives a color: it fits when most of them hold it, so one color taken off by hand
// does not hide it, and one color put on by hand does not make it. Of profiles that fit equally (two that color a board alike), the active one wins, else the first listed.
/**
 * @param {Array<{ groups: Group[] }>} profiles
 * @param {number} active
 * @param {PlanCell[]} cells
 */
export function profileOfBoard (profiles, active, cells) {
  const entered = enteredIndices(cells)
  /** @param {Group[]} groups */
  const margin = (groups) => {
    const keyOfDigit = keyOfDigitMap(groups)
    let margin = 0
    for (const index of entered) {
      const want = pureKey(cells[index], keyOfDigit)
      if (want !== undefined) margin += cells[index].colours.includes(want) ? 1 : -1
    }
    return margin
  }
  let found = -1
  let best = 0
  ;[active, ...profiles.map((_, i) => i).filter((i) => i !== active)].forEach((index) => {
    const score = profiles[index] ? margin(profiles[index].groups) : 0
    if (score > best) { best = score; found = index }
  })
  return found
}
