// The Megapack's first run (spec #1933): on its first visit to each site it looks for separate copies running there and switches their parts on, once.
// Tampermonkey's storage keeps which sites were looked at, so a part the solver switches off later is never switched on again by the look.
import { MENU_LABEL, partsOn, switchesFor } from './switches.js'

const LOOKED_KEY = 'megapack-looked'
export const ANSWERED_KEY = 'megapack-answered'
export const CHOSEN_KEY = 'megapack-chosen'

// Tampermonkey's storage, read where it is there: a page with none (a test that requires the script) has nothing saved. A read that throws is a fault, not "nothing saved".
/** @param {string} key @param {unknown} fallback @returns {unknown} */
const stored = (key, fallback) => typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : fallback

/** @returns {Record<string, true>} the sites that have had their look */
export function looked () {
  const saved = stored(LOOKED_KEY, null)
  return saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? /** @type {Record<string, true>} */ (saved) : {}
}

/** @param {string} site */
export const markLooked = (site) => GM_setValue(LOOKED_KEY, { ...looked(), [site]: true })

/** @returns {boolean} whether the bar of the first run was answered (a press of its button or its ×) */
export const isAnswered = () => stored(ANSWERED_KEY, false) === true

export const markAnswered = () => GM_setValue(ANSWERED_KEY, true)

/** @returns {boolean} whether the solver has saved the switches in the dialog, which no look overwrites */
export const isChosen = () => stored(CHOSEN_KEY, false) === true

export const markChosen = () => GM_setValue(CHOSEN_KEY, true)

/**
 * The look is due on a site that has not had it. On SudokuPad it is skipped once the solver has saved the switches in the dialog (a look on Logic Masters saves switches too, and does not stop it);
 * on Logic Masters it is made whatever the switches say, since a page sees only the copies running on it.
 * @param {string} site @param {boolean} chosen whether the solver has saved the switches @param {Record<string, true>} done
 */
export const lookDue = (site, chosen, done) => (site === 'sudokupad' && !chosen && !done.sudokupad) || (site === 'logic-masters' && !done['logic-masters'])

/**
 * The switches to save after a look: those that were on, and the parts with a copy.
 * @param {string[]} allIds @param {unknown} saved @param {string[]} found
 */
export const switchesAfterLook = (allIds, saved, found) => switchesFor(allIds, [...partsOn(saved, allIds), ...found])

/** @param {string[]} names @returns {string} */
export const listOf = (names) => names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

const ON_LOGIC_MASTERS = `Its switches are in Tampermonkey's menu, under "${MENU_LABEL}".`

/** @param {string} site @param {string[]} names the parts switched on */
export function foundText (site, names) {
  const copies = names.length === 1 ? 'a separate script' : 'separate scripts'
  const where = site === 'logic-masters' ? ` ${ON_LOGIC_MASTERS}` : ''
  return `Puzzle Megapack switched on ${listOf(names)}, which you have as ${copies}. They take over after a reload, and then the ${names.length === 1 ? 'separate script' : 'separate scripts'} can be removed in Tampermonkey.${where}`
}

const HISTORY_ID = 'puzzle-history'
// The whole of the steps, for the second bar's: its first one switches the part off, and no bar shows on the load after.
export const HISTORY_STEPS_URL = 'https://github.com/chinstrap45/sudokupad-scripts/blob/main/docs/puzzle-history.md#moving-to-the-puzzle-megapack'

/**
 * What to do before the separate Puzzle History is removed, with a space ahead, or nothing when it is not among the copies: its list is in its own Tampermonkey storage, which the Megapack cannot read (ADR 0016).
 * The file is loaded before the script is removed, so nothing is deleted until its rows are seen in the Megapack.
 * @param {string[]} ids the parts with a separate copy @param {boolean} listOpens whether the list on this page is the separate script's
 */
export function historyWarning (ids, listOpens) {
  if (!holdsHistory(ids)) return ''
  const steps = listOpens
    ? 'press Save all in its list, reload, and'
    : `if you have not saved them to a file yet, switch Puzzle History off under "${MENU_LABEL}" in Tampermonkey's menu, reload SudokuPad, press Save all in its list, switch Puzzle History on again and reload; then`
  return ` Removing the separate Puzzle History deletes its list and backups, so move them first: ${steps} press Load a file in the Megapack's list.`
}

/** @param {string[]} ids the parts with a separate copy */
export const holdsHistory = (ids) => ids.includes(HISTORY_ID)

/** @param {string} site @param {string[]} running the separate copies running on this page */
export const listIsSeparate = (site, running) => site === 'sudokupad' && holdsHistory(running)

/** @param {string} site */
export const emptyText = (site) => site === 'logic-masters'
  ? `Puzzle Megapack is installed, and everything in it is off. ${ON_LOGIC_MASTERS}`
  : 'Puzzle Megapack is installed, and everything in it is off until you switch it on.'
