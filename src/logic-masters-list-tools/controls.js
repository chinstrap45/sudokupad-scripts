/* eslint-env browser */
import { wrapIndex } from '../../lib/basics.js'
import { element } from '../../lib/element.js'
import { OBSERVATION_LIST, ORIGIN, PORTAL, PUZZLE_PAGE, ignoreUrl, isObservationPage } from './site.js'
import { goToRandom, openedIn, request, unobserveSolved } from './requests.js'
import { DEFAULT_KEY, RANDOMS_KEY, addList, allLists, defaultList, moveList, removeList, renameList, savedAs, setDefault } from './lists.js'

const UNOBSERVE_LABEL = 'Unobserve all solveds'
const ADD_LABEL = '+ Add this search'
const DIALOG_TITLE = 'Manage lists'

// The site's own button and box look (/css/base.css) on the script's classes only, so nothing of the site's is restyled: lm-lt-* carry the look, lm-list-tools-* say which control an element is, and layout is set on the element.
const CSS = `
  .lm-lt-button { box-sizing: border-box; margin: 0; font: bold 12px sans-serif; line-height: 16px; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; padding: 5px 10px; cursor: pointer; text-align: center; }
  .lm-lt-button.lm-lt-current { background: #ccf; }
  .lm-lt-button:hover:not(:disabled) { background: #88f; }
  .lm-lt-button:disabled { color: #888; cursor: default; }
  .lm-lt-shadow { box-shadow: 5px 5px 10px #000; }
  .lm-lt-row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
  .lm-lt-box { box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 5px; padding: 8px 10px 10px; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; box-shadow: 5px 5px 10px #000; overflow-y: auto; }
  .lm-lt-title { margin: 0 0 3px; padding: 0; font: bold 15px sans-serif; text-align: center; color: #000; }
  .lm-lt-separator { flex: none; border-top: 1px solid #000; margin: 3px 0; }
  .lm-lt-hint { font-size: 11px; font-style: italic; color: #555; text-align: center; }
  .lm-lt-input { box-sizing: border-box; min-width: 0; margin: 0; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 3px; padding: 4px 6px; }
  .lm-lt-dialog::backdrop { background: rgba(0, 0, 0, 0.4); }
  .lm-lt-dialog { border-color: #ccc; border-radius: 8px; box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25); padding: 12px 14px 14px; }
  .lm-lt-dialog .lm-lt-input { border-color: #bbc; }
  .lm-lt-dialog .lm-lt-separator { border-top-color: #ddd; }
  .lm-lt-button.lm-lt-primary { color: #fff; background: #3557b7; border-color: #3557b7; }
  .lm-lt-button.lm-lt-primary:hover:not(:disabled) { background: #2a4596; }
`

/**
 * @param {string} label
 * @param {string} [id]
 * @param {string} [extra] more classes
 */
function makeButton (label, id, extra = '') {
  const button = element('button', { type: 'button', textContent: label, className: `lm-lt-button ${extra}`.trim() })
  if (id) button.id = id
  return button
}

// A pick started from the menu is at work while its entry is disabled: the menu is not rebuilt under it, which would lose its status and let a second run start beside the first.
/** @param {HTMLElement} menu */
const menuBusy = (menu) => Boolean(menu.querySelector('.lm-list-tools-random:disabled'))

/**
 * @param {HTMLButtonElement} button
 * @param {string} label
 * @param {(report: (text: string) => void) => Promise<string | undefined>} work
 */
async function withStatus (button, label, work) {
  button.disabled = true
  let shown
  try {
    shown = await work((text) => { button.textContent = text })
  } catch (error) {
    shown = `${label}: ${error.message}`
  }
  button.textContent = shown === undefined ? label : shown
  button.disabled = false
}

// The lists as saved, or the observation list alone beside what went wrong, so a list that cannot be read is never written over.
function readLists () {
  try {
    return { lists: allLists(localStorage), current: defaultList(localStorage) }
  } catch (error) {
    return { lists: [OBSERVATION_LIST], current: OBSERVATION_LIST, unreadable: `Saved lists unreadable: ${error.message}` }
  }
}

const permanentLink = () => /** @type {HTMLAnchorElement | null} */ (document.querySelector('.rp_permalink a[href*="erweitert.php"]'))

function searchOnPage () {
  const link = permanentLink()
  if (!link) return null
  const url = new URL(link.href, location.href)
  return url.pathname + url.search
}

