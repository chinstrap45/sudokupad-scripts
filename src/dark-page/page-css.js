import { DARK_PAGE_COLOR_VAR } from '../../lib/page-style-watch.js'
import { textColorFor, LIGHT_TEXT } from '../../lib/color-math.js'

export const CLASS_PREFIX = 'dark-page-'
export const STYLE_ID = `${CLASS_PREFIX}style`
export const BOARD_ID = 'svgrenderer'
// On the root of a page with a board, from the moment the parser adds it (`page.js`); a page with none keeps its own colors.
export const BOARD_CLASS = `${CLASS_PREFIX}board`
// Every rule starts with this. Not `body:has(#svgrenderer)`: beside other scripts it made the browser restyle the whole page for every mark, which a huge board
// feels (#2085). The `:where` and the `:not` keep that selector's weight, one id and one type, which the other scripts' rules are written against.
export const PAGE = `:where(.${BOARD_CLASS}) body:not(#${CLASS_PREFIX}none)`
// SudokuPad's own buttons are light `#eee`, which glare on a dark page; an on button keeps SudokuPad's fill.
const BUTTON_BG = '#2a2a2a'
const BUTTON_ACCENT = '#d2a8f0'
const BUTTON_BORDER = '#4a4a4a'
const BUTTON_GROUPS = ['.controls-app', '.controls-tool', '.controls-aux']
// Pen Tool Extras' and Text Anywhere's trays behind their panels' control buttons. A panel's color buttons carry a `data-key`; every other button in it sits on the tray.
// The names are the other scripts'; test/cross-script-names.test.js holds them equal.
export const PEN_TOOL_EXTRAS_TRAY_CLASS = 'pen-tool-extras-tray'
export const TEXT_ANYWHERE_TRAY_CLASS = 'text-anywhere-tray'
const TRAYS = [PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS].map((tray) => `.${tray}`)
const TRAY_PANELS = TRAYS.map((tray) => `.controls-input:has(${tray})`)
const TRAY_BUTTON = 'button:not([data-key])'
// Auto Rules Resizer's font bar wears SudokuPad's button face, so it goes dark with SudokuPad's buttons.
export const RULES_FONT_BAR_ID = 'auto-rules-resizer-font'
const SCRIPT_BUTTONS = [`#${RULES_FONT_BAR_ID} button`]
// Auto Color Cells' button, whose chips are white with gray digits while its switch is off. Its name; test/cross-script-names.test.js holds it equal.
export const CHIP_BUTTON_ID = 'control-colorbydigit'
// The icon says the switch's state in its own `data-on`, so no `:has()` is needed: one over the button made the browser redo the page's styles on every mark a big board drew.
const OFF_CHIPS = `#${CHIP_BUTTON_ID} .icon[data-on="false"] [data-role="chips"]`
const OFF_CHIP_INK = '#bbbbbb'
// A step above a black page and below BUTTON_BG, as the light tray sits between SudokuPad's white page and its white buttons.
const TRAY_BG = '#1d1a20'
// SudokuPad's own overlay is rgba(60, 60, 60, .7), which lightens any page darker than #3c3c3c.
const OVERLAY_BG = 'rgb(0 0 0 / 0.6)'
// Material 3 state layers: BUTTON_ACCENT at 8% (hover) and 10% (press) over BUTTON_BG, worked out by hand; recompute both when either of those changes.
const BUTTON_HOVER_BG = '#37343a'
const BUTTON_PRESS_BG = '#3b373e'
// The page's own text pair. Pure white or black never falls below about 4.58:1 on any page color, where the
// shared LIGHT_TEXT and DARK_TEXT (#ddd, #222) fall to 3.5:1 on a mid gray.
const PAGE_LIGHT_TEXT = '#ffffff'
const PAGE_DARK_TEXT = '#000000'

