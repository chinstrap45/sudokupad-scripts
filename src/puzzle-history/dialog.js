// The puzzle list saves no setting, so it has no Save row of lib/settings-dialog.js's shell.
import {
  BARE_BUTTON, closeDialogKeepingGrid, dialogShellCss, DIALOG_RULE, hasSwitchPicture, OFF_NOTE_ATTRIBUTE, renderBottomRow, renderDialogTitle, TITLE_MUTED,
  wireDialog
} from '../../lib/settings-dialog.js'
import { element } from '../../lib/element.js'
import { MIN_TARGET_PX, writeStyle } from '../../lib/basics.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { allCopies, difficultyOf, entryOf, latestCopyOf, loadPuzzles, pictureOf, recordOf, removePuzzles, storageState, undoRemoval } from './backups.js'
import { NOTE_COLORS_KEY } from './copies.js'
import { fileName, fileText, PROBLEMS, readFile } from './file.js'
import { filterRows, isInTab, MAX_LEVEL, puzzleRows, relativeDate, SORTS, sortRows, tabCounts, TABS } from './puzzle-list.js'
import { lookUpTitles, needsTitle } from './titles.js'
/** @import { PuzzleEntry } from './file.js' */
/** @import { Difficulty, Row } from './puzzle-list.js' */

const PREFIX = 'puzzle-history-'
const historyClass = (/** @type {string} */ name) => PREFIX + name
const BODY_ID = `${PREFIX}dialog`
const FIND_ROLE = `${PREFIX}find`
export const FULL_LINE = 'New progress is no longer being backed up: Puzzle History is full. Save older puzzles to a file, then remove them in Puzzle History.'
const LAST_MOVE_LINE = 'The browser has no room left, so your last move could not be saved and is not in this list.'
/** @param {number} bytes */
const warnLine = (bytes) => `Puzzle History holds ${Math.round(bytes / 1e6)} MB. All your Tampermonkey scripts share about 64 MB in Chrome, and past it none of them runs: save older puzzles to a file, then remove them.`
/** @param {string} selector */
const inBody = (selector) => `#${BODY_ID} ${selector}`
// Logic Masters' own inks: a rated puzzle's stars are red, the setter's estimate blue; [filled, empty].
const STARS = { rated: ['#cc3333', '#cccccc'], estimated: ['#418aaf', '#b3d3e4'] }
// [ink, face]; each ink is at least 4.5:1 on its face.
const CHIPS = { 'In progress': ['#8a5200', '#fdf1dc'], Solved: ['#17663a', '#e3f4e9'], 'Not known': ['#555', '#eee'] }
const [NOTE_INK, NOTE_FACE] = CHIPS['In progress']
const SOLVED_INK = CHIPS.Solved[0]
// Darker than the arrow menus' MENU_ACTIVE_FILL, which is too faint on this white dialog: the shade Chris picked (#2020).
const OPEN_TAB_FACE = '#ecdff5'

