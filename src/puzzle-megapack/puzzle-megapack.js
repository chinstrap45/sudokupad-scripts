/* eslint-env browser */
import './hold.js'
import '../adjustable-grid-labels/adjustable-grid-labels.js'
import '../auto-color-cells/auto-color-cells.js'
import '../auto-rules-resizer/auto-rules-resizer.js'
import '../dark-page/dark-page.js'
import '../large-puzzle-tools/large-puzzle-tools.js'
import '../logic-masters-list-tools/logic-masters-list-tools.js'
import '../logic-masters-puzzle-preview/logic-masters-puzzle-preview.js'
import '../pen-tool-extras/pen-tool-extras.js'
import '../penpa-redirect/penpa-redirect.js'
import '../puzzle-history/puzzle-history.js'
import '../text-anywhere/text-anywhere.js'
import '../ui-tweaks/ui-tweaks.js'
import { writeStyle } from '../../lib/basics.js'
import { inBrowser, onDocumentReady, onSudokuPad, releaseStarts, setMegapack } from '../../lib/boot.js'
import { addToPartsNote, announceParts, copiesIdle, copiesRunning } from '../../lib/separate-copy.js'
import { addSettingsEntry, SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { createGuard, NOTICE_HOST_ID } from '../../lib/sudokupad.js'
import { actionBarCss, showActionBar } from '../../lib/welcome-bar.js'
import { CORNER_TOP_PX } from '../logic-masters-list-tools/controls.js'
import { findOldCopies, saveOldCopies, savedOldCopies } from './copies.js'
import { createSwitchDialog, DIALOG_ID } from './dialog.js'
import { openPlainDialog } from './plain-dialog.js'
import { emptyText, foundText, HISTORY_STEPS_URL, historyWarning, holdsHistory, isAnswered, isChosen, listIsSeparate, listOf, lookDue, looked, markAnswered, markLooked, switchesAfterLook } from './first-run.js'
import { PARTS, partsFor, siteOf } from './sites.js'
import { MENU_LABEL, partsOn, saveSwitches, savedSwitches } from './switches.js'

const MEGAPACK_VERSION = '0.1.86'
const MEGAPACK_NAME = "ChinStrap's Puzzle Megapack"
const MEGAPACK_ID = 'puzzle-megapack'
setMegapack({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION })

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  settings: { label: 'switches', needs: SETTINGS_DIALOG_NEEDS, onSkip () { Framework.closeDialog() } },
  saved: { label: 'copy and paste', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  copies: { label: 'bar of separate copies', needs: {} }
}
const megapackGuard = createGuard({ script: MEGAPACK_ID, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, features: FEATURES })

// The button goes in first, so it is at the top of the scripts' section, above the entry of each part that is on.
/** @returns {() => void} what opens the switches */
function startSwitches () {
  const { settings, saved } = megapackGuard.features
  const open = createSwitchDialog({ guard: megapackGuard, dialogs: megapackGuard.dialogsFor(settings), feature: settings, saved, name: MEGAPACK_NAME, version: MEGAPACK_VERSION, parts: PARTS })
  addSettingsEntry(megapackGuard.dialogsFor(settings), settings, { name: MEGAPACK_ID, content: MEGAPACK_NAME, open })
  return open
}

// Tampermonkey's menu item. Where the manager has no `GM_registerMenuCommand` the Megapack starts as it does without one.
/** @param {() => void} open */
function addMenuItem (open) {
  if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(MENU_LABEL, open)
}

const openChoice = () => openPlainDialog({ name: MEGAPACK_NAME, parts: PARTS })

// SudokuPad shows no second dialog while one is open (its Start Puzzle dialog, on every load), so the switches then open in the Megapack's own dialog, over it. Switches already open stay as they are.
/** @param {() => void} open what opens the switches in SudokuPad's dialog */
function openOnSudokuPad (open) {
  if (document.getElementById(DIALOG_ID)) return
  if (document.querySelector('.dialog-overlay')) openChoice()
  else open()
}

// How long after the page is up the separate copies are looked for: each adds its entry or controls as it starts.
const SETTLE_MS = 1000
const COPIES_BAR_CLASS = 'megapack-copies-bar'

// Logic Masters List Tools' corner, the Megapack's part or a separate copy, lies over every bar. The bars stand off it as far as off the window's foot elsewhere.
// `:has()` on <body> is safe on Logic Masters: what makes it slow on SudokuPad is a board that adds a node for every mark.
const BAR_GAP_PX = 8
const CLEAR_OF_CORNER_CSS = `body:has(#lm-list-tools) #${NOTICE_HOST_ID} { bottom: ${CORNER_TOP_PX + BAR_GAP_PX}px !important; }`

/** @param {string[]} ids @returns {string[]} the names of those parts */
const namesOf = (ids) => ids.map((id) => PARTS.find((part) => part.id === id)?.name ?? id)

const ALL_IDS = PARTS.map(({ id }) => id)

// One bar names the separate copies found. Puzzle History alone has words and a button of its own: its list goes with its script.
/** @param {string[]} ids the parts that have a separate copy */
function showCopiesBar (ids) {
  if (ids.length === 0) return
  const names = namesOf(ids)
  const list = listOf(names)
  writeStyle(`${COPIES_BAR_CLASS}-style`, actionBarCss(COPIES_BAR_CLASS, 'history-steps'))
  showActionBar({
    feature: megapackGuard.features.copies,
    className: COPIES_BAR_CLASS,
    attribute: ['data-megapack-copies', ids.join(' ')],
    text: `${MEGAPACK_NAME} runs ${list}, so the separate ${names.length === 1 ? 'script' : 'scripts'} can be removed in Tampermonkey.${historyWarning(ids, false)}`,
    hideOnBoardPress: true,
    action: holdsHistory(ids) ? { act: 'history-steps', label: 'Show the steps' } : undefined,
    onAction: () => { window.open(HISTORY_STEPS_URL, '_blank', 'noopener') },
    onDismiss () {}
  })
}

const WELCOME_BAR_CLASS = 'megapack-welcome-bar'

// The bar of the first run: what the look found, or that everything is off. Its button opens the switches, and it comes back on every load until the button or its × answers it.
/** @param {{ text: string, ids: string[], open: () => void }} bar */
function showWelcomeBar ({ text, ids, open }) {
  writeStyle(`${WELCOME_BAR_CLASS}-style`, actionBarCss(WELCOME_BAR_CLASS, 'open-switches'))
  showActionBar({ feature: megapackGuard.features.copies, className: WELCOME_BAR_CLASS, attribute: ['data-megapack-welcome', ids.join(' ')], text, hideOnBoardPress: true, action: { act: 'open-switches', label: 'Open the switches' }, onAction: () => { markAnswered(); open() }, onDismiss: markAnswered })
}

/**
 * The first look at a site: the parts with a separate copy running here are switched on for the next load. The settings are the copies' own, kept under their own keys.
 * @param {string} site @param {string[]} running the parts the Megapack runs on this page, which the look must not mistake for copies @param {string[] | null} entries @param {() => void} open
 */
function firstLook (site, running, entries, open) {
  const found = lookForCopies(partsFor(location), running, entries)
  markLooked(site)
  if (found.length === 0) return
  saveSwitches(switchesAfterLook(ALL_IDS, savedSwitches(), found))
  addToPartsNote(found)
  markAnswered()
  showWelcomeBar({ text: foundText(site, namesOf(found)) + historyWarning(found, listIsSeparate(site, copiesRunning())), ids: found, open })
}

// Looks for the older separate copies, keeps which parts they are in Tampermonkey's storage so the next loads hold those parts back, and returns the parts that have any copy.
/** @param {string[]} onHere @param {string[]} running @param {string[] | null} entries the settings entries, null where the page has none to list */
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
// A part with a separate copy is started only when the copy is a newer one that has not started first, and an older copy keeps its part off, until the look finds the copy gone: the part then starts
// on that load, a second or so late.
inBrowser(() => {
  const starts = releaseStarts()
  const onHereNow = () => partsFor(location).filter((part) => partsOn(savedSwitches(), ALL_IDS).includes(part))
  const onHere = onHereNow()
  const held = [...savedOldCopies(), ...copiesRunning()]
  const running = onHere.filter((part) => !held.includes(part))
  announceParts({ note: onHere, running })
  /** @param {string[]} ids */
  const startParts = (ids) => {
    for (const id of ids) {
      try {
        starts.get(id)?.()
      } catch (error) {
        console.error(`${MEGAPACK_NAME} ${MEGAPACK_VERSION}: ${id} did not start`, error)
      }
    }
  }
  // After a look, which saves the older copies still here and may have switched parts on.
  const startFreed = () => {
    const stillHeld = [...running, ...savedOldCopies(), ...copiesRunning()]
    const freed = onHere.filter((part) => !stillHeld.includes(part))
    if (freed.length === 0) return
    announceParts({ note: onHereNow(), running: [...running, ...freed] })
    startParts(freed)
  }
  const site = siteOf(location)
  // The step after the page has settled, the same on both sites. `entries` is the settings entries, null where the page has none to list.
  /** @param {string[] | null} entries @param {() => void} open */
  const afterLoad = (entries, open) => {
    if (lookDue(site, isChosen(), looked())) firstLook(site, running, entries, open)
    else showCopiesBar(lookForCopies(onHere, running, entries))
    startFreed()
    if (!isAnswered() && partsOn(savedSwitches(), ALL_IDS).length === 0) showWelcomeBar({ text: emptyText(site), ids: [], open })
  }
  if (site === 'sudokupad') {
    onSudokuPad(() => megapackGuard.start(() => {
      const dialog = startSwitches()
      const open = () => megapackGuard.features.settings.run(() => openOnSudokuPad(dialog))
      addMenuItem(open)
      setTimeout(() => afterLoad((Framework.settingsOpts ?? []).map(({ name }) => name), open), SETTLE_MS)
    }), { keepSnow: true })
  } else if (site === 'logic-masters') {
    addMenuItem(openChoice)
    onDocumentReady(() => {
      writeStyle('megapack-corner-style', CLEAR_OF_CORNER_CSS)
      setTimeout(() => afterLoad(null, openChoice), SETTLE_MS)
    })
  }
  // A Penpa+ page the redirect leaves at once gets an item that is never used.
  if (site === 'penpa') addMenuItem(openChoice)
  startParts(running)
})
