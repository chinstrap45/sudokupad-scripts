import { rem } from './basics.js'
import { SUDOKUPAD_PURPLE } from './sudokupad.js'
const SLIDER_TRACK_REM = 0.8
export const SLIDER_THUMB_REM = 1.1
const SLIDER_THUMB_RING_REM = 0.2
// A hidden slider's empty row has the same height, so the other keeps its place.
const SLIDER_ROW_HEIGHT_REM = 1.4
// The wedge is a data-URI picture, since a CSS gradient cannot draw a slanted edge. `preserveAspectRatio="none"` stretches it over the track.
const WEDGE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 10' preserveAspectRatio='none'><polygon points='0,4.5 100,1.5 100,8.5 0,5.5' fill='${SUDOKUPAD_PURPLE}'/></svg>`
const WEDGE_PICTURE = `url("data:image/svg+xml,${encodeURIComponent(WEDGE_SVG)}") center / 100% 100% no-repeat`
const FADE_PICTURE = `linear-gradient(to right, color-mix(in srgb, ${SUDOKUPAD_PURPLE} 8%, transparent), ${SUDOKUPAD_PURPLE})`
const TRACK_SHAPE = `height: ${SLIDER_TRACK_REM}rem; border: none; border-radius: ${SLIDER_TRACK_REM / 2}rem;`
const THUMB_SHAPE = `box-sizing: border-box; width: ${SLIDER_THUMB_REM}rem; height: ${SLIDER_THUMB_REM}rem; border-radius: 50%; background: #fff; border: ${SLIDER_THUMB_RING_REM}rem solid ${SUDOKUPAD_PURPLE};`

// The slider is kept out of the tab order (`tabindex="-1"`): a drag hands the focus back to the page.
/**
 * @param {string} sliderRow
 * @param {boolean} shown
 * @param {{ id: string, label: string, range: SliderRange, value: number }} slider
 */
export function sliderRowMarkup (sliderRow, shown, { id, label, range, value }) {
  return shown
    ? `<div class="${sliderRow}" title="${label}"><input type="range" id="${id}" aria-label="${label}" tabindex="-1" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}"></div>`
    : `<div class="${sliderRow}" data-empty></div>`
}

// The slider rules alone, so a slider outside a tool panel (a menu) is the panel's slider. `fadeSlider` may be left out.
/** @param {{ sliderRow: string, wedgeSlider: string, fadeSlider?: string }} names */
export function sliderCss ({ sliderRow, wedgeSlider, fadeSlider }) {
  return [
    `.${sliderRow} { display: flex; align-items: center; gap: 0.4rem; height: ${SLIDER_ROW_HEIGHT_REM}rem; }`,
    `.${sliderRow} input { flex: 1; min-width: 0; margin: 0; height: ${SLIDER_ROW_HEIGHT_REM}rem; background: transparent; outline: none; -webkit-appearance: none; appearance: none; }`,
    `.${sliderRow} input::-webkit-slider-runnable-track { ${TRACK_SHAPE} }`,
    `.${sliderRow} input::-moz-range-track { ${TRACK_SHAPE} }`,
    `#${wedgeSlider}::-webkit-slider-runnable-track { background: ${WEDGE_PICTURE}; }`,
    `#${wedgeSlider}::-moz-range-track { background: ${WEDGE_PICTURE}; }`,
    ...(fadeSlider ? [`#${fadeSlider}::-webkit-slider-runnable-track { background: ${FADE_PICTURE}; }`, `#${fadeSlider}::-moz-range-track { background: ${FADE_PICTURE}; }`] : []),
    `.${sliderRow} input::-webkit-slider-thumb { -webkit-appearance: none; margin-top: ${rem((SLIDER_TRACK_REM - SLIDER_THUMB_REM) / 2)}rem; ${THUMB_SHAPE} }`,
    `.${sliderRow} input::-moz-range-thumb { ${THUMB_SHAPE} }`
  ]
}

// SudokuPad cancels (`preventDefault`) every mouse move on the page, and a cancelled move stops the browser dragging a slider's thumb. A move over the sliders is kept from
// SudokuPad's handlers, so the thumb drags and the drag reaches nothing else on the page. A drag leaves the focus on the slider, where the arrow keys would not
// reach the puzzle, so the focus goes back to the page when the pointer is released.
// SudokuPad's pen takes a press up to a cell past the grid's edge, which can reach a slider: a press on one is stopped too, on its way up and not cancelled, so the browser still drags the thumb.
/**
 * @param {string} sliders
 * @param {Document} [doc]
 * @param {PageWindow} [win]
 */
export function installSliderGuards (sliders, doc = document, win = window) {
  doc.addEventListener('mousemove', (event) => {
    if (/** @type {Element} */ (event.target).closest(sliders)) event.stopPropagation()
  }, true)
  doc.addEventListener('mousedown', (event) => {
    if (/** @type {Element} */ (event.target).closest(sliders)) event.stopPropagation()
  })
  win.addEventListener('pointerup', () => {
    const focused = /** @type {HTMLElement | null} */ (doc.activeElement)
    if (focused && focused.matches(`${sliders} input`)) focused.blur()
  }, true)
}
