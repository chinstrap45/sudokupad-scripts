import { launch, onSudokuPad } from '../../lib/boot.js'
import { BOTTOM_ROW_CSS } from '../../lib/bottom-row.js'
import { SETTINGS_DIALOG_NEEDS, addSettingsEntry } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { writeStyle } from '../../lib/basics.js'
import { BOTTOM_ROW_STYLE_ID, BUTTON, BUTTON_CSS, BUTTON_STYLE_ID, closeMenu, installButton, labelButton, listenForButton, followMode, redraw, redrawMenu } from './button.js'
import { createOpening, installCellColoring, whenProgressLoaded } from './cell-coloring.js'
import { buttonLabel, iconHtml, renderChips } from './chips.js'
import { changedIndices, colorSteps, enteredIndices, entrySignature, isEntryAction, planCellColors, planClear, planSwitch, profileOfBoard, readCentreMarks, replayFromOpening, toPlanCell } from './color-plan.js'
import { STYLE_CSS } from './editor-css.js'
import { asideOf, dropIndex, gridTarget, openingDraft, reduceDraft, rowAfterKey } from './editor-draft.js'
import { renderEditor, renderMenu, renderProfiles, renderPulldowns, swatchWithKey } from './editor-view.js'
import { openDialog } from './editor.js'
import { canonicalGroups, cellChips, groupKeys, normalizeGroups, paintDigit, setDigitGroup, strokeKey } from './groups.js'
import { SCRIPT_ID, SCRIPT_NAME } from './identity.js'
import { mergeProfiles } from './merge-profiles.js'
import { PAGE_COLUMNS, initialPage, isVisibleColor, layoutColors, layoutPages, paletteKeyColor, readPalette, startingBrush } from './palette-layout.js'
import { MAX_NAME_LENGTH, MAX_PROFILES, PRELOADS, activeGroups, copyProfile, deleteProfile, indexAfterDelete, indexAfterMove, moveProfile, renameProfile, setActive, setProfileGroups, stateFromStored, withAddedPreloads, withCellProfile } from './profiles.js'
import { MODE_KEY, READERS, copiedSettings, modeWord, pressedMode, savesOldMode, startingMode, storedMode, unreadableSlots } from './saved-settings.js'
import { createSession } from './session.js'
import { createModeHistory, restoredColoring, strippedGivens } from './undo-history.js'

// Keep equal to @version: GM_info is absent without Tampermonkey.
const VERSION = '0.30.73'

// Each feature's needed SudokuPad internals. A path starts at a `guard.probe` root: `Framework`, or `app` (what `Framework.getApp` resolves to). Not declared, since startup cannot tell them from "not there yet": a puzzle's cells (`app.puzzle.cells` is empty until it loads) and each cell's methods, which the cell coloring's own `run` covers.
/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  // Without these nothing is kept: the script starts from its preloads, mode steps last until reload, and the editor is off.
  saved: { label: 'saved settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  cells: {
    label: 'cell coloring',
    needs: {
      'Framework.getApp': 'function',
      'app.act': 'function',
      'app.check': 'function',
      'app.select': 'function',
      'app.deselect': 'function',
      'app.on': 'function',
      'app.puzzle.cells': 'array',
      'app.puzzle.selectedCells': 'array',
      'app.puzzle.undoStack': 'array',
      'app.puzzle.redoStack': 'array',
      'app.puzzle.replayStack': 'array',
      'app.puzzle.on': 'function',
      'app.puzzle.saveProgress': 'function',
      'app.puzzle.isCompleted': 'function',
      'app.puzzle.addEventListener': 'function',
      'app.puzzle.removeEventListener': 'function'
    }
  },
  // Without these an unplayed puzzle's coloring is an undo step at once, saved with the progress.
  opening: {
    label: 'opening coloring outside undo',
    needs: {
      'Framework.getApp': 'function',
      'app.puzzle.undoStack': 'array',
      'app.puzzle.redoStack': 'array',
      'app.puzzle.replayStack': 'array',
      'app.puzzle.stateStack': 'array',
      'app.puzzle.createState': 'function',
      'app.puzzle.logReplayAct': 'function',
      'app.puzzle.replayPlay': 'function',
      'app.puzzle.on': 'function'
    }
  },
  button: {
    label: 'mode button',
    needs: { 'Framework.getApp': 'function', 'Framework.addControlButton': 'function', 'app.refreshControls': 'function' },
    onSkip () {
      closeMenu()
      const button = document.querySelector(BUTTON)
      button?.remove()
    }
  },
  editor: {
    label: 'settings',
    needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', ...SETTINGS_DIALOG_NEEDS },
    onSkip () {
      Framework.closeDialog()
    }
  },
  // Without the color tool the dialog still opens, says there are no palette colors, and paints no digits.
  palette: { label: 'palette', needs: { 'Framework.app.tools.colour': 'object' } },
  // Without these the icon and cell colors are drawn at once, before the puzzle's progress load puts its own palette in force.
  loading: {
    label: 'colors after loading',
    needs: { 'Framework.getApp': 'function', 'app.puzzle.cells': 'array', 'app.puzzle.addEventListener': 'function', 'app.puzzle.removeEventListener': 'function' }
  }
}

