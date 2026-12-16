import { runPage } from './page.js'
import { pastedSettings, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { tableKeys } from '../../lib/settings-table.js'
import { lackingInternals, createGuard } from '../../lib/sudokupad.js'
import { labelOf, r1c1OfRange, sideLabels, labelPlacements, fitDecision, bandRects, bandRuns, frameHole, FRAME_ID, selectionBands, cellsName, cornerBox, cornerName, penSpot, cellMiddle, cellsTouching, pairedReach, numberingOf, r1c1For, cellAtPoint, rangeOfCells, labelledRangeIn } from './labels.js'
import { highlightFill, shownHighlight, fixedNumbers, DARK_PAGE_COLOR_VAR, buildCss, renderMenu, iconHtml, ICON_INK_ON_DARK, ROW_BUTTON_RULES, BUTTON } from './look.js'
import { GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, SCRIPT_NAME } from './names.js'
import { upgradeSaved, EARLIER_LOOK, LOOK_KEY, OPTION_NAMES, sidesOn, migrateSides, upgradedSides, DEFAULT_SETTINGS, SIZE_RANGE, readSettings, saveSettings, copiedSettings, READERS, savedPick, loadPick, savePick, forgetPick, savedLabelledRange, loadLabelledRange, saveLabelledRange, forgetLabelledRange, PICK_PREFIX, PICK_INDEX_KEY, RANGE_PREFIX, RANGE_INDEX_KEY, SETTING_ROWS } from './saved.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.8.62'
// A plain string constant, so the built file holds it as a `SCRIPT_ID = "<id>"` line that guardId matches.
const SCRIPT_ID = 'adjustable-grid-labels'

// What a feature's failure undoes lives in the page code (page.js), which fills this before the script starts.
/** @type {Record<string, () => void>} */
const pageSkips = {}

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  saved: { label: 'saved settings', needs: { 'Framework.getData': 'function' } },
  labels: {
    label: 'labels',
    needs: {
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.svgRenderer.constructor.CellSize': 'number',
      'app.puzzle.getMinMaxRC': 'function',
      'app.puzzle.on': 'function'
    },
    onSkip: () => { pageSkips.removeLabels?.(); pageSkips.stopSelection?.() }
  },
  settings: {
    label: 'settings',
    needs: {
      ...SETTINGS_DIALOG_NEEDS,
      'Framework.setData': 'function',
      'Framework.removeData': 'function'
    },
    onSkip () {
      Framework.closeDialog()
    }
  },
  // The menu's numbering rows and their resets, pick mode and the saved picks and ranges: a failure in any of them costs them only, and the labels go on from SudokuPad's rule and every row and column.
  pick: {
    label: 'pick',
    needs: {
      'Framework.getData': 'function',
      'Framework.setData': 'function',
      'Framework.removeData': 'function',
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.svgRenderer.constructor.CellSize': 'number',
      'app.puzzle.on': 'function'
    },
    onSkip: () => pageSkips.endPick?.()
  },
  // The bottom-row button and its menu: a failure in either costs the button only, and the labels go on.
  button: {
    label: 'button',
    needs: {
      'Framework.addControlButton': 'function',
      'Framework.setData': 'function',
      'Framework.removeData': 'function',
      'app.refreshControls': 'function'
    },
    onSkip: () => {
      pageSkips.closeButtonMenu?.()
      document.querySelector(BUTTON)?.remove()
    }
  },
  // The band behind the selected cells' row and column labels: a failure in it costs the highlight and the corner name only, and the labels go on.
  highlight: {
    label: 'selection highlight',
    needs: {
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.svgRenderer.constructor.CellSize': 'number',
      'app.puzzle.on': 'function',
      'app.puzzle.off': 'function',
      'app.puzzle.selectedCells': 'array',
      'app.on': 'function',
      'app.off': 'function'
    },
    onSkip: () => pageSkips.stopSelection?.()
  }
}

const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
const SETTING_KEYS = tableKeys(SETTING_ROWS)

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { highlightFill, shownHighlight, upgradeSaved, EARLIER_LOOK, LOOK_KEY, fixedNumbers, VERSION, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, DARK_PAGE_COLOR_VAR, labelOf, r1c1OfRange, sideLabels, labelPlacements, fitDecision, bandRects, bandRuns, frameHole, FRAME_ID, selectionBands, cellsName, cornerBox, cornerName, OPTION_NAMES, penSpot, cellMiddle, cellsTouching, sidesOn, migrateSides, upgradedSides, pairedReach, lackingInternals, FEATURES, DEFAULT_SETTINGS, SIZE_RANGE, readSettings, saveSettings, buildCss, renderMenu, numberingOf, iconHtml, ICON_INK_ON_DARK, copiedSettings, pastedSettings, READERS, r1c1For, savedPick, cellAtPoint, rangeOfCells, loadPick, savePick, forgetPick, savedLabelledRange, labelledRangeIn, loadLabelledRange, saveLabelledRange, forgetLabelledRange, PICK_PREFIX, PICK_INDEX_KEY, RANGE_PREFIX, RANGE_INDEX_KEY, ROW_BUTTON_RULES, SETTING_KEYS }

// Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
// that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
function boot () {
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })
  runPage(scriptGuard, pageSkips, VERSION)
}
if (typeof document !== 'undefined') boot()
