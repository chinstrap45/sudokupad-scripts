import { launch, onSudokuPad } from '../../lib/boot.js'
import { settingsFeature } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { CLASS_PREFIX, FONT_BAR_ID } from './ids.js'
import { LIMITS, limitFromBox, emptyLimits, readLimits, READERS, copiedSettings } from './limits.js'
import { largestSize, rulesRoom, rulesWidth, autoFontPx, offsetFontPx, autoPaneFit, noRulesDrag, madeFor, dragRulesBox, clampDrag, draggedPane, isLandscape } from './fit-math.js'
import { rulesContainer, clearFit, fitRulesPane } from './fit-pane.js'
import { ruleSets } from './rule-sets.js'
import { SIZING_KEY_PREFIX, SIZING_INDEX_KEY, noSizing, loadSizing, openSizing, adoptSizings, saveSizing, savePart, saveBase, stepSizing } from './sizing.js'
import { watchCornerDrag, watchFontHold } from './pointer-drag.js'
import { rulesPane, controlsColumn, showControls, takeOffFit, watchHover, HOVER_CLASS } from './controls.js'
import { resetSizeIn } from './limits-dialog.js'
import { runPage, makeTrailing } from './session.js'

// Keep equal to @version: GM_info is absent without Tampermonkey.
const VERSION = '0.7.165'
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
  sets: { label: 'fit to every set of rules', needs: { 'Framework.getApp': 'function', 'Framework.app.puzzle.getRules': 'function' } },
  sizing: {
    label: 'saved sizing',
    needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' }
  },
  savedMaxSize: { label: 'saved max size', needs: { 'Framework.getData': 'function' } },
  welcomeBar: welcomeBarFeature(SCRIPT_ID),
  settings: settingsFeature({ saves: true })
}
const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The built file's module.exports holds these names.
export {
  READERS,
  VERSION,
  copiedSettings,
  LIMITS,
  limitFromBox,
  readLimits,
  emptyLimits,
  autoPaneFit,
  largestSize,
  rulesRoom,
  rulesContainer,
  rulesWidth,
  autoFontPx,
  offsetFontPx,
  fitRulesPane,
  madeFor,
  ruleSets,
  clearFit,
  dragRulesBox,
  clampDrag,
  draggedPane,
  loadSizing,
  saveSizing,
  savePart,
  saveBase,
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
  HOVER_CLASS,
  watchHover
}

launch(SCRIPT_ID, () => onSudokuPad(() => runPage(scriptGuard, { id: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION })))
