import { PAGE_PRESETS } from '../../lib/pen-presets.js'

// A plain string constant, so the built file holds it as a `SCRIPT_ID = "<id>"` line that guardId matches.
export const SCRIPT_ID = 'text-anywhere'
export const SCRIPT_NAME = 'Text Anywhere'
export const TOOL_NAME = 'textanywhere'
export const CLASS_PREFIX = 'text-anywhere-'
export const LAYER_ID = `${CLASS_PREFIX}layer`
export const DIALOG_BLUR_PX = 8
export const MIN_WIDTH = 1
export const MAX_WIDTH = 16
export const WIDTH_STEP = 0.5
export const DEFAULT_WIDTH = 6
export const MIN_OPACITY = 20
export const MAX_OPACITY = 100
const OPACITY_STEP = 5
export const WIDTH_RANGE = { min: MIN_WIDTH, max: MAX_WIDTH, step: WIDTH_STEP }
export const OPACITY_RANGE = { min: MIN_OPACITY, max: MAX_OPACITY, step: OPACITY_STEP }
export const DEFAULT_OPACITY = 100
// A note saves its color as a number, 1 to 9, the number of one of the nine colors, so a recolor recolors it.
export const NOTE_COLOR_COUNT = 9
export const COLOR_NUMBERS = Array.from({ length: NOTE_COLOR_COUNT }, (_, i) => i + 1)
// On a fresh install color 2 is #525252, 7.81:1 on white; color 1 (#919191) is 3.15:1.
export const DEFAULT_COLOR = 2
export const DEFAULT_INK = '#525252'

export const colorVar = (n) => `--text-anywhere-color-${n}`

// The page background, as SudokuPad's buttons use it behind their icons. Dark Page leaves it on the board's box and paints the page around it its own color, which it puts in
// DARK_PAGE_COLOR_VAR (Dark Page's name; test/cross-script-names.test.js checks it against Dark Page's CSS): a note off the board takes that.
export const BODY_BG_VAR = '--body-bg'
export const PAGE_BACKGROUND = `var(${BODY_BG_VAR}, #fff)`
export const DARK_PAGE_COLOR_VAR = '--dark-page-color'
export const MARGIN_COLOR = `var(${DARK_PAGE_COLOR_VAR}, ${PAGE_BACKGROUND})`
export const PEN_PRESET = 'pen'
// The preset a fresh install starts on and Restore defaults gives: its color 2 is a dark gray.
export const START_PRESET = PAGE_PRESETS[0]