/**
 * @param {HTMLButtonElement} button
 * @param {string} label
 * @param {string} url
 */
const runRandom = (button, label, url) => withStatus(button, label, () => goToRandom(url, null, null))

const mainLabel = (list = readLists().current) => `Random: ${list.name}`

function relabelMain () {
  const main = /** @type {HTMLButtonElement | null} */ (document.querySelector('#lm-list-tools-button'))
  if (main && !main.disabled) main.textContent = mainLabel()
}

// An Enter still held when the focus moves goes on repeating on whatever has the focus then, so in the menu and in the dialog only its first press counts.
/** @param {KeyboardEvent} event */
const pressesEnter = (event) => event.key === 'Enter' && !event.repeat
/** @param {KeyboardEvent} event */
function ignoreHeldEnter (event) {
  if (event.key === 'Enter' && event.repeat) event.preventDefault()
}

/** @param {HTMLElement} menu */
function addSlot (menu) {
  const slot = element('div', { className: 'lm-list-tools-add' })
  slot.style.cssText = 'display: flex; flex-direction: column; gap: 4px;'
  /**
   * @param {string} label
   * @param {string} [hint]
   */
  const disabled = (label, hint) => {
    const button = makeButton(label)
    button.disabled = true
    slot.replaceChildren(button)
    if (hint) slot.append(element('div', { className: 'lm-lt-hint', textContent: hint }))
    return slot
  }
  const url = searchOnPage()
  if (url === null) return disabled(ADD_LABEL, 'Open a search to add it.')
  const { unreadable } = readLists()
  if (unreadable) return disabled(ADD_LABEL)
  const saved = savedAs(localStorage, url)
  if (saved) return disabled(`Saved as "${saved.name}"`)
  const add = makeButton(ADD_LABEL)
  add.addEventListener('click', () => {
    // The search page states none of its criteria (docs/research/logic-masters-list-tools), so there is no name to suggest.
    const name = element('input', { type: 'text', className: 'lm-lt-input', placeholder: 'Name' })
    name.setAttribute('aria-label', 'Name for this search')
    name.style.flex = '1'
    const save = makeButton('Save')
    const failure = element('div', { className: 'lm-lt-hint' })
    const submit = () => {
      try {
        addList(localStorage, name.value, url)
      } catch (error) {
        failure.textContent = error.message
        return
      }
      if (!menuBusy(menu)) fillMenu(menu)
      else slot.replaceWith(addSlot(menu))
      // The field or button that had the focus is gone. The menu itself takes it, not a list: a second Enter or Space would pick that list.
      menu.focus()
    }
    save.addEventListener('click', submit)
    name.addEventListener('keydown', (event) => { if (pressesEnter(event)) submit() })
    slot.replaceChildren(element('div', { className: 'lm-lt-row' }, name, save), failure)
    name.focus()
  })
  slot.append(add)
  return slot
}

// The one painter of the current list: ARIA reads only aria-current="true" as current, never an empty value.
/**
 * @param {Element} entry
 * @param {boolean} isCurrent
 */
function markCurrent (entry, isCurrent) {
  entry.classList.toggle('lm-lt-current', isCurrent)
  if (isCurrent) entry.setAttribute('aria-current', 'true')
  else entry.removeAttribute('aria-current')
}

/** @param {HTMLElement} menu */
function fillMenu (menu) {
  const { lists, current, unreadable } = readLists()
  menu.replaceChildren(element('h3', { className: 'lm-lt-title', textContent: 'Random from' }))
  if (unreadable) menu.append(element('div', { className: 'lm-lt-hint', textContent: unreadable }))
  for (const list of lists) {
    const entry = makeButton(list.name, undefined, 'lm-list-tools-random')
    markCurrent(entry, list.url === current.url)
    entry.addEventListener('click', () => {
      try {
        setDefault(localStorage, list.url)
      } catch (error) {
        entry.textContent = `${list.name}: not made the default: ${error.message}`
        return
      }
      relabelMain()
      for (const other of menu.querySelectorAll('.lm-list-tools-random')) markCurrent(other, other === entry)
      runRandom(entry, list.name, list.url)
    })
    menu.append(entry)
  }
  const manage = makeButton('Manage lists...', undefined, 'lm-list-tools-manage')
  manage.disabled = Boolean(unreadable)
  manage.addEventListener('click', () => {
    menu.dispatchEvent(new Event('lm-close'))
    openManageDialog()
  })
  menu.append(element('div', { className: 'lm-lt-separator' }), addSlot(menu), manage)
}

