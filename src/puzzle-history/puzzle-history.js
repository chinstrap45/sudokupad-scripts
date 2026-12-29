/* global PuzzleLoader, PuzzleTools, SvgRenderer */
import { launch, onDocumentReady, onSudokuPad } from '../../lib/boot.js'
import { createGuard } from '../../lib/sudokupad.js'
import { addSettingsEntry, settingsFeature } from '../../lib/settings-dialog.js'
import { actionBarCss, offerWelcomeBar, showActionBar, welcomeBarFeature } from '../../lib/welcome-bar.js'
import { writeStyle } from '../../lib/basics.js'
import { copier, forgetTotal, hasRefused } from './backups.js'
import { createBudget, LIMIT_BYTES, storedSize, WARN_BYTES } from './budget.js'
import { isCopied, nextCopy, puzzleCopies, restoreWrites, savedMoves } from './copies.js'
import { createDialog, FULL_LINE } from './dialog.js'
import { fileName, fileText, mergePuzzle, PROBLEMS, readFile } from './file.js'
import { readPuzzlePage, recordDifficulty } from './logic-masters.js'
import { createPictures } from './pictures.js'
import { filterRows, isInTab, puzzleRows, readDifficulty, relativeDate, rowState, sortRows, tabCounts } from './puzzle-list.js'
import { recordPuzzles } from './record.js'
import { offerRestore } from './restore-dialog.js'
import { addTopButton, TOP_BUTTON_CLASS } from './top-button.js'
import { saveUnsavedMove } from './unsaved-move.js'

