// The settings dialog: how many puzzles have a backup copy, and Restore all. It saves no setting, so it has no Save row of lib/settings-dialog.js's shell.
import {
  closeDialogKeepingGrid, dialogShellCss, hasSwitchPicture, OFF_NOTE_ATTRIBUTE, renderBottomRow, renderDialogTitle, setDialogStatus, wireDialog
} from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/basics.js'
import { allCopies, reloadWith, savedText, writeSaved } from './backups.js'
import { isProgress, puzzleSavedKeys, restoreWrites } from './copies.js'

const PREFIX = 'progress-backup-'
const BODY_ID = `${PREFIX}dialog`
const puzzles = (count) => `${count} puzzle${count === 1 ? '' : 's'}`

// What Restore all does and then says. The page reloads when this puzzle's own saved values were among those written, so SudokuPad and
// Text Anywhere read them.
function restoreAll (dialog, held) {
  const writes = restoreWrites(allCopies(), savedText)
  const puzzleId = Framework.app?.puzzle?.puzzleId
  const written = writeSaved(writes)
  const restored = writes.slice(0, written)
  const count = restored.filter(([key]) => isProgress(key)).length
  const full = written < writes.length
  setDialogStatus(dialog, `Restored ${puzzles(count)}${full ? '; the browser has no room for the rest' : ''}.`, { error: full })
  const own = puzzleSavedKeys(puzzleId, window.location.href)
  if (restored.some(([key]) => own.includes(key))) reloadWith(restored, held)
}

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

/** @param {Guard} guard @param {{ name: string, version: string, held: Set<string> }} context */
export function createDialog (guard, { name, version, held }) {
  const entry = guard.features.settings
  const dialogs = guard.dialogsFor(entry)
  return function openDialog () {
    writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)))
    const count = allCopies().filter(([key]) => isProgress(key)).length
    const close = (press) => closeDialogKeepingGrid(dialogs, press, window)
    const buttons = [
      { content: 'Restore all', role: 'save', handler: () => entry.run(() => restoreAll(document.getElementById(BODY_ID).closest('.dialog'), held)) },
      { content: 'Close', role: 'cancel', handler: close }
    ]
    dialogs.showDialog({
      centerOverBoard: true,
      parts: [
        { tag: 'text', innerHTML: renderDialogTitle({ prefix: PREFIX, name, copyPaste: false }) },
        { tag: 'text', innerHTML: `<div class="${PREFIX}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: 'text', innerHTML: `<div id="${BODY_ID}"><p>${puzzles(count)} backed up. Restore all writes back every saved progress and note that this browser has lost.</p></div>` },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
        { tag: 'text', innerHTML: renderBottomRow({ prefix: PREFIX, name, version }) }
      ]
    })
    const body = document.getElementById(BODY_ID)
    if (!body) return
    const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
    // No settings to copy or paste, so the only acts are the error log's links.
    wireDialog(dialog, { buttons, off: guard.off, name, acts: { feature: entry } }, { doc: document, win: window })
  }
}
