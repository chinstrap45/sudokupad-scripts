/* global Framework, PuzzleLoader */
// Asks SudokuPad one request at a time and saves every answer, one with no title too, so a puzzle is never asked about again. It requests nothing on its own.
import { saveRecord } from './backups.js'
/** @import { Row } from './puzzle-list.js' */

/** @param {Row} row */
export const needsTitle = ({ title, shortid, asked, failed }) => !title && Boolean(shortid) && !asked && !failed

// Fills in each row that needs a title, in the order given, until `stopped` says the list has gone. An answer for a row `held` says the list no longer holds (a puzzle removed while the request ran) is dropped, so a removal's Undo finds no record in its way. The puzzle is fetched and read as SudokuPad itself does: `PuzzleLoader.fetchPuzzle`, which tries the app's own address and then the two older ones, and `extractPuzzleMeta`, which reads the title and setter from the cages and `metadata`.
// A request that fails at every address, or an answer that holds no puzzle, marks its row `failed` for this list only: later presses skip it, and it is tried again when the list is opened anew.
// An answer SudokuPad's own reader throws on is no failure: it reaches the caller, to turn the feature off.
/** @param {Row[]} rows @param {{ stopped: () => boolean, held: (row: Row) => boolean, answered: (row: Row) => void }} list */
export async function lookUpTitles (rows, { stopped, held, answered }) {
  for (const row of rows) {
    if (stopped()) return
    if (!needsTitle(row)) continue
    let text
    try {
      text = await PuzzleLoader.fetchPuzzle(row.shortid)
    } catch (error) {
      console.warn(`puzzle-history: the title of ${row.shortid} could not be looked up:`, error)
    }
    const puzzle = text === undefined ? undefined : await PuzzleLoader.parsePuzzleData(text)
    if (!held(row)) continue
    // SudokuPad's reader answers with the text it was given when it cannot read it.
    if (typeof puzzle !== 'object' || puzzle === null) {
      Object.assign(row, { failed: true })
      answered(row)
      continue
    }
    const metadata = Framework.app.extractPuzzleMeta(puzzle)
    const found = { shortid: row.shortid, title: String(metadata.title ?? ''), setter: String(metadata.author ?? '') }
    saveRecord(row.id, { lookup: found })
    Object.assign(row, { title: found.title, setter: found.setter, asked: true })
    answered(row)
  }
}
