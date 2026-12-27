import { rem } from './basics.js'
import { SUDOKUPAD_PURPLE } from './sudokupad.js'
import { sliderCss } from './slider-row.js'
// A tool's purple panel, in SudokuPad's outer keypad size (four rows of a 4rem button between 0.15rem margins).
// The tray behind the last two rows is placed in their area but takes no cell, so the buttons fill the row.
export const TRAY_COLOR = '#efeaf4'
const PANEL_BUTTON_REM = 4
const COLOR_BUTTON_REM = 2.5
const PANEL_BUTTON_MARGIN_REM = 0.15
const PANEL_CELL_REM = rem(PANEL_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM)
const COLOR_CELL_REM = rem(COLOR_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM)
const PANEL_HEIGHT_REM = 4 * PANEL_CELL_REM
export const PANEL_COLUMNS = 3
const COLOR_ROWS = 3
const CONTROLS_ROW = COLOR_ROWS + 1
const SLIDERS_ROW = CONTROLS_ROW + 1
const CONTROLS_GAP_REM = 0.75
const TRAY_RADIUS_PX = 14
const SELECTED_RING_PX = 3
const PICKER_INSET_PX = 4
// A pressed button shrinks to this scale over this long, so a click shows before it lets go; SudokuPad's own buttons have no pressed look.
const PRESS_SCALE = 0.97
const PRESS_MS = 120
const TRAY_REACH_REM = 0.25
const TRAY_PADDING_REM = 0.4
const TRAY_TOP_REM = rem(CONTROLS_GAP_REM + PANEL_BUTTON_MARGIN_REM - TRAY_PADDING_REM)
// `panel`, `colorButton`, `controlButtons` and `pressButtons` are selectors; `tray`, `sliders`, `sliderRow` and `picker` (the hold-to-edit picker's) are bare class names and `wedgeSlider` and `fadeSlider` bare ids.
/** @param {{ panel: string, colorButton: string, controlButtons: string, pressButtons?: string, tray: string, sliders: string, sliderRow: string, picker: string, wedgeSlider: string, fadeSlider?: string }} names */
export function panelCss ({ panel, colorButton, controlButtons, pressButtons, tray, sliders, sliderRow, picker, wedgeSlider, fadeSlider }) {
  const rows = [[1, 2, 3, COLOR_ROWS], [7, 8, 9, 1]]
  const pressable = [`${panel} ${colorButton}`, controlButtons, ...(pressButtons ? [pressButtons] : [])].join(', ')
  const pressed = `:is(${pressable}):active`
  return [
    `${panel} { display: grid !important; grid-template-columns: repeat(${PANEL_COLUMNS}, ${PANEL_CELL_REM}rem); grid-template-rows: repeat(${COLOR_ROWS}, ${COLOR_CELL_REM}rem) ${rem(CONTROLS_GAP_REM + PANEL_CELL_REM)}rem 1fr; height: ${PANEL_HEIGHT_REM}rem !important; padding: 0 !important; box-sizing: border-box; justify-items: center; align-items: center; position: relative; }`,
    `${panel} > .button-row { display: contents !important; }`,
    `${panel} button[data-key="0"], ${panel} button[data-control="delete"] { display: none !important; }`,
    // Each color button keeps `position: relative`, since its color line is its `::after`.
    `${panel} ${colorButton} { position: relative; width: ${PANEL_BUTTON_REM}rem !important; height: ${COLOR_BUTTON_REM}rem !important; min-width: 0 !important; margin: ${PANEL_BUTTON_MARGIN_REM}rem !important; }`,
    // The selected color keeps a white face and takes a ring, since a dark color vanishes on SudokuPad's purple fill. An inset shadow takes no room, so no button moves.
    `${panel} ${colorButton}.current { background-color: #fff; box-shadow: inset 0 0 0 ${SELECTED_RING_PX}px ${SUDOKUPAD_PURPLE}; }`,
    `${panel} .${picker} input { width: calc(${PANEL_BUTTON_REM}rem - ${2 * PICKER_INSET_PX}px); height: calc(${COLOR_BUTTON_REM}rem - ${2 * PICKER_INSET_PX}px); }`,
    `${controlButtons} { grid-row: ${CONTROLS_ROW}; align-self: end; position: relative; z-index: 1; display: flex; align-items: center; justify-content: center; width: ${PANEL_BUTTON_REM}rem; height: ${PANEL_BUTTON_REM}rem; min-height: 0; margin: ${PANEL_BUTTON_MARGIN_REM}rem; padding: 0; background-color: var(--body-bg); color: ${SUDOKUPAD_PURPLE}; }`,
    `.${tray} { grid-row: ${CONTROLS_ROW} / ${SLIDERS_ROW + 1}; grid-column: 1 / ${PANEL_COLUMNS + 1}; position: absolute; inset: 0; z-index: 0; margin: ${TRAY_TOP_REM}rem -${TRAY_REACH_REM}rem 0; background: ${TRAY_COLOR}; border-radius: ${TRAY_RADIUS_PX}px; }`,
    // Firefox's hit test misses a pixel along the left and top edges the tray is drawn on, and one or two inside its corners, so a press there would land behind it. The tray's own area reaches a pixel further.
    `.${tray}::before { content: ''; position: absolute; inset: -1px 0 0 -1px; border-radius: inherit; }`,
    // With no sliders the tray ends under the controls, as far past their margin as the other sides: an absolutely placed box needs its end line, or it runs to the panel's edge.
    `${panel}:not(:has(.${sliders})) .${tray} { grid-row: ${CONTROLS_ROW} / ${SLIDERS_ROW}; margin-bottom: -${rem(TRAY_PADDING_REM - PANEL_BUTTON_MARGIN_REM)}rem; }`,
    // SudokuPad's Keypad Flipped swaps the first and third rows of colors with a transform on each `.button-row`, which has no box here, so the rows are swapped by grid row.
    ...rows.flatMap(([a, b, c, row]) => [a, b, c].map((key) => `.setting-flipkeypad ${panel} button[data-key="${key}"] { grid-row: ${row} / span 1; }`)),
    `.${sliders} { grid-row: ${SLIDERS_ROW}; grid-column: 1 / ${PANEL_COLUMNS + 1}; justify-self: stretch; align-self: stretch; position: relative; z-index: 1; box-sizing: border-box; margin: ${PANEL_BUTTON_MARGIN_REM}rem ${PANEL_BUTTON_MARGIN_REM}rem ${TRAY_PADDING_REM}rem; }`,
    `${pressable} { transition: transform ${PRESS_MS}ms ease-out; }`,
    `${pressed} { transform: scale(${PRESS_SCALE}); }`,
    `@media (prefers-reduced-motion: reduce) { ${pressable} { transition: none; } ${pressed} { transform: none; } }`,
    `.${sliders} { padding: 0 0.8rem; display: flex; flex-direction: column; justify-content: space-evenly; color: ${SUDOKUPAD_PURPLE}; }`,
    ...sliderCss({ sliderRow, wedgeSlider, fadeSlider })
  ]
}

