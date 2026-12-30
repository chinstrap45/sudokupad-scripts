/* global ToolPen */
/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-tool.js').PenTool} PenTool */
import { nameToolButton } from '../../lib/off-button.js'
import { PAGE_ATTRIBUTE, PAGE_BUTTON, renderPageIcon } from './page-look.js'
import { ensureKeydown } from './pen-tool.js'
import { PEN_COLOR_KEYS, PEN_KEY, PEN_PAGES, digitKeyPen, enabledPages, hasModifier, normalizePen, pageAfterSave, penCharOn, penNumber, penPageOf, stepEnabledPage } from './pen-values.js'

// Lines already drawn in a page that is not enabled still draw: its rules stay in the style.
/** @param {Runtime} runtime */
export function adoptLineStyles (runtime) {
  const { steps, savedData } = runtime
  steps.pages.run(() => {
    const pen = pageAfterSave(selectedPen(), runtime.inForce.lineStyles)
    if (pen === selectedPen()) return
    if (ToolPen.tool.active) ToolPen.tool.setSelectedColor(pen)
    else savedData.setData(PEN_KEY, pen)
  })
}

const PAGE_BUTTON_LABEL = 'Next pen page'

export function removePageButtons () {
  document.querySelectorAll(`.${PAGE_BUTTON}`).forEach((el) => el.remove())
}

export function putStockPenBack () {
  const pen = selectedPen()
  if (penPageOf(pen) >= 1) ToolPen.tool.setSelectedColor(penNumber(pen))
}

// SudokuPad's own selection reads `ToolPen_color` with `getData`, which parses a saved '3' into the number 3, so the selection can be a number.
export const selectedPen = () => String(ToolPen.tool.selectedColor)

function currentPage () {
  return Math.max(0, penPageOf(selectedPen()))
}

// As SudokuPad's color tool does for its pages, each button keeps its `data-key` and takes the pen's character as its `data-value`, since the button press and the
// selection both read `data-value`; its title is its key, since the pen's own character means nothing to a player. Button 0 is not a pen.
/** @param {number} page */
export function setPadPage (page) {
  document.querySelectorAll('.controls-input button[data-key]').forEach((/** @type {HTMLElement} */ button) => {
    const index = PEN_COLOR_KEYS.indexOf(button.dataset.key)
    if (index === -1) return
    const pen = PEN_PAGES[page].chars[index]
    button.dataset.value = pen
    button.setAttribute('title', button.dataset.key)
    button.setAttribute(PAGE_ATTRIBUTE, String(page + 1))
  })
}

// The picture is only rewritten when what it shows changed, so the page's mutation watcher does not loop on it.
// With pen pages off the button stays, grayed, and says why: its press and the wheel over it already do nothing then.
/**
 * @param {Runtime} runtime
 * @param {Element} pulldown
 */
export function syncPageButton (runtime, pulldown) {
  const { guard, steps } = runtime
  const show = () => {
    if (!hasPageToTurnTo(runtime)) return removePageButtons()
    let button = /** @type {HTMLElement | null} */ (document.querySelector(`.${PAGE_BUTTON}`))
    if (!button) {
      pulldown.insertAdjacentHTML('afterend', `<button class="${PAGE_BUTTON}" data-control="penpage"></button>`)
      button = /** @type {HTMLElement} */ (document.querySelector(`.${PAGE_BUTTON}`))
    }
    nameToolButton(button, PAGE_BUTTON_LABEL, guard.offNote([steps.pages]))
    // With the step off the pen is not read, so this stays safe as the step's own fallback: a throw there would leave the guard and turn the pen panel off.
    const page = steps.pages.off ? 0 : currentPage()
    const shown = `${page}:${runtime.inForce.dash}:${enabledPages(runtime.inForce.lineStyles)}`
    if (button.dataset.shown === shown) return
    button.innerHTML = renderPageIcon(page, runtime.inForce.dash, runtime.inForce.lineStyles)
    button.dataset.shown = shown
  }
  steps.pages.run(show, show)
}

/** @param {Runtime} runtime */
const hasPageToTurnTo = (runtime) => enabledPages(runtime.inForce.lineStyles).length > 1

/**
 * @param {Runtime} runtime
 * @param {number} delta
 */
function turnPage (runtime, delta) {
  const number = penNumber(selectedPen()) || PEN_COLOR_KEYS[0]
  ToolPen.tool.setSelectedColor(penCharOn(stepEnabledPage(currentPage(), delta, runtime.inForce.lineStyles), number))
}

