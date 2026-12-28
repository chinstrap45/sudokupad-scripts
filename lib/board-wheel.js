// Who has the wheel over a zoomed board. Large Puzzle Tools' "Two-finger scroll moves the board" and UI Tweaks' "Mouse wheel changes mode" are separate files that both
// listen for the wheel on the window, in whichever order they loaded, so they agree through a sign on the page's root: Large Puzzle Tools sets it while its switch is on, and
// `wheelClaimed` is the one rule both read. UI Tweaks leaves a claimed event alone, and Large Puzzle Tools takes it.
import { BOARD_SELECTOR } from './sudokupad.js'

export const BOARD_WHEEL_ATTRIBUTE = 'data-sudokupad-scripts-board-wheel'

// Something that scrolls under the pointer (a Text Anywhere note with text past its box, the rules) keeps the wheel, whichever script's listener runs first.
/**
 * @param {Element} target
 * @param {Element | null | undefined} boundary the element the walk up from `target` stops at
 */
export function scrollsUnder (target, boundary) {
  for (let element = target; element && element !== boundary; element = element.parentElement) {
    const { overflowY } = window.getComputedStyle(element)
    if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) return true
  }
  return false
}

/**
 * Whether a wheel event is the board wheel's: over the board, with the sign set and Test Large Puzzle UI on, and either held with Shift or Ctrl (a zoom, which a pinch is too)
 * or turned while the board is zoomed in (a move). Nothing that scrolls under the pointer is claimed, and neither is a wheel held with Alt or Meta.
 * @param {{ target: EventTarget | null, shiftKey?: boolean, ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} event
 * @param {{ featureEnabled?: boolean, zoomLevel?: number } | undefined} largePuzzle SudokuPad's Large Puzzle feature, where it is there
 * @param {Document} [doc]
 */
export function wheelClaimed (event, largePuzzle, doc = document) {
  if (!doc.documentElement.hasAttribute(BOARD_WHEEL_ATTRIBUTE) || !largePuzzle?.featureEnabled || event.altKey || event.metaKey) return false
  const target = /** @type {Element} */ (event.target)
  const board = target.closest?.(BOARD_SELECTOR)
  if (!board || scrollsUnder(target, board)) return false
  return Boolean(event.shiftKey || event.ctrlKey || (largePuzzle.zoomLevel ?? 1) > 1)
}
