// The widgets the script puts on the page (the font bar and the two drag corners), and what finds the rules pane and its column.
import { SUDOKUPAD_PURPLE, CONTROLS_SELECTOR } from '../../lib/sudokupad.js'
import { CONTROL_HOVER } from '../../lib/settings-dialog.js'
import { MIN_TARGET_PX } from '../../lib/basics.js'
import { CLASS_PREFIX, ID, FONT_BAR_ID } from './ids.js'
import { clearFit } from './fit-pane.js'
import { watchCornerDrag, watchFontHold } from './pointer-drag.js'

const CORNER_CLASS = `${CLASS_PREFIX}corner`
const SHOWN_CLASS = `${CLASS_PREFIX}shown`
const DRAG_CLASS = `${CLASS_PREFIX}dragging`
const HOVER_CLASS = `${CLASS_PREFIX}hovered`
// SudokuPad's rules pane pads its text by 16px, scaled with the controls column: the fit keeps the bottom at least this wide, so a corner this size sits in it, and the top wide enough for the font bar.
const PANE_PADDING_PX = 16
const FONT_BAR_GAP_PX = 1 // between the font bar and the rules' first line
const CORNER_PX = PANE_PADDING_PX
// The A buttons (MIN_TARGET_PX, the WCAG 2.2 SC 2.5.8 floor) are this tall and at least this wide. A corner's hit area reaches past it, outward from the pane and along
// its side padding, so it covers neither the text nor the title ribbon above the pane.
const CORNER_CURSOR = { ur: 'ne-resize', dl: 'sw-resize' }
const cornerId = (corner) => `${ID}-drag-${corner}`

const COPY_ICON = '.rules-copy'
// On the pane while it is fitted, so the fit measures the text as it will be set. A stylesheet rule, not inline, leaves a
// reader's own text-spacing override the last word.
const TEXT_CLASS = `${CLASS_PREFIX}text`

// The corners and the font bar show while the pointer is over the pane, a corner or the bar (HOVER_CLASS, set by watchHover), or a drag is under
// way. They sit in the pane's padding, so the pointer never leaves the pane on its way to them. Not a `:has(:hover)` rule: on a big board
// it made the browser work out the page's styles again for every mark SudokuPad drew (#1925).
const SHOW_WHEN = `body.${SHOWN_CLASS}:is(.${DRAG_CLASS}, .${HOVER_CLASS})`
const HOVER_TARGETS = `.puzzle-rules, .${CORNER_CLASS}, #${FONT_BAR_ID}`

// The A buttons are SudokuPad's own buttons in small: its light gray face, gray border, purple label and hover tint.
// A grayed one is faded by opacity, which holds on Dark Page's button colors too.
const STYLE = `
  #${FONT_BAR_ID} { position: fixed; z-index: 99999; display: none; visibility: hidden; gap: 4px; height: ${MIN_TARGET_PX}px; }
  #${FONT_BAR_ID} button { all: unset; box-sizing: border-box; height: 100%; min-width: ${MIN_TARGET_PX}px; padding: 0 4px; text-align: center;
    border: 1px solid #ccc; border-radius: 4px; cursor: pointer; background: #eee; color: ${SUDOKUPAD_PURPLE};
    font: 500 12px/${MIN_TARGET_PX - 2}px Roboto, Arial, sans-serif; }
  #${FONT_BAR_ID} button[data-step="1"] { font-size: 19px; }
  #${FONT_BAR_ID} button:hover:not([aria-disabled="true"]) { background: ${CONTROL_HOVER}; }
  #${FONT_BAR_ID} button[aria-disabled="true"] { opacity: .45; cursor: default; }
  .${CORNER_CLASS} { position: fixed; z-index: 99999; display: none; width: ${CORNER_PX}px; height: ${CORNER_PX}px;
    box-sizing: border-box; border-radius: 8px; background: rgba(85, 255, 255, .4); border: 1px dotted rgba(85, 255, 255, .8);
    touch-action: none; }
  .${CORNER_CLASS}::after { content: ''; position: absolute; width: ${MIN_TARGET_PX}px; height: ${MIN_TARGET_PX}px; }
  #${cornerId('ur')}::after { top: -1px; left: -1px; }
  #${cornerId('dl')}::after { bottom: -1px; right: -1px; }
  body.${SHOWN_CLASS} #${FONT_BAR_ID} { display: flex; }
  ${SHOW_WHEN} #${FONT_BAR_ID} { visibility: visible; }
  ${SHOW_WHEN} .${CORNER_CLASS} { display: block; }
  .puzzle-rules.${TEXT_CLASS} { line-height: 1.3; text-wrap: pretty; }
`

const rulesPane = () => /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
const controlsColumn = () => /** @type {HTMLElement | null} */ (document.querySelector(CONTROLS_SELECTOR))

