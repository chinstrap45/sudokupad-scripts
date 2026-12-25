import { launch, onSudokuPad } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { runPage } from './page.js'
import { createGuard } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { SCRIPT_ID, SCRIPT_NAME } from './names.js'
import { MINIMAP_SIZES, MINIMAP_ASKED_KEY, firstMinimapChoice, OPTIONS, SIZE_RANGES, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, MARK_WEIGHTS, sizeText, SLOW_OPTIONS, SLOW_NOTE, DEFAULT_OPTIONS, readOptions, saveOptions, pastedOptions, READERS, copiedSettings } from './options.js'
import { CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, FIREFOX_CENTER_MARK_WIDTHS, FIREFOX_LARGE_CENTER_MARK_WIDTHS, centerMarkScale, buildCss, buildBoardCss, buildHaloCss } from './board-css.js'
import { sampleBoardSvg } from './sample.js'
import { withInertTab, ignoreKey, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop } from './letter-keys.js'
import { limitRightDrag } from './right-drag.js'
import { MINIMAP_CORNERS, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre } from './minimap-geometry.js'
import { REDRAW_WAIT_MS } from './minimap.js'
import { WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex } from './wheel.js'
import { colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount, withoutAddedPages, samePalette } from './color-pages.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.187'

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
  minimap: {
    label: 'minimap',
    late: true,
    onSkip: () => pageSkips.minimap?.(),
    needs: {
      'Framework.features.largepuzzle.updateTransform': 'function',
      'Framework.getSetting': 'function',
      'Framework.setSetting': 'function',
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.puzzle.cells': 'array',
      'PuzzleTools.puzzleToSvg': 'function',
      'SvgRenderer.CellSize': 'number'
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

// The script's exports: the built file's module.exports holds the same names.
export { VERSION, MINIMAP_SIZES, MINIMAP_ASKED_KEY, firstMinimapChoice, MINIMAP_CORNERS, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre, REDRAW_WAIT_MS, sampleBoardSvg, OPTIONS, SIZE_RANGES, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, MARK_WEIGHTS, sizeText, SLOW_OPTIONS, SLOW_NOTE, CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, FIREFOX_CENTER_MARK_WIDTHS, FIREFOX_LARGE_CENTER_MARK_WIDTHS, centerMarkScale, DEFAULT_OPTIONS, readOptions, saveOptions, pastedOptions, READERS, copiedSettings, buildCss, buildBoardCss, buildHaloCss, withInertTab, ignoreKey, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop, FEATURES, limitRightDrag, WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex, colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount, withoutAddedPages, samePalette }

launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { version: VERSION, skips: pageSkips })))
