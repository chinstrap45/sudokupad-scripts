import { SETTINGS_DIALOG_NEEDS, pastedSettings } from '../../lib/settings-dialog.js'
import { createGuard, lackingInternals } from '../../lib/sudokupad.js'
import { welcomeBarFeature } from '../../lib/welcome-bar.js'
import { FONT_BAR_ID } from './ids.js'
import { LIMITS, limitFromBox, noLimits, readLimits, saveLimits, READERS, copiedSettings } from './limits.js'
import { largestSize, rulesRoom, rulesWidth, autoFontPx, offsetFontPx, autoPaneFit, noRulesDrag, dragRulesBox, clampDrag, draggedPane, isLandscape } from './fit-math.js'
import { rulesContainer, clearFit, fitRulesPane } from './fit-pane.js'
import { SIZING_KEY_PREFIX, SIZING_INDEX_KEY, noSizing, loadSizing, openSizing, adoptSizings, saveSizing, stepSizing } from './sizing.js'
import { makeTrailing, watchCornerDrag } from './pointer-drag.js'
import { rulesPane, controlsColumn, showControls, takeOffFit } from './controls.js'
import { runRules } from './session.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.7.113'
// A plain string constant, so the built file holds it as a `SCRIPT_ID = "<id>"` line that guardId matches.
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

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export {
  READERS, VERSION, copiedSettings, pastedSettings, LIMITS, limitFromBox, readLimits, saveLimits, noLimits, autoPaneFit, largestSize, rulesRoom, rulesContainer, rulesWidth,
  autoFontPx, offsetFontPx, fitRulesPane, clearFit, dragRulesBox, clampDrag, draggedPane, loadSizing, saveSizing, stepSizing, noSizing, SIZING_KEY_PREFIX, SIZING_INDEX_KEY,
  openSizing, adoptSizings, noRulesDrag, isLandscape, makeTrailing, watchCornerDrag, lackingInternals, FEATURES, FONT_BAR_ID
}

// Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
// that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
function boot () {
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })
  runRules({ guard: scriptGuard, features: scriptGuard.features, script: { id: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION } })
}

if (typeof document !== 'undefined') boot()