/** @param {HTMLElement} menu */
const menuItems = (menu) => /** @type {HTMLButtonElement[]} */ ([...menu.querySelectorAll('button:not(:disabled)')])

// Up and Down only, as the menu is one column; in the name field they stay the field's.
/**
 * @param {KeyboardEvent} event
 * @param {HTMLElement} menu
 */
function moveFocus (event, menu) {
  const step = /** @type {Record<string, number>} */ ({ ArrowDown: 1, ArrowUp: -1 })[event.key]
  const items = menuItems(menu)
  const onMenu = event.target === menu
  const at = items.indexOf(/** @type {HTMLButtonElement} */ (event.target))
  if (!step || !items.length || (at < 0 && !onMenu)) return
  event.preventDefault() // the page would scroll
  const next = onMenu ? (step > 0 ? 0 : items.length - 1) : wrapIndex(at, step, items.length)
  items[next].focus()
}

// A native modal: Tab stays inside and the page behind is inert. On close the focus goes back to the Lists button: the Manage item that opened it is hidden by then.
function openManageDialog () {
  const opener = /** @type {HTMLElement | null} */ (document.querySelector('#lm-list-tools-menu-button'))
  if (document.getElementById('lm-list-tools-dialog')) return
  const rows = element('div')
  rows.style.cssText = 'display: flex; flex-direction: column; gap: 5px;'
  const failure = element('div', { className: 'lm-lt-hint', id: 'lm-list-tools-failure' })
  failure.setAttribute('role', 'alert')
  // Every change reads the saved lists afresh, so one made in another tab is kept.
  let closing = false // a close is under way (Done pressed, Escape, a click on the backdrop): the blur it causes saves a name being typed
  let renameRefused = false // that name was refused: its error is on show, and the next close leaves it standing once
  /** @param {() => unknown} change */
  const attempt = (change) => {
    failure.textContent = ''
    renameRefused = false
    try {
      change()
      relabelMain()
      return true
    } catch (error) {
      failure.textContent = error.message
      return false
    }
  }

  /** @param {{ row: number, title: string } | null} [keep] the arrow to put the focus back on */
  const fillRows = (keep = null) => {
    const lists = allLists(localStorage)
    rows.replaceChildren(...lists.map((saved, i) => {
      let list = saved
      const name = element('input', { type: 'text', className: 'lm-lt-input', value: list.name })
      name.setAttribute('aria-label', 'Name')
      name.style.flex = '1'
      // A rename leaves the rows standing: rebuilding them here would swallow the click that moved the focus off the name.
      name.addEventListener('change', () => {
        if (attempt(() => { list = renameList(localStorage, list, name.value) })) return
        name.value = list.name
        renameRefused = closing
      })
      /**
       * @param {string} label
       * @param {string} title
       * @param {boolean} off
       * @param {() => unknown} change
       * @param {number} [step] where a move takes the row
       */
      const act = (label, title, off, change, step = 0) => {
        const button = makeButton(label)
        button.title = title
        button.setAttribute('aria-label', title)
        button.disabled = off
        button.addEventListener('click', () => { if (attempt(change)) fillRows(step ? { row: i + step, title } : null) })
        return button
      }
      const row = element('div', { className: 'lm-lt-row lm-list-tools-row' }, name,
        act('↑', 'Move up', i === 0, () => moveList(localStorage, list, -1), -1),
        act('↓', 'Move down', i === lists.length - 1, () => moveList(localStorage, list, 1), 1),
        act('Remove', 'Remove', list.url === OBSERVATION_LIST.url, () => removeList(localStorage, list)))
      return row
    }))
    if (!keep) return
    const moved = rows.children[keep.row]
    const arrows = /** @type {HTMLButtonElement[]} */ ([...moved.querySelectorAll('button[aria-label^="Move"]')])
    const same = arrows.find((button) => button.getAttribute('aria-label') === keep.title)
    const wanted = same && !same.disabled ? same : arrows.find((button) => !button.disabled)
    setTimeout(() => wanted?.focus(), 0) // later than the key press: Enter on a button that has the focus by then would click it
  }

  const newName = element('input', { type: 'text', className: 'lm-lt-input', id: 'lm-list-tools-new-name', placeholder: 'Name' })
  newName.setAttribute('aria-label', 'New list name')
  newName.style.width = '130px'
  const onPage = searchOnPage()
  const newLink = element('input', { type: 'text', className: 'lm-lt-input', id: 'lm-list-tools-new-link', placeholder: 'Paste permanent link to search', value: onPage === null ? '' : ORIGIN + onPage })
  newLink.setAttribute('aria-label', 'New list link')
  newLink.style.flex = '1'
  const add = makeButton('Add', 'lm-list-tools-new-add', 'lm-lt-primary')
  const submit = () => {
    if (!attempt(() => addList(localStorage, newName.value, newLink.value))) return
    newName.value = newLink.value = ''
    fillRows()
  }
  add.addEventListener('click', submit)
  for (const input of [newName, newLink]) input.addEventListener('keydown', (event) => { if (pressesEnter(event)) submit() })

  const done = makeButton('Done', 'lm-list-tools-done', 'lm-lt-primary')
  const box = element('dialog', { id: 'lm-list-tools-dialog', className: 'lm-lt-box lm-lt-dialog' },
    element('h3', { className: 'lm-lt-title', textContent: DIALOG_TITLE }),
    rows,
    element('div', { className: 'lm-lt-separator' }),
    element('b', { textContent: 'Add' }),
    element('div', { className: 'lm-lt-row' }, newName, newLink, add),
    failure,
    element('div', { className: 'lm-lt-row' }, done))
  box.style.cssText = 'width: min(520px, calc(100vw - 24px)); max-height: calc(100vh - 24px);'
  box.tabIndex = -1
  box.setAttribute('aria-label', DIALOG_TITLE)

  let gone = false
  const finish = () => {
    if (gone) return
    gone = true
    box.remove()
    opener?.focus()
  }
  const close = () => {
    closing = true
    const focused = /** @type {HTMLElement | null} */ (document.activeElement)
    if (focused && box.contains(focused)) focused.blur() // a name still being typed is saved by its change event
    closing = false
    if (renameRefused) {
      renameRefused = false
      return
    }
    box.close()
    finish()
  }
  box.addEventListener('keydown', ignoreHeldEnter)
  box.addEventListener('cancel', (event) => { event.preventDefault(); close() }) // Escape
  // A browser closes a dialog that gets a second Escape with no click between without asking, so that one is only cleaned up after.
  box.addEventListener('close', finish)
  done.addEventListener('mousedown', () => { closing = true }) // the press moves the focus off a name before the click closes
  done.addEventListener('click', close)
  // A click on the backdrop (the dialog's own area outside its box), and not the end of a text selection dragged out of the box.
  /** @param {MouseEvent} event */
  const outside = (event) => {
    const { left, right, top, bottom } = box.getBoundingClientRect()
    return event.target === box && (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
  }
  let pressed = false
  box.addEventListener('mousedown', (event) => { pressed = outside(event); if (pressed) closing = true })
  box.addEventListener('click', (event) => { if (pressed && outside(event)) close() })

  attempt(fillRows)
  document.body.append(box)
  box.showModal()
  box.focus()
}

/** @param {HTMLElement} split */
function withUnobserveBeside (split) {
  const row = element('div', { className: 'lm-lt-row' }, split)
  if (!isObservationPage(location)) return row
  const unobserve = makeButton(UNOBSERVE_LABEL, undefined, 'lm-list-tools-unobserve lm-lt-shadow')
  unobserve.style.color = '#c00'
  unobserve.addEventListener('click', () => withStatus(unobserve, UNOBSERVE_LABEL, unobserveSolved))
  row.prepend(unobserve)
  return row
}

const CORNER_MARGIN_PX = 16
const CORNER_GAP_PX = 10
const BUTTON_HEIGHT_PX = 28 // `.lm-lt-button`: a 16 px line, 5 px of padding and a 1 px border on each side
// How far up the window the corner reaches with its menu closed and the most rows it holds, two (a puzzle opened from a list).
export const CORNER_TOP_PX = CORNER_MARGIN_PX + 2 * BUTTON_HEIGHT_PX + CORNER_GAP_PX

export function addCornerMenu () {
  const corner = element('div', { id: 'lm-list-tools' })
  corner.style.cssText = `position: fixed; right: ${CORNER_MARGIN_PX}px; bottom: ${CORNER_MARGIN_PX}px; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end; gap: ${CORNER_GAP_PX}px;`
  const menu = element('div', { id: 'lm-list-tools-menu', className: 'lm-lt-box' })
  menu.style.cssText = 'width: 230px; max-height: calc(100vh - 110px);'
  menu.tabIndex = -1

  const main = makeButton(mainLabel(), 'lm-list-tools-button')
  main.style.borderRadius = '5px 0 0 5px'
  // A status stays on the button until the menu is next opened.
  main.addEventListener('click', () => {
    const { current } = readLists()
    runRandom(main, mainLabel(current), current.url)
  })
  const caret = makeButton('▾', 'lm-list-tools-menu-button')
  caret.setAttribute('aria-label', 'Lists')
  caret.style.borderRadius = '0 5px 5px 0'
  caret.style.borderLeft = 'none'
  const split = element('div', { className: 'lm-lt-shadow' }, main, caret)
  split.style.cssText = 'display: flex; border-radius: 5px;'

  // The inline display overrides the hidden attribute, so both are set.
  /** @param {boolean | 'until-found'} open what `menu.hidden` can hold: the menu is shown when it is falsy */
  const show = (open) => {
    menu.hidden = !open
    menu.style.display = open ? 'flex' : 'none'
    caret.setAttribute('aria-expanded', String(open))
  }
  show(false)
  caret.addEventListener('click', (event) => {
    if (menu.hidden && !menuBusy(menu)) {
      fillMenu(menu)
      relabelMain() // the lists may have changed in another tab
    }
    show(menu.hidden)
    // A click made from the keyboard counts no presses. The menu comes before the button in the page, so Tab would not reach it.
    if (event.detail === 0 && !menu.hidden) menuItems(menu)[0]?.focus()
  })
  // The saved lists and the default are in localStorage, shared with every tab: a change made in another tab renames the button here.
  window.addEventListener('storage', (event) => {
    if (event.storageArea === localStorage && (event.key === null || event.key === DEFAULT_KEY || event.key === RANDOMS_KEY)) relabelMain()
  })
  menu.addEventListener('keydown', (event) => moveFocus(event, menu))
  menu.addEventListener('keydown', ignoreHeldEnter)
  menu.addEventListener('lm-close', () => show(false))
  // Both on the way down, so a page handler that stops the event does not keep the menu open.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    const inMenu = menu.contains(document.activeElement)
    show(false)
    if (inMenu) caret.focus() // hiding the focused item drops the focus to the page
  }, true)
  document.addEventListener('click', (event) => {
    const target = /** @type {Node} */ (event.target)
    if (target !== caret && !menu.contains(target)) show(false)
  }, true)
  corner.append(menu, withUnobserveBeside(split))
  document.head.append(element('style', { textContent: CSS }))
  document.body.append(corner)
  return corner
}

