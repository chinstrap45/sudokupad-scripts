import { launch, onSudokuPad } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { runPage } from './page.js'
import { SCRIPT_ID, SCRIPT_NAME } from './names.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote } from './first-run.js'
import { MINIMAP_CORNERS, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre } from './minimap-geometry.js'
import { skipsCheck } from './fast-reopen.js'
import { isPerAction, createQuickChecks } from './quick-checks.js'
import { usesMeasurement } from './quick-text.js'
import { REDRAW_WAIT_MS } from './minimap.js'
import { TILE_CELLS, needsTiles, tileOf, tileKey, tileRect, kindOf } from './mark-tiles.js'
import { SPEED_FIXES, MINIMAP_SIZES, DEFAULT_OPTIONS, OPTION_ROWS, READERS, readOptions, saveOptions, copiedSettings, pastedOptions, sizeText } from './options.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.36'

// What a feature's failure undoes lives in the page code (page.js), which fills this before the script starts.
/** @type {Record<string, () => void>} */
const pageSkips = {}

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  saved: { label: 'saved options', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  firstRun: {
    label: 'large puzzle setting',
    needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.getSetting': 'function', 'Framework.setSetting': 'function', 'Framework.saveSettings': 'function' }
  },
  boardLock: {
    label: 'board lock',
    late: true,
    needs: {
      'Framework.features.largepuzzle.handleMousemove': 'function',
      'Framework.features.largepuzzle.handleZoomInOut': 'function',
      'Framework.features.largepuzzle.updateTransform': 'function'
    }
  },
  fastReopen: {
    label: 'fast reopening',
    late: true,
    needs: {
      'Framework.features.conflictchecker.checkConflicts': 'function',
      'Framework.app.disableRendering': 'function',
      'Framework.app.puzzle.execUndo': 'function',
      'Framework.app.puzzle.on': 'function'
    }
  },
  quickChecks: {
    label: 'quick checks',
    late: true,
    needs: {
      'Checker.check': 'function',
      'Checker.checkPencilmarks': 'function',
      'Checker.checkCellConflicts': 'function',
      'Checker.getPuzzleInfo': 'function',
      'Checker.GetCellGroups': 'function',
      'PuzzleTools.seenCageCells': 'function',
      'Framework.getSetting': 'function',
      'Framework.app.puzzle.isCompleted': 'function',
      'Framework.app.puzzle.hasSolution': 'function',
      'Framework.app.puzzle.getMinMaxRC': 'function'
    }
  },
  quickText: {
    label: 'quick text',
    late: true,
    needs: { 'SvgRenderer.prototype.renderText': 'function', 'SvgRenderer.prototype.renderPart': 'function' }
  },
  markTiles: {
    label: 'mark tiles',
    late: true,
    onSkip: () => pageSkips.markTiles?.(),
    needs: {
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.puzzle.rows': 'integer',
      'Framework.app.puzzle.cols': 'integer',
      'PuzzleTools.injectSvgStyles': 'function',
      'SvgRenderer.CellSize': 'number'
    }
  },
  minimap: {
    label: 'minimap',
    late: true,
    onSkip: () => pageSkips.minimap?.(),
    needs: {
      'Framework.features.largepuzzle.updateTransform': 'function',
      'Framework.getSetting': 'function',
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.puzzle.cells': 'array',
      'PuzzleTools.puzzleToSvg': 'function',
      'SvgRenderer.CellSize': 'number'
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

// The built file's module.exports holds these names.
export { VERSION, READERS, FEATURES, LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote, MINIMAP_CORNERS, MINIMAP_SIZES, gridFrame, snapToGrid, reachPastGrid, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, panToCentre, REDRAW_WAIT_MS, TILE_CELLS, needsTiles, tileOf, tileKey, tileRect, kindOf, skipsCheck, isPerAction, createQuickChecks, usesMeasurement, SPEED_FIXES, DEFAULT_OPTIONS, OPTION_ROWS, readOptions, saveOptions, copiedSettings, pastedOptions, sizeText }

launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION, skips: pageSkips })))
