import { DIALOG_RULE, showSettingsDialog, SWITCH_CLASS } from '../../lib/settings-dialog.js'
import { saveChoice, snapshotChoice } from './choice.js'
import { allSwitchState, partsOn, savedSwitches } from './switches.js'
import { copyPasteOf, NOT_CARRIED_NOTE } from './transfer.js'

export const CLASS_PREFIX = 'megapack-'
export const DIALOG_ID = `${CLASS_PREFIX}dialog`
const SITE_NAMES = { sudokupad: 'SudokuPad', 'logic-masters': 'Logic Masters', penpa: 'Penpa+' }

// A part for another site says where it runs, since a switch for it on SudokuPad otherwise looks like it does nothing here.
/** @param {import('./sites.js').Site[]} sites */
const hint = (sites) => sites.length === 1 && sites[0] === 'sudokupad' ? '' : `<small>Runs on ${sites.map((site) => SITE_NAMES[site]).join(' and ')}.</small>`

export const DIALOG_CSS = [
  `#${DIALOG_ID} .${CLASS_PREFIX}option { display: flex; margin: 6px 0; }`,
  // A summary is one line at the dialog's normal width.
  `#${DIALOG_ID} .${CLASS_PREFIX}option small { display: block; white-space: nowrap; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}all { padding-bottom: 8px; border-bottom: 1px solid ${DIALOG_RULE}; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}note { margin: 0 0 10px; }`
].join('\n')

/**
 * The switches: a note, the "All scripts" switch, and one switch for each part with its summary under its name.
 * @param {{ id: string, name: string, summary: string, sites: import('./sites.js').Site[] }[]} parts
 * @param {string[]} on the ids that are on
 * @param {string} [moreNote] a line under the note
 */
export const switchesHtml = (parts, on, moreNote = '') =>
  `<p class="${CLASS_PREFIX}note">Each switch is one script. A change takes effect after you reload the page.${moreNote ? `<br><small>${moreNote}</small>` : ''}</p>` +
  `<label class="${CLASS_PREFIX}option ${CLASS_PREFIX}all"><input type="checkbox" class="${SWITCH_CLASS}" data-all><span>All scripts</span></label>` +
  parts.map((part) => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-part="${part.id}"${on.includes(part.id) ? ' checked' : ''}><span>${part.name}<small>${part.summary}</small>${hint(part.sites)}</span></label>`).join('')

/**
 * Makes "All scripts" follow the switches and the switches follow it, and returns how to read what was changed and how to set them. Nothing is stored here.
 * @param {HTMLElement} body
 * @param {string[]} ids
 */
export function wireSwitches (body, ids) {
  const all = /** @type {HTMLInputElement} */ (body.querySelector('[data-all]'))
  const boxes = ids.map((id) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-part="${id}"]`)))
  const checked = () => ids.filter((id, i) => boxes[i].checked)
  let shown = checked()
  const showAll = () => Object.assign(all, allSwitchState(boxes.filter((box) => box.checked).length, boxes.length))
  body.addEventListener('change', (event) => {
    if (event.target === all) for (const box of boxes) box.checked = all.checked
    showAll()
  })
  showAll()
  return {
    /** @returns {Record<string, boolean>} the switches that differ from what the dialog last showed as saved, so a Save leaves what another tab saved */
    changes: () => Object.fromEntries(ids.map((id, i) => /** @type {const} */ ([id, boxes[i].checked])).filter(([id, on]) => on !== shown.includes(id))),
    /** @param {string[]} on */
    show (on) {
      boxes.forEach((box, i) => { box.checked = on.includes(ids[i]) })
      shown = checked()
      showAll()
    }
  }
}

/**
 * Returns what opens the dialog of switches, one for each part. It shows the switches as saved when it opens, which a first look since the page loaded may have changed.
 * Copy and Paste carry the switches and every script's settings, which SudokuPad's page holds (`transfer.js`).
 * @param {{ guard: Guard, dialogs: any, feature: Feature, saved: Feature, name: string, version: string, parts: { id: string, name: string, summary: string, sites: import('./sites.js').Site[] }[] }} context
 */
export function createSwitchDialog ({ guard, dialogs, feature, saved, name, version, parts }) {
  const ids = parts.map(({ id }) => id)
  const savedOn = () => partsOn(savedSwitches(), ids)
  const pageStore = guard.storeFor(saved)
  return function openDialog () {
    /** @type {ReturnType<typeof wireSwitches> | null} */
    let wired = null
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name,
      version,
      helpLabel: 'Homepage',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: `${DIALOG_ID}-style`,
      css: DIALOG_CSS,
      copyPaste: copyPasteOf({ ids, pageStore, feature: saved }, (on) => wired?.show(on)),
      feature,
      snapshot: snapshotChoice,
      changed: () => Object.keys(wired.changes()).length > 0,
      save: () => saveChoice(ids, wired.changes())
    })
    if (!body) return
    body.innerHTML = switchesHtml(parts, savedOn(), `Copy and Paste move the switches and every script's settings to another browser. ${NOT_CARRIED_NOTE}`)
    wired = wireSwitches(body, ids)
  }
}
