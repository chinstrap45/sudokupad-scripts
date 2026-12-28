import { launch, onSudokuPad } from '../../lib/boot.js'
import { settingsFeature } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { runPage } from './page.js'
import { SCRIPT_ID, SCRIPT_NAME } from './names.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote } from './first-run.js'
import { MINIMAP_CORNERS, cellLinesShow, gridFrame, snapToGrid, cellsOf, filledCells, croppedFrame, reachPastGrid, scanMargins, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, roomOf, coveredBy, panToCentre } from './minimap-geometry.js'
import { skipsCheck } from './fast-reopen.js'
import { isPerAction, createQuickChecks } from './quick-checks.js'
import { REDRAW_WAIT_MS } from './minimap.js'
import { wheelPixels, zoomFactor, zoomSteps } from './board-wheel.js'
import { TILE_CELLS, needsTiles, tileOf, tileKey, tileRect, kindOf } from './mark-tiles.js'
import { SPEED_FIXES, MINIMAP_SIZES, DEFAULT_OPTIONS, OPTION_ROWS, READERS, readOptions, copiedSettings, pastedOptions } from './options.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.47'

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
  quickDrag: {
    label: 'quick drag',
    late: true,
    needs: {
      'Framework.features.largepuzzle.handleMousemove': 'function',
      'Framework.app.handleInputdown': 'function',
      'Framework.app.handleSpecialInput': 'function'
    }
  },
  markTiles: {
    label: 'mark tiles',
    late: true,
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
    needs: {
      'Framework.features.largepuzzle.rawUpdateTransform': 'function',
      'Framework.features.largepuzzle.updateTransform': 'function',
      'Framework.getSetting': 'function',
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.puzzle.cells': 'array',
      'PuzzleTools.puzzleToSvg': 'function',
      'SvgRenderer.CellSize': 'number'
    }
  },
  boardWheel: {
    label: 'two finger scroll',
    late: true,
    needs: {
      'Framework.features.largepuzzle.handleZoomInOut': 'function',
      'Framework.features.largepuzzle.rawUpdateTransform': 'function',
      'Framework.features.largepuzzle.updateTransform': 'function',
      'Framework.app.svgRenderer.getElem': 'function',
      'Framework.app.puzzle.rows': 'integer',
      'Framework.app.puzzle.cols': 'integer',
      'SvgRenderer.CellSize': 'number'
    }
  },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
  settings: settingsFeature()
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The built file's module.exports holds these names.
export { VERSION, READERS, FEATURES, LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote, MINIMAP_CORNERS, MINIMAP_SIZES, cellLinesShow, gridFrame, snapToGrid, cellsOf, filledCells, croppedFrame, reachPastGrid, scanMargins, frameOfPixels, mapSize, cornerStyle, screenToMap, mapToScreen, boxOf, roomOf, coveredBy, panToCentre, REDRAW_WAIT_MS, wheelPixels, zoomFactor, zoomSteps, TILE_CELLS, needsTiles, tileOf, tileKey, tileRect, kindOf, skipsCheck, isPerAction, createQuickChecks, SPEED_FIXES, DEFAULT_OPTIONS, OPTION_ROWS, readOptions, copiedSettings, pastedOptions }

launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION })))
