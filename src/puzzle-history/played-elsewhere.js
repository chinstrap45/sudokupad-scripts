// What another page of the same puzzle has played while this one's restore bar is up, read off the `storage` events, which the browser fires only in the
// pages that did not write.
import { savedText } from './backups.js'
import { hasNoMoves, holdsMoves } from './copies.js'
/** @import { Saved } from './copies.js' */

// Text Anywhere saves the notes that go with a progress right after it, in one step. A note finished in a page is saved at once too, and its progress a second
// later: such a write is not taken until the progress it goes with is saved.
const ONE_SAVE_MS = 300

/** @typedef {Saved & { restored: boolean }} Played `restored` when it was played on from the copy; if not, it is a new start after a × */

/**
 * @param {Feature} feature
 * @param {{ progressName: string, noteNames: string[], copy: string, answer: () => 'none' | 'restored' | 'dismissed', signal: AbortSignal }} options the puzzle's saved keys, the progress the bar offers, and how the offer has been answered
 * @returns {{ played: () => Played | null, last: () => Saved | null }} `last` is what another page saved last, whichever it was; null once that page emptied it
 */
export function watchOtherPages (feature, { progressName, noteNames, copy, answer, signal }) {
  /** @type {Played | null} */
  let played = null
  /** @type {Saved | null} */
  let last = null
  let lastIsPlayed = false
  let playedAt = 0
  // A Restart empties the save for a second or more; a page left with nothing on its board, for the moment until it puts back what was there.
  /** @type {number | null} */
  let playedEmptiedAt = null
  /** @param {string} progress @param {number} time @returns {Pick<Played, 'restored'> | null} null for digits typed under a bar */
  const lineOf = (progress, time) => {
    // Where the replays cannot be compared, the answer to the offer is all there is to go by.
    if (holdsMoves(progress, copy) ?? answer() === 'restored') return { restored: true }
    if (!played) return answer() === 'dismissed' ? { restored: false } : null
    const restarted = playedEmptiedAt !== null && time - playedEmptiedAt >= ONE_SAVE_MS
    return restarted || holdsMoves(progress, played.progress) ? played : null
  }
  window.addEventListener('storage', feature.bind((/** @type {StorageEvent} */ { key, newValue, timeStamp }) => {
    if (key !== null && noteNames.includes(key)) {
      last?.notes.set(key, newValue)
      if (lastIsPlayed && timeStamp - playedAt < ONE_SAVE_MS) played?.notes.set(key, newValue)
      return
    }
    if (key !== progressName) return
    if (newValue === null || hasNoMoves(newValue)) {
      if (lastIsPlayed) playedEmptiedAt = timeStamp
      last = null
      lastIsPlayed = false
      return
    }
    // Notes that did not change are not written again and fire no event, so they are read here.
    const notes = noteNames.map((each) => /** @type {[string, string | null]} */ ([each, savedText(each)]))
    last = { progress: newValue, notes: new Map(notes) }
    const line = lineOf(newValue, timeStamp)
    playedEmptiedAt = null
    lastIsPlayed = line !== null
    if (!line) return
    playedAt = timeStamp
    played = { progress: newValue, notes: new Map(notes), restored: line.restored }
  }), { signal })
  return { played: () => played, last: () => last }
}
