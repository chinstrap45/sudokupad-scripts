import { allCells, enteredIndices, isPause, profileOfBoard, toPlanCell } from './color-plan.js'
import { groupKeys } from './groups.js'
import { savedColors } from './saved-colors.js'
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
  // Which colors the undo stack holds at each of its lengths.
  const spans = createColorSpans()
  const record = savedColors(session.savedData, app)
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
  // Without the selections made since an Undo: SudokuPad drops them again at the next Undo or Redo. It sets the count first as it clears the board for a puzzle, so none is 0 before that.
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

  // The colors SudokuPad gives the board now, on a step with moves to redo or on the last one.
  /** @param {string[]} colors */
  const nameBoard = (colors) => (app.puzzle.redoStack.length > 0 ? spans.setBelowRedo : spans.set)(boardDepth(), colors)
  const activeKeys = () => groupKeys(session.loadGroups())

  // The colors now on the cells are the ones to go on with.
  const forget = () => {
    hidden.clear()
    toRender.clear()
  }

  // Shows the board as the player's mode has it.
  const refresh = () => {
    putBack()
    if (!session.chosenMode.on) {
      const cells = allCells(app)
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
  }

  return {
    // A puzzle opened: whose colors its saved board and its undo steps hold is not known, but on a puzzle not played yet, and on one last saved with coloring off here.
    /** @param {{ unplayed: boolean }} puzzle */
    openPuzzle ({ unplayed }) {
      record.open()
      const saved = session.chosenMode.on ? null : record.read()
      if (unplayed) spans.open(null)
      else if (saved?.depth === stackDepth()) spans.load(saved.spans)
      else spans.open(UNKNOWN_COLORS)
      if (session.chosenMode.on) record.forget()
    },
    // The whole undo stack is the opening coloring's.
    openColored: () => spans.open(activeKeys()),
    // Whose color is whose, saved beside SudokuPad's own save of the progress: kept only while coloring is off, when the saved board still holds the hidden colors.
    save: () => session.chosenMode.on ? record.forget() : record.write({ depth: stackDepth(), spans: spans.all() }),
    // Runs a step that colors the board, and notes from which length of the undo stack its colors are on it.
    /** @param {() => void} step */
    noting (step) {
      const before = stackDepth()
      step()
      if (stackDepth() > before) spans.set(before + 1, activeKeys())
      else nameBoard(activeKeys())
    },
    // Coloring is off from here. `unplayed`: nothing on the undo stack holds a coloring any more.
    /** @param {{ unplayed: boolean }} puzzle */
    turnOff ({ unplayed }) {
      nameBoard(activeKeys())
      refresh()
      if (unplayed) {
        forget()
        spans.open(null)
        return
      }
      record.write({ depth: stackDepth(), spans: spans.all() })
    },
    boardHoldsColors: () => spans.at(boardDepth()) !== null,
    // Runs a move that takes the hidden colors off, so from its undo step on the stack holds none.
    /**
     * @template T
     * @param {() => T} move
     */
    withoutColorsFrom (move) {
      const before = stackDepth()
      const result = move()
      if (stackDepth() > before) spans.set(before + 1, null)
      return result
    },
    // Runs an action, which can empty SudokuPad's redo stack: the steps that could have been redone go with it.
    /**
     * @template T
     * @param {() => T} action
     */
    forgettingRedo (action) {
      const hadRedo = app.puzzle.redoStack.length > 0
      const depth = hadRedo ? boardDepth() : 0
      const result = action()
      if (hadRedo && app.puzzle.redoStack.length === 0) {
        session.modeHistory.forgetRedo()
        spans.forgetAbove(depth)
      }
      return result
    },
    /** @param {boolean} sameBoard */
    restart: (sameBoard) => spans.restart(sameBoard, session.mode.on ? activeKeys() : null),
    // The board from before a Restart is in place, with the moves undone since the Restart behind its stack to redo.
    loadedBeforeRestart () {
      spans.restoreBeforeRestart()
      spans.set(stackDepth() + 1, UNKNOWN_COLORS)
      refresh()
    },
    any: () => hidden.size > 0,
    putBack,
    forget,
    refresh,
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
      allCells(app).forEach((cell, index) => {
        hidden.get(cell)?.filter((key) => !cell.colours.includes(key)).forEach((key) => cellsOf.set(key, (cellsOf.get(key) ?? new Set()).add(index)))
      })
      putBack()
      runPlan((plans) => [...cellsOf].map(([key, indices]) => ({ action: 'remove', key, indices: [...indices].filter((i) => plans[i].colours.includes(key)) })).filter(({ indices }) => indices.length > 0))
    }
  }
}