// GM_info is not granted, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.111'
// A plain string constant on its own line, which guardId matches.
const SCRIPT_ID = 'puzzle-history'
const SCRIPT_NAME = 'Puzzle History'
const COPY_EVERY_MS = 60000
const FULL_BAR_CLASS = 'puzzle-history-full-bar'
const OPEN_LABEL = `Open ${SCRIPT_NAME}`
const WELCOME = { line: `The ${SCRIPT_NAME} button by the timer lists your puzzles.`, button: OPEN_LABEL }
// The dialog saves no setting.
const READERS = {}

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  backup: { label: 'backup copies', needs: {} },
  restore: {
    label: 'restore',
    needs: { 'Framework.app.puzzle.on': 'function', 'Framework.app.puzzle.saveProgress': 'function', 'Framework.app.puzzle.throttledSaveProgress.stop': 'function' }
  },
  restoreCounts: {
    label: 'counts in the restore dialog',
    // `Replay` is no member of the window, so it cannot be named here.
    needs: { 'Framework.app.grid': 'object', 'Framework.app.puzzle.cells': 'array' }
  },
  restorePictures: {
    label: 'pictures in the restore dialog',
    needs: { 'PuzzleTools.puzzleToSvg': 'function', 'PuzzleTools.getSvgCSS': 'function', 'SvgRenderer.CellSize': 'number', 'Framework.app.svgRenderer.getElem': 'function', 'Framework.app.svgRenderer.renderPart': 'function', 'Framework.app.svgRenderer.renderPen': 'function', 'Framework.getData': 'function' }
  },
  unsavedMove: {
    label: 'last move in the list',
    needs: { 'Framework.app.puzzle.on': 'function', 'Framework.app.puzzle.saveProgress': 'function' }
  },
  records: {
    label: 'puzzle records',
    needs: { 'Framework.app.on': 'function', 'Framework.app.puzzle.on': 'function', 'Framework.getSetting': 'function' }
  },
  topButton: {
    label: 'top bar button',
    needs: {},
    onSkip: removeTopButton
  },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
  pictures: {
    label: 'board pictures',
    needs: { 'PuzzleTools.puzzleToSvg': 'function', 'SvgRenderer.CellSize': 'number', 'Framework.app.svgRenderer.getElem': 'function', 'Framework.app.puzzle.cells': 'array' }
  },
  titles: { label: 'missing titles', needs: { 'PuzzleLoader.fetchPuzzle': 'function', 'PuzzleLoader.parsePuzzleData': 'function', 'Framework.app.extractPuzzleMeta': 'function' } },
  settings: settingsFeature({ onSkip: removeTopButton })
}
function removeTopButton () {
  document.querySelectorAll(`.${TOP_BUTTON_CLASS}`).forEach((button) => button.remove())
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The built file's module.exports holds these names.
export { VERSION, READERS, FEATURES, createBudget, storedSize, WARN_BYTES, LIMIT_BYTES, isCopied, nextCopy, puzzleCopies, restoreWrites, savedMoves, rowState, puzzleRows, filterRows, isInTab, tabCounts, sortRows, relativeDate, readPuzzlePage, readDifficulty, fileName, fileText, mergePuzzle, PROBLEMS, readFile }

function startBackups () {
  const { backup, records, restore, settings, topButton, unsavedMove, welcomeBar } = scriptGuard.features
  const dialogs = scriptGuard.dialogsFor(settings)
  const copy = backup.bind(copier())
  const pictures = createPictures({ feature: scriptGuard.features.pictures })
  let toldFull = false
  // Nothing waits for the picture; the returned promise is for the list, to show it once drawn.
  let ensureRecord = () => {}
  const copyAndDraw = ({ timer = false } = {}) => {
    copy()
    ensureRecord()
    if (!toldFull && hasRefused()) {
      toldFull = true
      tellFull()
    }
    return pictures.draw({ timer })
  }
  let saveLastMove = () => {}
  const saveCopyAndDraw = () => {
    saveLastMove()
    return copyAndDraw()
  }
  const open = createDialog(scriptGuard, { name: SCRIPT_NAME, version: VERSION, copy: saveCopyAndDraw, dropOld: pictures.dropOld })
  const tellFull = () => backup.run(() => {
    writeStyle(`${FULL_BAR_CLASS}-style`, actionBarCss(FULL_BAR_CLASS, 'open-list'))
    const action = { act: 'open-list', label: OPEN_LABEL }
    showActionBar({ feature: backup, className: FULL_BAR_CLASS, attribute: ['data-full-bar', ''], text: FULL_LINE, action, onAction: () => settings.run(open), onDismiss () {} })
  })
  addSettingsEntry(dialogs, settings, { name: 'puzzlehistory', content: SCRIPT_NAME, open })
  if (!settings.off) topButton.run(() => addTopButton({ feature: topButton, name: SCRIPT_NAME, open: () => settings.run(open) }))
  // The bar points at the button, so it says nothing without one.
  if (!topButton.off) offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, about: WELCOME, store: scriptGuard.storeFor(welcomeBar), feature: welcomeBar, settings, open })
  records.run(() => { ensureRecord = recordPuzzles(scriptGuard) })
  // Before the restore dialog's own hold on `saveProgress`, so a save it holds back is not one still to come.
  unsavedMove.run(() => { saveLastMove = saveUnsavedMove(scriptGuard) })
  restore.run(() => offerRestore(scriptGuard))
  scriptGuard.features.pictures.run(pictures.dropOld)
  copyAndDraw()
  // Another tab may have written while this one was in the background, so what the script holds is added up again.
  window.addEventListener('focus', forgetTotal)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) copyAndDraw()
    else forgetTotal()
  })
  window.addEventListener('pagehide', copy)
  backup.run(() => window.setInterval(() => copyAndDraw({ timer: true }), COPY_EVERY_MS))
}

launch(SCRIPT_ID, () => {
  // SudokuPad declares PuzzleLoader, PuzzleTools and SvgRenderer with `const`, so the guard is handed them.
  onSudokuPad(() => scriptGuard.start(startBackups, {
    roots: () => ({
      PuzzleLoader: typeof PuzzleLoader === 'undefined' ? undefined : PuzzleLoader,
      PuzzleTools: typeof PuzzleTools === 'undefined' ? undefined : PuzzleTools,
      SvgRenderer: typeof SvgRenderer === 'undefined' ? undefined : SvgRenderer
    })
  }))
  // The header also matches Logic Masters, where this read is all the script does. It has no FEATURES entry: the guard watches SudokuPad's
  // internals and turns a part off with a notice for a SudokuPad change, and that site has neither.
  onDocumentReady(recordDifficulty)
})