/**
 * @param {HTMLElement} corner
 * @param {{ url: string, id: string }} opened the pick this puzzle came from
 * @param {string} id
 */
export function addPuzzleButtons (corner, opened, id) {
  const next = makeButton('Next', 'lm-list-tools-next', 'lm-lt-shadow')
  next.addEventListener('click', () => withStatus(next, 'Next', () => goToRandom(opened.url, id, null)))
  const ignore = makeButton('Ignore', 'lm-list-tools-ignore', 'lm-lt-shadow')
  ignore.addEventListener('click', () => withStatus(ignore, 'Ignore', async () => {
    await request(ignoreUrl(id))
    try {
      return await goToRandom(opened.url, id, id)
    } catch (error) {
      return `Ignored, but the next pick failed: ${error.message}`
    }
  }))
  corner.prepend(element('div', { id: 'lm-list-tools-puzzle', className: 'lm-lt-row' }, ignore, next))
}

export function openedPuzzle () {
  if (!location.pathname.endsWith(`${PORTAL}${PUZZLE_PAGE}`)) return null
  const id = new URLSearchParams(location.search).get('id')
  const url = id && openedIn(sessionStorage)[id]
  return id && typeof url === 'string' ? { opened: { url, id }, id } : null
}

export function addSearchRandom () {
  const url = searchOnPage()
  if (url === null) return
  const label = 'Random from this search'
  const button = makeButton(label, 'lm-list-tools-search')
  button.style.marginLeft = '8px'
  button.addEventListener('click', () => runRandom(button, label, url))
  permanentLink().after(button)
}