// Sizes are passed in: a corner hidden until hover measures 0 x 0.
function place (el, left, top, width, height) {
  el.style.left = `${Math.max(0, Math.min(left, window.innerWidth - width))}px`
  el.style.top = `${Math.max(0, Math.min(top, window.innerHeight - height))}px`
}

// The font bar sits in the pane's top padding at its top-left corner, which a widening pane leaves where it is,
// so it covers neither the title ribbon above the pane nor a line of the rules. It starts right of SudokuPad's
// copy-rules icon, which hangs over that corner.
function placeControls (rules) {
  const r = rules.getBoundingClientRect()
  const bar = document.getElementById(FONT_BAR_ID)
  const copyIcon = document.querySelector(COPY_ICON)
  place(bar, r.left + (copyIcon ? copyIcon.getBoundingClientRect().width : 0), r.top, bar.offsetWidth, bar.offsetHeight)
  place(document.getElementById(cornerId('ur')), r.right - CORNER_PX, r.top, CORNER_PX, CORNER_PX)
  place(document.getElementById(cornerId('dl')), r.left, r.bottom - CORNER_PX, CORNER_PX, CORNER_PX)
}

function showControls (on) {
  document.body.classList.toggle(SHOWN_CLASS, on)
}

// Keeps HOVER_CLASS on the body while the pointer is over the pane, a corner or the font bar.
/** @param {Pick<Document, 'body' | 'addEventListener'>} doc */
function watchHover (doc) {
  doc.addEventListener('mouseover', (event) => {
    doc.body.classList.toggle(HOVER_CLASS, Boolean(/** @type {Element} */ (event.target).closest?.(HOVER_TARGETS)))
  })
  // A pointer that leaves the window fires no `mouseover` after it.
  doc.addEventListener('mouseout', (event) => {
    if (!event.relatedTarget) doc.body.classList.toggle(HOVER_CLASS, false)
  })
}

function takeOffFit (rules, controls) {
  clearFit(rules, controls)
  rules.classList.remove(TEXT_CLASS)
}

// `onStep(step)` is one step of a font button: -1 smaller, 1 larger. A press steps at once and, held, repeats; `onEnd` runs when the hold ends, and saves what it moved.
// `onKeyStep(step)` is a click a key makes (Enter or Space on a focused button), one step and one save.
function installFontBar (onStep, onEnd, onKeyStep) {
  const bar = document.createElement('div')
  bar.id = FONT_BAR_ID
  for (const step of [-1, 1]) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'A'
    button.setAttribute('data-step', String(step))
    button.title = step > 0 ? 'Larger rules font' : 'Smaller rules font'
    button.setAttribute('aria-label', button.title)
    // A grayed button is not `disabled`, which could let its press through to the board; the step is skipped here, or it would save over an offset a roomier window can apply.
    const atEnd = () => button.getAttribute('aria-disabled') === 'true'
    watchFontHold(button, window, () => onStep(step), onEnd, atEnd)
    // A click a pointer makes follows its press, which stepped already (`detail` is 0 for one a key makes).
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && !atEnd()) onKeyStep(step)
    })
    bar.appendChild(button)
  }
  // SudokuPad stops `mousedown` on the buttons it knew at startup; this bar comes later and sits within a cell of the grid, so a press would reach its board.
  bar.addEventListener('mousedown', (event) => event.stopPropagation())
  document.body.appendChild(bar)
}

/** @param {{ smaller: boolean, larger: boolean }} ends */
function grayFontButtons (ends) {
  for (const button of /** @type {HTMLCollectionOf<HTMLElement>} */ (document.getElementById(FONT_BAR_ID).children)) {
    button.setAttribute('aria-disabled', String(button.getAttribute('data-step') === '1' ? ends.larger : ends.smaller))
  }
}

// `onMove(dx, dy)` is a move of the drag; `onPress` runs when it starts, `onEnd(committed)` when it ends, and `onReset` is a double click.
function installCorner (corner, { onMove, onPress, onEnd, onReset }) {
  const el = document.createElement('div')
  el.id = cornerId(corner)
  el.className = CORNER_CLASS
  el.style.cursor = CORNER_CURSOR[corner]
  watchCornerDrag(el, window, onMove, (on) => {
    document.body.classList.toggle(DRAG_CLASS, on)
    if (on) onPress()
  }, onEnd)
  el.addEventListener('dblclick', onReset)
  document.body.appendChild(el)
}

export { HOVER_CLASS, CORNER_PX, FONT_BAR_GAP_PX, TEXT_CLASS, STYLE, rulesPane, controlsColumn, installFontBar, grayFontButtons, installCorner, watchHover, placeControls, showControls, takeOffFit }
