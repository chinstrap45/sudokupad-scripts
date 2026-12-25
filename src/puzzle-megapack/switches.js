// The Megapack's switches: which parts run. They are kept in Tampermonkey's storage, so every SudokuPad address and every other site reads the same ones.
import { isPlainObject } from '../../lib/basics.js'

export const SWITCHES_KEY = 'megapack-switches'

/**
 * A part the saved switches do not name is off, and so is anything that is not `true`, so an update that adds a part never turns it on.
 * @param {unknown} saved what was stored under SWITCHES_KEY
 * @param {string[]} ids the ids of the parts that run on this page
 * @returns {string[]} the ids of the parts that are on
 */
export const partsOn = (saved, ids) => ids.filter((id) => isPlainObject(saved) && /** @type {Record<string, unknown>} */ (saved)[id] === true)

/**
 * @param {string[]} allIds every part's id
 * @param {string[]} on the ids that are on
 * @returns {Record<string, true>} the value to store: only the parts that are on
 */
export const switchesFor = (allIds, on) => Object.fromEntries(allIds.filter((id) => on.includes(id)).map((id) => [id, true]))

// Tampermonkey's storage, read where it is there: a page with none (a test that requires the script) has every part off.
/** @returns {unknown} */
export function savedSwitches () {
  try {
    return typeof GM_getValue === 'function' ? GM_getValue(SWITCHES_KEY, null) : null
  } catch {
    return null
  }
}

/** @param {Record<string, true>} value */
export const saveSwitches = (value) => GM_setValue(SWITCHES_KEY, value)
