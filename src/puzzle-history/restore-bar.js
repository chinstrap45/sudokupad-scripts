// The bar that offers a puzzle's backup copy when the puzzle opens with no saved progress, or when the copy was loaded from a file and its offer is not yet answered.
import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { answerPending, backupOf, dismissedTime, pendingTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { progressKey, puzzleCopies, restoreWrites } from './copies.js'

export const RESTORE_BAR_CLASS = 'puzzle-history-restore-bar'
// How long SudokuPad gets to name the puzzle it is loading, and how often it is asked.
const PUZZLE_WAIT_MS = 10000
const PUZZLE_POLL_MS = 100

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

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
    // A copy loaded from a file is offered over the saved progress SudokuPad holds, until the offer is answered.
    const loaded = progress !== undefined && pendingTime(puzzleId) === progress.time
    const over = savedText(key) !== null
    if (!progress || (over && !loaded) || (!loaded && progress.time <= dismissedTime(key))) return
    const copies = puzzleCopies(backupOf, puzzleId, window.location.href)
    copies.forEach(([copied]) => held.add(copied))
    const release = () => copies.forEach(([copied]) => held.delete(copied))
    writeStyle(`${RESTORE_BAR_CLASS}-style`, actionBarCss(RESTORE_BAR_CLASS, 'restore'))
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
      const writes = restoreWrites(copies, savedText, { replaceNotes: over })
      if (writeSaved(writes) < writes.length) return bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
      answerPending(puzzleId)
      reloadWith(writes, held)
    }
    bar(`Restore your progress (saved ${new Date(progress.time).toLocaleString()})`, 'Restore')
  })
  look()
}