const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
const pageSession = createSession(scriptGuard, { version: VERSION })

// The built file's module.exports holds these names.
export { VERSION, mergeProfiles, restoredColoring, strippedGivens, replayFromOpening, createModeHistory, withCellProfile, openingDraft, reduceDraft, READERS, buttonLabel, copiedSettings, installButton, FEATURES, iconHtml, pressedMode, modeWord, startingMode, storedMode, planClear, colorSteps, planCellColors, planSwitch, profileOfBoard, groupKeys, isEntryAction, entrySignature, changedIndices, readCentreMarks, toPlanCell, enteredIndices, setDigitGroup, strokeKey, paintDigit, canonicalGroups, startingBrush, rowAfterKey, gridTarget, normalizeGroups, stateFromStored, withAddedPreloads, copyProfile, renameProfile, deleteProfile, moveProfile, indexAfterDelete, indexAfterMove, setActive, setProfileGroups, activeGroups, cellChips, dropIndex, asideOf, isVisibleColor, layoutPages, layoutColors, readPalette, PAGE_COLUMNS, initialPage, renderEditor, unreadableSlots, swatchWithKey, renderPulldowns, renderProfiles, renderMenu, renderChips, STYLE_CSS, PRELOADS, MAX_PROFILES, MAX_NAME_LENGTH, BUTTON }

/** @param {import('./types.js').App} app */
const startOnApp = (app) => {
  const { editor, dialogs, savedData, modeButton, coloring, loadGroups } = pageSession
  followMode(pageSession)
  const openEditor = () => editor.run(() => {
    Framework.closeDialog()
    setTimeout(() => editor.run(() => openDialog(pageSession, app)), 0)
  })
  addSettingsEntry(dialogs, editor, { name: 'colorbydigit', content: SCRIPT_NAME, open: () => openDialog(pageSession, app) })
  // An old mode (the ticks, the earlier mode word, or auto mode's on/off) is read once and saved under the mode's key; an install with nothing old stores no mode at load.
  pageSession.mode = storedMode(savedData)
  if (savesOldMode(savedData)) savedData.setData(MODE_KEY, pageSession.mode)
  pageSession.addPreloadsOnce()
  pageSession.holdProfile()
  writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS)
  writeStyle(BUTTON_STYLE_ID, BUTTON_CSS)
  modeButton.run(() => {
    installButton(Framework, app, modeWord(pageSession.mode), cellChips(loadGroups()), paletteKeyColor)
    labelButton(pageSession)
    scriptGuard.onOff(modeButton, () => { labelButton(pageSession); redrawMenu() })
  })
  installCellColoring(pageSession, app)
  const colorOpening = createOpening(pageSession, app)
  modeButton.run(() => listenForButton(pageSession, app, openEditor))
  whenProgressLoaded(pageSession, app, () => redraw(pageSession))
  // A Restart colors the board itself: a startup pass still waiting would color the board an Undo loads, in a group of its own.
  // With or without coloring on: an Off page still takes off the colors another profile left.
  if (!coloring.off) {
    const cancelStartupPass = whenProgressLoaded(pageSession, app, colorOpening)
    coloring.run(() => app.on('restarted', coloring.bind(cancelStartupPass)))
  }
}

launch(SCRIPT_ID, () => onSudokuPad(() => scriptGuard.start(startOnApp)))