// SudokuPad styles a dialog's buttons by tag, so each of these is forced.
const LINK_BUTTON = `${BARE_BUTTON} font: inherit !important; font-size: .85rem !important; color: ${SUDOKUPAD_PURPLE} !important; line-height: ${MIN_TARGET_PX}px !important;`
const LIST_CSS = [
  // Wide enough for three-digit counts on every tab with the sort menu beside them.
  `#${BODY_ID} { width: 36rem; max-width: 100%; text-align: left; }`,
  `${inBody(`.${PREFIX}storage`)} { margin: 0 0 6px; padding: 6px 10px; border-radius: 8px; background: ${NOTE_FACE}; color: ${NOTE_INK}; font-size: .85rem; }`,
  `${inBody('input[type=search]')} { box-sizing: border-box; flex: 1; min-width: 0; margin: 0; padding: 6px 10px; font: inherit; border: 1px solid #ccc; border-radius: 8px; }`,
  `${inBody(`.${PREFIX}search-row`)} { display: flex; align-items: center; gap: 4px 8px; margin: 0 0 6px; }`,
  `${inBody(`.${PREFIX}search-row`)}[hidden] { display: none; }`,
  `${inBody(`.${PREFIX}search-row button`)} { ${LINK_BUTTON} padding: 0 4px !important; white-space: nowrap; }`,
  `${inBody(`.${PREFIX}line`)} { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; border-bottom: 1px solid ${DIALOG_RULE}; }`,
  `${inBody(`.${PREFIX}tabs`)} { display: flex; flex-wrap: wrap; padding: 4px 0; }`,
  `${inBody(`.${PREFIX}tabs button`)} { ${LINK_BUTTON} padding: 0 7px !important; border-radius: 8px !important; white-space: nowrap; }`,
  // Bold drawn by a shadow, not the font: bold letters are wider, and the other tabs would move at each switch.
  `${inBody(`.${PREFIX}tabs button[aria-pressed="true"]`)} { background: ${OPEN_TAB_FACE} !important; text-shadow: .3px 0 currentColor, -.3px 0 currentColor; }`,
  `${inBody(`.${PREFIX}tabs button span`)} { margin-left: 4px; font-size: .75rem; opacity: .6; }`,
  `${inBody(`.${PREFIX}tabs button[aria-pressed="true"] span`)} { opacity: .85; }`,
  `${inBody(`.${PREFIX}line select`)} { margin-left: auto; border-color: transparent; color: ${SUDOKUPAD_PURPLE}; font-size: .85rem; }`,
  `${inBody('button:focus-visible')}, ${inBody('select:focus-visible')}, ${inBody('input:focus-visible')} { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: -2px; }`,
  `${inBody('ul')} { height: min(24rem, 42vh); overflow-y: auto; margin: 0; padding: 0; list-style: none; }`,
  `${inBody('li')} { display: flex; align-items: center; border-bottom: 1px solid ${DIALOG_RULE}; }`,
  `${inBody('li:hover')} { background: #f7f1fb; }`,
  `${inBody('li a')} { display: flex; flex: 1; min-width: 0; align-items: center; gap: 12px; padding: 7px 6px; color: inherit; text-decoration: none; }`,
  `${inBody(`.${PREFIX}pick`)} { flex: none; width: ${MIN_TARGET_PX}px; height: ${MIN_TARGET_PX}px; margin: 0; opacity: .35; accent-color: ${SUDOKUPAD_PURPLE}; cursor: pointer; }`,
  `${inBody(`li:hover .${PREFIX}pick`)}, ${inBody(`.${PREFIX}pick:checked`)}, ${inBody(`.${PREFIX}pick:focus-visible`)} { opacity: 1; }`,
  `${inBody(`.${PREFIX}bar`)} { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; box-sizing: border-box; margin: 0 0 6px; padding: 0 4px; }`,
  `${inBody(`.${PREFIX}bar`)}[hidden], ${inBody('input[type=search]')}[hidden] { display: none; }`,
  `${inBody(`.${PREFIX}bar button`)} { ${LINK_BUTTON} padding: 0 4px !important; }`,
  `${inBody(`.${PREFIX}bar .${PREFIX}remove`)} { display: inline-flex !important; align-items: center; gap: 5px; padding: 0 10px !important; border: 1px solid #c0392b !important; border-radius: 8px !important; color: #b02a1c !important; font-weight: 700 !important; }`,
  `${inBody(`.${PREFIX}bar .${PREFIX}remove svg`)} { width: 14px; height: 14px; }`,
  `${inBody(`.${PREFIX}count`)} { font-weight: 700; margin-right: auto; }`,
  `${inBody('li a:focus-visible')} { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: -2px; }`,
  `${inBody(`.${PREFIX}picture`)} { position: relative; flex: none; box-sizing: border-box; width: 56px; height: 56px; border: 1px solid #ddd; border-radius: 5px; background: #f6f6f6; }`,
  `${inBody(`.${PREFIX}picture img`)} { display: block; width: 100%; height: 100%; border-radius: 4px; }`,
  `${inBody(`.${PREFIX}tick`)} { position: absolute; right: -4px; bottom: -4px; width: 16px; height: 16px; border: 2px solid #fff; border-radius: 50%; background: ${SOLVED_INK}; color: #fff; font-size: 11px; line-height: 16px; text-align: center; }`,
  `${inBody(`.${PREFIX}about`)} { flex: 1; min-width: 0; }`,
  // A puzzle's link can run to thousands of characters.
  `${inBody(`.${PREFIX}about > span`)} { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }`,
  `${inBody(`.${PREFIX}title`)} { font-weight: 700; }`,
  `${inBody(`.${PREFIX}setter`)}, ${inBody(`.${PREFIX}date`)} { font-size: .8rem; color: ${TITLE_MUTED}; }`,
  `${inBody(`.${PREFIX}unknown :is(.${PREFIX}title, .${PREFIX}setter)`)} { font-style: italic; font-weight: 400; color: ${TITLE_MUTED}; }`,
  `${inBody(`.${PREFIX}chip`)} { display: inline-block; margin-right: 8px; padding: 1px 8px; border-radius: 9px; font-size: .75rem; font-weight: 700; }`,
  ...Object.entries(CHIPS).map(([state, [ink, face]]) => `${inBody(`.${PREFIX}chip[data-state="${state}"]`)} { color: ${ink}; background: ${face}; }`),
  ...Object.entries(STARS).flatMap(([kind, inks]) => inks.map((ink, i) => `${inBody(`.${PREFIX}difficulty[data-kind="${kind}"] :nth-child(${i + 1})`)} { color: ${ink}; }`)),
  `${inBody(`.${PREFIX}date`)} { flex: none; }`,
  `${inBody('li p')} { margin: 16px 6px; color: ${TITLE_MUTED}; }`,
  `${inBody('li p button')} { ${LINK_BUTTON} display: inline !important; padding: 0 !important; text-decoration: underline !important; }`,
  // The dialog shell styles every button of the options row, so the Undo button's rule is as specific.
  `.${PREFIX}help { display: flex; align-items: baseline; gap: 6px; margin-right: auto; font-size: .8rem; color: ${TITLE_MUTED}; }`,
  `.${PREFIX}help a { color: ${TITLE_MUTED} !important; line-height: ${MIN_TARGET_PX}px; }`,
  `.${PREFIX}help .${PREFIX}version { margin: 0; }`,
  `.${PREFIX}removed:empty { display: none; }`,
  `.dialog:has(#${BODY_ID}) .dialog-options .${PREFIX}help button { ${LINK_BUTTON} padding: 0 4px !important; text-decoration: underline !important; }`
].join('\n')

