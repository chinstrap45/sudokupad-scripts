import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { pickerCss } from '../../lib/hold-to-edit.js'
import { PANEL_COLUMNS, TRAY_COLOR, panelCss } from '../../lib/panel.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { ACTIVE_CLASS, BACKGROUND_CLASS, BACKGROUND_FILL_CLASS, BOARD_NOTES_CLASS, BOX_LINES, BOX_SHAPE_CSS, BOX_WIDTH_EM, CHECK_CLASS, CHECK_DONE_CLASS, CLASS_PREFIX, CLEAR_CLASS, CODE_BLOCK_CLASS, CODE_CLASS, DIALOG_BLUR_PX, EMPTY_CLASS, ENTERING_CLASS, FADE_IN_EASE, FADE_IN_MS, GUIDE_CLASS, HANDLE_CLASS, HANDLE_PX, HELD_CURSOR_CLASS, HELD_CURSOR_VAR, HIDDEN_CLASS, HIDE_ALL_CLASS, HOVERED_CLASS, LAYER_ID, LINE_HEIGHT, MOTION_OK, NOTE_COLOR_VAR, NOTE_OPACITY_VAR, NUDGING_CLASS, OPACITY_SLIDER, OPEN_OUTLINE_CLASS, RECTANGLE_CLASS, SCREEN_NOTES_CLASS, SCROLLS_CLASS, SELECTED_CLASS, SELECTION_CLASS, SELECTION_OFFSET_PX, SELECTION_OUTLINE_PX, SELECTION_TINT_PERCENT, SETTINGS_CLASS, SIZE_SLIDER, SLIDERS_CLASS, SLIDER_ROWS_CLASS, SLIDER_ROW_CLASS, STRIKE_CLASS, STRIKE_PIECE_CLASS, TEXT_BOX_CLASS, TEXT_CLASS, TOOL_NAME, TRAY_CLASS, colorVar } from './constants.js'
import { roundToTenth } from './geometry.js'
import { FIXED_FONT_STACK } from './note-look.js'

// What the tool, its panel and the drawn notes look like: the CSS.

