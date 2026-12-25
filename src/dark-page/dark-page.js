import { inBrowser, launch } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { DATA_KEY, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, READERS, copiedSettings } from './page-color.js'
import { STYLE_ID, BOARD_ID, BOARD_CLASS, PAGE, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, CHIP_BUTTON_ID, buildCss } from './page-css.js'
import { runPage } from './page.js'

// Keep equal to @version: GM_info is absent without Tampermonkey.
const VERSION = '0.7.138'
// A plain string constant on its own line, which guardId matches.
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

// The built file's module.exports holds these names.
export { VERSION, READERS, DATA_KEY, copiedSettings, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, buildCss, PAGE, BOARD_ID, BOARD_CLASS, STYLE_ID, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, CHIP_BUTTON_ID, FEATURES }

launch(SCRIPT_ID, () => inBrowser(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION })))
