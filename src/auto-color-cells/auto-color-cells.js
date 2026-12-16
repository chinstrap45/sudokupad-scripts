// Auto Color Cells: colors cells by the digit in them, with colors the player gives to groups of digits, and keeps them in step as the player solves.
// The entry file declares what the script needs of SudokuPad (FEATURES) and starts it through the guard; npm run build joins the modules in this folder into the one file users install.
import { BOTTOM_ROW_CSS } from '../../lib/bottom-row.js'
import { SETTINGS_DIALOG_NEEDS, addSettingsEntry } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { writeStyle } from '../../lib/basics.js'
import { BOTTOM_ROW_STYLE_ID, BUTTON, BUTTON_CSS, BUTTON_STYLE_ID, closeMenu, installButton, labelButton, listenForButton, followMode, redraw } from './button.js'
import { createOpening, installCellColoring, whenProgressLoaded } from './cell-coloring.js'
import { buttonLabel, iconHtml, renderChips } from './chips.js'
import { changedIndices, colorSteps, enteredIndices, entrySignature, isEntryAction, isSelectionEntry, planCellColors, planClear, planSwitch, readCentreMarks, toPlanCell } from './color-plan.js'
import { STYLE_CSS } from './editor-css.js'
import { asideOf, dropIndex, gridTarget, openingDraft, reduceDraft, rowAfterKey } from './editor-draft.js'
import { renderEditor, renderMenu, renderProfiles, renderPulldowns, swatchWithKey } from './editor-view.js'
import { openDialog } from './editor.js'
import { canonicalGroups, cellChips, groupKeys, normalizeGroups, paintDigit, setDigitGroup, strokeKey } from './groups.js'
import { SCRIPT_ID, SCRIPT_NAME } from './identity.js'
import { PAGE_COLUMNS, initialPage, isVisibleColor, layoutColors, layoutPages, paletteKeyColor, readPalette, startingBrush } from './palette-layout.js'
import { MAX_NAME_LENGTH, MAX_PROFILES, PRELOADS, activeGroups, copyProfile, deleteProfile, indexAfterDelete, indexAfterMove, moveProfile, renameProfile, setActive, setProfileGroups, stateFromStored, withAddedPreloads, withCellProfile } from './profiles.js'
import { MODE_KEY, READERS, copiedSettings, modeWord, pressedMode, savesOldMode, startingMode, storedMode, unreadableSlots } from './saved-settings.js'
import { createSession } from './session.js'
import { createModeHistory, restoredColoring, strippedGivens } from './undo-history.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.30.15'

// Each feature with the SudokuPad internals it cannot work without. A path's first part is a root of `guard.probe`: `Framework`, or `app`, which is
// what `Framework.getApp` resolves to. Not declared, because a check at startup cannot tell them from "not there yet": the cells of a puzzle not loaded
// (`app.puzzle.cells` is an empty array until then), and the methods on each cell, which the cell coloring's own `run` covers.
/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  // Without these the script starts from its preloads and keeps nothing: the mode steps in memory until the page reloads, and the editor is off too.
  saved: { label: 'saved settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  cells: {
    label: 'cell coloring',
    needs: {
      'Framework.getApp': 'function',
      'app.act': 'function',
      'app.select': 'function',
      'app.deselect': 'function',
      'app.on': 'function',
      'app.puzzle.cells': 'array',
      'app.puzzle.selectedCells': 'array',
      'app.puzzle.undoStack': 'array',
      'app.puzzle.redoStack': 'array',
      'app.puzzle.replayStack': 'array',
      'app.puzzle.saveProgress': 'function',
      'app.puzzle.addEventListener': 'function',
      'app.puzzle.removeEventListener': 'function'
    }
  },
  // Without these the coloring of an unplayed puzzle is an ordinary undo step, saved with the progress.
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
  // Only the dialog's palette: with the color tool gone the dialog still opens, says there are no palette colors, and paints no digits.
  palette: { label: 'palette', needs: { 'Framework.app.tools.colour': 'object' } },
  // The mode button's icon and the cell colors wait for the puzzle's progress, which resets the board, to load.
  // Without it they are drawn at once, before the puzzle's own palette is in force.
  loading: {
    label: 'colors after loading',
    needs: { 'Framework.getApp': 'function', 'app.puzzle.cells': 'array', 'app.puzzle.addEventListener': 'function', 'app.puzzle.removeEventListener': 'function' }
  }
}

const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
const pageSession = createSession(scriptGuard, { version: VERSION })

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, restoredColoring, strippedGivens, isSelectionEntry, createModeHistory, withCellProfile, openingDraft, reduceDraft, READERS, buttonLabel, copiedSettings, installButton, FEATURES, iconHtml, pressedMode, modeWord, startingMode, storedMode, planClear, colorSteps, planCellColors, planSwitch, groupKeys, isEntryAction, entrySignature, changedIndices, readCentreMarks, toPlanCell, enteredIndices, setDigitGroup, strokeKey, paintDigit, canonicalGroups, startingBrush, rowAfterKey, gridTarget, normalizeGroups, stateFromStored, withAddedPreloads, copyProfile, renameProfile, deleteProfile, moveProfile, indexAfterDelete, indexAfterMove, setActive, setProfileGroups, activeGroups, cellChips, dropIndex, asideOf, isVisibleColor, layoutPages, layoutColors, readPalette, PAGE_COLUMNS, initialPage, renderEditor, unreadableSlots, swatchWithKey, renderPulldowns, renderProfiles, renderMenu, renderChips, STYLE_CSS, PRELOADS, MAX_PROFILES, MAX_NAME_LENGTH }

const startOnApp = (app) => {
  const { editor, dialogs, savedData, modeButton, coloring, loadGroups } = pageSession
  followMode(pageSession)
  const openEditor = () => editor.run(() => {
    Framework.closeDialog()
    setTimeout(() => editor.run(() => openDialog(pageSession, app)), 0)
  })
  // The features are independent: one that fails to install costs the others nothing.
  addSettingsEntry(dialogs, editor, { name: 'colorbydigit', content: SCRIPT_NAME, open: () => openDialog(pageSession, app) })
  // An old mode (the ticks, the mode word saved before them, or auto mode's on/off) is read this once and its on/off saved under the mode's key.
  // An install with nothing old saved stores no mode at load: a change of mode, or a save of the profiles, stores it.
  pageSession.mode = storedMode(savedData)
  if (savesOldMode(savedData)) savedData.setData(MODE_KEY, pageSession.mode)
  pageSession.addPreloadsOnce()
  writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS)
  writeStyle(BUTTON_STYLE_ID, BUTTON_CSS)
  modeButton.run(() => {
    installButton(Framework, app, modeWord(pageSession.mode), cellChips(loadGroups()), paletteKeyColor)
    labelButton(pageSession)
    scriptGuard.onOff(modeButton, () => labelButton(pageSession))
  })
  installCellColoring(pageSession, app)
  const colorOpening = createOpening(pageSession, app)
  modeButton.run(() => listenForButton(pageSession, app, openEditor))
  whenProgressLoaded(pageSession, app, () => redraw(pageSession))
  // A Restart colors the board itself, so a startup pass still waiting would color the board an Undo loads in a group of its own.
  if (pageSession.mode.on) {
    const cancelStartupPass = whenProgressLoaded(pageSession, app, colorOpening)
    coloring.run(() => app.on('restarted', coloring.bind(cancelStartupPass)))
  }
}

function boot () {
  if (typeof document === 'undefined') return
  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })
  scriptGuard.start(startOnApp)
}
boot()