// A panel's settings gear: its viewBox centres its ink, measured from rendered pixels like the other control icons. The gear is Lucide's `settings` (https://lucide.dev, ISC licence). Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT);
// all other copyright (c) for Lucide are held by Lucide Contributors 2022. Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is
// hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
export const SETTINGS_ICON_VIEWBOX = '-1.51 -2.63 27.882 27.882'
const SETTINGS_ICON = '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'
export const SETTINGS_ICON_SVG = `<svg viewBox="${SETTINGS_ICON_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SETTINGS_ICON}</svg>`

/** @type {Record<string, number>} */
export const SLIDER_STEP_KEYS = { '+': 1, '=': 1, '-': -1 }
/**
 * @param {SliderRange} range
 * @param {number} value
 * @param {number} direction
 */
export const steppedSlider = ({ min, max, step }, value, direction) => Math.min(max, Math.max(min, value + direction * step))
// Any multiple of the step from the minimum; counted in steps rather than by a remainder, which a fractional step would leave inexact.
/**
 * @param {SliderRange} range
 * @param {unknown} value
 * @returns {value is number}
 */
export const onSliderStep = ({ min, max, step }, value) => typeof value === 'number' && value >= min && value <= max && Number.isInteger((value - min) / step)
/**
 * @param {SliderRange} range
 * @param {unknown} data
 */
export const savedSliderValue = (range, data) => (onSliderStep(range, data) ? data : undefined)
/**
 * @param {SliderRange} range
 * @param {number} value
 */
export const sliderReadout = ({ unit = '' }, value) => `${value}${unit}`
// SudokuPad drops every keydown with `event.repeat` before a tool sees it, so a script times a held key itself: nothing until the pause, then a tick of steps that ramps up.
export const HELD_REPEAT_MS = 300
export const HELD_RAMP_MS = 1500
export const HELD_TICK_MS = 50
export const HELD_SLIDER_MAX_STEPS = 4
/**
 * @param {number} heldMs
 * @param {number} from
 * @param {number} to
 */
export function heldRamp (heldMs, from, to) {
  if (heldMs < HELD_REPEAT_MS) return 0
  return Math.round(from + (to - from) * Math.min(1, (heldMs - HELD_REPEAT_MS) / HELD_RAMP_MS))
}
/** @param {number} heldMs */
export const heldSliderSteps = (heldMs) => heldRamp(heldMs, 1, HELD_SLIDER_MAX_STEPS)
// Callers pass only fresh presses (a repeat would restart the ramp); a fresh press takes the hold over, since a release the page never saw would otherwise hold on for ever.
// Only the held key's release ends it, and the hold is the physical key's: releasing Shift before = turns a held + into =.
/**
 * @param {(hold: { code: string, direction: number, start: number }) => void} onTick
 * @returns {{ stop (): void, press (code: string, direction: number): void, release (code: string): void }}
 */
export function sliderKeyHold (onTick) {
  /** @type {{ code: string, direction: number, start: number, timer: ReturnType<typeof setInterval> } | null} */
  let hold = null
  const stop = () => {
    clearInterval(hold?.timer)
    hold = null
  }
  return {
    stop,
    press (code, direction) {
      stop()
      hold = { code, direction, start: Date.now(), timer: setInterval(() => onTick(hold), HELD_TICK_MS) }
    },
    release (code) { if (hold?.code === code) stop() }
  }
}
