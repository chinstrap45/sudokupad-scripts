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
import { writeStyle } from '../../lib/basics.js'
import { inBrowser, onDocumentReady, onSudokuPad, releaseStarts, setMegapack } from '../../lib/boot.js'
import { announceParts, copiesIdle, copiesRunning } from '../../lib/separate-copy.js'
import { addSettingsEntry, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { findOldCopies, saveOldCopies, savedOldCopies } from './copies.js'
import { createSwitchDialog } from './dialog.js'
import { PARTS, partsFor, siteOf } from './sites.js'
import { partsOn, savedSwitches } from './switches.js'

const MEGAPACK_VERSION = '0.1.13'
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
const MEGAPACK_ID = 'puzzle-megapack'
setMegapack({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION })
export { PARTS, partsFor, siteOf }
export { partsOn, switchesFor } from './switches.js'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  settings: { label: 'switches', needs: SETTINGS_DIALOG_NEEDS, onSkip () { Framework.closeDialog() } },
  copies: { label: 'bar of separate copies', needs: {} }
}
const megapackGuard = createGuard({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, features: FEATURES })

// The button goes in first, so it is at the top of the scripts' section, above the entry of each part that is on.
/** @param {string[]} on */
function startSwitches (on) {
  const { settings } = megapackGuard.features
  const open = createSwitchDialog({ guard: megapackGuard, dialogs: megapackGuard.dialogsFor(settings), feature: settings, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, parts: PARTS, on })
  addSettingsEntry(megapackGuard.dialogsFor(settings), settings, { name: MEGAPACK_ID, content: MEGAPACK_NAME, open })
}

// How long after the page is up the separate copies are looked for: each adds its entry or controls as it starts.
const SETTLE_MS = 1000
const COPIES_BAR_CLASS = 'megapack-copies-bar'

// One bar names the separate copies found, with no word of its own for any of them.
/** @param {string[]} ids the parts that have a separate copy */
function showCopiesBar (ids) {
  if (ids.length === 0) return
  const names = ids.map((id) => PARTS.find((part) => part.id === id)?.name ?? id)
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  writeStyle(`${COPIES_BAR_CLASS}-style`, actionBarCss(COPIES_BAR_CLASS, 'none'))
  showActionBar({
    feature: megapackGuard.features.copies,
    className: COPIES_BAR_CLASS,
    attribute: ['data-megapack-copies', ids.join(' ')],
    text: `${MEGAPACK_NAME} runs ${list}, so the separate ${names.length === 1 ? 'script' : 'scripts'} can be removed in Tampermonkey.`,
    onDismiss () {}
  })
}

// Looks for the older separate copies, keeps which parts they are in Tampermonkey's storage so the next loads hold those parts back, and returns the parts that have any copy.
/** @param {string[]} onHere @param {string[]} running @param {string[]} entries */
function lookForCopies (onHere, running, entries) {
  const aware = [...copiesRunning(), ...copiesIdle()]
  const { checked, old } = findOldCopies({
    parts: PARTS.filter(({ id }) => onHere.includes(id)),
    running,
    aware,
    entries,
    count: (selector) => document.querySelectorAll(selector).length
  })
  const saved = savedOldCopies()
  const next = [...saved.filter((id) => !checked.includes(id)), ...old]
  if (next.join() !== saved.join()) saveOldCopies(next)
  return onHere.filter((id) => aware.includes(id) || next.includes(id))
}

// A part that is off is never started, so it adds nothing to the page. A part that throws while it starts leaves the others running.
// A part with a separate copy is started only when the copy is a newer one that has not started first, and an older copy keeps its part off.
inBrowser(() => {
  const starts = releaseStarts()
  const on = partsOn(savedSwitches(), PARTS.map(({ id }) => id))
  const onHere = partsFor(location).filter((part) => on.includes(part))
  const held = [...savedOldCopies(), ...copiesRunning()]
  const running = onHere.filter((part) => !held.includes(part))
  announceParts({ note: onHere, running })
  const site = siteOf(location)
  if (site === 'sudokupad') {
    onSudokuPad(() => megapackGuard.start(() => {
      startSwitches(on)
      setTimeout(() => showCopiesBar(lookForCopies(onHere, running, (Framework.settingsOpts ?? []).map(({ name }) => name))), SETTLE_MS)
    }))
  } else if (site === 'logic-masters') {
    onDocumentReady(() => setTimeout(() => lookForCopies(onHere, running, []), SETTLE_MS))
  }
  for (const id of running) {
    try {
      starts.get(id)?.()
    } catch (error) {
      console.error(`${MEGAPACK_NAME} ${MEGAPACK_VERSION}: ${id} did not start`, error)
    }
  }
})
