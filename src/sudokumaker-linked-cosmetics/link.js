import { groupsFor } from './lines.js'

// The app's element types (`Api.PuzzleElementType`): 1000 custom constraint, 2000 Cosmetic lines.
export const CUSTOM = 1000
export const LINES = 2000
// Kept in both elements' `config.style`, which the app saves and never reads. Setters' puzzles hold this name, so it never changes.
export const KEY = 'linkedCosmetics'

/**
 * @typedef {{ id: number, enabled: boolean, name?: string | null, config: any }} Element
 * @typedef {{ allConstraints: Element[], helpers: { cellIds: { getIdFromCoordsSafe: (cell: { x: number, y: number }) => number | undefined } } }} Puzzle
 * @typedef {{ getPuzzle: () => Puzzle | null, updatePuzzle: (change: (puzzle: Puzzle) => void, name: string) => void, busy: boolean }} SudokuMakerApi
 */

/** @param {Element} custom the id of the groups input, which only a constraint with one has */
export const groupsInputOf = (custom) => custom.config.definition?.input?.find((/** @type {any} */ input) => input.params?.type === 'raw')?.id

/** @param {Element} custom @returns {import('./lines.js').Group[]} */
export const groupsOf = (custom) => custom.config.input?.[groupsInputOf(custom)] ?? []

/** The first lines element in the list that has the constraint's key, so a duplicate of a lines element changes nothing.
 * @param {Element[]} all @param {Element} custom */
export function linesOf (all, custom) {
  const key = custom.config.style?.[KEY]
  return key ? all.find((element) => element.config.type === LINES && element.config.style?.[KEY] === key) : undefined
}

/** @param {Puzzle} puzzle */
export const cellAtOf = (puzzle) => (/** @type {{ x: number, y: number }} */ cell) => puzzle.helpers.cellIds.getIdFromCoordsSafe(cell)

/** @param {import('./lines.js').Group[]} groups */
const plain = (groups) => JSON.stringify(groups.map((g) => [g.value ?? '', [...g.cells]]))

/** The constraints whose groups differ from their lines element's, each with the groups to write.
 * @param {Puzzle} puzzle */
export function pendingWrites (puzzle) {
  return puzzle.allConstraints.flatMap((custom) => {
    const lines = custom.config.type === CUSTOM && groupsInputOf(custom) !== undefined ? linesOf(puzzle.allConstraints, custom) : undefined
    if (!lines) return []
    const old = groupsOf(custom)
    const groups = groupsFor(lines.config.lines, old, cellAtOf(puzzle))
    return plain(groups) === plain(old) ? [] : [{ id: custom.id, groups }]
  })
}

/** Writes what differs, in one update. Nothing is written while the app is busy, or when the groups already match.
 * @param {SudokuMakerApi} api */
export function syncGroups (api) {
  if (api.busy) return
  const puzzle = api.getPuzzle()
  if (!puzzle || pendingWrites(puzzle).length === 0) return
  api.updatePuzzle((draft) => {
    for (const { id, groups } of pendingWrites(draft)) {
      const custom = /** @type {Element} */ (draft.allConstraints.find((element) => element.id === id))
      custom.config.input[groupsInputOf(custom)] = groups
    }
  }, 'Cells from lines')
}

/** Sets the value of one group, in one update, so one undo step.
 * @param {SudokuMakerApi} api @param {number} customId @param {number} index the group's place in the list @param {string} value */
export function setValue (api, customId, index, value) {
  api.updatePuzzle((draft) => {
    const custom = /** @type {Element} */ (draft.allConstraints.find((element) => element.id === customId))
    const group = groupsOf(custom)[index]
    if (group) group.value = value
  }, 'Set the value of a line')
}

/** Links a constraint to a lines element, or unlinks it and keeps its cells when `linesId` is undefined. One update, so one undo step.
 * @param {SudokuMakerApi} api @param {number} customId @param {number | undefined} linesId */
export function setLink (api, customId, linesId) {
  api.updatePuzzle((draft) => {
    const custom = /** @type {Element} */ (draft.allConstraints.find((element) => element.id === customId))
    custom.config.style ??= {}
    if (linesId === undefined) {
      delete custom.config.style[KEY]
      return
    }
    const lines = /** @type {Element} */ (draft.allConstraints.find((element) => element.id === linesId))
    lines.config.style ??= {}
    const key = lines.config.style[KEY] ?? Math.random().toString(36).slice(2, 12)
    lines.config.style[KEY] = key
    custom.config.style[KEY] = key
    custom.config.input ??= {}
    custom.config.input[groupsInputOf(custom)] = groupsFor(lines.config.lines, groupsOf(custom), cellAtOf(draft))
  }, linesId === undefined ? 'Set cells by hand' : 'Link cells to lines')
}
