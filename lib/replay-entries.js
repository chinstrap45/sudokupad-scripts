// A replay entry SudokuPad counts as selection, an unpause among them: SudokuPad saves a board whose replay holds one, and it is not a move.
/** @param {string} entry */
export const isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry)

// The wait SudokuPad's timer logs with no move made.
/** @param {string} entry */
export const isWaitEntry = (entry) => /^wt(?![a-z])/.test(entry)

// An unplayed puzzle's replay holds these alone: selections, the Undos and Redos of them, and the wait a Restart with Keep Time logs.
/** @param {string} entry */
export const isNoMove = (entry) => isSelectionEntry(entry) || isWaitEntry(entry) || /^(ud|rd)(?![a-z])/.test(entry)

const kindOf = (/** @type {string} */ entry) => entry.slice(0, 2)

// SudokuPad's undo stack once a replay's actions are played, as `Puzzle.execUndo` and `execRedo` leave it: an Undo takes a whole group and the selections before it, but a deselect on
// top alone. A selection made while Redo has something leaves Redo be, and goes before the next Undo or Redo does anything else.
/**
 * @param {string[]} actions
 * @param {(stack: string[], action: string) => void} [onPlayed] Told the stack as each action leaves it; the array is the one the next action changes.
 * @returns {string[]}
 */
export function undoStackOf (actions, onPlayed) {
  /** @type {string[]} */
  const stack = []
  /** @type {string[]} */
  let redo = []
  let selectionsSinceUndo = 0
  let inGroup = false
  // Playing `gs` starts a group and `ge` ends it.
  const play = (/** @type {string} */ entry) => { if (/^g[se]/.test(entry)) inGroup = kindOf(entry) === 'gs' }
  const stepBack = () => {
    let first = true
    while (stack.length > 0) {
      const entry = /** @type {string} */ (stack.pop())
      // Read backwards, a group starts at its `ge`.
      if (/^g[se]/.test(entry)) inGroup = kindOf(entry) === 'ge'
      if (selectionsSinceUndo === 0) redo.push(entry)
      else if (--selectionsSinceUndo === 0) break
      if (first && kindOf(entry) === 'ds') break
      first = false
      if (!inGroup && !isSelectionEntry(entry)) break
    }
  }
  const stepForward = () => {
    if (redo.length === 0) return
    if (selectionsSinceUndo > 0) stepBack()
    while (redo.length > 0) {
      const entry = /** @type {string} */ (redo.pop())
      play(entry)
      stack.push(entry)
      if (!inGroup && !isSelectionEntry(entry)) return
    }
  }
  for (const action of actions) {
    if (kindOf(action) === 'ud') stepBack()
    else if (kindOf(action) === 'rd') stepForward()
    else {
      play(action)
      if (redo.length > 0 && isSelectionEntry(action)) selectionsSinceUndo++
      else {
        redo = []
        selectionsSinceUndo = 0
      }
      stack.push(action)
    }
    onPlayed?.(stack, action)
  }
  return stack
}