// The selected pen is saved under PEN_KEY, and `ToolPen_color` keeps only its color number. After a
// reload SudokuPad has selected that number on the first page; the saved pen replaces it when its color
// number is that one, so a number changed by stock SudokuPad (the script removed for a while) wins.
/** @param {string | null} saved */
function restoreSelectedPen (saved) {
  if (saved && saved !== selectedPen() && penNumber(saved) === selectedPen()) ToolPen.tool.setSelectedColor(saved)
}

/**
 * @param {Runtime} runtime
 * @param {string | null} pen
 */
const pageAfterSavedPen = (runtime, pen) => pen && pageAfterSave(pen, runtime.inForce.lineStyles)

/**
 * @param {Runtime} runtime
 * @param {PenTool} tool
 * @param {() => void} onPageChange
 */
export function installPenPages (runtime, tool, onPageChange) {
  const { steps, savedData } = runtime
  // SudokuPad's own looks for the button holding the color, so the pad shows the pen's page first, and it
  // saves the pen to `ToolPen_color`, which is put back to the color number the moment it returns.
  // `color` may be a number (see `selectedPen`).
  steps.pages.wrap(tool, 'setSelectedColor', function (stock, color) {
    const pen = String(color)
    const page = penPageOf(pen)
    if (page === -1) return stock(color)
    if (page !== currentPage()) runtime.endPenEditMode()
    setPadPage(page)
    stock(pen)
    savedData.setData('ToolPen_color', penNumber(pen))
    savedData.setData(PEN_KEY, pen)
    onPageChange()
  })
  // SudokuPad's `actSend` records the color only when it differs from the tool's `stateColor`, which an Undo leaves as it was, so a stroke redrawn after its Undo is stored with no color and
  // takes the color of the stroke undone after it (an Undo of a blue line turns the redrawn red one blue). Clearing it before each send makes every stroke record its color. A send
  // with nothing in it records none and leaves it be, or the next Undo draws an older line in no color (#2359). A bug in SudokuPad's own code, worked around here (#2028).
  steps.pages.wrap(tool, 'actSend', function (stock, ...args) {
    if (tool._actList.length > 0) tool.stateColor = null
    return stock(...args)
  })
  // SudokuPad's own enter selects the saved color number through the `setSelectedColor` wrapper, which saves it as the
  // pen, so the saved pen is read first.
  steps.pages.wrap(tool, 'handleToolEnter', function (stock) {
    const saved = pageAfterSavedPen(runtime, normalizePen(savedData.getData(PEN_KEY)))
    stock()
    restoreSelectedPen(saved)
  })
  // The panel's buttons are shared with the other tools, which read their `data-value`.
  steps.pages.wrap(tool, 'handleToolExit', function (stock) {
    stock()
    setPadPage(0)
  })
  // SudokuPad asks every tool's `handleKeydown` before its key handlers and stops at the first that answers. Answering a digit keeps it from the tool's own digit handler, which never selects a pen.
  // Answering Tab keeps it from the letter tool's Tab binding (which does nothing in the pen tool now, with UI Tweaks' Tab option on or not) and stops the focus moving.
  // Shift+Tab is left alone: a held Shift is the letter tool's own temporary switch.
  ensureKeydown(tool)
  steps.pages.wrap(tool, 'handleKeydown', function (stock, event) {
    const penToolOn = Framework.app.tool === this.name
    const digitPen = penToolOn && digitKeyPen(event, currentPage())
    if (digitPen) {
      event.preventDefault()
      tool.setSelectedColor(digitPen)
      return true
    }
    if (!hasPageToTurnTo(runtime) || !penToolOn || event.code !== 'Tab' || hasModifier(event)) return stock(event)
    event.preventDefault()
    turnPage(runtime, 1)
    return true
  })
  document.addEventListener('click', (event) => steps.pages.run(() => {
    if (/** @type {Element} */ (event.target).closest(`.${PAGE_BUTTON}`)) turnPage(runtime, 1)
  }))
  // The wheel turns the page only over the page button, as SudokuPad's color tool does over its own, and like that one it does not cancel the wheel.
  document.addEventListener('wheel', (event) => steps.pages.run(() => {
    const target = /** @type {Element} */ (event.target)
    if (event.deltaY === 0 || !hasPageToTurnTo(runtime) || !target.closest(`.${PAGE_BUTTON}`)) return
    turnPage(runtime, event.deltaY < 0 ? -1 : 1)
  }))
  if (tool.active) restoreSelectedPen(pageAfterSavedPen(runtime, normalizePen(savedData.getData(PEN_KEY))))
}
