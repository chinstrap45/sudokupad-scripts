/* global PuzzleLoader */
// Find missing titles: asks SudokuPad for the title and setter of the rows that have none, one request at a time, and saves every answer,
// one with no title too, so a puzzle is never asked about again. It requests nothing on its own.
import { saveRecord } from './backups.js'
/** @import { Row } from './puzzle-list.js' */

/** @param {Row} row */
export const needsTitle = ({ title, shortid, asked }) => !title && Boolean(shortid) && !asked

// Fills in each row that needs a title, in the order given, until `stopped` says the list has gone. A request that fails, or an answer with no
// metadata, leaves its row as it is, to be tried at the next press. An answer SudokuPad's own parser throws on is no such failure: it
// reaches the caller, to turn the feature off.
/** @param {Row[]} rows @param {{ stopped: () => boolean, answered: (row: Row) => void }} list */
export async function lookUpTitles (rows, { stopped, answered }) {
  for (const row of rows) {
    if (stopped()) return
    if (!needsTitle(row)) continue
    let text
    try {
      const response = await window.fetch(`/api/puzzle/${encodeURI(row.shortid)}`)
      if (!response.ok) throw new Error(`SudokuPad answered ${response.status}`)
      text = await response.text()
    } catch (error) {
      console.warn(`puzzle-history: the title of ${row.shortid} could not be looked up:`, error)
      continue
    }
    const { metadata } = await PuzzleLoader.parsePuzzleData(text)
    if (!metadata) {
      console.warn(`puzzle-history: SudokuPad's answer for ${row.shortid} holds no metadata`)
      continue
    }
    const found = { shortid: row.shortid, title: String(metadata.title ?? ''), setter: String(metadata.author ?? '') }
    saveRecord(row.id, { lookup: found })
    Object.assign(row, { title: found.title, setter: found.setter, asked: true })
    answered(row)
  }
}
