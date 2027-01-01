/* eslint-env browser */
import { cellAtOf, groupsOf, linesOf, setValue } from './link.js'
import { lineProblems } from './lines.js'

const LIST_CLASS = 'linked-cosmetics-list'
const ON_CLASS = 'linked-cosmetics-on'
const STYLE_ID = 'linked-cosmetics-style'
const ROW_HEIGHT = 30
const ROWS_SHOWN = 5

// The app's groups strip and Value box stay in the page, hidden: they hold which group is selected and draw its highlight.
const STYLE = `
.${ON_CLASS} > .GroupsTabStrip, .${ON_CLASS} > .groupControls { display: none !important; }
.${LIST_CLASS} .scroll { max-height: ${ROW_HEIGHT * ROWS_SHOWN}px; overflow-y: auto; }
.${LIST_CLASS} .line { display: grid; grid-template-columns: 2.5em 1fr 1fr 3em 5em; gap: 6px; align-items: center; height: ${ROW_HEIGHT}px; box-sizing: border-box; }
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
  const open = () => card?.querySelector('.name')
  if (open() instanceof HTMLElement) /** @type {HTMLElement} */ (open()).click()
  // The app draws the card's buttons once it is open; the drawing mode is left in Add/Edit when a setter changed it.
  setTimeout(() => {
    for (const button of card?.querySelectorAll('button.toggleable') ?? []) {
      if (button.textContent?.trim() === 'Add/Edit' && !button.classList.contains('active')) /** @type {HTMLElement} */ (button).click()
    }
  }, 100)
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
  const button = /** @type {HTMLElement} */ (list.querySelector('button'))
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
