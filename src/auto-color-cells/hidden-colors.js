import { enteredIndices, isPause, profileOfBoard, toPlanCell } from './color-plan.js'
import { groupKeys } from './groups.js'
import { UNKNOWN_COLORS, createColorSpans } from './undo-history.js'

/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */
/** @typedef {import('./types.js').ColorOp} ColorOp */
/** @typedef {import('./types.js').PlanCell} PlanCell */

// While the player has coloring off, the group colors SudokuPad's undo stack still holds are hidden: taken off the cells and left on the stack, so turning coloring off is no undo step and
// empties no Redo. SudokuPad's color and clear actions act on what a cell holds (a clear with no color left to take clears the digit), so its own Undo, Redo and saved states must run on the colors
// the stack holds: they are put back first (`putBack`, `withStackColors`). The player's next move takes them off for good, inside its own undo step (`takeOff`).
/**
 * @param {Session} session
 * @param {App} app
 * @param {{ heldSteps: () => number, runPlan: (makeOps: (plans: PlanCell[]) => ColorOp[]) => unknown }} board `heldSteps`: the entries of the opening coloring held off the undo stack.
 */
export function createHiddenColors (session, app, { heldSteps, runPlan }) {
  const { loadState, restoredAt } = session
  const spans = createColorSpans()
  // Each cell with a hidden color, and every color the undo stack gives it.
  /** @type {Map<SudokuCell, string[]>} */
  const hidden = new Map()
  /** @type {Set<SudokuCell>} */
  const toRender = new Set()

  /**
   * @param {SudokuCell} cell
   * @param {string[]} colors
   */
  const setColors = (cell, colors) => { cell.colours.splice(0, Infinity, ...colors) }

  // The undo stack's length, the same before and after a reload (which makes undo steps of pauses) and before and after the opening coloring goes back on the stack.
  const stackDepth = () => app.puzzle.undoStack.filter((/** @type {unknown} */ entry) => !isPause(String(entry))).length + heldSteps()
  // Without the selections made since an Undo: SudokuPad drops them again at the next Undo or Redo.
  const boardDepth = () => stackDepth() - (app.puzzle.undoSelection || 0)

  // The group colors to hide on each cell of the board as the undo stack has it: none where coloring was off. On a board from before the puzzle was opened, those of the profile its digits hold, and
  // only on cells with a digit or center marks: a color on any other cell can only be the player's own.
  /**
   * @param {PlanCell[]} plans
   * @returns {(index: number) => string[]}
   */
  const keysToHide = (plans) => {
    const colors = spans.at(boardDepth())
    if (colors === null) return () => []
    if (colors !== UNKNOWN_COLORS) return (index) => [...colors, ...restoredAt(index)]
    const { profiles, active } = loadState()
    const found = profileOfBoard(profiles, active, plans)
    if (found < 0) return restoredAt
    const keys = groupKeys(profiles[found].groups)
    const entered = new Set(enteredIndices(plans))
    return (index) => entered.has(index) ? [...keys, ...restoredAt(index)] : []
  }

  const putBack = () => {
    hidden.forEach((colors, cell) => {
      setColors(cell, colors)
      toRender.add(cell)
    })
    hidden.clear()
  }

  return {
    spans,
    stackDepth,
    boardDepth,
    any: () => hidden.size > 0,
    putBack,
    // The colors now on the cells are the ones to go on with.
    forget () {
      hidden.clear()
      toRender.clear()
    },
    // Shows the board as the player's mode has it.
    refresh () {
      putBack()
      if (!session.chosenMode.on) {
        const cells = /** @type {SudokuCell[]} */ ([].concat(app.puzzle.cells).flat(Infinity))
        const toHide = keysToHide(cells.map(toPlanCell))
        cells.forEach((cell, index) => {
          if (cell.colours.length === 0) return
          const keys = toHide(index)
          const shown = cell.colours.filter((/** @type {string} */ key) => !keys.includes(key))
          if (shown.length === cell.colours.length) return
          hidden.set(cell, [...cell.colours])
          setColors(cell, shown)
          toRender.add(cell)
        })
      }
      toRender.forEach((cell) => cell.renderContent())
      toRender.clear()
    },
    /**
     * @template T
     * @param {() => T} fn
     */
    withStackColors (fn) {
      const shown = [...hidden.keys()].map((cell) => ({ cell, colors: [...cell.colours] }))
      hidden.forEach((colors, cell) => setColors(cell, colors))
      try {
        return fn()
      } finally {
        shown.forEach(({ cell, colors }) => setColors(cell, colors))
      }
    },
    // Called inside an undo group.
    takeOff () {
      if (hidden.size === 0) return
      /** @type {Map<string, Set<number>>} */
      const cellsOf = new Map()
      const cells = /** @type {SudokuCell[]} */ ([].concat(app.puzzle.cells).flat(Infinity))
      cells.forEach((cell, index) => {
        hidden.get(cell)?.filter((key) => !cell.colours.includes(key)).forEach((key) => cellsOf.set(key, (cellsOf.get(key) ?? new Set()).add(index)))
      })
      putBack()
      runPlan((plans) => [...cellsOf].map(([key, indices]) => ({ action: 'remove', key, indices: [...indices].filter((i) => plans[i].colours.includes(key)) })).filter(({ indices }) => indices.length > 0))
    }
  }
}
