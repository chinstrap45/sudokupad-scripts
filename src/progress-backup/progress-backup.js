import { onSudokuPad } from '../../lib/boot.js'
import { createGuard } from '../../lib/sudokupad.js'
import { addSettingsEntry, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { copier } from './backups.js'
import { isCopied, nextCopy, puzzleCopies, restoreWrites, savedTime } from './copies.js'
import { createDialog } from './dialog.js'
import { offerRestore, RESTORE_BAR_CLASS } from './restore-bar.js'

// GM_info is not granted, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.10'
// A plain string constant on its own line, which guardId matches.
const SCRIPT_ID = 'progress-backup'
const SCRIPT_NAME = 'Progress Backup'
const COPY_EVERY_MS = 60000
// The dialog saves no setting.
const READERS = {}

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  backup: { label: 'backup copies', needs: {} },
  restore: {
    label: 'restore',
    needs: { 'Framework.app.puzzle': 'object' },
    onSkip () {
      document.querySelectorAll(`.${RESTORE_BAR_CLASS}`).forEach((bar) => bar.remove())
    }
  },
  settings: {
    label: 'settings',
    needs: SETTINGS_DIALOG_NEEDS,
    onSkip () {
      Framework.closeDialog()
    }
  }
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The tests in test/ import these names, and build.js hands them to the built file's module.exports.
export { VERSION, READERS, FEATURES, isCopied, nextCopy, puzzleCopies, restoreWrites, savedTime }

function startBackups () {
  const { backup, restore, settings } = scriptGuard.features
  const dialogs = scriptGuard.dialogsFor(settings)
  /** @type {Set<string>} */
  const held = new Set()
  addSettingsEntry(dialogs, settings, { name: 'progressbackup', content: SCRIPT_NAME, open: createDialog(scriptGuard, { name: SCRIPT_NAME, version: VERSION, held }) })
  const copy = backup.bind(copier(held))
  restore.run(() => offerRestore(scriptGuard, { held }))
  copy()
  document.addEventListener('visibilitychange', () => { if (document.hidden) copy() })
  window.addEventListener('pagehide', copy)
  backup.run(() => window.setInterval(copy, COPY_EVERY_MS))
}

onSudokuPad(() => scriptGuard.start(startBackups))
