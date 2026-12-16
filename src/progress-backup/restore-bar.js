// The bar that offers a puzzle's backup copy when the puzzle opens with no saved progress.
import { writeStyle } from '../../lib/write-style.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { backupOf, savedText, restoreAndReload } from './backups.js'
import { progressKey, puzzleCopies, restoreWrites } from './copies.js'

export const RESTORE_BAR_CLASS = 'progress-backup-restore-bar'
// How long SudokuPad gets to name the puzzle it is loading, and how often it is asked.
const PUZZLE_WAIT_MS = 10000
const PUZZLE_POLL_MS = 100

// While the offer is up, the puzzle's copies are in `held`, so a move made before an answer does not replace them.
/**
 * @param {{ feature: Feature, held: Set<string> }} context
 */
export function offerRestore ({ feature, held }) {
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
    if (!progress || savedText(key) !== null) return
    const copies = puzzleCopies(backupOf, puzzleId, window.location.href)
    copies.forEach(([copied]) => held.add(copied))
    const release = () => copies.forEach(([copied]) => held.delete(copied))
    writeStyle(`${RESTORE_BAR_CLASS}-style`, actionBarCss(RESTORE_BAR_CLASS, 'restore'))
    showActionBar({
      feature,
      className: RESTORE_BAR_CLASS,
      attribute: ['data-restore-bar', puzzleId],
      text: `Restore your progress (saved ${new Date(progress.time).toLocaleString()})`,
      action: { act: 'restore', label: 'Restore' },
      onAction: () => restoreAndReload(restoreWrites(copies, savedText)),
      onDismiss: release
    })
  })
  look()
}
