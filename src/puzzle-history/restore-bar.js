import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { answerPending, backUp, backupOf, dismissedTime, latestCopyOf, markPending, pendingTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { hasNoMoves, holdsMoves, progressKey, puzzleCopies, puzzleSavedKeys, restoreWrites } from './copies.js'
import { watchOtherPages } from './played-elsewhere.js'
/** @import { Saved } from './copies.js' */

export const RESTORE_BAR_CLASS = 'puzzle-history-restore-bar'
const nothing = () => {}
/** @typedef {Map<string, { time: number, over: boolean }>} Offers for each puzzle, the copy this page offered last and whether that was over a saved progress of an earlier visit */

/**
 * @param {Guard} guard
 * @param {{ held: Set<string> }} context
 */
export function offerRestore (guard, { held }) {
  const feature = guard.features.restore
  const { puzzle } = Framework.app
  /** @type {Offers} */
  const offers = new Map()
  let withdraw = nothing
  // SudokuPad loads another puzzle in the same page from a puzzle pack, and to draw the pictures of a pack's or Endless Puzzles' list.
  const look = feature.bind(() => {
    const { puzzleId } = puzzle
    withdraw()
    withdraw = puzzleId ? offerCopy(feature, { held, offers }, puzzleId) : nothing
  })
  look()
  puzzle.on('loaded', look)
}

// While the offer is up, the puzzle's copies are in `held`, so a move made before an answer does not replace them.
/**
 * @param {Feature} feature
 * @param {{ held: Set<string>, offers: Offers }} context
 * @param {string} puzzleId
 * @returns {() => void} takes the bar away unanswered
 */
function offerCopy (feature, { held, offers }, puzzleId) {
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
  // Loaded again in the same page, the puzzle can have a save made under this bar: a note in it is no older than the copy's.
  const before = offers.get(puzzleId)
  const replaceNotes = before?.time === progress.time ? before.over : over
  offers.set(puzzleId, { time: progress.time, over: replaceNotes })
  const offered = puzzleCopies(backupOf, puzzleId, window.location.href)
  const [, ...noteNames] = puzzleSavedKeys(puzzleId, window.location.href)
  const keys = [key, ...noteNames]
  keys.forEach((each) => held.add(each))
  const release = () => keys.forEach((each) => held.delete(each))
  const listening = new AbortController()
  const { signal } = listening
  const answer = () => pendingTime(puzzleId) !== undefined ? 'none' : dismissedTime(key) >= progress.time ? 'dismissed' : 'restored'
  const elsewhere = watchOtherPages(feature, { progressName: key, noteNames, copy: progress.text, answer, signal })
  // For when the page is left or another puzzle opens in it. This page's board can have taken the place of what another page saved, and a board with nothing
  // on it removes the key, Text Anywhere's notes with it: SudokuPad's `beforeunload` does so at the latest.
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
  // The offered copy in place of a new start and its notes. Notes written in this page are kept as any Restore keeps them.
  /** @param {Saved} newStart @returns {[string, string | null][]} */
  const writesOver = ({ notes }) => {
    const isNewStarts = (/** @type {string} */ each) => notes.get(each) != null && savedText(each) === notes.get(each)
    return [
      ...noteNames.filter(isNewStarts).map((each) => /** @type {[string, null]} */ ([each, null])),
      ...restoreWrites(offered, (each) => isNewStarts(each) ? null : savedText(each), { replaceNotes })
    ]
  }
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
    // go with it. What was played there after a × is a new start: Restore asks for what was dismissed, which that page's copier may have replaced since, and
    // the new start becomes the copy the bar offers next.
    const played = elsewhere.played()
    const newer = played?.restored ? played : null
    const newStart = played?.restored ? null : played
    // Read again, not the copies of when the bar was made. The latest, since full storage may have refused the one just made.
    const writes = newer
      ? writesOf(newer)
      : newStart ? writesOver(newStart) : restoreWrites(puzzleCopies(latestCopyOf, puzzleId, window.location.href), savedText, { replaceNotes })
    if (!writeSaved(writes)) return bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
    if (played) backUp(key, played)
    if (newStart) markPending(puzzleId, (backupOf(key) ?? progress).time)
    else answerPending(puzzleId)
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
