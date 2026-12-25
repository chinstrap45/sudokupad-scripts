import { showSettingsDialog, snapshotStore, SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { markChosen } from './first-run.js'
import { partsOn, saveSwitches, savedSwitches, switchesFor, SWITCHES_KEY } from './switches.js'

export const CLASS_PREFIX = 'megapack-'
const DIALOG_ID = `${CLASS_PREFIX}dialog`
const SITE_NAMES = { sudokupad: 'SudokuPad', 'logic-masters': 'Logic Masters', penpa: 'Penpa+' }

// A part for another site says where it runs, since a switch for it on SudokuPad otherwise looks like it does nothing here.
/** @param {import('./sites.js').Site[]} sites */
const hint = (sites) => sites.length === 1 && sites[0] === 'sudokupad' ? '' : `<small>Runs on ${sites.map((site) => SITE_NAMES[site]).join(' and ')}.</small>`

const DIALOG_CSS = [
  `#${DIALOG_ID} .${CLASS_PREFIX}option { display: flex; margin: 6px 0; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}option small { display: block; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}note { margin: 0 0 10px; }`
].join('\n')

// Tampermonkey's storage under the dialog's snapshot: a failed Save puts the earlier switches back.
const store = {
  getData: (/** @type {string} */ key) => GM_getValue(key, null),
  setData: (/** @type {string} */ key, /** @type {unknown} */ value) => GM_setValue(key, value),
  removeData: (/** @type {string} */ key) => GM_deleteValue(key)
}

/**
 * Returns what opens the dialog of switches, one for each part. It shows the switches as saved when it opens, which a first look since the page loaded may have changed.
 * @param {{ guard: ReturnType<typeof import('../../lib/sudokupad.js').createGuard>, dialogs: any, feature: Feature, name: string, version: string, parts: { id: string, name: string, sites: import('./sites.js').Site[] }[] }} context
 */
export function createSwitchDialog ({ guard, dialogs, feature, name, version, parts }) {
  const ids = parts.map(({ id }) => id)
  const saved = () => partsOn(savedSwitches(), ids)
  return function openDialog () {
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name,
      version,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: `${DIALOG_ID}-style`,
      css: DIALOG_CSS,
      copyPaste: false,
      feature,
      snapshot: () => snapshotStore(store, [SWITCHES_KEY]),
      changed: () => checked().join() !== saved().join(),
      save: () => {
        const chosen = checked()
        saveSwitches(switchesFor(ids, chosen))
        markChosen()
      }
    })
    if (!body) return
    body.innerHTML = `<p class="${CLASS_PREFIX}note">Each switch is one script. A change takes effect after you reload the page.</p>` +
      parts.map((part) => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-part="${part.id}"${saved().includes(part.id) ? ' checked' : ''}><span>${part.name}${hint(part.sites)}</span></label>`).join('')
    function checked () {
      return ids.filter((id) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-part="${id}"]`)).checked)
    }
  }
}
