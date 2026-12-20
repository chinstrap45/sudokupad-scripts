// The settings dialog: how many puzzles have a backup copy, the puzzle list and Restore all. It saves no setting, so it has no Save row of lib/settings-dialog.js's shell.
import {
  closeDialogKeepingGrid, dialogShellCss, hasSwitchPicture, OFF_NOTE_ATTRIBUTE, renderBottomRow, renderDialogTitle, setDialogStatus, wireDialog
} from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/basics.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { allCopies, recordOf, reloadWith, savedText, writeSaved } from './backups.js'
import { isProgress, puzzleSavedKeys, restoreWrites } from './copies.js'
import { filterRows, puzzleRows } from './puzzle-list.js'

const PREFIX = 'progress-backup-'
const BODY_ID = `${PREFIX}dialog`
const puzzles = (count) => `${count} puzzle${count === 1 ? '' : 's'}`

// What Restore all does and then says. The page reloads when this puzzle's own saved values were among those written, so SudokuPad and
// Text Anywhere read them.
function restoreAll (dialog, held) {
  const writes = restoreWrites(allCopies(), savedText)
  const puzzleId = Framework.app?.puzzle?.puzzleId
  const written = writeSaved(writes)
  const restored = writes.slice(0, written)
  const count = restored.filter(([key]) => isProgress(key)).length
  const full = written < writes.length
  setDialogStatus(dialog, `Restored ${puzzles(count)}${full ? '; the browser has no room for the rest' : ''}.`, { error: full })
  const own = puzzleSavedKeys(puzzleId, window.location.href)
  if (restored.some(([key]) => own.includes(key))) reloadWith(restored, held)
}

const LIST_CSS = [
  `#${BODY_ID} input[type=search] { box-sizing: border-box; width: 100%; margin: 0 0 6px; padding: 4px 8px; font: inherit; }`,
  `#${BODY_ID} ul { max-height: 35vh; overflow-y: auto; margin: 0; padding: 0; list-style: none; text-align: left; }`,
  `#${BODY_ID} li a { display: block; padding: 4px 6px; border-bottom: 1px solid rgba(128, 128, 128, .3); color: inherit; text-decoration: none; }`,
  `#${BODY_ID} li a:hover { background: rgba(128, 128, 128, .15); }`,
  `#${BODY_ID} li a:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: -2px; }`,
  // A puzzle's link can run to thousands of characters.
  `#${BODY_ID} li span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }`,
  `#${BODY_ID} li span + span { font-size: .8rem; opacity: .75; }`
].join('\n')

const STATE_WORDS = { solved: 'Solved', 'in progress': 'In progress', 'not known': 'Not known' }

// A title and a setter are the puzzle's own text, so they go in as text, never as HTML.
function rowElement ({ title, setter, href, state, time }) {
  const link = document.createElement('a')
  link.href = href
  const line = (text) => {
    const span = document.createElement('span')
    span.textContent = text
    link.append(span)
  }
  line(title || href)
  line([setter && `by ${setter}`, STATE_WORDS[state], new Date(time).toLocaleDateString()].filter(Boolean).join(' · '))
  const item = document.createElement('li')
  item.append(link)
  return item
}

// The search box and the list under the count line; nothing with no puzzle to list.
function showList (body, rows) {
  if (rows.length === 0) return
  const search = document.createElement('input')
  search.type = 'search'
  search.placeholder = 'Search by title or setter'
  search.setAttribute('aria-label', search.placeholder)
  const list = document.createElement('ul')
  const draw = () => list.replaceChildren(...filterRows(rows, search.value).map(rowElement))
  search.addEventListener('input', draw)
  draw()
  body.querySelector('p').after(search, list)
}

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

/** @param {Guard} guard @param {{ name: string, version: string, held: Set<string> }} context */
export function createDialog (guard, { name, version, held }) {
  const entry = guard.features.settings
  const dialogs = guard.dialogsFor(entry)
  return function openDialog () {
    writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)))
    writeStyle(`${PREFIX}list-style`, LIST_CSS)
    const rows = puzzleRows(allCopies(), recordOf)
    const close = (press) => closeDialogKeepingGrid(dialogs, press, window)
    const buttons = [
      { content: 'Restore all', role: 'save', handler: () => entry.run(() => restoreAll(document.getElementById(BODY_ID).closest('.dialog'), held)) },
      { content: 'Close', role: 'cancel', handler: close }
    ]
    dialogs.showDialog({
      centerOverBoard: true,
      parts: [
        { tag: 'text', innerHTML: renderDialogTitle({ prefix: PREFIX, name, copyPaste: false }) },
        { tag: 'text', innerHTML: `<div class="${PREFIX}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: 'text', innerHTML: `<div id="${BODY_ID}"><p>${puzzles(rows.length)} backed up. Restore all writes back every saved progress and note that this browser has lost.</p></div>` },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
        { tag: 'text', innerHTML: renderBottomRow({ prefix: PREFIX, name, version }) }
      ]
    })
    const body = document.getElementById(BODY_ID)
    if (!body) return
    const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
    showList(body, rows)
    // No settings to copy or paste, so the only acts are the error log's links.
    wireDialog(dialog, { buttons, off: guard.off, name, acts: { feature: entry } }, { doc: document, win: window })
  }
}
