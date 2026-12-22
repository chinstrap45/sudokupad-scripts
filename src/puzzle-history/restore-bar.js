// The bar that offers a puzzle's backup copy when the puzzle opens with no saved progress, or with one older than the copy, as a copy loaded from a file is.
import { writeStyle } from '../../lib/basics.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { backupOf, dismissedTime, rememberDismissed, reloadWith, savedText, writeSaved } from './backups.js'
import { progressKey, puzzleCopies, restoreWrites, savedTime } from './copies.js'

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
    const saved = savedText(key)
    // A saved progress SudokuPad holds is older than the copy only when the copy came from a file: a copy never gets ahead of the save it was made from.
    const older = saved !== null && (savedTime(saved) ?? Infinity) < (progress?.time ?? 0)
    if (!progress || (saved !== null && !older) || progress.time <= dismissedTime(key)) return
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
        release()
      }
    })
    // Pressing Restore asks for the copy, so it replaces progress saved by a move made while the bar was up. Notes written since are kept, except over an older save.
    const restoreThis = () => {
      const writes = restoreWrites(copies, savedText, { replaceNotes: older })
      if (writeSaved(writes) < writes.length) return bar('Not restored: the browser has no room. Free some space and try again.', 'Retry')
      reloadWith(writes, held)
    }
    bar(`Restore your progress (saved ${new Date(progress.time).toLocaleString()})`, 'Restore')
  })
  look()
}