// A character's width as a share of the text size: the widest digit of a sans-serif font, so a hit test errs wide.
export const CHAR_WIDTH = 0.6
// A line's height as a share of the text size, in the font's own spacing, so a note's box is as tall as the note drawn.
export const LINE_HEIGHT = 1.15
export const SELECTION_TINT_PERCENT = 25
export const BOX_WIDTH_EM = 16
export const BOX_LINES = 8
export const MIN_BOX_EM = [3, LINE_HEIGHT]
// The least a resize leaves of any note, in em, so a box stays a target for its handles even when the note is empty.
export const GRABBABLE_EM = 0.25
// In screen pixels.
export const CLICK_SLOP = 4
export const RECTANGLE_CLICK_PX = 8
export const TEXT_BOX_CLASS = `${CLASS_PREFIX}textbox`
export const CLEAR_CLASS = `${CLASS_PREFIX}clear`
export const SETTINGS_CLASS = `${CLASS_PREFIX}settings`
export const BACKGROUND_CLASS = `${CLASS_PREFIX}background`
export const BACKGROUND_FILL_CLASS = `${CLASS_PREFIX}background-fill`
export const TEXT_CLASS = `${CLASS_PREFIX}text`
export const TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX}text-bg`
export const SELECTED_CLASS = `${CLASS_PREFIX}selected`
export const CHECK_CLASS = `${CLASS_PREFIX}check`
export const CHECK_DONE_CLASS = `${CLASS_PREFIX}check-done`
export const CODE_CLASS = `${CLASS_PREFIX}code`
export const STRIKE_CLASS = `${CLASS_PREFIX}strike`
export const STRIKE_PIECE_CLASS = `${CLASS_PREFIX}strike-piece`
export const CODE_BLOCK_CLASS = `${CLASS_PREFIX}code-block`
export const DONE_OPACITY = 0.6
// A note being moved is drawn at this share of its own opacity, so the board shows through.
export const MOVING_OPACITY = 0.6
// The hover outline and the handles fade in over this long, on Material's decelerate curve.
export const FADE_IN_MS = 80
export const FADE_IN_EASE = 'cubic-bezier(0, 0, 0, 1)'
export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export const EMPTY_CLASS = `${CLASS_PREFIX}empty`
// A handle is made with this class and loses it a frame later, which is what starts its fade in.
export const ENTERING_CLASS = `${CLASS_PREFIX}entering`
export const HELD_CURSOR_CLASS = `${CLASS_PREFIX}holding-cursor`
export const HELD_CURSOR_VAR = '--text-anywhere-held-cursor'

// The notes' two groups in the layer: the notes on the board, in board units under the board's own transform, and the fixed notes, in screen pixels,
// drawn above them.
export const BOARD_NOTES_CLASS = `${CLASS_PREFIX}board`
export const SCREEN_NOTES_CLASS = `${CLASS_PREFIX}screen`
// One screen pixel in the units of a note's group, so a note's frame is as thin on the board as off it.
export const PIXEL_VAR = '--text-anywhere-px'
export const SCROLLS_CLASS = `${CLASS_PREFIX}scrolls`
export const ACTIVE_CLASS = `${CLASS_PREFIX}active`
export const HANDLE_CLASS = `${CLASS_PREFIX}resize`
export const SELECTION_CLASS = `${CLASS_PREFIX}selection`
export const NUDGING_CLASS = `${CLASS_PREFIX}nudging`
export const HOVERED_CLASS = `${CLASS_PREFIX}hovered`
export const GUIDE_CLASS = `${CLASS_PREFIX}snap-guide`
export const GUIDE_PX = 1
export const SELECTION_OUTLINE_PX = 2
export const SELECTION_OFFSET_PX = 2
export const OPEN_OUTLINE_CLASS = `${CLASS_PREFIX}open-outline`
export const HANDLE_PX = 11
// A note's own opacity, as a number, for the hover look: it draws on the note and the note's opacity multiplies into it.
export const NOTE_OPACITY_VAR = '--text-anywhere-note-opacity'
export const NOTE_COLOR_VAR = '--text-anywhere-note-color'
// The note's saved color, unshaded where the text's is a shade of it (`noteInk`); a box is filled from it.
export const NOTE_OWN_COLOR_VAR = '--text-anywhere-own-color'
export const RECTANGLE_CLASS = `${CLASS_PREFIX}selection-rectangle`
export const TRAY_CLASS = `${CLASS_PREFIX}tray`
export const SLIDERS_CLASS = `${CLASS_PREFIX}sliders`
export const SLIDER_ROW_CLASS = `${CLASS_PREFIX}slider`
export const SLIDER_ROWS_CLASS = `${CLASS_PREFIX}slider-rows`
export const HIDE_ALL_CLASS = `${CLASS_PREFIX}hide-all`
export const HIDDEN_CLASS = `${CLASS_PREFIX}hidden`
export const SIZE_SLIDER = `${CLASS_PREFIX}size`
export const OPACITY_SLIDER = `${CLASS_PREFIX}opacity`
export const SIZE_LABEL = 'Size'
export const OPACITY_LABEL = 'Opacity'
export const COLORS_STYLE_ID = `${CLASS_PREFIX}colors`
export const PANEL_STYLE_ID = `${CLASS_PREFIX}style`
export const TOOL_BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`

export const OK_LABEL = 'OK'

export const HIT_MARGIN_PX = 4
export const TEXT_KIND = 'text'
// Kinds an earlier version saved; they are kept with the entries no note check passes, stay in storage and are never drawn.
export const OLD_KINDS = ['stroke', 'shape']
export const TEXT_GLYPH = '<path d="M8 16.5l4-8 4 8M9.5 14h5"/>'
const STICKY_NOTE = '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/><path d="M8 9h8M8 13h5"/>'
export const BUTTON_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STICKY_NOTE}</svg>`
export const BACKGROUND_PAD_X = 0.35
export const BACKGROUND_PAD_Y = 0.15
export const BACKGROUND_RADIUS = 0.3
export const BOX_SHAPE_CSS = `padding: ${BACKGROUND_PAD_Y}em ${BACKGROUND_PAD_X}em; border-radius: ${BACKGROUND_RADIUS}em;`
// An outline is the halo round a note's letters: how far it reaches past them, as a share of the text size. The settings dialog sets one for every note; a
// note's own saved `outline` field is never read.
export const OUTLINE_EM = { none: 0, thin: 0.07, medium: 0.14 }
export const OUTLINES = Object.keys(OUTLINE_EM)
export const DEFAULT_OUTLINE = 'medium'
export const OUTLINE_LABELS = { none: 'None', thin: 'Thin', medium: 'Thick' }
/** @param {any} saved */
export const readOutline = (saved) => OUTLINES.includes(saved) ? saved : DEFAULT_OUTLINE
// text-shadow joins with round corners, which -webkit-text-stroke does not: its miters grow spikes on A, V, W, M and 4. The ring of shadows is in em, so it follows the font size.
