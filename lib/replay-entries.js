// A replay entry SudokuPad counts as selection, an unpause among them: SudokuPad saves a board whose replay holds one, and it is not a move.
/** @param {string} entry */
export const isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry)

// The wait SudokuPad's timer logs with no move made.
/** @param {string} entry */
export const isWaitEntry = (entry) => /^wt(?![a-z])/.test(entry)

// An unplayed puzzle's replay holds these alone: selections, the Undos and Redos of them, and the wait a Restart with Keep Time logs.
/** @param {string} entry */
export const isNoMove = (entry) => isSelectionEntry(entry) || isWaitEntry(entry) || /^(ud|rd)(?![a-z])/.test(entry)
