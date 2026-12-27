import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { answerPending, backupOf, copier, dismissedTime, latestCopyOf, markPending, pendingTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { hasNoMoves, progressKey, puzzleCopies, restoreWrites, savedAt } from './copies.js'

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
    const over = savedText(key) !== null
    if (!progress || (over && !loaded) || (!loaded && progress.time <= dismissedTime(key))) return
    // The bar comes back at every visit until Restore or × answers it, and until then the copy stays as it is: the mark is what keeps the copier off it.
    if (!loaded) markPending(puzzleId, progress.time)
    const copies = puzzleCopies(backupOf, puzzleId, window.location.href)
    copies.forEach(([copied]) => held.add(copied))
    const release = () => copies.forEach(([copied]) => held.delete(copied))
    // The last progress another page saved: the browser fires `storage` only in the pages that did not write. What SudokuPad holds may be this page's own save.
    /** @type {string | null} */
    let savedElsewhere = null
    // A copy dismissed before is offered again once a file brings it, so only a change since says that another page's × was pressed.
    const dismissedBefore = dismissedTime(key)
    window.addEventListener('storage', feature.bind((/** @type {StorageEvent} */ event) => { if (event.key === key) savedElsewhere = event.newValue }))
    // SudokuPad's `beforeunload` puts this page's board in place of what another page saved, or removes the key for a board with nothing on it.
    window.addEventListener('pagehide', feature.bind(() => {
      const left = savedText(key)
      if (savedElsewhere !== null && held.has(key) && (left === null || hasNoMoves(left))) writeSaved([[key, savedElsewhere]])
    }))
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
        rememberDismissed(key, progress.time)
        answerPending(puzzleId)
        release()
      }
    })
    // Pressing Restore asks for the copy, so it replaces progress saved by a move made while the bar was up. Notes written since are kept, except over an older save.
    const restoreThis = () => {
      const noRoom = () => bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
      // Another page may have restored and played on since the bar was made, and the backup is up to a minute behind its saves. After a × there, what
      // was played since is a new start, and Restore asks for what was dismissed.
      if (savedElsewhere !== null && dismissedTime(key) === dismissedBefore) {
        // Saved as of now: a move made on this page is no newer, though another page's copier may have made it the backup.
        if (writeSaved([[key, savedAt(savedElsewhere, Date.now())]]) === 0) return noRoom()
        copier(new Set())()
      }
      // Read again, not the copies of when the bar was made. The latest, since full storage may have refused the one just made.
      const writes = restoreWrites(puzzleCopies(latestCopyOf, puzzleId, window.location.href), savedText, { replaceNotes: over })
      if (writeSaved(writes) < writes.length) return noRoom()
      answerPending(puzzleId)
      reloadWith(writes, held)
    }
    bar(`Restore your progress (saved ${new Date(progress.time).toLocaleString()})`, 'Restore')
  })
  look()
}
