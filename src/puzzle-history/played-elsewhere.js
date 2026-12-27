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
 * @returns {() => Played | null}
 */
export function watchOtherPages (feature, { keys, copy, wasDismissed, signal }) {
  const [progressName] = keys
  /** @type {Played | null} */
  let played = null
  // Whether the last save heard was of `played`, and not of a page that types under its own bar; when it was; and whether it was then emptied, by a Restart.
  let isLast = false
  let at = 0
  let emptied = false
  window.addEventListener('storage', feature.bind((/** @type {StorageEvent} */ { key, newValue, timeStamp }) => {
    if (key === null || !keys.includes(key)) return
    if (key !== progressName) {
      if (played && isLast && timeStamp - at < ONE_SAVE_MS) played.saved.set(key, newValue)
      return
    }
    if (newValue === null || hasNoMoves(newValue)) {
      emptied ||= isLast
      isLast = false
      return
    }
    const fromCopy = holdsMoves(newValue, copy)
    const goesOn = played !== null && (emptied || holdsMoves(newValue, /** @type {string} */ (played.saved.get(progressName))))
    emptied = false
    isLast = fromCopy || goesOn || (!played && wasDismissed())
    if (!isLast) return
    at = timeStamp
    // Notes that did not change are not written again and fire no event, so they are read here.
    played = {
      saved: new Map(keys.map((each) => [each, each === progressName ? newValue : savedText(each)])),
      restored: fromCopy || (goesOn && played !== null && played.restored)
    }
  }), { signal })
  return () => played
}
