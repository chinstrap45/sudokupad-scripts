// The settings dialog: how many puzzles have a backup copy, the puzzle list and Restore all. It saves no setting, so it has no Save row of lib/settings-dialog.js's shell.
import {
  closeDialogKeepingGrid, dialogShellCss, hasSwitchPicture, OFF_NOTE_ATTRIBUTE, renderBottomRow, renderDialogTitle, setDialogStatus, watchDialogClosed, wireDialog
} from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/basics.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { allCopies, difficultyOf, recordOf, reloadWith, savedText, writeSaved } from './backups.js'
import { isProgress, puzzleReloadKeys, puzzleSavedKeys, restoreWrites } from './copies.js'
import { filterRows, puzzleRows } from './puzzle-list.js'

const PREFIX = 'progress-backup-'
const BODY_ID = `${PREFIX}dialog`
const puzzles = (count) => `${count} puzzle${count === 1 ? '' : 's'}`

// What Restore all does and then says. The page reloads when this puzzle's own saved values were among those written, so SudokuPad and
// Text Anywhere read them. A restore cut short keeps the dialog open with its error, and the reload comes at its close, however it closes:
// the solver may keep solving until then, and the rewrite at `pagehide` is armed only at the reload.
function restoreAll (dialog, held, entry) {
  const writes = restoreWrites(allCopies(), savedText)
  const puzzleId = Framework.app?.puzzle?.puzzleId
  const written = writeSaved(writes)
  const restored = writes.slice(0, written)
  const count = restored.filter(([key]) => isProgress(key)).length
  const full = written < writes.length
  setDialogStatus(dialog, `Restored ${puzzles(count)}${full ? '; the browser has no room for the rest' : ''}.`, { error: full })
  const own = puzzleSavedKeys(puzzleId, window.location.href)
  if (!restored.some(([key]) => own.includes(key))) return
  const reload = () => reloadWith(restored, held, puzzleReloadKeys(puzzleId, window.location.href))
  if (!full) return reload()
  watchDialogClosed(dialog, reload, entry, { doc: document, win: window })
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

// A title and a setter are the puzzle's own text, so they go in as text, never as HTML.
function rowElement ({ title, setter, href, difficulty, state, time }) {
  const link = document.createElement('a')
  link.href = href
  const line = (text) => {
    const span = document.createElement('span')
    span.textContent = text
    link.append(span)
  }
  line(title || href)
  line([setter && `by ${setter}`, difficulty && `Logic Masters difficulty ${difficulty}`, state, new Date(time).toLocaleDateString()].filter(Boolean).join(' · '))
  const item = document.createElement('li')
  item.append(link)
  return item
}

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

/** @param {Guard} guard @param {{ name: string, version: string, held: Set<string>, copy: () => void }} context */
export function createDialog (guard, { name, version, held, copy }) {
  const entry = guard.features.settings
  const dialogs = guard.dialogsFor(entry)
  return function openDialog () {
    writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)))
    writeStyle(`${PREFIX}list-style`, LIST_CSS)
    // A puzzle opened this minute has no copy yet (the page-load copy ran before SudokuPad saved progress), so copy first, held puzzles staying held.
    copy()
    const rows = puzzleRows(allCopies(), recordOf, difficultyOf)
    const close = (press) => closeDialogKeepingGrid(dialogs, press, window)
    const buttons = [
      { content: 'Restore all', role: 'save', handler: () => entry.run(() => restoreAll(document.getElementById(BODY_ID).closest('.dialog'), held, entry)) },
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
