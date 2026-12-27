// The Megapack's switches: which parts run. They are kept in Tampermonkey's storage, so every SudokuPad address and every other site reads the same ones.
import { isPlainObject } from '../../lib/basics.js'

export const SWITCHES_KEY = 'megapack-switches'
// Tampermonkey's menu item that opens them.
export const MENU_LABEL = 'Choose scripts'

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

// Tampermonkey's storage, read where it is there: a page with none (a test that requires the script) has every part off. A read that throws is a fault, not "nothing saved".
/** @returns {unknown} */
export const savedSwitches = () => typeof GM_getValue === 'function' ? GM_getValue(SWITCHES_KEY, null) : null

/** @param {Record<string, true>} value */
export const saveSwitches = (value) => GM_setValue(SWITCHES_KEY, value)

/**
 * What the "All scripts" switch shows: on when every script is, off when none is, else mixed (a checkbox's `indeterminate`, unchecked, so pressing it turns every script on).
 * @param {number} on how many scripts are on
 * @param {number} total how many there are
 * @returns {{ checked: boolean, indeterminate: boolean }}
 */
export const allSwitchState = (on, total) => ({ checked: total > 0 && on === total, indeterminate: on > 0 && on < total })

/**
 * The parts that are on after some switches were set: those decide, and a part they do not name stays as it was saved.
 * @param {unknown} saved what is stored under SWITCHES_KEY
 * @param {string[]} ids every part's id
 * @param {Record<string, boolean>} changes
 * @returns {string[]}
 */
export const partsAfterChanges = (saved, ids, changes) => ids.filter((id) => (Object.hasOwn(changes, id) ? changes[id] : partsOn(saved, ids).includes(id)))
