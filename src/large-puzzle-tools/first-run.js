// SudokuPad's own name for Test Large Puzzle UI, the setting and the feature it turns on.
export const LARGE_PUZZLE = 'largepuzzle'

// Whether Test Large Puzzle UI was turned on once already. Apart from any setting: the script has none, so Copy settings leaves it out and Restore defaults keeps it,
// and once it is saved the script never turns the setting on again, so a solver who turns it off keeps it off.
export const TURNED_ON_KEY = 'LargePuzzleTools_turnedOn'

/**
 * Whether this run turns Test Large Puzzle UI on: only when no run has.
 * @param {unknown} marker the saved marker
 */
export const turnsOnNow = (marker) => marker === null || marker === undefined

/** What the welcome bar says of SudokuPad's setting while it is on. */
export const WELCOME_LINE = 'SudokuPad\'s Test Large Puzzle UI setting is now on, for its minimap.'

/**
 * What the dialog says of SudokuPad's setting.
 * @param {boolean} on
 */
export const largePuzzleNote = (on) => (on
  ? 'SudokuPad\'s Test Large Puzzle UI is on.'
  : 'SudokuPad\'s Test Large Puzzle UI is off, so the board is not kept in place and no map shows. Turn it on in SudokuPad\'s settings.')
