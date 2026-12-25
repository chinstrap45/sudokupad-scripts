// A replay entry SudokuPad counts as selection, an unpause among them: SudokuPad saves a board whose replay holds one, and it is not a move. A bare
// `ds` has no colon, so no `^(up|wt):` pattern sees it.
/** @param {string} entry */
export const isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry)