// No SudokuPad variable is declared: its theme variables sit on `:root` and color the grid too. DARK_PAGE_COLOR_VAR (lib/page-style-watch.js) is Dark Page's own.
// `!important` outranks SudokuPad's rules, `.setting-darkmode`'s included. The board's own box
// (`#svgrenderer`) takes `--body-bg`, what SudokuPad gives `body`: the puzzle has no background and
// shows `body` through it, and the svg's box clips everything the puzzle draws, so no drawn pixel
// lies on the page color. The replay readout is the `::after` of `.controls-input`, drawn on the page.
/** @param {string} pageColor */
export function buildCss (pageColor) {
  /** @param {string} selector @param {...string} declarations */
  const rule = (selector, ...declarations) => `${selector} { ${declarations.map((d) => `${d} !important`).join('; ')} }`
  /** @param {string[]} selectors @param {...string} declarations */
  const pageRule = (selectors, ...declarations) => rule(selectors.map((selector) => `${PAGE} ${selector}`).join(', '), ...declarations)
  const textColor = textColorFor(pageColor, PAGE_LIGHT_TEXT, PAGE_DARK_TEXT)
  /** @param {string} state */
  const trayButtons = (state) => TRAY_PANELS.map((panel) => `${panel} ${TRAY_BUTTON}${state}`)
  // A tray button that is on (`aria-pressed`) keeps the tray's fill under its outline, as it does on a light page.
  const offTrayButton = ':not([aria-pressed="true"])'
  // `state` is a pseudo-class, none at rest.
  const offButtons = (state = '') => [
    ...BUTTON_GROUPS.map((group) => `${group} button:not(.selected):not(.selectedperm)${state}`),
    ...trayButtons(`${offTrayButton}${state}`),
    ...SCRIPT_BUTTONS.map((button) => `${button}${state}`)
  ]
  const darkRules = [
    pageRule(offButtons(), `background-color: ${BUTTON_BG}`, `color: ${BUTTON_ACCENT}`, `border-color: ${BUTTON_BORDER}`),
    pageRule(BUTTON_GROUPS.flatMap((group) => [`${group} button.selected`, `${group} button.selectedperm`]), `border-color: ${BUTTON_ACCENT}`),
    // SudokuPad's keypad keeps its own fill under the softer border; the two script panels' white color buttons keep their own border.
    pageRule(['.controls-main:not(.tool-pen):not(.tool-textanywhere) .button-row button'], `border-color: ${BUTTON_BORDER}`),
    // SudokuPad's own focus shadow cannot be seen on BUTTON_BG.
    pageRule(BUTTON_GROUPS.map((group) => `${group} button:focus-visible`), `outline: 2px solid ${BUTTON_ACCENT}`, 'outline-offset: 2px'),
    pageRule(offButtons(':hover'), `background-color: ${BUTTON_HOVER_BG}`),
    pageRule(offButtons(':active'), `background-color: ${BUTTON_PRESS_BG}`),
    pageRule(['true', 'mixed'].flatMap((state) => trayButtons(`[aria-pressed="${state}"]`)), `outline-color: ${BUTTON_ACCENT}`),
    pageRule(TRAY_PANELS.map((panel) => `${panel} button[aria-pressed="true"]`), `background-color: ${TRAY_BG}`),
    pageRule(TRAYS, `background-color: ${TRAY_BG}`),
    pageRule(['.dialog-overlay'], `background-color: ${OVERLAY_BG}`),
    pageRule(['.controls-input::after'], `border-color: ${BUTTON_BORDER}`),
    // The outline round the run is the one rect with no fill.
    pageRule([`${OFF_CHIPS} rect:not([fill="none"])`], `fill: ${BUTTON_BG}`),
    pageRule([`${OFF_CHIPS} text`], `fill: ${OFF_CHIP_INK}`)
  ]
  return [
    rule(PAGE, `background-color: ${pageColor}`, `${DARK_PAGE_COLOR_VAR}: ${pageColor}`),
    pageRule([`#${BOARD_ID}`], 'background-color: var(--body-bg)'),
    pageRule(['.controls-footer', '.controls-footer a'], `color: ${textColor}`),
    pageRule(['.controls-input::after'], `color: ${textColor}`),
    // The buttons go dark on the shared light-text test, not on Dark Page's own text pair.
    ...(textColorFor(pageColor) === LIGHT_TEXT ? darkRules : [])
  ].join('\n')
}
