import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { answerPending, backUp, backupOf, dismissedTime, latestCopyOf, markPending, pendingTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { hasNoMoves, holdsMoves, progressKey, puzzleCopies, puzzleSavedKeys, restoreWrites } from './copies.js'
import { watchOtherPages } from './played-elsewhere.js'

export const RESTORE_BAR_CLASS = 'puzzle-history-restore-bar'
// How long SudokuPad gets to name the puzzle it is loading, and how often it is asked.
const PUZZLE_WAIT_MS = 10000
const PUZZLE_POLL_MS = 100

// While the offer is up, the puzzle's copies are in `held`, so a move made before an answer does not replace them.
/**
 * @param {Guard} guard
 * @param {{ held: Set<string> }} context
 */
export function offerRestore (guard, { held }) {
  const feature = guard.features.restore
  let waited = 0
  const look = feature.bind(() => {
    const puzzleId = Framework.app.puzzle.puzzleId
    if (!puzzleId) {
      waited += PUZZLE_POLL_MS
      if (waited < PUZZLE_WAIT_MS) window.setTimeout(look, PUZZLE_POLL_MS)
      return
    }
    const key = progressKey(puzzleId)
    const progress = backupOf(key)
    // A copy whose bar has not been answered (marked below, or by a file load) is offered over the saved progress SudokuPad holds, until it is answered.
    const loaded = progress !== undefined && pendingTime(puzzleId) === progress.time
    const saved = savedText(key)
    const over = saved !== null
    // The copy was played on in another window, which was left last: there is nothing to offer, and the copier takes the save.
    if (loaded && over && holdsMoves(saved, progress.text)) return answerPending(puzzleId)
    if (!progress || (over && !loaded) || (!loaded && progress.time <= dismissedTime(key))) return
    // The bar comes back at every visit until Restore or × answers it, and until then the copy stays as it is: the mark is what keeps the copier off it.
    if (!loaded) markPending(puzzleId, progress.time)
    const copies = puzzleCopies(backupOf, puzzleId, window.location.href)
    const keys = puzzleSavedKeys(puzzleId, window.location.href)
    const holding = [...keys, ...copies.map(([copied]) => copied)]
    holding.forEach((each) => held.add(each))
    const release = () => holding.forEach((each) => held.delete(each))
    const listening = new AbortController()
    const { signal } = listening
    const wasDismissed = () => pendingTime(puzzleId) === undefined && dismissedTime(key) >= progress.time
    const playedElsewhere = watchOtherPages(feature, { keys, copy: progress.text, wasDismissed, signal })
    // SudokuPad's `beforeunload` puts this page's board in place of what another page saved, or removes the key for a board with nothing on it, and Text
    // Anywhere its notes with it. A capturing listener comes before both.
    /** @type {[string, string | null][]} */
    let before = []
    window.addEventListener('beforeunload', feature.bind(() => { before = keys.map((each) => [each, savedText(each)]) }), { capture: true, signal })
    window.addEventListener('pagehide', feature.bind(() => {
      const left = savedText(key)
      if (left === null || hasNoMoves(left)) {
        const [, stood] = before[0] ?? []
        if (stood && !hasNoMoves(stood)) writeSaved(before)
        return
      }
      // Moves made here under the bar stay the puzzle's save, and what the other page has played becomes the copy the bar offers at the next visit. A copy
      // that waits for an answer is replaced only by what was played on from it.
      const played = playedElsewhere()
      const copy = backupOf(key)
      if (!played || !copy) return
      const newest = /** @type {string} */ (played.saved.get(key))
      if (pendingTime(puzzleId) !== undefined && !holdsMoves(newest, copy.text)) return
      backUp(played.saved)
      markPending(puzzleId, /** @type {import('./copies.js').Copy} */ (backupOf(key)).time)
    }), { signal })
    writeStyle(`${RESTORE_BAR_CLASS}-style`, actionBarCss(RESTORE_BAR_CLASS, 'restore'))
    /**
     * @param {string} text
     * @param {string} label
     */
    const bar = (text, label) => showActionBar({
      feature,
      className: RESTORE_BAR_CLASS,
      attribute: ['data-restore-bar', puzzleId],
      text,
      action: { act: 'restore', label },
      onAction: restoreThis,
      onDismiss: () => {
        // Another page has restored the copy, so this bar asks for nothing any more, and what was played there is still looked after here.
        if (playedElsewhere()?.restored) return
        listening.abort()
        rememberDismissed(key, progress.time)
        answerPending(puzzleId)
        release()
      }
    })
    // Pressing Restore asks for the copy, so it replaces progress saved by a move made while the bar was up. Notes written since are kept, except over an older save.
    const restoreThis = () => {
      // Another page may have restored and played on since the bar was made, and the backup is up to a minute behind its saves. Its notes come with it, and
      // go with it. What was played there after a × is a new start, and Restore asks for what was dismissed.
      const played = playedElsewhere()
      const elsewhere = played?.restored ? played.saved : null
      // Read again, not the copies of when the bar was made. The latest, since full storage may have refused the one just made.
      const writes = elsewhere ? [...elsewhere] : restoreWrites(puzzleCopies(latestCopyOf, puzzleId, window.location.href), savedText, { replaceNotes: over })
      if (!writeSaved(writes)) return bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
      if (elsewhere) backUp(elsewhere)
      answerPending(puzzleId)
      listening.abort()
      reloadWith(writes, held)
    }
    bar(`Restore your progress (saved ${new Date(progress.time).toLocaleString()})`, 'Restore')
  })
  look()
}
