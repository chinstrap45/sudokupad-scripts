import { createGuard, lackingInternals } from '../../lib/sudokupad.js'
import { SETTINGS_DIALOG_NEEDS, pastedSettings } from '../../lib/settings-dialog.js'
import { DATA_KEY, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, READERS, copiedSettings } from './page-color.js'
import { STYLE_ID, BOARD_ID, PAGE, PAGE_COLOR_VAR, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, CHIP_BUTTON_ID, buildCss } from './page-css.js'
import { runPage } from './page.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.7.108'
// A plain string constant, so the built file holds it as a `SCRIPT_ID = "<id>"` line that guardId matches.
const SCRIPT_ID = 'dark-page'
const SCRIPT_NAME = 'Dark Page'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  savedPageColor: { label: 'saved color', needs: { 'Framework.getData': 'function' } },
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
export { VERSION, READERS, DATA_KEY, copiedSettings, pastedSettings, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, buildCss, PAGE, BOARD_ID, STYLE_ID, PAGE_COLOR_VAR, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, CHIP_BUTTON_ID, lackingInternals, FEATURES }

if (typeof document !== 'undefined') runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION })
