// What the editor dialog and the profile menu look like: class names, sizes and the stylesheet.
import { MENU_ACTIVE_FILL, MENU_HOVER_FILL, MENU_MUTED } from '../../lib/arrow-menu.js'
import { SWATCH_GAP_PX, SWATCH_PX, colorBlockCss } from '../../lib/color-block.js'
import { MIN_TARGET_PX } from '../../lib/basics.js'
import { CONTROL_HOVER, DIALOG_BUTTON_BORDER, DIALOG_BUTTON_FACE, DIALOG_BUTTON_INK, DIALOG_RULE, PRESS_LAYER } from '../../lib/settings-dialog.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { ENTERED_DIGIT_BLUE } from './chips.js'
import { CHIP_MAX_GROUPS } from './groups.js'
import { PAGE_COLUMNS } from './palette-layout.js'

/** @typedef {import('./types.js').Mode} Mode */

// A digit key is a swatch's size, so each row of the pad lines up with a row of swatches.
const KEY_SIZE = `${SWATCH_PX}px`
export const CLASS_PREFIX = 'cbd-'

// Two columns need this much room each; the dialog's 640 px gives them two.
const COLUMN_MIN = 270
// Wide enough for the longer of Mode and Cell, so the mode's checkbox and the pulldown start at one edge.
const PULLDOWN_LABEL_WIDTH = 64
const DIALOG_WIDTH = 640
export const DIALOG_ID = 'color-by-digit-editor'
export const MENU = '#color-by-digit-menu'
export const STYLE_ID = 'color-by-digit-style'
export const DIALOG_STYLE_ID = STYLE_ID

// One chip's size in pixels, in the dialog's profile list and the profile menu, and the width of a column of three:
// a pixel more, for the outline's stroke, which straddles the run's edge.
export const CHIP_PX = 16
export const CHIP_COLUMN_PX = CHIP_MAX_GROUPS * CHIP_PX + 1
const ACTIVE_RING = '#b79be0'
const NAME_PAD = 6
const ROW_PX = 30
const ROW_GAP_PX = 2
// The dialog's list is as tall as this many rows and scrolls past them, so the dialog does not grow with the profiles.
const LIST_ROWS = 6
// The room a row's focus ring takes around it, which a list that scrolls would otherwise cut off.
export const RING_PX = 4

// The editor's id in a dialog rule's selector outranks SudokuPad's own rules for the dialog's selects, buttons and labels, so their sizes need no !important.
const EDITOR = `#${DIALOG_ID}`
const DIALOG = `.dialog:has(${EDITOR})`
export const MENU_FADE_MS = 100
const ROW_SLIDE_MS = 80
const MOTION_CSS = [
  `${MENU}.${CLASS_PREFIX}closing { pointer-events: none; }`,
  '@media (prefers-reduced-motion: no-preference) {',
  // Material's standard-accelerate easing, the one for something leaving.
  `  ${MENU}.${CLASS_PREFIX}closing { opacity: 0; transition: opacity ${MENU_FADE_MS}ms cubic-bezier(0.3, 0, 1, 1); }`,
  `  ${EDITOR} .${CLASS_PREFIX}profile { transition: transform ${ROW_SLIDE_MS}ms ease-out; }`,
  '}'
].join('\n')

