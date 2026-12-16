import { runPage } from './page.js'
import { SETTINGS_DIALOG_NEEDS, pastedSettings } from '../../lib/settings-dialog.js'
import { lackingInternals, createGuard } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { SCRIPT_ID, SCRIPT_NAME } from './names.js'
import { OPTIONS, SIZE_RANGES, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, SLOW_OPTIONS, SLOW_NOTE, DEFAULT_OPTIONS, readOptions, saveOptions, pastedOptions, READERS, copiedSettings } from './options.js'
import { CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, centerMarkScale, buildCss } from './board-css.js'
import { sampleBoardSvg } from './sample.js'
import { withInertTab, ignoreKey, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop } from './letter-keys.js'
import { limitRightDrag } from './right-drag.js'
import { WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex } from './wheel.js'
import { colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount, withoutAddedPages, samePalette } from './color-pages.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.129'

// What a feature's failure undoes lives in the page code (page.js), which fills this before the script starts.
/** @type {Record<string, () => void>} */
const pageSkips = {}

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  saved: { label: 'saved options', needs: { 'Framework.getData': 'function' } },
  letterKeys: { label: 'letter key handling', needs: { 'Framework.getApp': 'function', 'ToolLetter.tool.keyHandlers': 'array', 'ToolLetter.tool.setLetterMode': 'function', 'Framework.app.tools': 'object' } },
  rightDrag: {
    label: 'right drag limit',
    late: true,
    needs: {
      'Framework.features.largepuzzle.handleMousemove': 'function',
      'Framework.features.largepuzzle.handleZoomInOut': 'function',
      'Framework.features.largepuzzle.updateTransform': 'function'
    }
  },
  colorPages: { label: 'extra color pages', needs: { 'Framework.app.tools': 'object', 'Framework.app.tools.colour.setPalette': 'function', 'Framework.app.tools.colour.savePalette': 'function' } },
  wheel: { label: 'mouse wheel', needs: { 'Framework.app.tools': 'object' } },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
  digitHalo: {
    label: 'digit halo',
    needs: {},
    onSkip: () => pageSkips.digitHalo?.()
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
  }
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, sampleBoardSvg, OPTIONS, SIZE_RANGES, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, SLOW_OPTIONS, SLOW_NOTE, CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, centerMarkScale, DEFAULT_OPTIONS, readOptions, saveOptions, pastedOptions, READERS, copiedSettings, pastedSettings, buildCss, withInertTab, ignoreKey, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop, lackingInternals, FEATURES, limitRightDrag, WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex, colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount, withoutAddedPages, samePalette }

// Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
// that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
function boot () {
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })
  runPage(scriptGuard, pageSkips, VERSION)
}
if (typeof document !== 'undefined') boot()
