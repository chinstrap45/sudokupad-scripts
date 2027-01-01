/* eslint-env browser */
import { cellAtOf, deleteLine, flipGroup, groupsOf, linesOf, setValue } from './link.js'
import { lineProblems } from './lines.js'

const LIST_CLASS = 'linked-cosmetics-list'
export const ON_CLASS = 'linked-cosmetics-on'
export const LIST_SELECTOR = `.${LIST_CLASS}`
const PICKED_CLASS = 'picked'
const STYLE_ID = 'linked-cosmetics-style'
const ROW_HEIGHT = 30
const ROWS_SHOWN = 5

// The app's groups strip and Value box stay in the page, hidden: they hold which group is selected and draw its highlight.
const STYLE = `
.${ON_CLASS} > .GroupsTabStrip, .${ON_CLASS} > .groupControls { display: none !important; }
.${LIST_CLASS} .scroll { max-height: ${ROW_HEIGHT * ROWS_SHOWN}px; overflow-y: auto; }
.${LIST_CLASS} .line { display: grid; grid-template-columns: 2.5em 1fr 1fr 3em 5em 1.8em 1.8em; gap: 6px; align-items: center; height: ${ROW_HEIGHT}px; box-sizing: border-box; }
.${LIST_CLASS} .line.${PICKED_CLASS} { background: #5274ea33; }
.${LIST_CLASS} .line button { padding: 0; height: 1.6em; width: 1.6em; cursor: pointer; }
.${LIST_CLASS} .line button svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.6; }
.${LIST_CLASS} .head { font-weight: bold; }
.${LIST_CLASS} .line input { width: 100%; box-sizing: border-box; }
.${LIST_CLASS} .note { margin: 4px 0; }
`

/** @param {{ x: number, y: number }} cell @returns {string} */
export const cellName = (cell) => `R${cell.y + 1}C${cell.x + 1}`

/** @param {HTMLElement} parent @param {string} tag @param {string} [text] @param {string} [className] */
function make (parent, tag, text = '', className = '') {
  const node = document.createElement(tag)
  node.textContent = text
  if (className) node.className = className
  parent.append(node)
  return node
}

const SVG = 'http://www.w3.org/2000/svg'
// Icons on a 16 x 16 box: two arrows that point opposite ways, and a bin.
const FLIP_ICON = 'M2 5H13M10 2L13 5L10 8M14 11H3M6 8L3 11L6 14'
const DELETE_ICON = 'M2 4H14M6 4V2H10V4M4 4L5 14H11L12 4M7 7V11M9 7V11'

/** An icon button with a title and an accessible name. @param {HTMLElement} parent @param {string} label @param {string} icon @param {() => void} onClick */
function iconButton (parent, label, icon, onClick) {
  const button = make(parent, 'button')
  button.setAttribute('type', 'button')
  button.title = label
  button.setAttribute('aria-label', label)
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG, 'path')
  path.setAttribute('d', icon)
  svg.append(path)
  button.append(svg)
  button.addEventListener('click', onClick)
}

/** The place of the group the app has selected, in its hidden tabs; -1 for none. @param {Element} form */
export function pickedGroup (form) {
  return [...form.querySelectorAll('.GroupsTabStrip .mainTabs .tab')].findIndex((tab) => tab.classList.contains('active'))
}

/** Selects a group in the app's own (hidden) tabs, which draws its cells on the board, and brings its row into view. @param {Element} form @param {number} index */
export function pickGroup (form, index) {
  const tab = form.querySelectorAll('.GroupsTabStrip .mainTabs .tab')[index]
  if (tab instanceof HTMLElement) tab.click()
  const row = form.querySelector(`.${LIST_CLASS} .scroll`)?.children[index]
  if (row) markRows(row.parentElement, index)
  row?.scrollIntoView({ block: 'nearest' })
}

/** @param {Element | null} rows @param {number} picked */
function markRows (rows, picked) {
  ;[...rows?.children ?? []].forEach((row, i) => {
    row.classList.toggle(PICKED_CLASS, i === picked)
    if (i === picked) row.setAttribute('aria-current', 'true')
    else row.removeAttribute('aria-current')
  })
}

/** Takes the list and its hiding off a card, so the app's own tabs and Value box are back. @param {Element} form */
export function unpaintList (form) {
  form.classList.remove(ON_CLASS)
  form.querySelector(`:scope > .${LIST_CLASS}`)?.remove()
}

/** Every form but `keep` goes back to the app's own tabs: a card's form is reused by the app for another constraint. @param {Element | null} keep */
export function unpaintOthers (keep) {
  for (const form of document.querySelectorAll(`.${ON_CLASS}`)) if (form !== keep) unpaintList(form)
  for (const list of document.querySelectorAll(`.${LIST_CLASS}`)) if (list.parentElement !== keep) list.remove()
}

/** @param {import('./link.js').SudokuMakerApi} api @param {number} linesId */
function draw (api, linesId) {
  const puzzle = /** @type {import('./link.js').Puzzle} */ (api.getPuzzle())
  const at = puzzle.allConstraints.findIndex((element) => element.id === linesId)
  const card = document.querySelectorAll('.ConstraintEditorUI')[at]
  const name = card?.querySelector('.name')
  if (name instanceof HTMLElement) name.click()
}

/** @param {import('./link.js').SudokuMakerApi} api @param {HTMLElement} list @param {number} index @param {HTMLInputElement} input */
function commit (api, list, index, input) {
  const id = Number(list.dataset.custom)
  const custom = api.getPuzzle()?.allConstraints.find((element) => element.id === id)
  const group = custom && groupsOf(custom)[index]
  if (group && (group.value ?? '') !== input.value) setValue(api, id, index, input.value)
}

