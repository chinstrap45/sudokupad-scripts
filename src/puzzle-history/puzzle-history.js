/* global PuzzleLoader */
import { onDocumentReady, onSudokuPad } from '../../lib/boot.js'
import { createGuard } from '../../lib/sudokupad.js'
import { addSettingsEntry, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { offerWelcomeBar, welcomeBarFeature } from '../../lib/welcome-bar.js'
import { copier } from './backups.js'
import { isCopied, nextCopy, puzzleCopies, restoreWrites, savedTime } from './copies.js'
import { createDialog } from './dialog.js'
import { readPuzzlePage, recordDifficulty } from './logic-masters.js'
import { filterRows, isInTab, puzzleRows, relativeDate, rowState, sortRows, tabCounts } from './puzzle-list.js'
import { recordPuzzles } from './record.js'
import { offerRestore, RESTORE_BAR_CLASS } from './restore-bar.js'
import { addTopButton, TOP_BUTTON_CLASS } from './top-button.js'

// GM_info is not granted, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.38'
// A plain string constant on its own line, which guardId matches.
const SCRIPT_ID = 'puzzle-history'
const SCRIPT_NAME = 'Puzzle History'
const COPY_EVERY_MS = 60000
const WELCOME = { line: `The ${SCRIPT_NAME} button by the timer lists your puzzles.`, button: `Open ${SCRIPT_NAME}` }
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
  records: {
    label: 'puzzle records',
    needs: { 'Framework.app.on': 'function', 'Framework.app.puzzle.on': 'function', 'Framework.getSetting': 'function' }
  },
  topButton: {
    label: 'the Puzzle History button',
    needs: {},
    onSkip: removeTopButton
  },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
  titles: { label: 'missing titles', needs: { 'PuzzleLoader.parsePuzzleData': 'function' } },
  settings: {
    label: 'settings',
    needs: SETTINGS_DIALOG_NEEDS,
    onSkip () {
      removeTopButton()
      Framework.closeDialog()
    }
  }
}
function removeTopButton () {
  document.querySelectorAll(`.${TOP_BUTTON_CLASS}`).forEach((button) => button.remove())
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The script's exports: the built file's module.exports holds the same names.
export { VERSION, READERS, FEATURES, isCopied, nextCopy, puzzleCopies, restoreWrites, savedTime, rowState, puzzleRows, filterRows, isInTab, tabCounts, sortRows, relativeDate, readPuzzlePage }

function startBackups () {
  const { backup, records, restore, settings, topButton, welcomeBar } = scriptGuard.features
  const dialogs = scriptGuard.dialogsFor(settings)
  /** @type {Set<string>} */
  const held = new Set()
  const copy = backup.bind(copier(held))
  const open = createDialog(scriptGuard, { name: SCRIPT_NAME, version: VERSION, copy })
  addSettingsEntry(dialogs, settings, { name: 'puzzlehistory', content: SCRIPT_NAME, open })
  if (!settings.off) topButton.run(() => addTopButton({ feature: topButton, name: SCRIPT_NAME, open: () => settings.run(open) }))
  // The bar points at the button, so it says nothing without one.
  if (!topButton.off) offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, about: WELCOME, store: scriptGuard.storeFor(welcomeBar), feature: welcomeBar, settings, open })
  records.run(() => recordPuzzles(scriptGuard))
  restore.run(() => offerRestore(scriptGuard, { held }))
  copy()
  document.addEventListener('visibilitychange', () => { if (document.hidden) copy() })
  window.addEventListener('pagehide', copy)
  backup.run(() => window.setInterval(copy, COPY_EVERY_MS))
}

// SudokuPad declares PuzzleLoader with `const`, so the guard is handed it.
onSudokuPad(() => scriptGuard.start(startBackups, { roots: () => ({ PuzzleLoader: typeof PuzzleLoader === 'undefined' ? undefined : PuzzleLoader }) }))
// The header also matches Logic Masters, where this read is all the script does. It has no FEATURES entry: the guard watches SudokuPad's
// internals and turns a part off with a notice for a SudokuPad change, and that site has neither.
onDocumentReady(recordDifficulty)
