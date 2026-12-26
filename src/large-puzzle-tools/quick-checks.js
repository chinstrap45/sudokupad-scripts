// The check SudokuPad makes after every action (`App.check({ checkConflicts: true })`, features `pencilmarks` and `cellconflicts`) and its finished test
// (`Puzzle.isCompleted`) each go over the whole board and, for every cell, work out the cells it sees from scratch (`PuzzleTools.seenCageCells`, one `indexOf` over the
// board and one pass over every cage per cell). That is 40 ms a check on the 4,941-cell Quilt, and 23 ms more for the finished test, which does not use the lists
// (docs/research/large-puzzle-speed.md).
// Here the lists are kept until what they come from changes and SudokuPad's own per-cell checks run over them, so the errors and their order are SudokuPad's. The full
// check a solver asks for (with `cages`, `cells` or `solution`) stays SudokuPad's.

const PER_ACTION = ['pencilmarks', 'cellconflicts']

/**
 * Whether a call of `Checker.check` is the one made after an action: some of its two conflict features and nothing else.
 * @param {unknown} features
 */
export const isPerAction = (features) => Array.isArray(features) && features.length > 0 && features.every((feature) => PER_ACTION.includes(feature))

/**
 * Whether a cell lies in the range SudokuPad's check goes over (`puzzle.getMinMaxRC()`).
 * @param {{ row: number, col: number }} cell
 * @param {number[]} minRC
 * @param {number[]} maxRC
 */
const inPlayRange = ({ row, col }, minRC, maxRC) => row >= minRC[0] && row <= maxRC[0] && col >= minRC[1] && col <= maxRC[1]

/**
 * What the quick checks read, by name at each call.
 * @typedef {object} QuickChecksSource
 * @property {() => any} checker SudokuPad's `Checker`
 * @property {() => ((cell: any, info: any, ignoreFog: boolean) => any[])} seenCageCells `PuzzleTools.seenCageCells`
 * @property {() => any} app SudokuPad's app
 * @property {() => unknown} setting the Conflict Checker setting (`on`, `simple`)
 */

/**
 * The quick versions of the two checks. Each answers `undefined` when the call is not one it covers, and the caller then makes SudokuPad's own.
 * @param {QuickChecksSource} source
 */
export function createQuickChecks (source) {
  /** @type {{ puzzle: any, current: any, mode: unknown, info: any, cells: any[], fog: boolean[], lists: any[][] } | null} */
  let held = null

  // The lists hold until the puzzle, its cells, SudokuPad's puzzle info (the rules the lists are worked out from, which `Checker.clearPuzzleInfo` drops), the setting or the fog changes.
  /**
   * @param {any} puzzle SudokuPad's puzzle
   * @param {any} current the puzzle's data
   * @param {unknown} mode the conflict checker setting
   * @param {any} checker SudokuPad's Checker
   */
  const holds = (puzzle, current, mode, checker) => {
    if (held === null || held.puzzle !== puzzle || held.current !== current || held.mode !== mode) return false
    if (checker.PuzzleInfo_currentPuzzle !== current || checker.PuzzleInfo_currentPuzzleInfo !== held.info) return false
    const { cells } = puzzle
    if (cells.length !== held.cells.length) return false
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== held.cells[i] || Boolean(cells[i].hideclue) !== held.fog[i]) return false
    }
    return true
  }

  // What `Checker.check` does before its loop, then the lists it would work out in it.
  /**
   * @param {any} puzzle SudokuPad's puzzle
   * @param {any} current the puzzle's data
   * @param {unknown} mode the conflict checker setting
   * @param {any} checker SudokuPad's Checker
   */
  const listsFor = (puzzle, current, mode, checker) => {
    if (holds(puzzle, current, mode, checker)) return /** @type {any} */ (held).lists
    const info = checker.getPuzzleInfo()
    if (mode === 'simple') {
      info.cages = checker.GetCellGroups((current.cages || []).filter((/** @type {any} */ { type }) => ['region', 'rowcol'].includes(type)))
      delete info.antiknight
      delete info.antiking
    }
    const seenCageCells = source.seenCageCells()
    const cells = puzzle.cells.slice()
    const lists = cells.map((/** @type {any} */ cell) => seenCageCells(cell, info, true))
    held = { puzzle, current, mode, info, cells, fog: cells.map((/** @type {any} */ cell) => Boolean(cell.hideclue)), lists }
    return lists
  }

  /** @param {any} puzzle */
  const covers = (puzzle) => {
    const app = source.app()
    return puzzle !== undefined && puzzle === app.puzzle && Boolean(puzzle.currentPuzzle) && Array.isArray(puzzle.cells)
  }

  return {
    /**
     * `Checker.check(puzzle, features)` for the checks made after an action.
     * @param {any} puzzle
     * @param {unknown} features
     * @returns {any[] | undefined}
     */
    check (puzzle, features) {
      if (!isPerAction(features) || !covers(puzzle)) return undefined
      const checker = source.checker()
      const wanted = /** @type {string[]} */ (features)
      const lists = listsFor(puzzle, puzzle.currentPuzzle, source.setting(), checker)
      const [minRC, maxRC] = puzzle.getMinMaxRC()
      const marks = wanted.includes('pencilmarks')
      const values = wanted.includes('cellconflicts')
      /** @type {any[]} */
      const errors = []
      const { cells } = puzzle
      for (let i = 0, len = cells.length; i < len; i++) {
        const cell = cells[i]
        if (!inPlayRange(cell, minRC, maxRC)) continue
        if (marks) checker.checkPencilmarks(errors, cell, lists[i])
        if (values) checker.checkCellConflicts(errors, cell, lists[i])
      }
      return errors
    },

    /**
     * `puzzle.isCompleted()` for a puzzle with a solution: the digits against the solution, for the cells SudokuPad's check goes over, with its test of one cell.
     * @param {any} puzzle
     * @returns {boolean | undefined}
     */
    completed (puzzle) {
      if (!covers(puzzle) || !puzzle.hasSolution()) return undefined
      const { solution } = puzzle.currentPuzzle
      // A solution that is empty is no solution to `Checker.check`: nothing is compared.
      if (!solution) return true
      const [minRC, maxRC] = puzzle.getMinMaxRC()
      const { cells } = puzzle
      for (let i = 0, len = cells.length; i < len; i++) {
        const cell = cells[i]
        if (!inPlayRange(cell, minRC, maxRC)) continue
        const expected = solution[i]
        if (expected !== '?' && (cell.getVal() || '.') !== expected) return false
      }
      return true
    }
  }
}

/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>['features'][string]} guarded the guard's `quickChecks` feature
 * @param {any} checker SudokuPad's `Checker`
 * @param {any} puzzle SudokuPad's puzzle, `Framework.app.puzzle`
 * @param {ReturnType<typeof createQuickChecks>} quick
 * @param {() => unknown} isOn read at each call, so the wrappers stay when the switch is off
 */
export function wrapChecks (guarded, checker, puzzle, quick, isOn) {
  guarded.wrap(checker, 'check', (stock, ...args) => {
    const quickErrors = isOn() ? quick.check(args[0], args[1]) : undefined
    return quickErrors === undefined ? stock(...args) : quickErrors
  })
  guarded.wrap(puzzle, 'isCompleted', (stock) => {
    const answer = isOn() ? quick.completed(puzzle) : undefined
    return answer === undefined ? stock() : answer
  })
}
