// What a Save of the switches writes to Tampermonkey's storage, which every address of every site reads: the switches, and the mark that the solver chose them.
import { snapshotStore } from '../../lib/settings-dialog.js'
import { CHOSEN_KEY, markChosen } from './first-run.js'
import { saveSwitches, switchesFor, SWITCHES_KEY } from './switches.js'

export const MENU_LABEL = 'Choose scripts'

// Tampermonkey's storage as the dialog's snapshot reads it: a failed Save puts the earlier switches back.
const store = {
  getData: (/** @type {string} */ key) => GM_getValue(key, null),
  setData: (/** @type {string} */ key, /** @type {unknown} */ value) => GM_setValue(key, value),
  removeData: (/** @type {string} */ key) => GM_deleteValue(key)
}

/** @param {string[]} ids every part's id @param {string[]} chosen the ids that are on */
export function saveChoice (ids, chosen) {
  saveSwitches(switchesFor(ids, chosen))
  markChosen()
}

export const snapshotChoice = () => snapshotStore(store, [SWITCHES_KEY, CHOSEN_KEY])
