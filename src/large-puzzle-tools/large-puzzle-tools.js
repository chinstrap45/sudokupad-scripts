import { onSudokuPad } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { runPage } from './page.js'
import { SCRIPT_ID, SCRIPT_NAME } from './names.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote } from './first-run.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.1.3'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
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
// The script has no setting yet, so nothing is copied or pasted.
const READERS = {}

export { VERSION, READERS, FEATURES, LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow, largePuzzleNote }

onSudokuPad(() => runPage(scriptGuard, { name: SCRIPT_NAME, version: VERSION }))
