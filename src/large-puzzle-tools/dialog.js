import { showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { CLASS_PREFIX } from './names.js'
import { largePuzzleNote } from './first-run.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
export const NOTE_ATTRIBUTE = 'data-large-puzzle-note'
const DIALOG_CSS = `#${DIALOG_ID} p { margin: 6px 0; }`

// The script has no setting to save yet, so Save and Paste change nothing, Copy settings copies an empty table and Restore defaults restores nothing.
/**
 * Returns a function that opens the dialog. `largePuzzleOn` reads SudokuPad's setting, under the `setting` feature, which a SudokuPad without that call turns off; the dialog then says nothing is wrong.
 * @param {{ guard: any, script: { name: string, version: string }, dialogs: any, entry: any, store: any, setting: any, largePuzzleOn: () => boolean }} context
 */
export function createDialog ({ guard, script, dialogs, entry, store, setting, largePuzzleOn }) {
  return function openDialog () {
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: script.name,
      detailsPage: 'large-puzzle-tools.html',
      version: script.version,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => false,
      snapshot: () => snapshotStore(store, []),
      feature: entry,
      save: () => {},
      copyPaste: { copied: () => JSON.stringify({}), readers: {}, apply: () => {} },
      restore: () => {}
    })
    if (!body) return
    body.innerHTML = `<p ${NOTE_ATTRIBUTE}></p>`
    body.querySelector(`[${NOTE_ATTRIBUTE}]`).textContent = largePuzzleNote(setting.run(largePuzzleOn, () => true))
  }
}
