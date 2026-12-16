// The settings dialog: how many puzzles have a backup copy, and Restore all. It saves no setting, so it has no Save row of lib/settings-dialog.js's shell.
import {
  actOnKeyClick, closeDialogKeepingGrid, dialogShellCss, dialogTitleCss, hasSwitchPicture, keepFocusInDialog, keepOverlayPressOffGrid,
  renderBottomRow, setDialogStatus, showErrorLogLinks, STATUS_ATTRIBUTE, wireActs
} from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/write-style.js'
import { allCopies, savedText, restoreAndReload, writeSaved } from './backups.js'
import { isProgress, restoreWrites } from './copies.js'

const PREFIX = 'progress-backup-'
const BODY_ID = `${PREFIX}dialog`
const puzzles = (count) => `${count} puzzle${count === 1 ? '' : 's'}`

// What Restore all does and then says. The page reloads when this puzzle's own saved values were among those written, so SudokuPad and
// Text Anywhere read them.
function restoreAll (dialog) {
  const writes = restoreWrites(allCopies(), savedText)
  const puzzleId = Framework.app?.puzzle?.puzzleId
  const written = writeSaved(writes)
  const restored = writes.slice(0, written)
  const count = restored.filter(([key]) => isProgress(key)).length
  const full = written < writes.length
  setDialogStatus(dialog, `Restored ${puzzles(count)}${full ? '; the browser has no room for the rest' : ''}.`, { error: full })
  if (puzzleId && restored.some(([key]) => key.endsWith(puzzleId))) restoreAndReload(restored)
}

/** @param {{ dialogs: DialogFramework, entry: Feature, name: string, version: string }} context */
export function createDialog ({ dialogs, entry, name, version }) {
  return function openDialog () {
    writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)))
    const count = allCopies().filter(([key]) => isProgress(key)).length
    const close = (press) => closeDialogKeepingGrid(dialogs, press, window)
    const buttons = [
      { content: 'Restore all', role: 'save', handler: () => entry.run(() => restoreAll(document.getElementById(BODY_ID).closest('.dialog'))) },
      { content: 'Close', role: 'cancel', handler: close }
    ]
    dialogs.showDialog({
      centerOverBoard: true,
      parts: [
        { tag: 'text', innerHTML: `<style>${dialogTitleCss(PREFIX)}</style><div class="${PREFIX}title-row"><span><b>${name}</b></span><span ${STATUS_ATTRIBUTE} role="status"></span></div>` },
        { tag: 'text', innerHTML: `<div id="${BODY_ID}"><p>${puzzles(count)} backed up. Restore all writes back every saved progress and note that this browser has lost.</p></div>` },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
        { tag: 'text', innerHTML: renderBottomRow({ prefix: PREFIX, name, version }) }
      ]
    })
    const body = document.getElementById(BODY_ID)
    if (!body) return
    const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
    showErrorLogLinks(dialog, window)
    keepOverlayPressOffGrid(dialog, window)
    // The error log's two links; the dialog has no settings to copy or paste.
    wireActs(dialog, { copied: () => '', readers: {}, apply: () => {}, snapshot: () => () => {}, feature: entry }, window)
    dialog.querySelectorAll('.dialog-options button').forEach((/** @type {HTMLButtonElement} */ button, index) => {
      button.dataset.role = buttons[index].role
      actOnKeyClick(button, () => buttons[index].handler(undefined))
    })
    keepFocusInDialog(dialog, name, document)
  }
}