/** @param {import('./link.js').SudokuMakerApi} api @param {HTMLElement} list @param {HTMLElement} rows */
function addRow (api, list, rows) {
  const row = make(rows, 'div', '', 'line')
  const index = rows.children.length - 1
  make(row, 'span', String(index + 1), 'number')
  make(row, 'span', '', 'first')
  make(row, 'span', '', 'last')
  make(row, 'span', '', 'size')
  const input = /** @type {HTMLInputElement} */ (make(row, 'input'))
  input.type = 'text'
  input.setAttribute('aria-label', `Value of line ${index + 1}`)
  input.addEventListener('change', () => commit(api, list, index, input))
  const place = () => [...rows.children].indexOf(row)
  const custom = () => Number(list.dataset.custom)
  row.addEventListener('click', (event) => { if (list.parentElement && !(event.target instanceof Element && event.target.closest('button'))) pickGroup(list.parentElement, place()) })
  iconButton(row, 'Flip the direction of this line', FLIP_ICON, () => flipGroup(api, custom(), place()))
  iconButton(row, 'Delete this line', DELETE_ICON, () => deleteLine(api, custom(), place()))
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    commit(api, list, index, input)
    const next = /** @type {HTMLInputElement | null} */ (rows.children[index + 1]?.querySelector('input') ?? null)
    if (next) next.focus()
    else input.blur()
  })
}

/** @param {import('./link.js').SudokuMakerApi} api @param {HTMLElement} form */
function build (api, form) {
  const list = document.createElement('div')
  list.className = `FormRow ${LIST_CLASS}`
  list.setAttribute('role', 'group')
  list.setAttribute('aria-label', 'Lines and their values')
  list.style.display = 'block'
  const head = make(list, 'div', '', 'line head')
  for (const text of ['Line', 'First cell', 'Last cell', 'Cells', 'Value']) make(head, 'span', text)
  const scroll = make(list, 'div', '', 'scroll')
  make(list, 'div', '', 'notes')
  const button = make(list, 'button', 'Draw', 'FormButton default normal')
  button.setAttribute('type', 'button')
  button.addEventListener('click', () => { if (list.dataset.lines) draw(api, Number(list.dataset.lines)) })
  form.append(list)
  return { list, scroll }
}

/** The list of a linked card's lines, in place of the app's tabs and Value box. The list's own nodes are only updated, never replaced, so a value being typed keeps its box, its text and its cursor, and the list keeps its scroll.
 * @param {import('./link.js').SudokuMakerApi} api @param {Element} form the card's form @param {import('./link.js').Element} custom @param {Element | null} row the "Cells from" row, which the list follows */
export function paintList (api, form, custom, row) {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style')
    style.id = STYLE_ID
    style.textContent = STYLE
    document.head.append(style)
  }
  form.classList.add(ON_CLASS)
  /** @type {HTMLElement | null} */
  let list = form.querySelector(`:scope > .${LIST_CLASS}`)
  if (!list) list = build(api, /** @type {HTMLElement} */ (form)).list
  if (row && list.previousElementSibling !== row) row.after(list)
  const puzzle = /** @type {import('./link.js').Puzzle} */ (api.getPuzzle())
  const linked = linesOf(puzzle.allConstraints, custom)
  list.dataset.custom = String(custom.id)
  if (linked) list.dataset.lines = String(linked.id)
  else delete list.dataset.lines
  const button = /** @type {HTMLElement} */ (list.querySelector(':scope > button'))
  button.style.display = linked ? '' : 'none'
  const rows = /** @type {HTMLElement} */ (list.querySelector('.scroll'))
  const groups = groupsOf(custom)
  while (rows.children.length < groups.length) addRow(api, list, rows)
  while (rows.children.length > groups.length) rows.lastElementChild?.remove()
  // `partsOf` (page.js) has checked that the app has it.
  const cellIds = /** @type {{ getCoordsFromId: (id: number) => { x: number, y: number } }} */ (/** @type {unknown} */ (puzzle.helpers.cellIds))
  const name = (/** @type {number | undefined} */ id) => id === undefined ? '' : cellName(cellIds.getCoordsFromId(id))
  groups.forEach((group, i) => {
    const [, first, last, size, input] = /** @type {HTMLElement[]} */ ([...rows.children[i].children])
    first.textContent = name(group.cells[0])
    last.textContent = name(group.cells.at(-1))
    size.textContent = String(group.cells.length)
    const box = /** @type {HTMLInputElement} */ (input)
    if (document.activeElement !== box && box.value !== (group.value ?? '')) box.value = group.value ?? ''
  })
  markRows(rows, pickedGroup(form))
  /** @type {string[]} */
  const notes = []
  if (!linked) notes.push('The linked lines element is gone. The cells are kept.')
  else {
    const { empty, outside } = lineProblems(linked.config.lines, cellAtOf(puzzle))
    if (empty) notes.push(`${empty} ${empty === 1 ? 'line gives' : 'lines give'} no cells.`)
    if (outside) notes.push(`${outside} ${outside === 1 ? 'line reaches' : 'lines reach'} outside the grid; the cells outside are left out.`)
  }
  const notesBox = /** @type {HTMLElement} */ (list.querySelector('.notes'))
  if (notesBox.dataset.text !== notes.join('\n')) {
    notesBox.dataset.text = notes.join('\n')
    notesBox.replaceChildren(...notes.map((text) => Object.assign(document.createElement('p'), { textContent: text, className: 'note' })))
  }
}
