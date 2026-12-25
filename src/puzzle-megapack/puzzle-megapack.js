/* eslint-env browser */
import './hold.js'
import '../adjustable-grid-labels/adjustable-grid-labels.js'
import '../auto-color-cells/auto-color-cells.js'
import '../auto-rules-resizer/auto-rules-resizer.js'
import '../dark-page/dark-page.js'
import '../logic-masters-list-tools/logic-masters-list-tools.js'
import '../logic-masters-puzzle-preview/logic-masters-puzzle-preview.js'
import '../pen-tool-extras/pen-tool-extras.js'
import '../penpa-redirect/penpa-redirect.js'
import '../puzzle-history/puzzle-history.js'
import '../text-anywhere/text-anywhere.js'
import '../ui-tweaks/ui-tweaks.js'
import { inBrowser, onSudokuPad, releaseStarts, setMegapack } from '../../lib/boot.js'
import { addSettingsEntry, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { createSwitchDialog } from './dialog.js'
import { PARTS, partsFor, siteOf } from './sites.js'
import { partsOn, savedSwitches } from './switches.js'

const MEGAPACK_VERSION = '0.1.6'
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
const MEGAPACK_ID = 'puzzle-megapack'
setMegapack({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION })
export { PARTS, partsFor, siteOf }
export { partsOn, switchesFor } from './switches.js'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  settings: { label: 'switches', needs: SETTINGS_DIALOG_NEEDS, onSkip () { Framework.closeDialog() } }
}
const megapackGuard = createGuard({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, features: FEATURES })

// The button goes in first, so it is at the top of the scripts' section, above the entry of each part that is on.
/** @param {string[]} on */
function startSwitches (on) {
  const { settings } = megapackGuard.features
  const open = createSwitchDialog({ guard: megapackGuard, dialogs: megapackGuard.dialogsFor(settings), feature: settings, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, parts: PARTS, on })
  addSettingsEntry(megapackGuard.dialogsFor(settings), settings, { name: MEGAPACK_ID, content: MEGAPACK_NAME, open })
}

// A part that is off is never started, so it adds nothing to the page. A part that throws while it starts leaves the others running.
inBrowser(() => {
  const starts = releaseStarts()
  const on = partsOn(savedSwitches(), PARTS.map(({ id }) => id))
  if (siteOf(location) === 'sudokupad') onSudokuPad(() => megapackGuard.start(() => startSwitches(on)))
  for (const id of partsFor(location).filter((part) => on.includes(part))) {
    try {
      starts.get(id)?.()
    } catch (error) {
      console.error(`${MEGAPACK_NAME} ${MEGAPACK_VERSION}: ${id} did not start`, error)
    }
  }
})