// The notes' layer covers the page, above the board's digits and SudokuPad's clock and rules copy (z-index 10) and below its dialogs and menu drawer (1000).
const LAYER_Z = 20
const COLOR_LABEL_REM = 1.7
// The eye is a square that fills the sliders block's height, with its icon a little smaller.
const HIDE_BUTTON_REM = 2.8
const HIDE_ICON_REM = 2.2
const CONTROL_COLUMNS = { [CLEAR_CLASS]: 1, [BACKGROUND_CLASS]: 2, [SETTINGS_CLASS]: 3 }
export const PANEL = '.tool-textanywhere .controls-input'
// Under the panel's own button rule, which sets a color and background on every button in it.
const HIDE_ALL = `${PANEL} button.${HIDE_ALL_CLASS}`
const CONTROL_BUTTONS = Object.keys(CONTROL_COLUMNS).map((name) => `${PANEL} button.${name}`).join(', ')
const hoverShare = (percent) => `color-mix(in srgb, ${SUDOKUPAD_PURPLE} min(100%, calc(${percent}% / var(${NOTE_OPACITY_VAR}))), transparent)`
const hoverLook = (outlinePercent, fillPercent) => `outline: 1px solid ${hoverShare(outlinePercent)}; outline-offset: 2px; background-image: linear-gradient(${hoverShare(fillPercent)}, ${hoverShare(fillPercent)});`
const IDLE_NOTE = `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}, .${SELECTED_CLASS})`
// The tool button's own rules, which a grayed button keeps once the panel's rules are gone.
export const TOOL_BUTTON_CSS = [
  // SudokuPad's CSS fills the paths in a tool button's icon, which would turn the note into a solid square.
  `#control-${TOOL_NAME} :is(path, circle, rect, ellipse) { fill: none !important; }`,
  // The tool bar is a grid and stock buttons have order 0, so Text Anywhere's stays last whenever another is added.
  `.controls-tool #control-${TOOL_NAME} { order: 1; }`
].join('\n')
export const PANEL_CSS = [
  ...panelCss({ panel: PANEL, colorButton: 'button.digit', controlButtons: CONTROL_BUTTONS, pressButtons: HIDE_ALL, tray: TRAY_CLASS, sliders: SLIDERS_CLASS, sliderRow: SLIDER_ROW_CLASS, picker: `${CLASS_PREFIX}picker`, wedgeSlider: SIZE_SLIDER, fadeSlider: OPACITY_SLIDER }),
  `${PANEL} button.digit { text-indent: -999em; overflow: hidden; color: transparent; }`,
  `${PANEL} button.digit:not(.current) { background-color: var(--body-bg); }`,
  `${PANEL} button.digit::after { content: "Aa"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-indent: 0; font-size: ${COLOR_LABEL_REM}rem; font-weight: 600; line-height: 1; }`,
  ...PEN_COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"]::after { color: var(${colorVar(n)}); }`),
  ...Object.entries(CONTROL_COLUMNS).map(([name, column]) => `${PANEL} button.${name} { grid-column: ${column}; }`),
  `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, .${BACKGROUND_CLASS}) svg { width: 2.6rem; height: 2.6rem; }`,
  // SudokuPad's CSS fills every 'svg path' and the paths in a tool button's icon, which would turn the icons' lines into blobs, the tool button's note into a solid square.
  `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, ${HIDE_ALL}) :is(path, circle, rect, ellipse), .${BACKGROUND_CLASS} :is(path, circle, rect, ellipse):not(.${BACKGROUND_FILL_CLASS}) { fill: none !important; }`,
  `:is(.${BACKGROUND_CLASS}, ${HIDE_ALL})[aria-pressed="true"] { background-color: ${TRAY_COLOR}; outline: 2px solid ${SUDOKUPAD_PURPLE}; }`,
  `.${SLIDERS_CLASS} { flex-direction: row; align-items: center; gap: 0.4rem; }`,
  `.${SLIDER_ROWS_CLASS} { flex: 1; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: space-evenly; }`,
  `${HIDE_ALL} { flex: none; display: flex; align-items: center; justify-content: center; width: ${HIDE_BUTTON_REM}rem; height: ${HIDE_BUTTON_REM}rem; min-height: 0; margin: 0; padding: 0; background-color: var(--body-bg); color: ${SUDOKUPAD_PURPLE}; }`,
  `${HIDE_ALL} svg { width: ${HIDE_ICON_REM}rem; height: ${HIDE_ICON_REM}rem; }`,
  // Hidden notes keep their layout, so they measure and come back in place; a hidden element takes no pointer, so none can be hit.
  `#${LAYER_ID}.${HIDDEN_CLASS} { visibility: hidden; }`,
  `.${BACKGROUND_CLASS}[aria-pressed="mixed"] { outline: 2px dashed ${SUDOKUPAD_PURPLE}; }`,
  ...PEN_COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"] { grid-row: ${Math.ceil(n / PANEL_COLUMNS)} / span 1; grid-column: ${(n - 1) % PANEL_COLUMNS + 1} / span 1; }`),
  pickerCss(CLASS_PREFIX, TOOL_NAME),
  `#${LAYER_ID} { position: fixed; inset: 0; z-index: ${LAYER_Z}; pointer-events: none; overflow: hidden; }`,
  // SudokuPad blurs the board under a dialog opened with `overlayBlur` (`body.overlay-visible .boardsvg > *`), which is how it hides the grid while paused.
  // The notes would give the solve away, so they blur with it and take no pointer; selection and an open note stay as they are underneath.
  `body.overlay-visible #${LAYER_ID} { filter: blur(${DIALOG_BLUR_PX}px); }`,
  `body.overlay-visible #${LAYER_ID} * { pointer-events: none !important; }`,
  // A line as tall as the hit box, so a note's background box is as tall as a digit and covers one under it.
  // SudokuPad sizes every box border-box; a note's sizes are its text's, as its hit box is, with the padding around them.
  `.${TEXT_CLASS} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
  // A thin bar whose room is kept whether it shows or not, so the text does not wrap again as it appears.
  // A closed note that scrolls always shows it, in the note's own color, so a solver sees there is more text; it fades with the note.
  // The open box is being typed in, so its bar stays out of the way until the pointer is over it.
  `.${TEXT_CLASS}.${SCROLLS_CLASS} { overflow-y: auto; scrollbar-width: thin; scrollbar-color: currentColor transparent; }`,
  `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS} { scrollbar-color: transparent transparent; }`,
  `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS}:hover { scrollbar-color: currentColor transparent; }`,
  // Under every other tool a press or a move over a note goes to what lies under it, as if the notes were not there. Under this one a closed note shows
  // the move cursor, and a note neither selected nor open shows a faint outline and fill, so a click reads as selecting it and not as starting a new note.
  // The hover look is drawn on the note itself, so each share is divided by the note's opacity, to a cap of all of it: a faded note's cue stays about as visible as the note.
  // The fill is a background image because the note's inline background color, empty or its box, wins over any stylesheet color.
  `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) { pointer-events: auto; cursor: move; }`,
  // The outline is there and clear until the pointer comes, so its color is what fades in.
  `${IDLE_NOTE} { outline: 1px solid transparent; outline-offset: 2px; }`,
  `${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { ${hoverLook(35, 4)} }`,
  `.${TEXT_BOX_CLASS}.${EMPTY_CLASS} { min-width: 1em; outline: 1px solid color-mix(in srgb, currentColor 30%, transparent); }`,
  `html.${HELD_CURSOR_CLASS}, html.${HELD_CURSOR_CLASS} * { cursor: var(${HELD_CURSOR_VAR}) !important; }`,
  `@media ${MOTION_OK} {`,
  `  ${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { transition: outline-color ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
  `  .${HANDLE_CLASS} { transition: opacity ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
  '}',
  `.${HANDLE_CLASS}.${ENTERING_CLASS} { opacity: 0; }`,
  `.${CHECK_CLASS} { display: inline-block; box-sizing: border-box; width: 0.8em; height: 0.8em; border: 2px solid currentColor; border-radius: 3px; vertical-align: -0.05em; position: relative; }`,
  `.${CODE_CLASS} { font-family: ${FIXED_FONT_STACK}; font-size: 0.9em; background: color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.25em; padding: 0.05em 0.25em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }`,
  // A struck run is a stacking context of its own, so its lines paint with it: a note drawn later still covers them.
  `.${STRIKE_CLASS} { isolation: isolate; }`,
  `.${STRIKE_PIECE_CLASS} { position: relative; }`,
  `.${STRIKE_PIECE_CLASS}::after { content: ''; position: absolute; left: 0; right: 0; top: 52%; height: 0.07em; background: currentColor; }`,
  `.${CODE_BLOCK_CLASS} { display: block; ${BOX_SHAPE_CSS} }`,
  `.${CHECK_DONE_CLASS}::after { content: ''; position: absolute; left: 0.2em; top: -0.1em; width: 0.25em; height: 0.5em; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }`,
  `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) .${CHECK_CLASS} { cursor: pointer; }`,
  `:is(.${BOARD_NOTES_CLASS}, .${SCREEN_NOTES_CLASS}) { position: absolute; left: 0; top: 0; transform-origin: 0 0; }`,
  // The outline is a box of its own in the layer, since a note's opacity would fade an outline drawn on the note itself.
  `.${SELECTION_CLASS} { position: absolute; box-sizing: border-box; pointer-events: none; outline: ${SELECTION_OUTLINE_PX}px solid ${SUDOKUPAD_PURPLE}; outline-offset: ${SELECTION_OFFSET_PX}px; }`,
  `.${GUIDE_CLASS} { position: absolute; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 35%, transparent); pointer-events: none; }`,
  `.${SELECTION_CLASS}.${OPEN_OUTLINE_CLASS} { outline-width: 1px; outline-offset: 1px; }`,
  `.${NUDGING_CLASS} :is(.${SELECTION_CLASS}, .${HANDLE_CLASS}) { visibility: hidden; }`,
  `.${RECTANGLE_CLASS} { position: absolute; box-sizing: border-box; border: 1px solid ${SUDOKUPAD_PURPLE}; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 6%, transparent); }`,
  `.${HANDLE_CLASS} { position: absolute; box-sizing: border-box; width: ${HANDLE_PX}px; height: ${HANDLE_PX}px; background: ${SUDOKUPAD_PURPLE}; border: 2px solid #fff; border-radius: 2px; box-shadow: 0 0 0 1px ${SUDOKUPAD_PURPLE}, 0 1px 3px rgb(0 0 0 / .3); pointer-events: auto; }`,
  `.${TEXT_BOX_CLASS} { pointer-events: auto; min-width: 0.3em; cursor: text; }`,
  // The note's color is a property of its own because the selection's `currentColor` stays the color before a recolor. The browser's blue would hide it: a selection is the note's color at low opacity behind the text, with no halo to blur it.
  `.${TEXT_BOX_CLASS}::selection { background: color-mix(in srgb, var(${NOTE_COLOR_VAR}) ${SELECTION_TINT_PERCENT}%, transparent); text-shadow: none; }`,
  TOOL_BUTTON_CSS
].join('\n')
