// The Megapack's first run (spec #1933): on its first visit to each site it looks for separate copies running there and switches their parts on, once.
// Tampermonkey's storage keeps which sites were looked at, so a part the solver switches off later is never switched on again by the look.
import { partsOn, switchesFor } from './switches.js'

export const LOOKED_KEY = 'megapack-looked'
export const ANSWERED_KEY = 'megapack-answered'

/** @param {string} key @param {unknown} fallback @returns {unknown} */
function stored (key, fallback) {
  try {
    return typeof GM_getValue === 'function' ? GM_getValue(key, fallback) : fallback
  } catch {
    return fallback
  }
}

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

/**
 * The look is due on a site that has not had it. On SudokuPad it is skipped once the switches are saved, which only a solver's own Save does; on Logic Masters it is made whatever the switches say,
 * since a page sees only the copies running on it.
 * @param {string} site @param {unknown} saved the saved switches, null when there are none @param {Record<string, true>} done
 */
export const lookDue = (site, saved, done) => (site === 'sudokupad' && saved === null && !done.sudokupad) || (site === 'logic-masters' && !done['logic-masters'])

/**
 * The switches to save after a look: those that were on, and the parts with a copy.
 * @param {string[]} allIds @param {unknown} saved @param {string[]} found
 */
export const switchesAfterLook = (allIds, saved, found) => switchesFor(allIds, [...partsOn(saved, allIds), ...found])

/** @param {string[]} names @returns {string} */
export const listOf = (names) => names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

/** @param {string} site @param {string[]} names the parts switched on */
export function foundText (site, names) {
  const copies = names.length === 1 ? 'a separate script' : 'separate scripts'
  const where = site === 'logic-masters' ? ' The switches are in SudokuPad\'s settings.' : ''
  return `Puzzle Megapack switched on ${listOf(names)}, which you have as ${copies}. They take over after a reload, and then the ${names.length === 1 ? 'separate script' : 'separate scripts'} can be removed in Tampermonkey.${where}`
}

/** @param {string} site */
export const emptyText = (site) => site === 'logic-masters'
  ? 'Puzzle Megapack is installed, and everything in it is off. Its switches are in SudokuPad\'s settings.'
  : 'Puzzle Megapack is installed, and everything in it is off until you switch it on.'
