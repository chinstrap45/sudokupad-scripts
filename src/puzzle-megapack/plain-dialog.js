// The switches where SudokuPad's dialog cannot show them (Logic Masters, Penpa+, and SudokuPad while another of its dialogs is open): the same rows in a dialog of the Megapack's own, saved to the same storage.
import { writeStyle } from '../../lib/basics.js'
import { HOMEPAGE_URL, writeOrRestore } from '../../lib/settings-dialog.js'
import { saveChoice, snapshotChoice } from './choice.js'
import { CLASS_PREFIX, DIALOG_CSS, DIALOG_ID, switchesHtml, wireSwitches } from './dialog.js'
import { partsOn, savedSwitches } from './switches.js'

const PLAIN_ID = `${CLASS_PREFIX}plain`
const PLAIN_CSS = [
  `#${PLAIN_ID} { font: 15px/1.4 sans-serif; color: #222; width: min(460px, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow: auto; border: 1px solid #aaa; border-radius: 8px; padding: 16px 20px; }`,
  `#${PLAIN_ID} h2 { margin: 0 0 10px; font-size: 18px; }`,
  `#${PLAIN_ID} small { color: #555; }`,
  // On SudokuPad the switch class draws SudokuPad's own toggle over the checkbox.
  `#${PLAIN_ID} input::after { content: none; }`,
  `#${PLAIN_ID} .${CLASS_PREFIX}buttons { display: flex; gap: 8px; margin-top: 14px; }`,
  `#${PLAIN_ID} .${CLASS_PREFIX}buttons button { font: inherit; width: auto; height: auto; padding: 4px 14px; cursor: pointer; }`,
  `#${PLAIN_ID} .${CLASS_PREFIX}buttons a { align-self: center; margin-left: auto; color: #555; }`,
  `#${PLAIN_ID} .${CLASS_PREFIX}status { color: #b3261e; min-height: 1.4em; margin-top: 6px; }`
].join('\n')

/**
 * Opens the dialog of switches, one for each part, over the page. Save stores them as the SudokuPad dialog does; a failed Save keeps the dialog open and says why.
 * @param {{ name: string, parts: { id: string, name: string, summary: string, sites: import('./sites.js').Site[] }[] }} context
 */
export function openPlainDialog ({ name, parts }) {
  if (document.getElementById(PLAIN_ID)) return
  const ids = parts.map(({ id }) => id)
  writeStyle(`${PLAIN_ID}-style`, `${PLAIN_CSS}\n${DIALOG_CSS}`)
  const box = document.createElement('dialog')
  box.id = PLAIN_ID
  box.setAttribute('aria-label', name)
  box.innerHTML = `<h2>${name}</h2><div id="${DIALOG_ID}"></div><div class="${CLASS_PREFIX}status" role="alert"></div>` +
    `<div class="${CLASS_PREFIX}buttons"><button type="button" data-act="save">Save</button><button type="button" data-act="cancel">Cancel</button><a href="${HOMEPAGE_URL}" target="_blank" rel="noopener">Homepage</a></div>`
  const body = /** @type {HTMLElement} */ (box.querySelector(`#${DIALOG_ID}`))
  body.innerHTML = switchesHtml(parts, partsOn(savedSwitches(), ids), 'Copy and Paste of the settings are in SudokuPad\'s own dialog.')
  const wired = wireSwitches(body, ids)
  const close = () => { box.close(); box.remove() }
  box.addEventListener('cancel', (event) => { event.preventDefault(); close() })
  // SudokuPad listens for keys on the document, and an Escape, Space or Enter that reached it would press Start Puzzle under this dialog.
  for (const type of ['keydown', 'keyup', 'keypress']) box.addEventListener(type, (event) => event.stopPropagation())
  // A second Escape closes a dialog with no `cancel`, and a press on the backdrop (the dialog's own area outside its box) closes it too.
  box.addEventListener('close', () => box.remove())
  box.addEventListener('click', (event) => {
    const { left, right, top, bottom } = box.getBoundingClientRect()
    const { clientX: x, clientY: y } = event
    if (event.target === box && (x < left || x > right || y < top || y > bottom)) close()
  })
  box.querySelector('[data-act="cancel"]').addEventListener('click', close)
  box.querySelector('[data-act="save"]').addEventListener('click', () => {
    try {
      writeOrRestore(snapshotChoice, () => saveChoice(ids, wired.changes()))
    } catch (error) {
      box.querySelector(`.${CLASS_PREFIX}status`).textContent = `Not saved: ${error?.message ?? error}`
      return
    }
    close()
  })
  document.body.append(box)
  box.showModal()
}
