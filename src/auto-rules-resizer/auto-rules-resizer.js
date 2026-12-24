import { onSudokuPad } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { CLASS_PREFIX, FONT_BAR_ID } from './ids.js'
import { LIMITS, limitFromBox, noLimits, readLimits, saveLimits, READERS, copiedSettings } from './limits.js'
import { largestSize, rulesRoom, rulesWidth, autoFontPx, offsetFontPx, autoPaneFit, noRulesDrag, dragRulesBox, clampDrag, draggedPane, isLandscape } from './fit-math.js'
import { rulesContainer, clearFit, fitRulesPane } from './fit-pane.js'
import { SIZING_KEY_PREFIX, SIZING_INDEX_KEY, noSizing, loadSizing, openSizing, adoptSizings, saveSizing, stepSizing } from './sizing.js'
import { watchCornerDrag, watchFontHold } from './pointer-drag.js'
import { rulesPane, controlsColumn, showControls, takeOffFit, watchHover, STYLE, HOVER_CLASS } from './controls.js'
import { resetSizeIn } from './limits-dialog.js'
import { runPage, makeTrailing } from './session.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.7.127'
// A plain string constant on its own line, which guardId matches.
const SCRIPT_ID = 'auto-rules-resizer'
const SCRIPT_NAME = 'Auto Rules Resizer'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  fit: {
    label: 'rules fit',
    needs: { 'Framework.getApp': 'function', 'Framework.app.puzzle': 'object' },
    onSkip () {
      const rules = rulesPane()
      const controls = controlsColumn()
      if (rules && controls) takeOffFit(rules, controls)
      showControls(false)
    }
  },
  refit: { label: 'rules refit', needs: { 'Framework.getApp': 'function', 'Framework.app.resize': 'function' } },
  sizing: {
    label: 'saved sizing',
    needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' }
  },
  savedMaxSize: { label: 'saved max size', needs: { 'Framework.getData': 'function' } },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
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
export {
  READERS,
  VERSION,
  copiedSettings,
  LIMITS,
  limitFromBox,
  readLimits,
  saveLimits,
  noLimits,
  autoPaneFit,
  largestSize,
  rulesRoom,
  rulesContainer,
  rulesWidth,
  autoFontPx,
  offsetFontPx,
  fitRulesPane,
  clearFit,
  dragRulesBox,
  clampDrag,
  draggedPane,
  loadSizing,
  saveSizing,
  stepSizing,
  noSizing,
  SIZING_KEY_PREFIX,
  SIZING_INDEX_KEY,
  openSizing,
  adoptSizings,
  noRulesDrag,
  isLandscape,
  makeTrailing,
  resetSizeIn,
  watchCornerDrag,
  watchFontHold,
  FEATURES,
  FONT_BAR_ID,
  CLASS_PREFIX,
  STYLE,
  HOVER_CLASS,
  watchHover
}

onSudokuPad(() => runPage(scriptGuard, { id: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION }))
