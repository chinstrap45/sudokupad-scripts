// What a Save of the switches writes to Tampermonkey's storage, which every address of every site reads: the switches, and the mark that the solver chose them.
import { snapshotStore } from '../../lib/settings-dialog.js'
import { CHOSEN_KEY, markChosen } from './first-run.js'
import { partsAfterChanges, savedSwitches, saveSwitches, switchesFor, SWITCHES_KEY } from './switches.js'

export const MENU_LABEL = 'Choose scripts'

// Tampermonkey's storage as the dialog's snapshot reads it: a failed Save puts the earlier switches back.
const store = {
  getData: (/** @type {string} */ key) => GM_getValue(key, null),
  setData: (/** @type {string} */ key, /** @type {unknown} */ value) => GM_setValue(key, value),
  removeData: (/** @type {string} */ key) => GM_deleteValue(key)
}

/** @param {string[]} ids every part's id @param {Record<string, boolean>} changes the switches set here; the others stay as they are saved now, by another tab too */
export function saveChoice (ids, changes) {
  saveSwitches(switchesFor(ids, partsAfterChanges(savedSwitches(), ids, changes)))
  markChosen()
}

export const snapshotChoice = () => snapshotStore(store, [SWITCHES_KEY, CHOSEN_KEY])