export const STYLE_CSS = [
  [`${EDITOR} .${CLASS_PREFIX}heading`, 'display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin: 0 0 6px; height: 34px'],
  [DIALOG, `width: ${DIALOG_WIDTH}px; max-width: calc(100vw - 16px); box-sizing: border-box`],
  [`${EDITOR} .${CLASS_PREFIX}divider`, `border-top: 1px solid ${DIALOG_RULE}; margin: 12px 0 0; padding-top: 10px`],
  [`${EDITOR} .${CLASS_PREFIX}note`, 'margin: 6px 0'],
  [`${EDITOR} .${CLASS_PREFIX}confirm`, `background: ${MENU_ACTIVE_FILL}; border: 1px solid ${ACTIVE_RING}; border-radius: 8px; padding: 8px 10px; margin: 0 0 10px`],
  [`${EDITOR} .${CLASS_PREFIX}confirm-buttons`, 'display: flex; gap: 8px; margin-top: 8px'],
  [`${EDITOR} .${CLASS_PREFIX}pulldowns`, 'display: grid; gap: 8px; margin: 0 0 10px'],
  [`${EDITOR} .${CLASS_PREFIX}pulldown`, `display: grid; grid-template-columns: ${PULLDOWN_LABEL_WIDTH}px minmax(0, 1fr); align-items: center; gap: 12px; min-width: 0; margin: 0; padding: 0; font-weight: 600; text-align: left`],
  [`${EDITOR} .${CLASS_PREFIX}in-use`, `flex: none; color: ${MENU_MUTED}; border: 1px solid ${DIALOG_RULE}; border-radius: 8px; padding: 0 6px; font-size: .7rem; line-height: 1.5; white-space: nowrap`],
  [`${EDITOR} .${CLASS_PREFIX}columns`, `display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(${COLUMN_MIN}px, 1fr))`],
  [`${EDITOR} .${CLASS_PREFIX}column`, 'min-width: 0'],
  [`${EDITOR} .${CLASS_PREFIX}button`, `background: ${DIALOG_BUTTON_FACE}; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; font-size: .9rem; font-weight: 500; padding: 0 14px; height: 34px; line-height: 32px; margin: 0; cursor: pointer`],
  [EDITOR, 'user-select: none; -webkit-user-select: none'],
  [`${EDITOR} [data-role="paint"]`, `display: grid; gap: ${SWATCH_GAP_PX}px; grid-template-columns: repeat(${PAGE_COLUMNS}, ${KEY_SIZE}); touch-action: none`],
  [`${EDITOR} [data-act="digit"]`, `box-sizing: border-box; display: block; width: ${KEY_SIZE}; height: ${KEY_SIZE}; margin: 0; padding: 0; border-radius: 0; border: 1px solid #000; background: #fff; color: #999; font-size: 1rem; font-weight: 700; cursor: pointer`],
  [`${EDITOR} [data-act="digit"]:not([data-key=""])`, `color: ${ENTERED_DIGIT_BLUE}`],
  [`${EDITOR} .${CLASS_PREFIX}unset`, 'border-style: dashed'],
  [`${EDITOR} .${CLASS_PREFIX}list`, `display: flex; flex-direction: column; gap: ${ROW_GAP_PX}px; overflow-y: auto; overscroll-behavior: contain; max-height: ${LIST_ROWS * ROW_PX + (LIST_ROWS - 1) * ROW_GAP_PX + 2 * RING_PX}px; padding: ${RING_PX}px; margin: -${RING_PX}px`],
  [`${EDITOR} .${CLASS_PREFIX}profile`, `cursor: pointer; display: flex; flex: none; align-items: center; gap: 6px; height: ${ROW_PX}px; padding: 0 4px; border-radius: 6px`],
  [`${EDITOR} .${CLASS_PREFIX}profile:hover`, `background: ${MENU_HOVER_FILL}`],
  [`${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"]`, `background: ${MENU_ACTIVE_FILL}`],
  // Hidden, not removed, so every row keeps its layout.
  [`${EDITOR} .${CLASS_PREFIX}profile [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile [data-act="delete"]`, 'visibility: hidden'],
  [`${EDITOR} .${CLASS_PREFIX}profile:hover [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile:hover [data-act="delete"], ${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"] [data-role="handle"], ${EDITOR} .${CLASS_PREFIX}profile[aria-checked="true"] [data-act="delete"]`, 'visibility: visible'],
  [`${EDITOR} [data-role="handle"]`, `cursor: grab; touch-action: none; user-select: none; color: ${MENU_MUTED}; font-size: 18px; line-height: 1`],
  // One width for every run, so the names line up.
  [`${EDITOR} .${CLASS_PREFIX}chips`, `display: flex; flex: none; width: ${CHIP_COLUMN_PX}px`],
  // Its left padding is the name field's padding and border, so a name starts where the selected row's does.
  [`${EDITOR} .${CLASS_PREFIX}name`, `flex: 1; min-width: 0; padding-left: ${NAME_PAD + 1}px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; font-size: .9rem; font-weight: 400`],
  [`${EDITOR} .${CLASS_PREFIX}text-button`, `background: none; border: none; box-shadow: none; color: ${MENU_MUTED}; font-size: .9rem; font-weight: 500; padding: 2px 6px; margin: 0; width: auto; min-width: 0; height: auto; line-height: 1.4; border-radius: 6px; cursor: pointer`],
  [`${EDITOR} .${CLASS_PREFIX}text-button:hover:not(:disabled)`, `background: ${MENU_HOVER_FILL}; color: #222`],
  [`${EDITOR} .${CLASS_PREFIX}text-button:disabled`, 'opacity: .4; cursor: default'],
  [`${EDITOR} [data-act="delete"]`, 'flex: none; font-size: 1.1rem; line-height: 1'],
  [`${EDITOR} .${CLASS_PREFIX}list-buttons`, 'display: flex; flex-wrap: wrap; justify-content: space-between; margin: 4px 0'],
  [`${EDITOR} [data-role="profile-name"]`, `box-sizing: border-box; flex: 1; width: auto; min-width: 0; padding: 4px ${NAME_PAD}px; margin: 0; font-size: .9rem; font-weight: 600; background: transparent; border: 1px solid transparent; border-radius: 6px; box-shadow: none; color: inherit; user-select: text; -webkit-user-select: text`],
  [`${EDITOR} [data-role="profile-name"]:focus`, `background: #fff; border-color: ${ACTIVE_RING}; outline: none`],
  [`${EDITOR} .${CLASS_PREFIX}profile [data-role="handle"]`, 'flex: none; margin-right: -2px'],
  // SudokuPad's `button:focus { outline: none }` hides the browser's ring, so the dialog draws its own, for the keyboard only.
  [`${EDITOR} button:focus-visible, ${EDITOR} [data-role="swatch"]:focus-visible, ${EDITOR} .${CLASS_PREFIX}profile:focus-visible`, `outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px`],
  // The pressed swatch's own outline takes the property, so its focus ring is drawn beside it.
  [`${EDITOR} [data-role="swatch"][aria-pressed="true"]`, 'position: relative'],
  [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible`, 'outline: 3px solid #000; outline-offset: 0'],
  [`${EDITOR} [data-role="swatch"][aria-pressed="true"]:focus-visible::after`, `content: ''; position: absolute; inset: -7px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 9px; pointer-events: none`],
  [`${EDITOR} .${CLASS_PREFIX}button:hover`, `background: ${CONTROL_HOVER}`],
  [`${EDITOR} [data-act="digit"]:not([style]):hover`, `background: ${CONTROL_HOVER}`],
  [`${EDITOR} [data-act="digit"]:hover`, `box-shadow: inset 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
  [`${EDITOR} [data-role="swatch"]:not([data-empty]):hover`, `box-shadow: 0 0 0 2px ${SUDOKUPAD_PURPLE}`],
  [`${EDITOR} .${CLASS_PREFIX}button:active, ${EDITOR} [data-act="digit"]:active, ${EDITOR} [data-role="swatch"]:not([data-empty]):active`, PRESS_LAYER],
  [`${EDITOR} [data-act="delete"], ${EDITOR} [data-role="handle"]`, `display: inline-flex; align-items: center; justify-content: center; min-width: ${MIN_TARGET_PX}px; min-height: ${MIN_TARGET_PX}px; box-sizing: border-box`],
  // The handle holds the pointer capture, so its cursor shows wherever the pointer goes; every element has its own, so it is forced.
  [`${EDITOR}.${CLASS_PREFIX}dragging *`, 'cursor: grabbing !important']
].map(([selector, declarations]) => `${selector} {\n  ${declarations.split('; ').join(';\n  ')};\n}`).join('\n') + '\n' + colorBlockCss(CLASS_PREFIX, EDITOR) + '\n' + MOTION_CSS
