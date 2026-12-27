// What another page of the same puzzle has played while this one's restore bar is up, read off the `storage` events, which the browser fires only in the
// pages that did not write.
import { savedText } from './backups.js'
import { hasNoMoves, holdsMoves } from './copies.js'

// Text Anywhere saves the notes that go with a progress right after it, in one step. A note finished in a page is saved at once too, and its progress a second
// later: such a write is not taken until the progress it goes with is saved.
const ONE_SAVE_MS = 300

/** @typedef {{ saved: Map<string, string | null>, restored: boolean }} Played a progress and its notes, in the order of the keys, and whether it was played on from the copy: if not, it is a new start after a × */

/**
 * @param {Feature} feature
 * @param {{ keys: string[], copy: string, wasDismissed: () => boolean, signal: AbortSignal }} options the puzzle's saved keys, its progress first; the progress the bar offers; and whether a × has answered the offer
 * @returns {{ played: () => Played | null, last: () => Map<string, string | null> | null }} `last` is what another page saved last, whichever it was; null once that page emptied it
 */
export function watchOtherPages (feature, { keys, copy, wasDismissed, signal }) {
  const [progressName] = keys
  /** @type {Played | null} */
  let played = null
  /** @type {Map<string, string | null> | null} */
  let last = null
  // Whether `last` is of `played`, and not of a page that types under its own bar; when it was saved; and when it was then emptied. A Restart empties it for a
  // second or more, and a page that is left with nothing on its board for the moment until it puts back what was there.
  let isLast = false
  let at = 0
  /** @type {number | null} */
  let emptiedAt = null
  window.addEventListener('storage', feature.bind((/** @type {StorageEvent} */ { key, newValue, timeStamp }) => {
    if (key === null || !keys.includes(key)) return
    if (key !== progressName) {
      last?.set(key, newValue)
      if (played && isLast && timeStamp - at < ONE_SAVE_MS) played.saved.set(key, newValue)
      return
    }
    if (newValue === null || hasNoMoves(newValue)) {
      last = null
      if (isLast) emptiedAt = timeStamp
      isLast = false
      return
    }
    // Notes that did not change are not written again and fire no event, so they are read here.
    last = new Map(keys.map((each) => [each, each === progressName ? newValue : savedText(each)]))
    const fromCopy = holdsMoves(newValue, copy)
    const restarted = emptiedAt !== null && timeStamp - emptiedAt >= ONE_SAVE_MS
    const goesOn = played !== null && (restarted || holdsMoves(newValue, /** @type {string} */ (played.saved.get(progressName))))
    emptiedAt = null
    isLast = fromCopy || goesOn || (!played && wasDismissed())
    if (!isLast) return
    at = timeStamp
    played = { saved: new Map(last), restored: fromCopy || (goesOn && played !== null && played.restored) }
  }), { signal })
  return { played: () => played, last: () => last }
}