function binIcon () {
  const path = element('path', { d: 'M3 4h10M6 4V2.5h4V4M4.5 4l.6 9.5h5.8l.6-9.5M7 6.5v5M9 6.5v5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linecap': 'round' })
  return element('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, path)
}

/** @param {Difficulty} difficulty five stars, `level` of them filled, named for a tooltip and a screen reader */
function starsElement ({ level, estimated }) {
  const name = estimated ? `Setter's estimate: ${level} of ${MAX_LEVEL}` : `Logic Masters difficulty ${level} of ${MAX_LEVEL}`
  const stars = element('span', { className: historyClass('difficulty'), 'data-kind': estimated ? 'estimated' : 'rated', title: name, role: 'img', 'aria-label': name }, element('span', { textContent: '\u2605'.repeat(level) }), element('span', { textContent: '\u2605'.repeat(MAX_LEVEL - level) }))
  return stars
}

/** @param {Row} row @param {boolean} ticked @param {(row: Row, on: boolean, shift: boolean) => void} onPick */
function pickElement (row, ticked, onPick) {
  const box = /** @type {HTMLInputElement} */ (element('input', { className: historyClass('pick'), type: 'checkbox', checked: ticked, 'aria-label': `Select ${row.title || 'puzzle'}` }))
  // A click and not a change, since a change does not say Shift was held.
  box.addEventListener('click', (/** @type {MouseEvent} */ event) => onPick(row, box.checked, event.shiftKey))
  return box
}

/**
 * @param {number} now
 * @param {Row} row
 * @param {Set<Row>} picked
 * @param {(row: Row, on: boolean, shift: boolean) => void} onPick
 */
function rowElement (now, row, picked, onPick) {
  const { title, setter, href, shortid, difficulty, state, time } = row
  const unknown = !title && state === 'Not known'
  const frame = element('span', { className: historyClass('picture'), 'aria-hidden': 'true' })
  const picture = pictureOf(row.id)
  if (picture) frame.append(element('img', { alt: '', src: picture.url }))
  if (state === 'Solved') frame.append(element('span', { className: historyClass('tick'), textContent: '\u2713' }))
  const chip = element('span', { className: historyClass('chip'), 'data-state': state, textContent: state })
  const facts = element('span', { className: historyClass('facts') }, chip)
  if (difficulty) facts.append(starsElement(difficulty))
  const about = element('span', { className: historyClass('about') }, element('span', { className: historyClass('title'), textContent: unknown ? 'Unknown puzzle' : title || href }))
  const where = shortid || href
  if (unknown) about.append(element('span', { className: historyClass('setter'), textContent: row.failed ? `${where} (title not found)` : where }))
  else if (setter) about.append(element('span', { className: historyClass('setter'), textContent: `by ${setter}` }))
  about.append(facts)
  const date = element('span', { className: historyClass('date'), title: new Date(time).toLocaleDateString(), textContent: relativeDate(time, now) })
  const link = /** @type {HTMLAnchorElement} */ (element('a', { className: unknown ? historyClass('unknown') : undefined, href }, frame, about, date))
  return element('li', undefined, pickElement(row, picked.has(row), onPick), link)
}

/**
 * @param {string} className
 * @param {string} text
 * @param {() => void} press
 */
const pressButton = (className, text, press) => {
  const each = element('button', { className: className ? historyClass(className) : undefined, textContent: text, type: 'button' })
  each.addEventListener('click', press)
  return each
}

// Draws the list. Returns `find`, what a press of `findButton` does (the button shows only while the open tab has a row to ask about), and `redraw`, which draws one row again.
/**
 * @param {HTMLElement} body
 * @param {number} now
 * @param {{ findButton: HTMLButtonElement, titles: Guard['features'][string], undoSlot: HTMLElement, readRows: () => Row[], guarded: (fn: () => void) => void, tellPartial: (loaded: number, total: number) => void }} context the rows are read again from storage after a removal and its Undo and a load; `guarded` runs under the dialog's feature
 */
function showList (body, now, { findButton, titles, undoSlot, readRows, guarded, tellPartial }) {
  const search = element('input', { className: historyClass('search'), type: 'search', placeholder: 'Search title or setter', 'aria-label': 'Search title or setter' })
  const sort = /** @type {HTMLSelectElement} */ (element('select', { className: historyClass('sort'), 'aria-label': 'Sort by' }, ...SORTS.map((by) => element('option', { textContent: by }))))
  // The rows Find missing titles could not name, which stay skipped until the list is opened anew, whatever rereads the rows.
  /** @type {Set<string>} */
  const failedIds = new Set()
  const readRowsAndFailures = () => readRows().map((row) => (failedIds.has(row.id) ? { ...row, failed: true } : row))
  let rows = readRowsAndFailures()
  // Save all and Load a file sit at the search box's right, always: an empty list can be loaded into.
  const fileInput = /** @type {HTMLInputElement} */ (element('input', { className: historyClass('file'), type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Puzzle History file' }))
  const searchRow = element('div', { className: historyClass('search-row') }, search, pressButton('save-all', 'Save all', () => saveFile(rows)), pressButton('load-file', 'Load a file', () => fileInput.click()), fileInput)
  const list = element('ul')
  /** @type {typeof TABS[number]} */
  let open = TABS[0]
  const buttons = TABS.map((tab) => {
    const button = pressButton('tab', tab, () => show(tab))
    button.append(element('span'))
    return button
  })
  /** @type {Row[]} */
  let shown = []
  const items = new Map()
  // Each row's element, kept from one draw to the next, so a letter typed in the search box does not build every row and read every picture again. A reread of the rows makes new row objects, and `answered` replaces an entry.
  /** @type {WeakMap<Row, HTMLElement>} */
  const built = new WeakMap()
  // `lastPicked` is where a Shift-click range starts.
  /** @type {Set<Row>} */
  const picked = new Set()
  /** @type {Row | undefined} */
  let lastPicked
  const count = element('span', { className: historyClass('count') })
  const selectAll = pressButton('all', '', () => { shown.forEach((row) => picked.add(row)); paintPicks() })
  const remove = pressButton('remove', '', () => removeTicked())
  const removeText = document.createTextNode('')
  remove.append(binIcon(), removeText)
  const saveTicked = pressButton('save-picked', '', () => saveFile([...picked]))
  const bar = element('div', { className: historyClass('bar'), hidden: true, role: 'group', 'aria-label': 'Selected puzzles' }, count, selectAll, saveTicked, remove, pressButton('cancel', 'Cancel', () => { clearPicks(); search.focus() }))
  // The bar takes the search box's place: the same height, so the list below does not move.
  const paintPicks = () => {
    for (const row of shown) {
      const box = items.get(row)?.querySelector('input')
      if (box) box.checked = picked.has(row)
    }
    const some = picked.size > 0
    if (some && bar.hidden) bar.style.height = `${searchRow.offsetHeight}px`
    bar.hidden = !some
    searchRow.hidden = some
    count.textContent = `${picked.size} selected`
    selectAll.textContent = `Select all ${shown.length}`
    saveTicked.textContent = `Save ${picked.size} to a file`
    removeText.data = `Remove ${picked.size}`
  }
  const clearPicks = () => {
    picked.clear()
    lastPicked = undefined
    paintPicks()
  }
  /** @type {(row: Row, on: boolean, shift: boolean) => void} */
  const onPick = (row, on, shift) => {
    const from = shown.indexOf(lastPicked)
    const rangeEnd = shown.indexOf(row)
    const touched = shift && from >= 0 ? shown.slice(Math.min(from, rangeEnd), Math.max(from, rangeEnd) + 1) : [row]
    touched.forEach((each) => picked[on ? 'add' : 'delete'](each))
    lastPicked = row
    paintPicks()
  }
  const reload = () => {
    rows = readRowsAndFailures()
    clearPicks()
    draw()
  }
  const removeTicked = () => {
    const removed = removePuzzles([...picked])
    const said = `Removed ${removed.length} ${removed.length === 1 ? 'puzzle' : 'puzzles'}. `
    const undo = pressButton('undo', 'Undo', () => {
      const failed = undoRemoval(removed)
      undoSlot.replaceChildren(...(failed.length > 0 ? [`${failed.length} could not come back: Puzzle History is full. `] : []))
      reload()
      search.focus()
    })
    undoSlot.replaceChildren(said, undo, ' \u00b7 ')
    reload()
    search.focus()
  }
  // What the last file action did, in the bottom row where a removal says what it removed.
  /** @param {string} text */
  const say = (text) => undoSlot.replaceChildren(text, ' \u00b7 ')
  /** @param {Row[]} saved */
  const saveFile = (saved) => {
    if (saved.length === 0) return say('No puzzle to save')
    const puzzles = saved.flatMap(/** @returns {PuzzleEntry | PuzzleEntry[]} */ ({ id }) => entryOf(id) ?? [])
    const url = URL.createObjectURL(new Blob([fileText(puzzles, Date.now(), latestCopyOf(NOTE_COLORS_KEY))], { type: 'application/json' }))
    const link = element('a', { href: url, download: fileName(Date.now()) })
    document.body.append(link)
    link.click()
    link.remove()
    // The download has been handed over by the time the click returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    say(`Saved ${puzzles.length} ${puzzles.length === 1 ? 'puzzle' : 'puzzles'}`)
  }
  fileInput.addEventListener('change', async () => {
    const [chosen] = fileInput.files
    // Cleared so the same file can be chosen again.
    fileInput.value = ''
    if (!chosen) return
    let text
    try {
      text = await chosen.text()
    } catch {
      guarded(() => say(PROBLEMS.damaged))
      return
    }
    guarded(() => {
      const read = readFile(text)
      if ('problem' in read) return say(PROBLEMS[read.problem])
      const { loaded, total } = loadPuzzles(read.puzzles, read.noteColors)
      if (loaded < total) return tellPartial(loaded, total)
      reload()
      say(`Loaded ${total} ${total === 1 ? 'puzzle' : 'puzzles'}`)
    })
  })
  const offerFind = () => {
    const hidden = titles.off || !shown.some(needsTitle)
    // A button that goes from under the focus hands it to the next one, Close.
    if (hidden && document.activeElement === findButton) /** @type {HTMLElement} */ (findButton.nextElementSibling).focus()
    findButton.hidden = hidden
  }
  const draw = () => {
    const found = filterRows(rows, /** @type {HTMLInputElement} */ (search).value)
    const counts = tabCounts(found, now)
    TABS.forEach((tab, i) => {
      buttons[i].setAttribute('aria-pressed', String(tab === open))
      buttons[i].lastElementChild.textContent = String(counts[tab])
    })
    shown = sortRows(found.filter((row) => isInTab(row, open, now)), /** @type {typeof SORTS[number]} */ (sort.value))
    items.clear()
    shown.forEach((row) => {
      if (!built.has(row)) built.set(row, rowElement(now, row, picked, onPick))
      items.set(row, built.get(row))
    })
    list.replaceChildren(...(shown.length > 0 ? items.values() : [emptyElement(counts)]))
    for (const row of picked) if (!shown.includes(row)) picked.delete(row)
    paintPicks()
    offerFind()
  }
  // A row's answer takes its place and no other row moves.
  /** @param {Row} row */
  const answered = (row) => {
    if (row.failed) failedIds.add(row.id)
    const item = items.get(row)
    if (item) {
      const focused = item.contains(document.activeElement)
      const next = rowElement(now, row, picked, onPick)
      item.replaceWith(next)
      items.set(row, next)
      built.set(row, next)
      if (focused) next.querySelector('a').focus()
    } else built.delete(row)
    offerFind()
  }
  // The rows the list shows without a scroll that need a title.
  const due = () => {
    const box = list.getBoundingClientRect()
    return shown.filter((row) => {
      const { top, bottom } = items.get(row).getBoundingClientRect()
      return needsTitle(row) && top < box.bottom - 1 && bottom > box.top + 1
    })
  }
  const find = () => {
    // With none of those on screen, the first one further on is scrolled to.
    const first = shown.find(needsTitle)
    if (first && due().length === 0) list.scrollTop += items.get(first).getBoundingClientRect().top - list.getBoundingClientRect().top
    return lookUpTitles(due(), { stopped: () => !body.isConnected, listed: (row) => rows.some((each) => each.id === row.id), answered })
  }
  /** @param {typeof TABS[number]} tab */
  const show = (tab) => {
    open = tab
    picked.clear()
    lastPicked = undefined
    draw()
    list.scrollTop = 0
  }
  /** @param {Record<typeof TABS[number], number>} counts */
  const emptyElement = (counts) => {
    const searching = /** @type {HTMLInputElement} */ (search).value.trim() !== ''
    const note = element('p', { textContent: searching ? `No match in ${open}.` : `No puzzle in ${open}.` })
    const elsewhere = TABS.find((tab) => counts[tab] > 0)
    if (elsewhere) {
      // The link goes with the redraw, so the focus moves to the tab it opened.
      const link = pressButton('', elsewhere, () => { show(elsewhere); buttons[TABS.indexOf(elsewhere)].focus() })
      note.append(` ${counts[elsewhere]} in `, link, '.')
    }
    return element('li', undefined, note)
  }
  // SudokuPad's dialog takes an Enter or a Space it hears as its own, and closes: one pressed on a control of the list stays with that control.
  for (const type of ['keydown', 'keyup']) {
    body.addEventListener(type, (/** @type {KeyboardEvent} */ event) => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation() })
  }
  search.addEventListener('input', draw)
  sort.addEventListener('change', draw)
  draw()
  const { bytes, warn, full } = storageState()
  if (full || warn) body.append(element('p', { className: historyClass('storage'), textContent: full ? FULL_LINE : warnLine(bytes) }))
  body.append(searchRow, bar, element('div', { className: historyClass('line') }, element('div', { className: historyClass('tabs') }, ...buttons), sort), list)
  // Called once a row's picture is there.
  /** @param {string} id */
  const redraw = (id) => {
    const row = rows.find((each) => each.id === id)
    if (row) answered(row)
  }
  return { find, redraw }
}

// The help link and the version join the dialog's button row, at its left; the error log links stay on their own line above it.
// Its first part says what the last removal (with Undo) or file action did, and a screen reader hears it fill.
/**
 * @param {HTMLElement} dialog
 * @param {string} version
 */
function joinBottomRow (dialog, version) {
  const small = dialog.querySelector(`.${PREFIX}version`)
  small.textContent = `v${version}`
  const undoSlot = element('span', { className: historyClass('removed'), role: 'status' })
  dialog.querySelector('.dialog-options').prepend(element('span', { className: historyClass('help') }, undoSlot, dialog.querySelector(`.${PREFIX}bottom-row a`), ' · ', small))
  return undoSlot
}

/** @param {Guard} guard @param {{ name: string, version: string, saveLastMove: () => boolean, copy: () => Promise<void>, dropOld: () => void }} context */
export function createDialog (guard, { name, version, saveLastMove, copy, dropOld }) {
  const entry = guard.features.settings
  const dialogs = guard.dialogsFor(entry)
  const { titles } = guard.features
  // One run of requests at a time, a dialog closed and opened again included.
  let asking = false
  // The list closes for the dialog that says some puzzles did not fit, and opens again at its OK.
  /**
   * @param {number} loaded
   * @param {number} total
   */
  const tellPartial = (loaded, total) => {
    dialogs.closeDialog()
    window.setTimeout(() => entry.run(() => dialogs.showDialog({
      centerOverBoard: true,
      parts: [
        { tag: 'text', innerHTML: '<strong>Not all puzzles were loaded</strong>' },
        { tag: 'text', content: `Loaded ${loaded} of ${total} puzzles. There was no room for the other ${total - loaded}, the ones played longest ago. They are still in your file. To load them, remove some puzzles from the list, then load the file again.` },
        { tag: 'options', options: [{ tag: 'button', content: 'OK', handler: (/** @type {PointerEvent} */ press) => { closeDialogKeepingGrid(dialogs, press, window); window.setTimeout(() => entry.run(openDialog), 0) } }] }
      ]
    })), 0)
  }
  function openDialog () {
    writeStyle(`settings-dialog-shell-${BODY_ID}`, dialogShellCss(BODY_ID, hasSwitchPicture(document)))
    writeStyle(`${PREFIX}list-style`, LIST_CSS)
    const lastMoveRefused = saveLastMove()
    // A puzzle opened this minute has no copy yet (the page-load copy ran before SudokuPad saved progress), so copy first, held puzzles staying held.
    const drawn = copy()
    guard.features.pictures.run(dropOld)
    let find = async () => {}
    const pressFind = () => titles.run(async () => {
      if (asking) return
      asking = true
      try {
        await find()
      } catch (error) {
        titles.skip(error)
      } finally {
        asking = false
      }
    })
    const buttons = [
      { content: 'Find missing titles', role: FIND_ROLE, handler: pressFind },
      { content: 'Close', role: 'save', handler: (/** @type {PointerEvent} */ press) => closeDialogKeepingGrid(dialogs, press, window) }
    ]
    dialogs.showDialog({
      centerOverBoard: true,
      parts: [
        { tag: 'text', innerHTML: renderDialogTitle({ prefix: PREFIX, name, copyPaste: false }) },
        { tag: 'text', innerHTML: `<div class="${PREFIX}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: 'text', innerHTML: `<div id="${BODY_ID}"></div>` },
        { tag: 'text', innerHTML: renderBottomRow({ prefix: PREFIX, name, version, detailsPage: 'puzzle-history.html' }) },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) }
      ]
    })
    const body = document.getElementById(BODY_ID)
    if (!body) return
    const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
    const undoSlot = joinBottomRow(dialog, version)
    const readRows = () => puzzleRows(allCopies(), recordOf, difficultyOf)
    const list = showList(body, Date.now(), { findButton: /** @type {HTMLButtonElement} */ (dialog.querySelector('.dialog-options button')), titles, undoSlot, readRows, guarded: entry.run, tellPartial })
    if (lastMoveRefused) body.prepend(element('p', { className: historyClass('storage'), textContent: LAST_MOVE_LINE }))
    find = list.find
    drawn.then(() => { if (body.isConnected) list.redraw(String(Framework.app.puzzle.puzzleId)) })
    // No settings to copy or paste, so the only acts are the error log's links.
    wireDialog(dialog, { buttons, off: guard.off, name, acts: { feature: entry } }, { doc: document, win: window })
  }
  return openDialog
}
