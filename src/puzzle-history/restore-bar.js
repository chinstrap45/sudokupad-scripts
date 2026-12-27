import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { answerPending, backUp, backupOf, dismissedTime, latestCopyOf, markPending, pendingTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { hasNoMoves, holdsMoves, progressKey, puzzleCopies, puzzleSavedKeys, restoreWrites } from './copies.js'
import { watchOtherPages } from './played-elsewhere.js'
/** @import { Saved } from './copies.js' */

export const RESTORE_BAR_CLASS = 'puzzle-history-restore-bar'
const nothing = () => {}

/**
 * @param {Guard} guard
 * @param {{ held: Set<string> }} context
 */
export function offerRestore (guard, { held }) {
  const feature = guard.features.restore
  const { puzzle } = Framework.app
  let withdraw = nothing
  // SudokuPad loads another puzzle in the same page from a puzzle pack, and to draw the pictures of a pack's or Endless Puzzles' list.
  const look = feature.bind(() => {
    const { puzzleId } = puzzle
    withdraw()
    withdraw = puzzleId ? offerCopy(feature, held, puzzleId) : nothing
  })
  look()
  puzzle.on('loaded', look)
}

// While the offer is up, the puzzle's copies are in `held`, so a move made before an answer does not replace them.
/**
 * @param {Feature} feature
 * @param {Set<string>} held
 * @param {string} puzzleId
 * @returns {() => void} takes the bar away unanswered
 */
function offerCopy (feature, held, puzzleId) {
  const key = progressKey(puzzleId)
  const progress = backupOf(key)
  // A copy whose bar has not been answered (marked below, or by a file load) is offered over the saved progress SudokuPad holds, until it is answered.
  const loaded = progress !== undefined && pendingTime(puzzleId) === progress.time
  const saved = savedText(key)
  const over = saved !== null
  // The copy was played on in another window, which was left last: there is nothing to offer, and the copier takes the save.
  if (loaded && over && holdsMoves(saved, progress.text)) {
    answerPending(puzzleId)
    return nothing
  }
  if (!progress || (over && !loaded) || (!loaded && progress.time <= dismissedTime(key))) return nothing
  // The bar comes back at every visit until Restore or × answers it, and until then the copy stays as it is: the mark is what keeps the copier off it.
  if (!loaded) markPending(puzzleId, progress.time)
  const [, ...noteNames] = puzzleSavedKeys(puzzleId, window.location.href)
  const keys = [key, ...noteNames]
  keys.forEach((each) => held.add(each))
  const release = () => keys.forEach((each) => held.delete(each))
  const listening = new AbortController()
  const { signal } = listening
  const answer = () => pendingTime(puzzleId) !== undefined ? 'none' : dismissedTime(key) >= progress.time ? 'dismissed' : 'restored'
  const elsewhere = watchOtherPages(feature, { progressName: key, noteNames, copy: progress.text, answer, signal })
  // SudokuPad's `beforeunload` puts this page's board in place of what another page saved, or removes the key for a board with nothing on it, and Text
  // Anywhere its notes with it.
  const keepBothPlays = feature.bind(() => {
    const left = savedText(key)
    const last = elsewhere.last()
    const isBare = left === null || hasNoMoves(left)
    if (isBare && last) writeSaved(writesOf(last))
    const save = isBare ? last?.progress : left
    const played = elsewhere.played()
    const copy = backupOf(key)
    if (!save || !played || !copy || save === played.progress) return
    // Moves made under a bar, this one or a third page's, stay the puzzle's save, and what was played from the copy becomes the backup, which the bar offers
    // at the next visit. One that waits for an answer is replaced only by what was played on from it.
    if (pendingTime(puzzleId) !== undefined && !holdsMoves(played.progress, copy.text)) return
    backUp(key, played)
    markPending(puzzleId, (backupOf(key) ?? copy).time)
  })
  window.addEventListener('pagehide', keepBothPlays, { signal })
  writeStyle(`${RESTORE_BAR_CLASS}-style`, actionBarCss(RESTORE_BAR_CLASS, 'restore'))
  /** @param {Saved} play @returns {[string, string | null][]} */
  const writesOf = (play) => [[key, play.progress], ...play.notes]
  let closeBar = nothing
  /**
   * @param {string} text
   * @param {string} label
   */
  const bar = (text, label) => {
    closeBar = showActionBar({
      feature,
      className: RESTORE_BAR_CLASS,
      attribute: ['data-restore-bar', puzzleId],
      text,
      action: { act: 'restore', label },
      onAction: restoreThis,
      onDismiss: () => {
        // Another page has restored the copy, so this bar asks for nothing any more, and what was played there is still looked after here.
        if (elsewhere.played()?.restored) return
        listening.abort()
        rememberDismissed(key, progress.time)
        answerPending(puzzleId)
        release()
      }
    })
  }
  // Pressing Restore asks for the copy, so it replaces progress saved by a move made while the bar was up. Notes written since are kept, except over an older save.
  const restoreThis = () => {
    // Another page may have restored and played on since the bar was made, and the backup is up to a minute behind its saves. Its notes come with it, and
    // go with it. What was played there after a × is a new start, and Restore asks for what was dismissed.
    const played = elsewhere.played()
    const newer = played?.restored ? played : null
    // Read again, not the copies of when the bar was made. The latest, since full storage may have refused the one just made.
    const writes = newer ? writesOf(newer) : restoreWrites(puzzleCopies(latestCopyOf, puzzleId, window.location.href), savedText, { replaceNotes: over })
    if (!writeSaved(writes)) return bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
    if (newer) backUp(key, newer)
    answerPending(puzzleId)
    listening.abort()
    reloadWith(writes, held)
  }
  bar(`Restore your progress (saved ${new Date(progress.time).toLocaleString()})`, 'Restore')
  return () => {
    // Answered already.
    if (signal.aborted) return
    keepBothPlays()
    listening.abort()
    release()
    closeBar()
  }
}
