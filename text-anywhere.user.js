// ==UserScript==
// @name         SudokuPad Text Anywhere
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.46.147
// @author       ChinStrap
// @description  Adds a Text Anywhere tool for typed notes on the board or beside it, such as cage sums, in colors of its own. Each puzzle keeps its own notes.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/text-anywhere.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/text-anywhere.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/text-anywhere.user.js
// ==/UserScript==

(function () {
  'use strict'

  const VERSION = '0.46.147'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'text-anywhere'
  const SCRIPT_NAME = 'Text Anywhere'
  const TOOL_NAME = 'textanywhere'
  const CLASS_PREFIX = 'text-anywhere-'
  const LAYER_ID = `${CLASS_PREFIX}layer`
  const DIALOG_BLUR_PX = 8
  const MIN_WIDTH = 1
  const MAX_WIDTH = 16
  const WIDTH_STEP = 0.5
  const DEFAULT_WIDTH = 6
  const MIN_OPACITY = 20
  const MAX_OPACITY = 100
  const OPACITY_STEP = 5
  const WIDTH_RANGE = { min: MIN_WIDTH, max: MAX_WIDTH, step: WIDTH_STEP }
  const OPACITY_RANGE = { min: MIN_OPACITY, max: MAX_OPACITY, step: OPACITY_STEP }
  const DEFAULT_OPACITY = 100
  // A note saves its color as a number, 1 to 9, the number of one of the nine colors, so a recolor recolors it.
  const NOTE_COLOR_COUNT = 9
  const COLOR_NUMBERS = Array.from({ length: NOTE_COLOR_COUNT }, (_, i) => i + 1)
  // On a fresh install color 2 is #525252, 7.81:1 on white; color 1 (#919191) is 3.15:1.
  const DEFAULT_COLOR = 2
  const KEY_PREFIX = 'TextAnywhere_'
  // Every key was saved under this prefix before 0.45.0. Each is copied to its new name and kept, so a rolled-back version still finds it.
  const OLD_KEY_PREFIX = 'DrawTool_'
  // The shared guard saves a dismissal of the notice bar under `<createGuard's script id>-notice`. The one saved under the old id is copied as the keys are.
  const NOTICE_KEY = 'text-anywhere-notice'
  const OLD_NOTICE_KEY = 'draw-tool-notice'
  const COLOR_KEY = KEY_PREFIX + 'color'
  const COLORS_KEY = KEY_PREFIX + 'colors'
  const colorVar = (n) => `--text-anywhere-color-${n}`
  // <lib:palette>
  // Generated from lib/palette.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  const colorTool = () => Framework.app?.tools?.colour

  const BAD_PALETTE = 'SudokuPad\'s color palette has no pages of color keys'

  // The one reader of the palette's pages: none while SudokuPad has no palette, and a throw for a palette of a shape the script does not know.
  function palettePages () {
    const palette = colorTool()?.palette
    if (!palette) return []
    if (!Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) throw new Error(BAD_PALETTE)
    return palette.pages
  }

  // `init` assigns the page and sets the `--cell-color-<key>` variables in one synchronous step, so a palette on the tool means the variables are set too (the stylesheet's own
  // values for them exist earlier and say nothing about a custom palette).
  const readyColorTool = () => palettePages().length > 0 ? colorTool() : null

  // A bad palette is a warning under the script's id and no pages, so a dialog still opens; `note` is the warning's text, for the dialog to show.
  /** @param {string} scriptId */
  function readPalettePages (scriptId) {
    try {
      return { pages: palettePages(), note: '' }
    } catch (error) {
      console.warn(`${scriptId}: ${error.message}`)
      return { pages: [], note: error.message }
    }
  }

  // A dialog's line for a bad palette: readPalettePages' `note`, then `outcome`, what the script does without the palette's pages. '' with no note.
  /**
   * @param {string} note
   * @param {string} outcome
   * @param {string} [className]
   */
  const paletteNoteHtml = (note, outcome, className = '') => note ? `<div${className ? ` class="${className}"` : ''} data-role="palette-note">${note}, so ${outcome}.</div>` : ''

  // A custom palette can hold any CSS color (`#f00`, `red`, `hsl()`) and the variable reads back as written, so the browser turns it into `rgb()` text on a probe.
  // '' for a value it rejects or a variable with none.
  /** @param {string} name */
  function readRootColor (name) {
    const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    const probe = document.createElement('span')
    probe.style.color = value
    if (!probe.style.color) return ''
    document.body.appendChild(probe)
    try {
      return window.getComputedStyle(probe).color
    } finally {
      probe.remove()
    }
  }

  /** @param {string | number} n */
  const readPenColor = (n) => readRootColor(`--puzzle-pencolor-${n}`)
  // The raw `--cell-color-<key>` value, not the 60% opacity it shows with on the grid. SudokuPad sets the variable of every key in the palette, so any page reads.
  /** @param {string | number} key */
  const readCellColor = (key) => readRootColor(`--cell-color-${key}`)
  /* eslint-enable no-unused-vars */
  // </lib:palette>
  // <lib:pen-presets>
  // Generated from lib/pen-presets.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global parseColor, darkenColor, toOklab */
  // SudokuPad's own pen colors (tool-pen.css). Color 9 is rgb(-36, -36, -36) there, which clamps to black.
  const SUDOKUPAD_PEN_COLORS = Object.freeze({
    1: '#1f8020',
    2: '#e87cf1',
    3: '#e49632',
    4: '#f53a37',
    5: '#d2be32',
    6: '#3d99f5',
    7: '#d6d6d6',
    8: '#7c7c7c',
    9: '#000000'
  })
  const PEN_COLOR_NUMBERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9])
  // The OKLCH chroma under which a darkened color counts as gray: SudokuPad's grays are 0, a tinted dark gray such as rgb(10, 20, 30) is about 0.024, and the
  // least saturated darkened default colors are above 0.08.
  const GREY_CHROMA = 0.04
  const PAGE_PRESETS = ['page-1', 'page-2', 'page-3']
  const SUDOKUPAD_PRESET = 'sudokupad'
  const PALETTE_PRESET_LABELS = {
    'page-1': 'Darker page 1',
    'page-2': 'Darker page 2',
    'page-3': 'Darker page 3',
    [SUDOKUPAD_PRESET]: 'SudokuPad colors'
  }

  // A color set (lib/color-set.js) without its `fromPreset`.
  const SUDOKUPAD_SET = Object.freeze({ colors: SUDOKUPAD_PEN_COLORS, preset: SUDOKUPAD_PRESET, missing: Object.freeze([]) })

  // Color N is the color at index N of the page: SudokuPad shows index K on the cell color button with data-key K, so color N lines up with cell color button N.
  // Of the darkened colors, the darkest one under GREY_CHROMA becomes #000000, so the darkest color is black as in SudokuPad's own set.
  /**
   * @param {readonly any[]} keys
   * @param {(key: any) => string} readCell
   */
  function darkerPageColors (keys, readCell) {
    const colors = {}
    const missing = []
    const derived = []
    PEN_COLOR_NUMBERS.forEach((n) => {
      const rgb = n < keys.length ? parseColor(readCell(keys[n])) : null
      if (rgb) {
        colors[n] = darkenColor(rgb)
        derived.push(n)
      } else {
        colors[n] = SUDOKUPAD_PEN_COLORS[n]
        missing.push(n)
      }
    })
    let darkest = null
    let darkestLightness = Infinity
    for (const n of derived) {
      const [lightness, a, b] = toOklab(parseColor(colors[n]))
      if (Math.hypot(a, b) < GREY_CHROMA && lightness < darkestLightness) {
        darkest = n
        darkestLightness = lightness
      }
    }
    if (darkest) colors[darkest] = '#000000'
    return { colors, missing }
  }

  /**
   * @param {readonly number[]} missing
   * @param {string} fromPreset
   */
  function missingColorsText (missing, fromPreset) {
    const page = PAGE_PRESETS.indexOf(fromPreset) + 1
    const list = (missing.length === 1 ? 'pen color ' : 'pen colors ') + missing.join(', ')
    return `Cell color page ${page} has no usable color at the matching button, so ${list} keep${missing.length === 1 ? 's' : ''} SudokuPad's own.`
  }

  /** @param {number} pageCount */
  function paletteOptions (pageCount) {
    return [...PAGE_PRESETS.slice(0, pageCount), SUDOKUPAD_PRESET]
  }

  /**
   * @param {string} preset
   * @param {unknown[][]} pages
   * @param {(key: any) => string} readCell
   */
  function paletteColors (preset, pages, readCell) {
    if (preset === SUDOKUPAD_PRESET) return SUDOKUPAD_SET
    const page = paletteOptions(pages.length).indexOf(preset)
    if (page === -1) throw new RangeError(`palette: ${preset} is not a preset of this palette`)
    return { ...darkerPageColors(pages[page], readCell), preset }
  }

  // An `outcome` for paletteNoteHtml.
  const PRESETS_LEFT_OUT = 'the Darker page presets are left out'
  /* eslint-enable no-unused-vars */
  // </lib:pen-presets>
  // The page background, as SudokuPad's buttons use it behind their icons. Dark Page leaves it on the board's box and paints the page around it its own color, which it puts in
  // DARK_PAGE_COLOR_VAR (Dark Page's name; test/cross-script-names.test.js checks it against Dark Page's CSS): a note off the board takes that.
  const BODY_BG_VAR = '--body-bg'
  const PAGE_BACKGROUND = `var(${BODY_BG_VAR}, #fff)`
  const DARK_PAGE_COLOR_VAR = '--dark-page-color'
  const MARGIN_COLOR = `var(${DARK_PAGE_COLOR_VAR}, ${PAGE_BACKGROUND})`
  const PEN_PRESET = 'pen'
  // The preset a fresh install starts on and Restore defaults gives: its color 2 is a dark gray.
  const START_PRESET = PAGE_PRESETS[0]
  const WIDTH_KEY = KEY_PREFIX + 'width'
  const OUTLINE_KEY = KEY_PREFIX + 'outline'
  const OPACITY_KEY = KEY_PREFIX + 'opacity'
  // The slider boxes: whether each slider shows in the panel, as Pen Tool Extras' "Slider in panel" boxes.
  const SIZE_SHOWN_KEY = KEY_PREFIX + 'sizeShown'
  const OPACITY_SHOWN_KEY = KEY_PREFIX + 'opacityShown'
  const BACKGROUND_KEY = KEY_PREFIX + 'background'
  const BOX_KEY = KEY_PREFIX + 'box'
  const FRAME_KEY = KEY_PREFIX + 'frame'
  const FONT_KEY = KEY_PREFIX + 'font'
  // A character's width as a share of the text size: the widest digit of a sans-serif font, so a hit test errs wide.
  const CHAR_WIDTH = 0.6
  // A line's height as a share of the text size, in the font's own spacing, so a note's box is as tall as the note drawn.
  const LINE_HEIGHT = 1.15
  const SELECTION_TINT_PERCENT = 25
  const BOX_WIDTH_EM = 16
  const BOX_LINES = 8
  const MIN_BOX_EM = [3, LINE_HEIGHT]
  // The least a resize leaves of any note, in em, so a box stays a target for its handles even when the note is empty.
  const GRABBABLE_EM = 0.25
  // In screen pixels.
  const CLICK_SLOP = 4
  const RECTANGLE_CLICK_PX = 8
  const TEXT_BOX_CLASS = `${CLASS_PREFIX}textbox`
  const CLEAR_CLASS = `${CLASS_PREFIX}clear`
  const SETTINGS_CLASS = `${CLASS_PREFIX}settings`
  const BACKGROUND_CLASS = `${CLASS_PREFIX}background`
  const BACKGROUND_FILL_CLASS = `${CLASS_PREFIX}background-fill`
  const TEXT_CLASS = `${CLASS_PREFIX}text`
  const TEXT_BACKGROUND_CLASS = `${CLASS_PREFIX}text-bg`
  const SELECTED_CLASS = `${CLASS_PREFIX}selected`
  const CHECK_CLASS = `${CLASS_PREFIX}check`
  const CHECK_DONE_CLASS = `${CLASS_PREFIX}check-done`
  const CODE_CLASS = `${CLASS_PREFIX}code`
  const STRIKE_CLASS = `${CLASS_PREFIX}strike`
  const STRIKE_PIECE_CLASS = `${CLASS_PREFIX}strike-piece`
  const CODE_BLOCK_CLASS = `${CLASS_PREFIX}code-block`
  const DONE_OPACITY = 0.6
  // A note being moved is drawn at this share of its own opacity, so the board shows through.
  const MOVING_OPACITY = 0.6
  // The hover outline and the handles fade in over this long, on Material's decelerate curve.
  const FADE_IN_MS = 80
  const FADE_IN_EASE = 'cubic-bezier(0, 0, 0, 1)'
  const MOTION_OK = '(prefers-reduced-motion: no-preference)'
  const EMPTY_CLASS = `${CLASS_PREFIX}empty`
  // A handle is made with this class and loses it a frame later, which is what starts its fade in.
  const ENTERING_CLASS = `${CLASS_PREFIX}entering`
  const HELD_CURSOR_CLASS = `${CLASS_PREFIX}holding-cursor`
  const HELD_CURSOR_VAR = '--text-anywhere-held-cursor'

  /**
   * A text note, pinned to the board (`at`) or fixed on the screen (`fixed`).
   * @typedef {{ kind?: string, text: string, color: number, size: number, opacity?: number, bg?: boolean, box?: number[], at?: number[], fixed?: number[], [key: symbol]: any }} TextNote
   */
  /** @typedef {{ left: number, right: number, top: number, bottom: number }} Rect */
  /** @typedef {(point: number[]) => number[]} PointMap */
  /**
   * One run of a parsed line (parseLine, parseBlock).
   * @typedef {{ text: string, bold?: boolean, italic?: boolean, strike?: boolean, underline?: boolean, code?: boolean, bullet?: boolean, level?: number, numbered?: boolean, checked?: boolean, header?: number, subtext?: boolean, fence?: boolean }} Run
   */

  // The notes' two groups in the layer: the notes on the board, in board units under the board's own transform, and the fixed notes, in screen pixels,
  // drawn above them.
  const BOARD_NOTES_CLASS = `${CLASS_PREFIX}board`
  const SCREEN_NOTES_CLASS = `${CLASS_PREFIX}screen`
  // One screen pixel in the units of a note's group, so a note's frame is as thin on the board as off it.
  const PIXEL_VAR = '--text-anywhere-px'
  const SCROLLS_CLASS = `${CLASS_PREFIX}scrolls`
  const ACTIVE_CLASS = `${CLASS_PREFIX}active`
  // The bar that offers the last delete back, and the region a screen reader hears it from.
  const DELETED_CLASS = `${CLASS_PREFIX}deleted`
  const DELETED_SAID_CLASS = `${CLASS_PREFIX}deleted-said`
  const DELETED_BAR_MS = 6000
  const DELETED_GAP_PX = 8
  // Under SudokuPad's dialogs and menu drawer (1000).
  const DELETED_Z = 999
  const HANDLE_CLASS = `${CLASS_PREFIX}resize`
  const SELECTION_CLASS = `${CLASS_PREFIX}selection`
  const NUDGING_CLASS = `${CLASS_PREFIX}nudging`
  const HOVERED_CLASS = `${CLASS_PREFIX}hovered`
  const GUIDE_CLASS = `${CLASS_PREFIX}snap-guide`
  const GUIDE_PX = 1
  const SELECTION_OUTLINE_PX = 2
  const SELECTION_OFFSET_PX = 2
  const OPEN_OUTLINE_CLASS = `${CLASS_PREFIX}open-outline`
  const HANDLE_PX = 11
  // A note's own opacity, as a number, for the hover look: it draws on the note and the note's opacity multiplies into it.
  const NOTE_OPACITY_VAR = '--text-anywhere-note-opacity'
  const NOTE_COLOR_VAR = '--text-anywhere-note-color'
  const RECTANGLE_CLASS = `${CLASS_PREFIX}selection-rectangle`
  const TRAY_CLASS = `${CLASS_PREFIX}tray`
  const SLIDERS_CLASS = `${CLASS_PREFIX}sliders`
  const SLIDER_ROW_CLASS = `${CLASS_PREFIX}slider`
  const SLIDER_ROWS_CLASS = `${CLASS_PREFIX}slider-rows`
  const HIDE_ALL_CLASS = `${CLASS_PREFIX}hide-all`
  const HIDDEN_CLASS = `${CLASS_PREFIX}hidden`
  const SIZE_SLIDER = `${CLASS_PREFIX}size`
  const OPACITY_SLIDER = `${CLASS_PREFIX}opacity`
  const SIZE_LABEL = 'Size'
  const OPACITY_LABEL = 'Opacity'
  const COLORS_STYLE_ID = `${CLASS_PREFIX}colors`
  const PANEL_STYLE_ID = `${CLASS_PREFIX}style`
  const TOOL_BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`
  /** @param {number} count */
  const clearAsk = (count) => count === 0
    ? null
    : count === 1
      ? { question: 'Delete the note? This cannot be undone.', button: 'Delete' }
      : { question: `Delete all ${count} notes? This cannot be undone.`, button: 'Delete all' }
  const OK_LABEL = 'OK'
  const NOTES_PREFIX = KEY_PREFIX + 'notes_'
  const OLD_NOTES_PREFIX = OLD_KEY_PREFIX + 'drawing_'
  const INDEX_KEY = KEY_PREFIX + 'index'
  // A puzzle's starting set and the change each undo mark on its undo stack carries (lib/undo-marks.js); `notes_` keeps holding the notes shown.
  const CHANGES_PREFIX = KEY_PREFIX + 'changes_'
  // The undo mark: pen value `ß` on r1c1, a pen value SudokuPad stores and draws nothing for (docs/research/sudokupad-pen-edge-marks.md § Pen values past `z`).
  const UNDO_MARK = { pen: 'ß', row: 0, col: 0 }
  // The notes a Restart cleared, kept until Undo straight after it brings them back.
  const RESTARTED_PREFIX = KEY_PREFIX + 'restarted_'
  const HIT_MARGIN_PX = 4
  const TEXT_KIND = 'text'
  // Kinds an earlier version saved; they are kept with the entries no note check passes, stay in storage and are never drawn.
  const OLD_KINDS = ['stroke', 'shape']
  const TEXT_GLYPH = '<path d="M8 16.5l4-8 4 8M9.5 14h5"/>'
  const STICKY_NOTE = '<path d="M4 4h16v11l-5 5H4z"/><path d="M15 20v-5h5"/><path d="M8 9h8M8 13h5"/>'
  const BUTTON_ICON = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${STICKY_NOTE}</svg>`
  const BACKGROUND_PAD_X = 0.35
  const BACKGROUND_PAD_Y = 0.15
  const BACKGROUND_RADIUS = 0.3
  const BOX_SHAPE_CSS = `padding: ${BACKGROUND_PAD_Y}em ${BACKGROUND_PAD_X}em; border-radius: ${BACKGROUND_RADIUS}em;`
  // An outline is the halo round a note's letters: how far it reaches past them, as a share of the text size. The settings dialog sets one for every note; a
  // note's own saved `outline` field is never read.
  const OUTLINE_EM = { none: 0, thin: 0.07, medium: 0.14 }
  const OUTLINES = Object.keys(OUTLINE_EM)
  const DEFAULT_OUTLINE = 'medium'
  const OUTLINE_LABELS = { none: 'None', thin: 'Thin', medium: 'Thick' }
  /** @param {any} saved */
  const readOutline = (saved) => OUTLINES.includes(saved) ? saved : DEFAULT_OUTLINE
  // text-shadow joins with round corners, which -webkit-text-stroke does not: its miters grow spikes on A, V, W, M and 4. The ring of shadows is in em, so it follows the font size.
  const HALO_SHADOWS = 16
  /**
   * @param {string} outline
   * @param {string} color
   */
  function haloShadow (outline, color) {
    const reach = OUTLINE_EM[outline]
    if (reach === 0) return 'none'
    const em = (value) => Math.round(value * 1000) / 1000
    return Array.from({ length: HALO_SHADOWS }, (_, k) => {
      const angle = 2 * Math.PI * k / HALO_SHADOWS
      return `${em(reach * Math.cos(angle))}em ${em(reach * Math.sin(angle))}em 0 ${color}`
    }).join(', ')
  }

  const roundToTenth = (value) => Math.round(value * 10) / 10

  const cross = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  const segmentsCross = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0

  // Markers in the order they are tried, each with the flag it sets. `**` comes before `*` and `__` before `_`, so a double marker is never read as two single ones.
  const FLAGS = ['bold', 'italic', 'strike', 'underline', 'code']
  const MARKERS = [['**', 'bold'], ['__', 'underline'], ['~~', 'strike'], ['*', 'italic'], ['_', 'italic']]
  // An underscore is not a word character here, so `___a___` opens `_` after the `__`.
  const isWordChar = (char) => char !== undefined && /[^\W_]/.test(char)
  const isSpace = (char) => char === undefined || /\s/.test(char)

  // A pair of backticks with nothing between is no span; `open` is the last backtick left without a partner.
  function codeSpans (line) {
    const spans = []
    let at = line.indexOf('`')
    while (at !== -1) {
      const end = line.indexOf('`', at + 1)
      if (end === -1) return { spans, open: at }
      if (end > at + 1) {
        spans.push([at, end + 1])
        at = line.indexOf('`', end + 1)
      } else at = end
    }
    return { spans, open: -1 }
  }

  // One line of a note as runs of text, each `{ text }` with its `bold`, `italic`, `strike`, `underline` or `code` flag set where it applies. Inside inline code nothing else is read.
  // A marker opens only before a non-space and closes only after one, `_` only at a word's edge and never as half of a `__` that did not open, and a marker with no partner shows as typed.
  function parseLine (line) {
    const memo = new Map()
    const codeEnds = new Map(codeSpans(line).spans)
    const add = (runs, run) => {
      const last = runs[runs.length - 1]
      if (last && FLAGS.every((flag) => Boolean(last[flag]) === Boolean(run[flag]))) last.text += run.text
      else runs.push({ ...run })
    }
    // The runs from `at` up to the marker that closes `stop`, or to the end when `stop` is empty; `closed` says whether it was found.
    function read (at, stop) {
      const key = `${stop}@${at}`
      if (memo.has(key)) return memo.get(key)
      const runs = []
      let i = at
      let result = null
      while (i < line.length && !result) {
        const codeEnd = codeEnds.get(i)
        const opener = !codeEnd && MARKERS.find(([mark]) => line.startsWith(mark, i) && !isSpace(line[i + mark.length]) && !(mark === '_' && (isWordChar(line[i - 1]) || line[i + 1] === '_')))
        const inner = opener && read(i + opener[0].length, opener[0])
        if (codeEnd) {
          add(runs, { text: line.slice(i + 1, codeEnd - 1), code: true })
          i = codeEnd
        } else if (inner && inner.closed) {
          for (const run of inner.runs) add(runs, { ...run, [opener[1]]: true })
          i = inner.end
        } else if (stop && line.startsWith(stop, i) && i > at && !isSpace(line[i - 1]) && !(stop === '_' && isWordChar(line[i + 1]))) {
          result = { runs, end: i + stop.length, closed: true }
        } else {
          const mark = opener ? opener[0] : line[i]
          add(runs, { text: mark })
          i += mark.length
        }
      }
      result ??= { runs, end: i, closed: false }
      memo.set(key, result)
      return result
    }
    return read(0, '').runs
  }

  const INDENT_SPACES = 2
  const INDENT = `((?:${' '.repeat(INDENT_SPACES)})*)`
  const BULLET_MARK = new RegExp(`^${INDENT}[-*] `)
  const NUMBER_MARK = new RegExp(`^${INDENT}(\\d+\\.) `)
  // The end of the line ends the match too, so an empty item still matches once `closedText` has dropped its trailing space.
  const CHECK_MARK = new RegExp(`^${INDENT}([-*] )?\\[([ xX]?)\\](?: |$)`)
  const HEADER_MARK = /^(#{1,3}) /
  const SUBTEXT_MARK = '-# '
  const isTicked = (state) => /x/i.test(state)
  const listMark = (indent, mark) => ({ ...mark, bullet: true, ...(indent && { level: indent.length / INDENT_SPACES }) })
  // A list line's first run is its marker, `{ text: '•', bullet: true }`, with `level` when nested. A numbered item's marker is its number as typed, with `numbered: true`.
  // A checklist line takes the bullet's place with `{ text: '☐' | '☑', bullet: true, checked }`. A header line's first run is `{ text: '', header: 1 | 2 | 3 }`, a subtext line's `{ text: '', subtext: true }`.
  function parseBlock (line) {
    const check = CHECK_MARK.exec(line)
    if (check) {
      const checked = isTicked(check[3])
      return [listMark(check[1], { text: checked ? '☑' : '☐', checked }), ...parseLine(line.slice(check[0].length))]
    }
    const bullet = BULLET_MARK.exec(line)
    if (bullet) return [listMark(bullet[1], { text: '•' }), ...parseLine(line.slice(bullet[0].length))]
    const number = NUMBER_MARK.exec(line)
    if (number) return [listMark(number[1], { text: number[2], numbered: true }), ...parseLine(line.slice(number[0].length))]
    const header = HEADER_MARK.exec(line)
    if (header) return [{ text: '', header: header[1].length }, ...parseLine(line.slice(header[0].length))]
    return line.startsWith(SUBTEXT_MARK) ? [{ text: '', subtext: true }, ...parseLine(line.slice(SUBTEXT_MARK.length))] : parseLine(line)
  }

  const FENCE_OPEN = /^```[^\s`]*[ \t]*$/
  const FENCE_CLOSE = /^```[ \t]*$/
  function lineKinds (lines) {
    let fenced = false
    return lines.map((line) => {
      if ((fenced ? FENCE_CLOSE : FENCE_OPEN).test(line)) {
        fenced = !fenced
        return 'fence'
      }
      return fenced ? 'code' : 'text'
    })
  }

  // Whether the character at index `at` of `text` is code: in a block or in inline code. While `typing`, text after a backtick with no partner yet counts too, since the typist is mid-span.
  function inCode (text, at, typing) {
    const lineStart = at === 0 ? 0 : text.lastIndexOf('\n', at - 1) + 1
    const lines = text.slice(0, at).split('\n')
    if (lineKinds(lines).pop() === 'code') return true
    const lineEnd = text.indexOf('\n', lineStart)
    const { spans, open } = codeSpans(text.slice(lineStart, lineEnd === -1 ? text.length : lineEnd))
    const index = at - lineStart
    return (typing && open !== -1 && index > open) || spans.some(([start, end]) => index > start && index < end)
  }

  /**
   * @param {string} text
   * @param {number} index
   */
  function toggledCheck (text, index) {
    return text.split('\n').map((line, i) => i === index ? line.replace(CHECK_MARK, (mark, indent, dash = '', state) => `${indent}${dash}[${isTicked(state) ? ' ' : 'x'}]${mark.endsWith(' ') ? ' ' : ''}`) : line).join('\n')
  }

  // Symbols typed as ASCII. `sum` is a word of its own, so "summary" stays.
  const SYMBOLS = { '->': '→', '<-': '←', '!=': '≠', '<=': '≤', '>=': '≥', sum: 'Σ' }
  const SYMBOL_PATTERN = /->|<-|!=|<=|>=|\bsum\b/g
  // A note that ends in the word `sum` has no character typed after it to complete it, so closing the note does.
  /** @param {string} text */
  const closedSymbols = (text) => inCode(text, text.length - 1, false) ? text : text.replace(/\bsum$/, SYMBOLS.sum)

  /** @param {string} typed */
  const closedText = (typed) => typed.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '')

  // The symbol the character just typed before `caret` completed, or null. A pair is complete at the caret; `sum` only once a character that is not part of a word follows it.
  /**
   * @param {string} text
   * @param {number} caret
   */
  function symbolJustTyped (text, caret) {
    for (const found of text.slice(0, caret).matchAll(SYMBOL_PATTERN)) {
      const end = found.index + found[0].length
      if (inCode(text, end - 1, true)) continue
      if (end === caret && found[0] !== 'sum') return { start: found.index, end, symbol: SYMBOLS[found[0]] }
      if (end === caret - 1 && found[0] === 'sum') return { start: found.index, end, symbol: SYMBOLS.sum }
    }
    return null
  }

  const isBullet = (runs) => Boolean(runs[0]?.bullet)
  const BULLET_INDENT_EM = 1.2
  const NUMBER_DIGIT_EM = 0.5
  const HEADER_SCALES = [1.5, 1.25, 1.1]
  const SUBTEXT_SCALE = 0.8
  const SUBTEXT_OPACITY = 0.6
  const levelIndentEm = (mark) => (mark.level ?? 0) * BULLET_INDENT_EM
  const markerIndentEm = (mark) => BULLET_INDENT_EM + (mark.numbered ? Math.max(0, mark.text.length - 2) * NUMBER_DIGIT_EM : 0)
  const isSizedLine = (runs) => Boolean(runs[0]?.header || runs[0]?.subtext)
  const lineScale = (runs) => runs[0]?.header ? HEADER_SCALES[runs[0].header - 1] : runs[0]?.subtext ? SUBTEXT_SCALE : 1

  /**
   * @param {string} text
   * @returns {Run[][]}
   */
  function parseMarkdown (text) {
    const lines = text.split('\n')
    const kinds = lineKinds(lines)
    return lines.map((line, i) => kinds[i] === 'fence' ? [{ text: '', fence: true }] : kinds[i] === 'code' ? [{ text: line }] : parseBlock(line))
  }

  // Each text parsed once: a redraw, a move or a recolor reads a note's runs again without parsing it again.
  const parsedTexts = new Map()
  function parsedText (text) {
    if (!parsedTexts.has(text)) parsedTexts.set(text, parseMarkdown(text))
    return parsedTexts.get(text)
  }

  const shownLength = (runs) => runs.reduce((sum, run) => sum + run.text.length, 0)

  function lineChars (runs) {
    const markerChars = isBullet(runs) ? (levelIndentEm(runs[0]) + markerIndentEm(runs[0])) / CHAR_WIDTH - runs[0].text.length : 0
    return (shownLength(runs) + markerChars) * lineScale(runs)
  }

  // The size a note was last drawn at, in board units, kept on the note under a symbol, which a spread copies and JSON leaves out, so no save stores it.
  const DRAWN_SIZE = Symbol('drawn size')

  function noteSize (note) {
    if (note.box) return note.box
    if (note[DRAWN_SIZE]) return note[DRAWN_SIZE]
    const lines = parsedText(note.text)
    const widths = lines.map((runs) => Math.max(1, lineChars(runs)) * CHAR_WIDTH)
    const rows = widths.reduce((sum, width, i) => sum + Math.ceil(width / BOX_WIDTH_EM) * lineScale(lines[i]), 0)
    return [Math.min(BOX_WIDTH_EM, Math.max(...widths)) * note.size, Math.min(BOX_LINES, rows) * LINE_HEIGHT * note.size]
  }

  /** @param {TextNote} note */
  function textRect (note) {
    const [width, height] = noteSize(note)
    const [x, y] = note.at
    return { left: x, right: x + width, top: y, bottom: y + height }
  }

  const backgroundPadding = (note) => [BACKGROUND_PAD_X, BACKGROUND_PAD_Y].map((share) => share * note.size)

  function notePadding (note, outline) {
    return note.bg ? backgroundPadding(note) : Array(2).fill(OUTLINE_EM[outline] * note.size)
  }

  /**
   * @param {TextNote} note
   * @param {string} outline
   */
  function noteBox (note, outline) {
    const box = textRect(note)
    const [padX, padY] = notePadding(note, outline)
    return { left: box.left - padX, right: box.right + padX, top: box.top - padY, bottom: box.bottom + padY }
  }

  /**
   * @param {number[]} point
   * @param {Rect} box
   */
  const inBox = ([x, y], box) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom

  /**
   * @param {Rect} box
   * @param {number} margin
   */
  const grownBox = (box, margin) => ({ left: box.left - margin, right: box.right + margin, top: box.top - margin, bottom: box.bottom + margin })

  // The last box is the topmost.
  /**
   * @param {Rect[]} boxes
   * @param {number[]} point
   * @param {number} margin
   */
  const noteAtPoint = (boxes, point, margin) => boxes.findLastIndex((box) => inBox(point, grownBox(box, margin)))

  /**
   * @param {TextNote[]} notes
   * @param {number[]} from
   * @param {number[]} to
   * @param {string} outline
   */
  function notesTouched (notes, [ax, ay], [bx, by], outline) {
    const [left, right, top, bottom] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)]
    return notes.flatMap((note, i) => {
      const box = noteBox(note, outline)
      return box.left <= right && box.right >= left && box.top <= bottom && box.bottom >= top ? [i] : []
    })
  }

  /**
   * @param {Rect} box
   * @param {number[]} from
   * @param {number[]} to
   */
  function touchesBox (box, from, to) {
    if (inBox(from, box) || inBox(to, box)) return true
    const corners = [[box.left, box.top], [box.right, box.top], [box.right, box.bottom], [box.left, box.bottom]]
    return corners.some((corner, i) => segmentsCross(from, to, corner, corners[(i + 1) % 4]))
  }

  // A placed note's point is kept to a hundredth, fine enough to put its drawn left and top on a whole device pixel.
  /** @param {number[]} point */
  const roundPoint = ([x, y]) => [rem(x), rem(y)]

  // A note put down at screen point `point` is pinned to the grid in board units when the point is over the board, and is
  // fixed on the screen, under its own `fixed` field, when it is not: an older version reads every note's `at` as board units.
  // `board` is the board's screen box and the map from a screen point to board units.
  /**
   * @param {TextNote} note
   * @param {number[]} point
   * @param {{ box: Rect, toBoard: PointMap }} board
   * @returns {TextNote}
   */
  function placedNote (note, point, board) {
    const { at, fixed, ...rest } = note
    return inBox(point, board.box) ? { ...rest, at: roundPoint(board.toBoard(point)) } : { ...rest, fixed: roundPoint(point) }
  }

  // A fixed note whose point the window or the layout has put out of reach is drawn at a point it can be reached at, kept on the note under this symbol with
  // the stored point it was worked out for: a spread copies it and JSON leaves it out, so no save stores it, and a note given a new point is drawn at that one.
  const SHOWN_AT = Symbol('shown at')

  const drawnPoint = (note) => note[SHOWN_AT]?.from === note.fixed ? note[SHOWN_AT].point : note.fixed

  // The note in board units, wherever it is stored, so a selection rectangle and an erase test notes on and off the board alike.
  /**
   * @param {TextNote} note
   * @param {PointMap} toBoard
   */
  const boardView = (note, toBoard) => note.fixed ? { ...note, at: toBoard(drawnPoint(note)) } : note

  /**
   * @param {TextNote} note
   * @param {PointMap} toScreen
   */
  const screenPoint = (note, toScreen) => note.fixed ? drawnPoint(note) : toScreen(note.at)

  /**
   * @param {TextNote} note
   * @param {{ toBoard: PointMap, toScreen: PointMap }} map
   * @param {string} outline
   */
  function noteScreenBox (note, map, outline) {
    const box = noteBox(boardView(note, map.toBoard), outline)
    const [left, top] = map.toScreen([box.left, box.top])
    const [right, bottom] = map.toScreen([box.right, box.bottom])
    return { left, right, top, bottom }
  }

  /**
   * @param {number[]} middle
   * @param {Rect} board
   */
  const noteBackdrop = (middle, board) => inBox(middle, board) ? PAGE_BACKGROUND : MARGIN_COLOR

  // WCAG 2.2 SC 1.4.3, the contrast text is read at.
  const MIN_CONTRAST = 4.5

  // `own` shaded to read on `behind` at MIN_CONTRAST (lib `shadeToContrast`). null where `own` reads already, or either color cannot be read.
  /**
   * @param {string} own
   * @param {string} behind
   */
  function readableShade (own, behind) {
    const [ink, ground] = [own, behind].map(parseColor)
    if (!ink || !ground || contrastRatio(ink, ground) >= MIN_CONTRAST) return null
    return shadeToContrast(ink, ground, MIN_CONTRAST, false)
  }

  // The color an off-board note's text must read on: Dark Page's color `page`, or its box's. null where the note keeps its own color: with no Dark Page,
  // and in a White or Yellow box, which the solver picked to read on. `light` is the page background a Tint box is mixed over, `ink` the note's own color.
  /**
   * @param {{ bg?: boolean }} note
   * @param {string} boxColor
   * @param {{ ink: string, page: string, light: string }} colors
   */
  function shadedAgainst ({ bg }, boxColor, { ink, page, light }) {
    if (!page) return null
    if (!bg || boxColor === DEFAULT_BOX_COLOR) return page
    if (boxColor === 'white' || boxColor === 'yellow') return null
    if (boxColor !== 'tint') return boxColor
    const [own, ground] = [ink, light].map(parseColor)
    if (!own || !ground) return null
    return toHex(own.map((channel, i) => channel * BOX_TINT_PERCENT / 100 + ground[i] * (1 - BOX_TINT_PERCENT / 100)))
  }

  function noteMiddle (note, map, outline) {
    const { left, right, top, bottom } = noteScreenBox(note, map, outline)
    return [(left + right) / 2, (top + bottom) / 2]
  }

  // The gap left to the window's edge, so the half pixel a note's measured size and its rounded point can differ by never puts it back out of reach.
  const REACH_MARGIN_PX = 1
  const PIXEL_SNAP_EPSILON_PX = 0.005

  // The point nearest `[x, y]` for the middle of a note box `width` by `height` that lies wholly inside `win`, in screen pixels.
  /**
   * @param {number[]} middle
   * @param {number[]} size
   * @param {{ left: number, top: number, right: number, bottom: number }} win
   */
  function reachablePoint ([x, y], [width, height], win) {
    if (win.right <= win.left || win.bottom <= win.top) return [x, y]
    const clamp = (value, low, high) => low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value))
    const [spanX, spanY] = [width / 2 + REACH_MARGIN_PX, height / 2 + REACH_MARGIN_PX]
    return [clamp(x, win.left + spanX, win.right - spanX), clamp(y, win.top + spanY, win.bottom - spanY)]
  }

  const CORNERS = { topLeft: [-1, -1], topRight: [1, -1], bottomLeft: [-1, 1], bottomRight: [1, 1] }

  // The note with the box corner `corner` of CORNERS dragged to screen point `point`, the opposite corner kept at screen point `anchor`. The box is in board
  // units on the board and off it, since a note off the board is drawn at the board's scale too; the note's point moves to the box's new top left, pinned or fixed as it was.
  // A short note can shrink back to its `autoSize` in board units, which is why the floor is not MIN_BOX_EM alone.
  /**
   * @param {TextNote} note
   * @param {number[]} anchor
   * @param {number[]} point
   * @param {{ scale: number, toBoard: PointMap }} board
   * @param {number[]} corner
   * @param {number[]} autoSize
   * @returns {TextNote}
   */
  function resizedNote (note, anchor, point, board, corner, autoSize) {
    const box = [0, 1].map((i) => roundToTenth(Math.max(GRABBABLE_EM * note.size, Math.min(MIN_BOX_EM[i] * note.size, autoSize[i]), corner[i] * (point[i] - anchor[i]) / board.scale)))
    const topLeft = [0, 1].map((i) => corner[i] < 0 ? anchor[i] - box[i] * board.scale : anchor[i])
    const { at, fixed, ...rest } = note
    return note.fixed ? { ...rest, box, fixed: roundPoint(topLeft) } : { ...rest, box, at: roundPoint(board.toBoard(topLeft)) }
  }

  /** @param {TextNote} note */
  function autoSized (note) {
    const { box, ...rest } = note
    return rest
  }

  /** @param {number[][]} points */
  const isClick = (points) => points.every(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1]) <= CLICK_SLOP)

  /** @param {number[][]} points */
  const isSmallRectangle = (points) => {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]]
    return Math.abs(bx - ax) < RECTANGLE_CLICK_PX && Math.abs(by - ay) < RECTANGLE_CLICK_PX
  }

  // A keypad button's data-value is text, and Framework.getData parses a saved number back as a number.
  /** @param {any} value */
  function savedColorNumber (value) {
    const n = typeof value === 'string' && /^[0-9]$/.test(value) ? Number(value) : value
    return Number.isInteger(n) && n >= 1 && n <= NOTE_COLOR_COUNT ? n : undefined
  }
  /** @param {any} saved */
  const readColor = (saved) => savedColorNumber(saved) ?? DEFAULT_COLOR
  /** @param {any} saved */
  const readWidth = (saved) => savedSliderValue(WIDTH_RANGE, saved) ?? DEFAULT_WIDTH
  const readFlag = (saved) => saved === true
  const readBackground = readFlag
  const BOX_PRESETS = { page: 'Page', white: 'White', yellow: 'Yellow', tint: 'Tint' }
  const BOX_CUSTOM = 'custom'
  const BOX_CUSTOM_LABEL = 'Own'
  const BOX_WHITE = '#ffffff'
  const DEFAULT_BOX_COLOR = 'page'
  const BOX_YELLOW = '#fff4b0'
  const BOX_TINT_PERCENT = 15
  /** @param {any} saved */
  const readBoxColor = (saved) => Object.hasOwn(BOX_PRESETS, saved) ? saved : savedHex(saved) ?? DEFAULT_BOX_COLOR
  /** @param {string} setting */
  const boxChoice = (setting) => Object.hasOwn(BOX_PRESETS, setting) ? setting : BOX_CUSTOM
  const BOX_FILLS = {
    page: (noteColor, backdrop) => backdrop,
    white: () => BOX_WHITE,
    yellow: () => BOX_YELLOW,
    tint: (noteColor) => `color-mix(in srgb, ${noteColor} ${BOX_TINT_PERCENT}%, ${PAGE_BACKGROUND})`
  }
  // `backdrop` is the color behind the note (noteBackdrop). Tint ignores it: 15% of a color on Dark Page's black would be near black.
  /**
   * @param {string} setting
   * @param {string} noteColor
   * @param {string} [backdrop]
   */
  const boxFill = (setting, noteColor, backdrop = PAGE_BACKGROUND) => BOX_FILLS[setting]?.(noteColor, backdrop) ?? setting
  // The frame is one screen pixel: PIXEL_VAR is that in the units of a note's group, and a fixed note's group, in screen pixels, sets none.
  const FRAME_COLOR = '#c4c4c4'
  const readFrame = readFlag
  /** @param {boolean} on */
  const frameShadow = (on) => on ? `0 0 0 var(${PIXEL_VAR}, 1px) ${FRAME_COLOR}` : 'none'
  const FONT_PROPORTIONAL = 'proportional'
  const FONT_FIXED = 'fixed'
  const FONTS = { [FONT_PROPORTIONAL]: 'Proportional', [FONT_FIXED]: 'Fixed width' }
  const DEFAULT_FONT = FONT_PROPORTIONAL
  const FIXED_FONT_STACK = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace"
  /** @param {any} saved */
  const readFont = (saved) => Object.hasOwn(FONTS, saved) ? saved : DEFAULT_FONT
  /**
   * @param {string} font
   * @param {string} boardFont
   */
  const noteFontFamily = (font, boardFont) => font === FONT_FIXED ? FIXED_FONT_STACK : boardFont
  /** @param {string} font */
  const renderFontChoice = (font) =>
    `<select data-role="font-choice" aria-label="Font">${Object.entries(FONTS).map(([value, label]) => `<option value="${value}"${value === font ? ' selected' : ''}>${label}</option>`).join('')}</select>`
  const HALO_CELL_COLOR = '#8fb8e8'
  const SAMPLE_BOX_STYLE = `display:inline-block;${BOX_SHAPE_CSS}`
  const FRAME_CHOICES = [['off', 'None'], ['on', 'Thin gray']]
  /** @param {{ outline: string, box: string, custom: string, frame: boolean, textColor: string }} looks */
  function renderSamplePicks ({ outline, box, custom, frame, textColor }) {
    const pickButton = (role, value, label, pressed, sample) =>
      `<button type="button" class="${CLASS_PREFIX}pick" data-role="${role}" data-value="${value}" aria-label="${escapeHtml(label)}" aria-pressed="${pressed}">${sample}<span class="${CLASS_PREFIX}pick-label">${escapeHtml(label)}</span></button>`
    const row = (title, note, buttons, after = '') => `<div class="${CLASS_PREFIX}section-title">${title}<span class="${CLASS_PREFIX}pick-note">${note}</span></div><div class="${CLASS_PREFIX}pick-row">${buttons.join('')}</div>${after}`
    const halo = (name) => `<span class="${CLASS_PREFIX}sample" data-cell style="background:${HALO_CELL_COLOR};color:${escapeHtml(textColor)};font-size:20px;text-shadow:${escapeHtml(haloShadow(name, PAGE_BACKGROUND))}">A</span>`
    const boxed = (fill, framed) => `<span class="${CLASS_PREFIX}sample" style="color:${escapeHtml(textColor)};font-size:18px"><span style="${SAMPLE_BOX_STYLE};background:${escapeHtml(fill)};box-shadow:${frameShadow(framed)}">A=B</span></span>`
    const choice = boxChoice(box)
    const fillFor = (id) => id === BOX_CUSTOM ? custom : boxFill(id, textColor)
    return row('Halo round the letters', 'for notes without a box', OUTLINES.map((name) => pickButton('outline-pick', name, OUTLINE_LABELS[name], outline === name, halo(name)))) +
      row('Box color', 'for notes with Background on',
        [...Object.keys(BOX_PRESETS), BOX_CUSTOM].map((id) => pickButton('box-pick', id, BOX_PRESETS[id] ?? BOX_CUSTOM_LABEL, choice === id, boxed(fillFor(id), frame))),
        choice === BOX_CUSTOM ? `<input type="color" class="${CLASS_PREFIX}swatch" data-role="box-custom" value="${escapeHtml(custom)}" aria-label="Own box color" title="Own box color">` : '') +
      row('Box border', 'the line round a note with a box',
        FRAME_CHOICES.map(([value, label]) => pickButton('frame-pick', value, label, frame === (value === 'on'), boxed(fillFor(choice), value === 'on'))))
  }
  // Board units, as a text's height.
  const TEXT_SIZE_PER_WIDTH = 2
  const TEXT_SIZE_BASE = 8
  /** @param {number} width */
  const textSizeFor = (width) => TEXT_SIZE_PER_WIDTH * width + TEXT_SIZE_BASE
  /**
   * @param {number} width
   * @param {number} direction
   */
  const sizeStep = (width, direction) => steppedSlider(WIDTH_RANGE, width, direction)
  // The 9x9's width is the slider's own; a bigger grid has smaller cells on screen, so a new note's width grows with the grid to keep its line about as tall on screen.
  const REFERENCE_GRID = 9
  const gridScaledWidth = (width, ratio) => {
    const stepped = Math.round(widthFor(textSizeFor(width) * ratio) / WIDTH_STEP) * WIDTH_STEP
    return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, stepped))
  }
  const gridRatio = (gridSize) => (gridSize > 0 ? gridSize : REFERENCE_GRID) / REFERENCE_GRID
  /**
   * @param {number} width
   * @param {number} gridSize
   */
  const newNoteWidth = (width, gridSize) => gridScaledWidth(width, gridRatio(gridSize))
  // The saved next-note size stays in 9x9 units, so a size taken from a note on this grid is scaled back.
  /**
   * @param {number} noteWidth
   * @param {number} gridSize
   */
  const nextNoteWidth = (noteWidth, gridSize) => gridScaledWidth(noteWidth, 1 / gridRatio(gridSize))
  // A note steps from its own size, not from the width the panel shows for the first selected note.
  /**
   * @param {TextNote} note
   * @param {number} direction
   */
  const steppedNote = (note, direction) => ({ ...note, size: textSizeFor(sizeStep(widthFor(note.size), direction)) })
  const widthFor = (size) => (size - TEXT_SIZE_BASE) / TEXT_SIZE_PER_WIDTH
  /** @param {TextNote} note */
  const noteOpacityPercent = (note) => note.opacity ?? DEFAULT_OPACITY
  const noteOpacity = (note) => noteOpacityPercent(note) / 100
  /** @param {any} saved */
  const readOpacity = (saved) => savedSliderValue(OPACITY_RANGE, saved) ?? DEFAULT_OPACITY

  // A color or background the notes do not share is null; a slider must show one value, so it shows the first note's (the oldest).
  /** @param {TextNote[]} notes */
  function panelLooks (notes) {
    const shared = (values) => values.every((v) => v === values[0]) ? values[0] : null
    return { color: shared(notes.map((note) => note.color)), width: widthFor(notes[0].size), opacity: noteOpacityPercent(notes[0]), bg: shared(notes.map((note) => Boolean(note.bg))) }
  }

  /**
   * @param {TextNote} note
   * @param {string} text
   * @param {TextNote | null} before
   */
  const noteChanged = (note, text, before) => text !== (before?.text ?? '') ||
    (before !== null && (note.color !== before.color || note.size !== before.size || noteOpacityPercent(note) !== noteOpacityPercent(before) || Boolean(note.bg) !== Boolean(before.bg) || String(note.box) !== String(before.box)))

  // `index` is -1 for a note never saved. The index returned is -1 when the closing note left nothing.

  // The notes before a gesture whose changes are saved as they go and sent as one undo mark when it ends: a slider drag, a held key, a typing session.
  // `start` keeps the first notes it is given until `end` hands them back; `drop` forgets them, for an edit that sent no mark of its own.
  function noteHold () {
    let held = null
    return {
      start (notes) { held ??= notes.slice() },
      end () { const before = held; held = null; return before },
      drop () { held = null }
    }
  }
  /**
   * @param {TextNote[]} notes
   * @param {number} index
   * @param {TextNote} note
   * @param {string} text
   */
  const notesAfterClose = (notes, index, note, text) => {
    if (text === '') return { notes: notes.filter((_, i) => i !== index), index: -1 }
    if (index === -1) return { notes: [...notes, { ...note, text }], index: notes.length }
    return { notes: notes.map((other, i) => i === index ? { ...note, text } : other), index }
  }

  /**
   * @param {number} index
   * @param {boolean[]} keep
   */
  const indexAfterKeep = (index, keep) => index < 0 || !keep[index] ? -1 : keep.slice(0, index).filter(Boolean).length

  // The open note's index and a resize after the notes `marks` marks false went. An open note that went is unsaved (-1, so closing it adds it back with what was typed),
  // and so is its resize. A selected note's resize whose note went is cancelled, so its release saves nothing. `textBoxIndex` and `resizing` are null when there is none.
  /**
   * @param {{ textBoxIndex: number | null, resizing: ({ index: number, cancelled?: boolean } & Record<string, any>) | null }} open
   * @param {boolean[]} marks
   */
  function followKept ({ textBoxIndex, resizing }, marks) {
    const index = resizing && indexAfterKeep(resizing.index, marks)
    return {
      textBoxIndex: textBoxIndex === null ? null : indexAfterKeep(textBoxIndex, marks),
      resizing: resizing && { ...resizing, index, cancelled: resizing.cancelled || (textBoxIndex === null && index === -1) }
    }
  }

  // Whether deleting the selected notes first cancels the press `drag` (null when there is none). Any press holds note indexes: the one it began on (a Shift press too),
  // the ones it moves, or the ones its selection rectangle covers.
  /** @param {{ cancelled?: boolean } | null} drag */
  const pressCancelledByDelete = (drag) => drag !== null && !drag.cancelled

  // `keyOf` names a note across the copies an edit makes of it.
  /**
   * @template T
   * @param {T[]} before
   * @param {T[]} after
   * @param {(note: T) => unknown} keyOf
   */
  function heldDelete (before, after, keyOf) {
    const left = new Set(after.map(keyOf))
    const gone = before.flatMap((note, index) => left.has(keyOf(note)) ? [] : [{ note, index }])
    return gone.length === 0 ? null : { order: before.map(keyOf), gone }
  }

  // The list with a held delete's notes back, each above the last note still there of those that were under it, so notes made or removed since do not shift them.
  /**
   * @template T
   * @param {T[]} notes
   * @param {{ order: unknown[], gone: { note: T, index: number }[] }} held
   * @param {(note: T) => unknown} keyOf
   */
  function restoreDeleted (notes, { order, gone }, keyOf) {
    const restored = notes.slice()
    for (const { note, index } of gone) {
      const under = new Set(order.slice(0, index))
      let at = restored.length
      while (at > 0 && !under.has(keyOf(restored[at - 1]))) at--
      restored.splice(at, 0, note)
    }
    return restored
  }

  /** @param {number} count */
  const deletedMessage = (count) => count === 1 ? 'Note deleted.' : `${count} notes deleted.`

  // A window with no room clear of the board and the controls gets the bar over the top bar, raised past the window's edge where the board reaches higher than
  // the bar is tall.
  /**
   * @param {number[]} size
   * @param {{ window: { width: number, height: number }, topbar: number, board: Rect, controls: Rect }} page
   */
  function barSpot ([width, height], { window: { width: wide, height: high }, topbar, board, controls }) {
    const gap = DELETED_GAP_PX
    const inside = (left) => Math.max(gap, Math.min(left, wide - width - gap))
    const over = (box) => inside((box.left + box.right - width) / 2)
    const foot = high - height - gap
    const spots = [
      [over(controls), controls.top - gap - height],
      [over(controls), controls.bottom + gap],
      [over(board), board.bottom + gap],
      [Math.max(board.right, controls.right) + gap, foot],
      [Math.min(board.left, controls.left) - gap - width, foot],
      [over(board), board.top - gap - height]
    ]
    const covers = (left, top, box) => left < box.right && left + width > box.left && top < box.bottom && top + height > box.top
    const fits = ([left, top]) => left >= 0 && left + width <= wide && top >= topbar && top + height <= high && !covers(left, top, board) && !covers(left, top, controls)
    const room = Math.min(topbar, board.top)
    const [left, top] = spots.find(fits) ?? [inside((wide - width) / 2), room < height ? room - height : Math.floor((room - height) / 2)]
    return { left: Math.round(left), top: Math.round(top) }
  }

  /**
   * @param {unknown} textBox
   * @param {number[]} selected
   */
  const lookTarget = (textBox, selected) => textBox ? 'open' : selected.length ? 'selected' : 'next'

  const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
  // <lib:plain>
  // Generated from lib/plain.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /**
   * @param {unknown} value
   * @returns {value is Record<string, any>}
   */
  const isPlainObject = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  /** @param {number} value */
  const rem = (value) => Math.round(value * 100) / 100

  // SudokuPad hands every tool the keys typed into a page field too, so a key typed into a field is left to it.
  /** @param {any} event */
  const typedIntoField = (event) => Boolean(event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable]'))

  // Ctrl, Alt and Cmd start the browser's and SudokuPad's own chords; Shift alone is a key's own case.
  /** @param {{ ctrlKey?: boolean, altKey?: boolean, metaKey?: boolean }} event */
  const hasChord = (event) => Boolean(event.ctrlKey || event.altKey || event.metaKey)

  /** @param {unknown} text */
  const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

  // A mouse event's `button` numbers the button that changed; its `buttons` has one bit per button held.
  const PRIMARY_BUTTON = 0
  const SECONDARY_BUTTON = 2
  const PRIMARY_HELD = 1
  const SECONDARY_HELD = 2

  // The settings dialog's one purple: the Save fill and a dropdown's arrow. It is a shade lighter than SUDOKUPAD_PURPLE, which the focus rings keep.
  const DIALOG_PURPLE = '#6b3fa0'

  // WCAG 2.2 SC 2.5.8: a target is at least this many px each way.
  const MIN_TARGET_PX = 24
  /* eslint-enable no-unused-vars */
  // </lib:plain>

  // <lib:slider-keys>
  // Generated from lib/slider-keys.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  const SLIDER_STEP_KEYS = { '+': 1, '=': 1, '-': -1 }
  /**
   * @param {SliderRange} range
   * @param {number} value
   * @param {number} direction
   */
  const steppedSlider = ({ min, max, step }, value, direction) => Math.min(max, Math.max(min, value + direction * step))
  // Any multiple of the step from the minimum; counted in steps rather than by a remainder, which a fractional step would leave inexact.
  /**
   * @param {SliderRange} range
   * @param {unknown} value
   * @returns {value is number}
   */
  const onSliderStep = ({ min, max, step }, value) => typeof value === 'number' && value >= min && value <= max && Number.isInteger((value - min) / step)
  /**
   * @param {SliderRange} range
   * @param {unknown} data
   */
  const savedSliderValue = (range, data) => (onSliderStep(range, data) ? data : undefined)
  // SudokuPad drops every keydown with `event.repeat` before a tool sees it, so a script times a held key itself: nothing until the pause, then a tick of steps that ramps up.
  const HELD_REPEAT_MS = 300
  const HELD_RAMP_MS = 1500
  const HELD_TICK_MS = 50
  const HELD_SLIDER_MAX_STEPS = 4
  /**
   * @param {number} heldMs
   * @param {number} from
   * @param {number} to
   */
  function heldRamp (heldMs, from, to) {
    if (heldMs < HELD_REPEAT_MS) return 0
    return Math.round(from + (to - from) * Math.min(1, (heldMs - HELD_REPEAT_MS) / HELD_RAMP_MS))
  }
  /** @param {number} heldMs */
  const heldSliderSteps = (heldMs) => heldRamp(heldMs, 1, HELD_SLIDER_MAX_STEPS)
  // One held + or - key. Callers pass only fresh presses (a repeat would restart the ramp), and a fresh press takes the hold over, since a release the page never saw would otherwise hold on for ever.
  // Only the held key's release ends it. The hold is the physical key's, so releasing Shift before = turns a held + into =.
  /** @param {(hold: { code: string, direction: number, start: number }) => void} onTick */
  function sliderKeyHold (onTick) {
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
  /* eslint-enable no-unused-vars */
  // </lib:slider-keys>

  // <lib:write-style>
  // Generated from lib/write-style.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /**
   * @param {string} id
   * @param {string} css
   * @param {Document} [doc]
   */
  function writeStyle (id, css, doc = document) {
    let style = doc.getElementById(id)
    if (!style) {
      style = doc.createElement('style')
      style.id = id
      doc.head.appendChild(style)
    }
    style.textContent = css
  }
  /* eslint-enable no-unused-vars */
  // </lib:write-style>

  // <lib:off-button>
  // Generated from lib/off-button.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global writeStyle */ // eslint-disable-line no-redeclare
  const OFF_BUTTON_CLASS = 'sudokupad-scripts-off'
  const OFF_BUTTON_STYLE_ID = 'sudokupad-scripts-off-button'
  // The `:not(#…)` gives the rules an id's weight, to outrank a script's own `#control-…` pressed look. The corner arrow stays as it was: its menu still opens.
  const OFF_BUTTON = `.${OFF_BUTTON_CLASS}[aria-disabled]:not(#sudokupad-scripts-none)`
  const OFF_BUTTON_GRAY = 'filter: grayscale(1); opacity: .35;'
  const OFF_BUTTON_CSS = [
    `${OFF_BUTTON} { color: #8a8a8a !important; cursor: default !important; box-shadow: none !important; }`,
    `${OFF_BUTTON} .icon > :not([data-role="menu"]) { ${OFF_BUTTON_GRAY} }`,
    // A button with no `.icon` holds its picture directly.
    `${OFF_BUTTON} > svg { ${OFF_BUTTON_GRAY} }`
  ].join('\n')

  /**
   * @param {HTMLElement} button
   * @param {string} label
   * @param {string | null} offNote
   */
  function nameToolButton (button, label, offNote) {
    const off = offNote !== null
    if (off) writeStyle(OFF_BUTTON_STYLE_ID, OFF_BUTTON_CSS, button.ownerDocument)
    const name = off ? offNote : label
    button.title = name
    button.setAttribute('aria-label', name)
    button.classList.toggle(OFF_BUTTON_CLASS, off)
    // Not `disabled`, which would also swallow the tooltip and a click on the corner arrow inside the button.
    if (off) button.setAttribute('aria-disabled', 'true')
    else button.removeAttribute('aria-disabled')
    // The arrow inside would otherwise read as disabled with the button, and its menu still opens.
    const arrow = button.querySelector('[data-role="menu"]')
    if (off) arrow?.setAttribute('aria-disabled', 'false')
    else arrow?.removeAttribute('aria-disabled')
  }
  /* eslint-enable no-unused-vars */
  // </lib:off-button>
  // <lib:store>
  // Generated from lib/store.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global isPlainObject, Framework */ // eslint-disable-line no-redeclare
  // A saved value is `{ v, data }`, so a later change to its shape has a version to migrate from; a value saved before the envelope is
  // version 0, and so is every shape saved so far. A version above this one was saved by a later script, and is unreadable here.
  const STORE_VERSION = 0
  const UNREADABLE_SUFFIX = '_unreadable'

  /**
   * @param {any} raw
   * @returns {boolean}
   */
  const isEnvelope = (raw) => isPlainObject(raw) && Number.isInteger(raw.v) && Object.hasOwn(raw, 'data') && Object.keys(raw).length === 2

  /**
   * @param {string} key
   * @param {number} n
   */
  const slotName = (key, n) => key + UNREADABLE_SUFFIX + (n === 1 ? '' : n)

  // The first free slot, `<key>_unreadable`, then `<key>_unreadable2` and on, or the one already holding `raw`: no kept copy is ever replaced.
  /**
   * @param {Pick<Store, 'getData'>} store
   * @param {string} key
   * @param {unknown} raw
   */
  function keptSlot (store, key, raw) {
    const same = JSON.stringify(raw)
    for (let n = 1; ; n++) {
      const slot = slotName(key, n)
      const held = store.getData(slot)
      if (held === null || JSON.stringify(held) === same) return { slot, copied: held === null }
    }
  }

  /**
   * @param {any} raw
   * @param {Reader} read
   */
  function readSaved (raw, read) {
    if (isEnvelope(raw) && raw.v > STORE_VERSION) throw new Error(`it was saved by a later version (version ${raw.v})`)
    const value = read(isEnvelope(raw) ? raw.data : raw)
    if (value === undefined) throw new Error('its reader refused it')
    return value
  }

  // `read` returns the value, or undefined for one it refuses, as a paste reader does. A value that cannot be read is copied aside before
  // anything can save over it, through the store's `keep` when it has one: a copy the browser refuses must stop saving, not be forgotten.
  /**
   * @param {Pick<Store, 'getData' | 'setData' | 'keep'>} store
   * @param {{ key: string, read: Reader }} saved
   * @returns {{ value: any, unreadable?: string, slot?: string }}
   */
  function loadEnveloped (store, { key, read }) {
    const raw = store.getData(key)
    if (raw === null) return { value: undefined }
    try {
      return { value: readSaved(raw, read) }
    } catch (error) {
      const unreadable = error.message || String(error) || 'its reader threw'
      const { slot, copied } = keptSlot(store, key, raw)
      if (copied) {
        if (store.keep) store.keep(slot, raw)
        else store.setData(slot, raw)
        // A guarded store's `keep` that throws turns its feature off and goes on, so a slot is named only once it holds the copy.
        if (store.getData(slot) === null) return { value: undefined, unreadable }
        console.warn(`${key}: the saved value could not be read (${unreadable}); it is kept under ${slot}`)
      }
      return { value: undefined, unreadable, slot }
    }
  }

  // A puzzle's saved data is keyed by its id; one with none of its own (a replay or a pack) is told apart by its page URL.
  /**
   * @param {unknown} puzzleId
   * @param {string} href
   */
  const puzzleKey = (puzzleId, href) => String(puzzleId || href)
  const currentPuzzleKey = () => puzzleKey(Framework.app.puzzle.puzzleId, window.location.href)

  // A value already saved as it is writes nothing: a write is a storage round trip.
  /**
   * @param {Pick<Store, 'getData' | 'setData'>} store
   * @param {string} key
   * @param {unknown} data
   */
  function saveEnveloped (store, key, data) {
    const envelope = { v: STORE_VERSION, data }
    if (JSON.stringify(store.getData(key)) === JSON.stringify(envelope)) return
    store.setData(key, envelope)
  }
  /* eslint-enable no-unused-vars */
  // </lib:store>
  // <lib:puzzle-index>
  // Generated from lib/puzzle-index.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global readSaved, loadEnveloped, saveEnveloped */
  const KEPT_PUZZLES = 50

  /**
   * @param {unknown} saved
   * @returns {string[]}
   */
  function readIndex (saved) {
    if (saved === null || saved === undefined) return []
    if (!Array.isArray(saved) || !saved.every((key) => typeof key === 'string')) throw new Error(`the saved index is not a list of puzzle keys: ${JSON.stringify(saved).slice(0, 200)}`)
    return saved
  }

  /**
   * @param {string[]} index
   * @param {string} key
   */
  function touchIndex (index, key) {
    const next = index.filter((k) => k !== key).concat(key)
    return { index: next.slice(-KEPT_PUZZLES), dropped: next.slice(0, Math.max(0, next.length - KEPT_PUZZLES)) }
  }

  // Whether `key` holds `value`, saved in an envelope or not: the guarded store drops a write the browser refuses (a full localStorage) instead of throwing.
  /**
   * @param {Store} store
   * @param {string} key
   * @param {unknown} value
   */
  const landed = (store, key, value) => {
    const saved = store.getData(key)
    return saved !== null && JSON.stringify(readSaved(saved, (data) => data)) === JSON.stringify(value)
  }

  // A record kind is `{ prefix, indexKey, read }`: puzzle `p`'s value is saved under `prefix + p`, `read` is its reader (`loadEnveloped`'s), and `indexKey` holds the list of puzzles
  // kept. A kind may give its own `forget(store, puzzleKey)` for data under more than one key. `loadIndexed`, `saveIndexed` and `forgetIndexed` set a malformed index aside (ADR 0008).
  // `moveIndexed` and `writeAt` take the index already read, as `readKeptIndex` gives it; of the kind they need only `indexKey` and `forget`, or `prefix`.
  /**
   * @param {RecordKind} kind
   * @param {string} puzzle
   */
  const dataKeyOf = (kind, puzzle) => kind.prefix + puzzle

  // A malformed index reads as none and is kept aside with a warning: it costs the older puzzles their place in it, never the value being saved.
  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @returns {string[]}
   */
  const readKeptIndex = (store, kind) => loadEnveloped(store, { key: kind.indexKey, read: readIndex }).value ?? []

  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string} puzzle
   */
  const forgetData = (store, kind, puzzle) => (kind.forget ? kind.forget(store, puzzle) : store.removeData(dataKeyOf(kind, puzzle)))

  // `store` has Framework's getData, setData and removeData. Makes puzzle `key` the newest in `index` and
  // removes the dropped puzzles' data last, each step only once the one before it landed.
  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string[]} index
   * @param {string} key
   */
  function moveIndexed (store, kind, index, key) {
    const touched = touchIndex(index, key)
    // An index already in this order writes nothing: a write is a storage round trip.
    if (JSON.stringify(touched.index) !== JSON.stringify(index)) store.setData(kind.indexKey, touched.index)
    if (!landed(store, kind.indexKey, touched.index)) return
    for (const dropped of touched.dropped) forgetData(store, kind, dropped)
  }

  // Writes `value` under `dataKey` through `write`, then moves puzzle `key` as `moveIndexed` does. The value is written before the index, so a write that throws or is
  // dropped loses nothing already saved.
  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string[]} index
   * @param {string} key
   * @param {string} dataKey
   * @param {unknown} value
   * @param {(key: string, value: unknown) => void} write
   */
  function writeAt (store, kind, index, key, dataKey, value, write) {
    write(dataKey, value)
    if (!landed(store, dataKey, value)) return
    moveIndexed(store, kind, index, key)
  }

  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string} puzzle
   */
  const loadIndexed = (store, kind, puzzle) => loadEnveloped(store, { key: dataKeyOf(kind, puzzle), read: kind.read }).value
  // A value already saved as it is writes nothing, so this then only moves the puzzle to the newest end.
  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string} puzzle
   * @param {unknown} value
   */
  const saveIndexed = (store, kind, puzzle, value) =>
    writeAt(store, kind, readKeptIndex(store, kind), puzzle, dataKeyOf(kind, puzzle), value, (key, data) => saveEnveloped(store, key, data))

  // The puzzle's value and its place in the index both go, so a forgotten value does not take one of the 50 places, even when the value was gone already.
  /**
   * @param {Store} store
   * @param {RecordKind} kind
   * @param {string} puzzle
   */
  function forgetIndexed (store, kind, puzzle) {
    if (store.getData(dataKeyOf(kind, puzzle)) !== null) forgetData(store, kind, puzzle)
    const index = readKeptIndex(store, kind)
    const rest = index.filter((key) => key !== puzzle)
    if (rest.length === index.length) return
    if (rest.length > 0) store.setData(kind.indexKey, rest)
    else store.removeData(kind.indexKey)
  }
  /* eslint-enable no-unused-vars */
  // </lib:puzzle-index>
  // <lib:settings-table>
  // Generated from lib/settings-table.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // A script that copies in store as well has a second `global` naming isPlainObject, which the linter calls a redeclaration.
  /* global isPlainObject */ // eslint-disable-line no-redeclare
  // A settings table is a list of rows: `name`, `key` (where it is stored), `read` (the one reader, for a saved value and a pasted one: undefined refuses the value),
  // `fallback` (what a refused saved value reads as), and optionally `dialog` (the settings dialog sets it) and `envelope`
  // (the store module's `{ load: loadEnveloped, save: saveEnveloped }`, for a value kept as `{ v, data }`; `read` is then the strict reader of `loadEnveloped`).
  // A row that takes any value as a setting, a bad paste included, has a `read` that never refuses.
  // A strict reader's name starts `saved`: it gives the value it takes and undefined for one it refuses.
  /** @param {unknown} data */
  const savedBoolean = (data) => (typeof data === 'boolean' ? data : undefined)

  /**
   * @param {unknown} a
   * @param {unknown} b
   */
  function sameValue (a, b) {
    return a === b || (isPlainObject(a) && isPlainObject(b) && Object.keys(a).every((name) => a[name] === b[name]))
  }

  /** @param {SettingsRow[]} rows */
  const tableKeys = (rows) => rows.map((row) => row.key)

  /**
   * @param {SettingsRow[]} rows
   * @returns {Record<string, any>}
   */
  const tableDefaults = (rows) => Object.fromEntries(rows.map((row) => [row.name, row.fallback]))

  /**
   * @param {SettingsRow} row
   * @param {Store} store
   */
  const readRow = (row, store) => (row.envelope ? row.envelope.load(store, row).value : row.read(store.getData(row.key))) ?? row.fallback

  /**
   * @param {SettingsRow[]} rows
   * @param {Store} store
   * @param {'name' | 'key'} by
   * @returns {Record<string, any>}
   */
  const readByField = (rows, store, by) => Object.fromEntries(rows.map((row) => [row[by], readRow(row, store)]))

  /**
   * @param {SettingsRow[]} rows
   * @param {Store} store
   */
  const readTable = (rows, store) => readByField(rows, store, 'name')

  // The same values by stored key, defaults included, so a paste can put a setting back to its default.
  /**
   * @param {SettingsRow[]} rows
   * @param {Store} store
   */
  const copiedTable = (rows, store) => readByField(rows, store, 'key')

  /** @param {SettingsRow[]} rows */
  const pasteReaders = (rows) => Object.fromEntries(rows.map(({ key, read }) => [key, read]))

  /**
   * @param {SettingsRow[]} rows
   * @param {Record<string, unknown>} draft
   * @param {Record<string, unknown>} now
   */
  const changedRows = (rows, draft, now) => rows.filter((row) => !sameValue(draft[row.name], now[row.name]))

  /**
   * @param {SettingsRow[]} rows
   * @param {Record<string, unknown>} draft
   * @param {Record<string, unknown>} values
   */
  const withPasted = (rows, draft, values) => ({ ...draft, ...Object.fromEntries(rows.filter((row) => row.key in values).map((row) => [row.name, values[row.key]])) })

  // A value at its fallback removes its key, so a fallback that changes later reaches everyone who never chose another.
  /**
   * @param {Store} store
   * @param {SettingsRow} row
   * @param {unknown} value
   */
  function saveRow (store, row, value) {
    if (sameValue(value, row.fallback)) store.removeData(row.key)
    else if (row.envelope) row.envelope.save(store, row.key, value)
    else store.setData(row.key, value)
  }

  /**
   * @param {Store} store
   * @param {SettingsRow[]} rows
   * @param {Record<string, unknown>} values
   */
  const saveTable = (store, rows, values) => rows.forEach((row) => saveRow(store, row, values[row.name]))
  /* eslint-enable no-unused-vars */
  // </lib:settings-table>

  // <lib:color-math>
  // Generated from lib/color-math.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /** @param {number} x */
  const clamp255 = (x) => Math.max(0, Math.min(255, x))

  const LIGHT_TEXT = '#dddddd'
  const DARK_TEXT = '#222222'

  const COLOR_FUNCTION = /^(rgb|hsl)a?\(([^)]*)\)$/
  const HEX_DIGITS = /^#([0-9a-f]{3}|[0-9a-f]{6})$/
  const HEX_ALPHA = /^#[0-9a-f]{3}([0-9a-f])$|^#[0-9a-f]{6}([0-9a-f]{2})$/

  const SAVED_HEX = /^#[0-9a-f]{6}$/i

  /** @param {unknown} value */
  const savedHex = (value) => typeof value === 'string' && SAVED_HEX.test(value) ? value.toLowerCase() : undefined

  /** @param {string} text */
  const alphaOf = (text) => text.endsWith('%') ? Number(text.slice(0, -1)) / 100 : Number(text)

  /** @param {string} value */
  function colorFunction (value) {
    const fn = COLOR_FUNCTION.exec(value)
    if (!fn) return null
    const parts = fn[2].split(/[,/\s]+/).filter(Boolean)
    return { kind: fn[1], args: parts.slice(0, 3), alpha: parts.length > 3 ? alphaOf(parts[3]) : undefined }
  }

  // A page lists `transparent`, or a color with alpha 0, to leave a slot empty (key 0 of each default page).
  /** @param {unknown} text */
  function isTransparent (text) {
    if (typeof text !== 'string') return false
    const value = text.trim().toLowerCase()
    if (value === 'transparent') return true
    const hex = HEX_ALPHA.exec(value)
    if (hex) return parseInt(hex[1] ?? hex[2], 16) === 0
    const fn = colorFunction(value)
    return Boolean(fn && fn.alpha <= 0)
  }

  // SudokuPad's own cell color 3 is `rgb(-36, -36, -36)`, which clamps to black.
  /**
   * @param {unknown} text
   * @returns {Rgb | null}
   */
  function parseColor (text) {
    if (typeof text !== 'string' || isTransparent(text)) return null
    const value = text.trim().toLowerCase()
    const hex = HEX_DIGITS.exec(value)
    if (hex) {
      const digits = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
      return [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16))
    }
    const fn = colorFunction(value)
    if (!fn || fn.kind !== 'rgb' || fn.args.length < 3) return null
    const channels = fn.args.map(Number)
    return channels.some(Number.isNaN) ? null : channels.map((x) => Math.round(clamp255(x)))
  }

  /** @param {Rgb} rgb */
  const toHex = (rgb) => '#' + rgb.map((x) => Math.round(clamp255(x)).toString(16).padStart(2, '0')).join('')

  /** @param {Rgb} rgb */
  function wcagLuminance (rgb) {
    const [r, g, b] = rgb.map((c) => {
      const x = c / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  /**
   * @param {Rgb} one
   * @param {Rgb} other
   */
  function contrastRatio (one, other) {
    const a = wcagLuminance(one) + 0.05
    const b = wcagLuminance(other) + 0.05
    return Math.max(a, b) / Math.min(a, b)
  }

  /**
   * @param {string} background
   * @param {string} [light]
   * @param {string} [dark]
   */
  function textColorFor (background, light = LIGHT_TEXT, dark = DARK_TEXT) {
    const rgb = parseColor(background)
    if (!rgb) throw new RangeError(`color-math: ${background} is not a color`)
    return contrastRatio(rgb, parseColor(light)) >= contrastRatio(rgb, parseColor(dark)) ? light : dark
  }
  /* eslint-enable no-unused-vars */
  // </lib:color-math>
  // <lib:oklab>
  // Generated from lib/oklab.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global clamp255, toHex, parseColor, contrastRatio */ // eslint-disable-line no-redeclare
  // The share of its OKLCH lightness a cell color keeps when darkened: low enough to read against cell colors drawn at 60% opacity, high enough that the lightest still show as 5px lines on white and the nine stay apart.
  const LIGHTNESS_FACTOR = 0.75
  const GAMUT_EDGE = 1e-6

  /** @param {number} c */
  const toLinear = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
  /** @param {number} x */
  const fromLinear = (x) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)

  // Ottosson's published matrices. The way back returns the unclamped linear channels, so a caller can tell an out-of-gamut color.
  /** @param {Rgb} rgb */
  function toOklab ([r, g, b]) {
    const [lr, lg, lb] = [r, g, b].map(toLinear)
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ]
  }

  /** @param {number[]} lab */
  function fromOklabLinear ([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ]
  }

  /** @param {number[]} linear */
  const inGamut = (linear) => linear.every((x) => x >= -GAMUT_EDGE && x <= 1 + GAMUT_EDGE)

  // Moving lightness at fixed chroma can leave sRGB, so chroma is reduced just far enough to fit (a bisection), which keeps the hue.
  /**
   * @param {number[]} lab
   * @param {number} target
   */
  function atLightness ([, a, b], target) {
    let low = 1
    if (!inGamut(fromOklabLinear([target, a, b]))) {
      low = 0
      let high = 1
      for (let i = 0; i < 30; i++) {
        const mid = (low + high) / 2
        if (inGamut(fromOklabLinear([target, a * mid, b * mid]))) low = mid
        else high = mid
      }
    }
    const out = fromOklabLinear([target, a * low, b * low])
    return toHex(out.map((x) => fromLinear(Math.max(0, Math.min(1, x)))))
  }

  /** @param {Rgb} rgb */
  function darkenColor (rgb) {
    const lab = toOklab(rgb.map(clamp255))
    return atLightness(lab, lab[0] * LIGHTNESS_FACTOR)
  }

  const SHADE_STEPS = 30

  // Shared by every script that shades a color to read on a ground. It tries white or black first, whichever contrasts more with `ground`,
  // or black first with `preferDarker`, and throws where neither reaches `minContrast` (a ratio above about 4.58 can exceed both).
  /**
   * @param {Rgb} rgb
   * @param {Rgb} ground
   * @param {number} minContrast
   * @param {boolean} preferDarker
   */
  function shadeToContrast (rgb, ground, minContrast, preferDarker) {
    const reads = (hex) => contrastRatio(parseColor(hex), ground) >= minContrast
    if (contrastRatio(rgb, ground) >= minContrast) return toHex(rgb)
    const lab = toOklab(rgb)
    const lighterFirst = !preferDarker && contrastRatio([255, 255, 255], ground) >= contrastRatio([0, 0, 0], ground)
    for (const end of lighterFirst ? [1, 0] : [0, 1]) {
      const shade = (share) => atLightness(lab, lab[0] + (end - lab[0]) * share)
      if (!reads(shade(1))) continue
      let [short, enough] = [0, 1]
      for (let i = 0; i < SHADE_STEPS; i++) {
        const middle = (short + enough) / 2
        if (reads(shade(middle))) enough = middle
        else short = middle
      }
      return shade(enough)
    }
    throw new RangeError(`oklab: no shade of ${toHex(rgb)} reads on rgb(${ground.join(', ')})`)
  }
  /* eslint-enable no-unused-vars */
  // </lib:oklab>
  // <lib:press-claim>
  // Generated from lib/press-claim.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // A layer that takes the next press off the grid (a menu a press only closes, edit mode) holds this marker on `<html>` while it is open, and a dialog a press has just closed holds it for a double click's second press.
  // The value counts the holders, so two open layers do not clear each other's marker, and it lives on the page so every script's copy of this module shares it.
  // A listener that would act on that press stands down while the marker is present, whatever its value.
  const PRESS_CLAIM_ATTRIBUTE = 'data-sudokupad-scripts-press-claimed'

  const pressClaimCount = () => Number(document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE)) || 0

  const pressIsClaimed = () => document.documentElement.getAttribute(PRESS_CLAIM_ATTRIBUTE) !== null

  function claimPress () {
    document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(pressClaimCount() + 1))
    let held = true
    return () => {
      if (!held) return
      held = false
      const left = pressClaimCount() - 1
      if (left > 0) document.documentElement.setAttribute(PRESS_CLAIM_ATTRIBUTE, String(left))
      else document.documentElement.removeAttribute(PRESS_CLAIM_ATTRIBUTE)
    }
  }
  /* eslint-enable no-unused-vars */
  // </lib:press-claim>
  // <lib:press-end>
  // Generated from lib/press-end.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // The events that end a press. SudokuPad's pen tool takes its click from `mouseup` (seen live), and
  // a touch ends with `pointerup`, `touchend` and a compatibility `mouseup`, so a layer that drops them drops all four.
  const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'mouseup', 'touchend']
  const PRESS_END_EVENTS = ['pointerup', 'pointercancel']

  // Drops the `types` events on `target` for the press that is on now, so a layer that took the press leaves its release and click to nobody.
  // It ends once that press's `pointerup` or `pointercancel` has been handled, so a later click, one a key makes included, is left alone.
  // The next press ends it too, for a layer closed by the keyboard that no release follows.
  /**
   * @param {readonly string[]} types
   * @param {EventTarget} [target]
   */
  function dropUntilPressEnds (types, target = window) {
    const drop = (event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    const stop = () => {
      types.forEach((type) => target.removeEventListener(type, drop, true))
      PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, end, true))
      target.removeEventListener('pointerdown', stop, true)
    }
    // The click follows its release's `pointerup` in the same task.
    const end = () => setTimeout(stop, 0)
    // `end` goes first: a dropped `pointerup` stops the listeners after it.
    PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, end, true))
    target.addEventListener('pointerdown', stop, true)
    types.forEach((type) => target.addEventListener(type, drop, true))
  }
  /* eslint-enable no-unused-vars */
  // </lib:press-end>
  // <lib:color-block>
  // Generated from lib/color-block.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global escapeHtml */
  const SWATCH_PX = 34
  const SWATCH_GAP_PX = 4
  // The grid's three columns; the hold-to-edit pickers (lib/hold-to-edit.js) sit over the panel's buttons in the same three.
  const PICKER_COLUMNS = 3

  // A preset in force that is not among the pickable `presets` (Custom, a page the palette no longer has) is shown first, selected and disabled, so the pulldown says what is in force and
  // every preset stays pickable: picking the option already shown fires no `change`. `labels` names each id.
  /**
   * @param {string} preset
   * @param {readonly string[]} presets
   * @param {Record<string, string>} labels
   */
  function presetChoices (preset, presets, labels) {
    const option = (id, disabled) => ({ value: id, label: labels[id], selected: id === preset, disabled })
    return [...(presets.includes(preset) ? [] : [option(preset, true)]), ...presets.map((id) => option(id, false))]
  }

  /**
   * @param {string} color
   * @param {number} opacity
   */
  const fillWithOpacity = (color, opacity) => opacity < 1 ? `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)` : color

  // Free mode (no `picked`) makes each swatch a color input; palette mode makes each a button, `picked` the pressed one, and a null swatch an empty cell.
  // `options` are `{ value, label, selected, disabled }`; `beside` goes in the grid's row, after it.
  // A `fillOpacity` under 1 draws the palette swatches that strong over what is behind them; the border and the pressed ring stay whole.
  /** @param {{ prefix: string, label: string, options: { value: string, label: string, selected?: boolean, disabled?: boolean }[], swatches: ({ key: string | number, value: string, label: string } | null)[], picked?: string | number, beside?: string, fillOpacity?: number }} block */
  function renderColorBlock ({ prefix, label, options, swatches, picked, beside = '', fillOpacity = 1 }) {
    const palette = picked !== undefined
    const option = ({ value, label, selected, disabled }) =>
      `<option value="${escapeHtml(value)}"${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}>${escapeHtml(label)}</option>`
    const named = (swatch) => `aria-label="${escapeHtml(swatch.label)}" title="${escapeHtml(swatch.label)}"`
    const swatch = (s) => {
      const head = `class="${prefix}swatch" data-role="swatch"`
      if (!s) return `<span ${head} data-empty="slot"></span>`
      if (!palette) return `<input type="color" ${head} data-key="${escapeHtml(s.key)}" value="${escapeHtml(s.value)}" ${named(s)}>`
      return `<button type="button" ${head} data-key="${escapeHtml(s.key)}" aria-pressed="${s.key === picked}" ${named(s)} style="background:${fillWithOpacity(escapeHtml(s.value), fillOpacity)}"></button>`
    }
    return `<div class="${prefix}color-block">` +
      `<select class="${prefix}color-choice" data-role="color-choice" aria-label="${escapeHtml(label)}">${options.map(option).join('')}</select>` +
      `<div class="${prefix}color-row"><div class="${prefix}swatches">${swatches.map(swatch).join('')}</div>${beside}</div></div>`
  }

  // `scope` is the dialog's own element (`#id`), so SudokuPad's rules for its dialogs' selects and buttons are outranked without !important.
  /**
   * @param {string} prefix
   * @param {string} scope
   */
  function colorBlockCss (prefix, scope) {
    const at = (selector) => `${scope} .${prefix}${selector}`
    return [
      `${at('color-block')} { display: grid; justify-items: start; gap: 6px; margin: 6px 0; }`,
      // As wide as the block, whatever its longest option: a select is otherwise as wide as that, and would widen the dialog's column.
      `${at('color-choice')} { width: 0; min-width: 100%; }`,
      `${at('color-row')} { display: flex; align-items: flex-start; gap: 12px; }`,
      `${at('swatches')} { display: grid; grid-template-columns: repeat(${PICKER_COLUMNS}, ${SWATCH_PX}px); gap: ${SWATCH_GAP_PX}px; }`,
      // With nothing beside it the grid takes the block's width, so its edges line up with the pulldown's; a block with `beside` content keeps SWATCH_PX swatches, which that content's rows line up with.
      `${at('color-row')}:has(> .${prefix}swatches:only-child) { width: 0; min-width: 100%; }`,
      `${at('swatches')}:only-child { width: 100%; grid-template-columns: repeat(${PICKER_COLUMNS}, minmax(${SWATCH_PX}px, 1fr)); }`,
      `${at('swatches')}:only-child .${prefix}swatch { width: auto; height: auto; aspect-ratio: 1; }`,
      `${at('swatch')} { box-sizing: border-box; display: block; width: ${SWATCH_PX}px; height: ${SWATCH_PX}px; margin: 0; padding: 0; border: 1px solid rgb(0 0 0 / .25); border-radius: 6px; background: none; cursor: pointer; -webkit-appearance: none; appearance: none; }`,
      `${at('swatch')}[data-empty] { border: none; cursor: default; }`,
      `${at('swatch')}[aria-pressed="true"] { border: 2px solid #fff; outline: 3px solid #000; }`,
      `${at('swatch')}::-webkit-color-swatch-wrapper { padding: 0; }`,
      `${at('swatch')}::-webkit-color-swatch { border: none; border-radius: 5px; }`,
      `${at('swatch')}::-moz-color-swatch { border: none; border-radius: 5px; }`
    ].join('\n')
  }
  /* eslint-enable no-unused-vars */
  // </lib:color-block>
  // <lib:hold-to-edit>
  // Generated from lib/hold-to-edit.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global PEN_COLOR_NUMBERS, PICKER_COLUMNS, escapeHtml, PRIMARY_BUTTON, claimPress, dropUntilPressEnds */ // eslint-disable-line no-redeclare
  // SudokuPad's color tool holds its cell color buttons for the same 1000 ms (HoldToEditDelayMs).
  const HOLD_TO_EDIT_MS = 1000
  const HOLD_TO_EDIT_SLOP_PX = 10
  // The pickers over the panel's buttons, in the size SudokuPad's color tool uses for the same job.
  const PICKER_INPUT_REM = 2.4
  // The pickers are rare enough to fade in; ending edit mode takes them away at once, with no fade out.
  const PICKER_ENTRY_SCALE = 0.95
  const PICKER_ENTRY_MS = 150

  // A picker is out of the flow, so it takes no cell from the buttons the panel places itself.
  /**
   * @param {string} prefix
   * @param {string} tool
   */
  function pickerCss (prefix, tool) {
    const panel = `.tool-${tool} .controls-input`
    const picker = (n) => `${panel} .${prefix}picker[data-key="${n}"]`
    const rows = PEN_COLOR_NUMBERS.length / PICKER_COLUMNS
    return [
      `.${prefix}editing .controls-input button[data-key]::after { opacity: 0; }`,
      // The button held to open edit mode is still pressed, and the panel's press shrink (lib/panel.js) would leave it a different size from the rest.
      `.tool-${tool}.${prefix}editing .controls-input button[data-key]:active { transform: none; transition: none; }`,
      `.${prefix}editing .${prefix}picker { position: absolute; inset: 0; z-index: 10; animation: ${prefix}picker-in ${PICKER_ENTRY_MS}ms ease-out; }`,
      `@keyframes ${prefix}picker-in { from { opacity: 0; transform: scale(${PICKER_ENTRY_SCALE}); } }`,
      `@media (prefers-reduced-motion: reduce) { .${prefix}editing .${prefix}picker { animation: none; } }`,
      `.${prefix}editing .${prefix}picker input { position: absolute; inset: 0; margin: auto; width: ${PICKER_INPUT_REM}rem; height: ${PICKER_INPUT_REM}rem; padding: 0; pointer-events: all; }`,
      ...PEN_COLOR_NUMBERS.map((n) => `${picker(n)} { grid-row: ${Math.ceil(n / PICKER_COLUMNS)} / span 1; grid-column: ${(n - 1) % PICKER_COLUMNS + 1} / span 1; }`),
      // SudokuPad's Keypad Flipped swaps the first and third rows of buttons, so each picker follows its button.
      ...(/** @type {[number[], number][]} */ ([[[1, 2, 3], rows], [[7, 8, 9], 1]])).flatMap(([keys, row]) => keys.map((n) => `.setting-flipkeypad ${picker(n)} { grid-row: ${row} / span 1; }`))
    ].join('\n')
  }

  /**
   * @param {string} prefix
   * @param {(pen: string) => string} colorOf
   */
  function refreshPickers (prefix, colorOf) {
    /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll(`.${prefix}picker input`)).forEach((input) => { input.value = colorOf(input.dataset.key) })
  }

  /** @param {{ prefix: string, tool: string, label: string, colorOf: (pen: string) => string, save: (pen: string, value: string) => void, guard?: (toggle: () => void) => void }} options */
  function installHoldToEdit ({ prefix, tool, label, colorOf, save, guard = (toggle) => toggle() }) {
    const toolClass = `tool-${tool}`
    const editing = `${prefix}editing`
    const pickerClass = `${prefix}picker`
    // A right-click hold ends over a picker in edit mode, and Windows opens the context menu on release, so it is suppressed over the pickers as well as the buttons.
    const targets = `.${toolClass} .controls-input button[data-key], .${toolClass} .${pickerClass} input`
    // SudokuPad keeps one panel element and swaps its `tool-<name>` class for the next tool's, so a class watcher ends edit mode when the panel stops being this tool's.
    let leaveWatch = null
    let editPanel = null
    let releasePress = null

    function exit () {
      releasePress?.()
      releasePress = null
      if (leaveWatch) leaveWatch.disconnect()
      leaveWatch = null
      editPanel.classList.remove(editing)
      editPanel.querySelectorAll(`.${pickerClass}`).forEach((el) => el.remove())
      editPanel = null
    }

    const endEditMode = () => { if (editPanel) exit() }

    function enter (panel) {
      // Every button is found before anything changes, so a missing one leaves no half edit mode.
      const buttons = PEN_COLOR_NUMBERS.map((n) => {
        const button = panel.querySelector(`.controls-input button[data-key="${n}"]`)
        if (!button) throw new Error(`${prefix}hold-to-edit: the ${tool} tool has no button for color ${n}`)
        return button
      })
      panel.classList.add(editing)
      editPanel = panel
      releasePress = claimPress()
      buttons.forEach((button, i) => {
        const n = PEN_COLOR_NUMBERS[i]
        button.insertAdjacentHTML('beforebegin', `<div class="${pickerClass}" data-key="${n}"><input type="color" data-key="${n}" value="${escapeHtml(colorOf(String(n)))}" aria-label="${escapeHtml(label)} ${n}"></div>`)
      })
      leaveWatch = new window.MutationObserver(() => {
        if (!panel.classList.contains(toolClass)) exit()
      })
      leaveWatch.observe(panel, { attributes: true, attributeFilter: ['class'] })
    }

    let timer
    let holdDone = false
    let pressAt = null
    const cancel = () => { clearTimeout(timer); timer = undefined; pressAt = null }
    // Pointer events carry a mouse button of either kind.
    document.addEventListener('pointerdown', (event) => {
      cancel()
      holdDone = false
      if (editPanel && !editPanel.contains(event.target)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        // The press only ends edit mode, so the click it ends with is dropped as well.
        if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(['click'], document)
        endEditMode()
        return
      }
      const target = /** @type {Element} */ (event.target).closest(targets)
      if (!target) return
      const panel = target.closest(`.${toolClass}`)
      pressAt = { x: event.clientX, y: event.clientY }
      timer = setTimeout(() => {
        timer = undefined
        holdDone = true
        if (!panel.classList.contains(toolClass)) return
        guard(() => panel.classList.contains(editing) ? exit() : enter(panel))
      }, HOLD_TO_EDIT_MS)
    }, true)
    window.addEventListener('pointermove', (event) => {
      if (pressAt && Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > HOLD_TO_EDIT_SLOP_PX) cancel()
    }, true)
    window.addEventListener('pointerup', cancel, true)
    window.addEventListener('pointercancel', cancel, true)
    // The browser's menu would open over the picker during a right-click hold: when the press is still going (Linux opens it on press),
    // or after the hold has run its course (Windows opens it on release, over the picker that appeared under the pointer).
    // A quick right-click on a button, released before the delay, keeps its menu on Windows.
    document.addEventListener('contextmenu', (event) => {
      if ((timer !== undefined || holdDone) && /** @type {Element} */ (event.target).closest(targets)) event.preventDefault()
    }, true)
    window.addEventListener('keydown', (event) => guard(() => {
      if (!editPanel || (event.code !== 'Escape' && event.key !== 'Escape')) return
      // The Escape that ends edit mode does only that: Text Anywhere would otherwise clear the selected notes with it.
      event.preventDefault()
      event.stopImmediatePropagation()
      endEditMode()
    }), true)
    window.addEventListener('blur', () => guard(endEditMode))
    document.addEventListener('input', (event) => {
      const input = /** @type {HTMLInputElement} */ (event.target)
      if (input.matches(`.${pickerClass} input`)) save(input.dataset.key, input.value)
    })
    return { endEditMode }
  }
  /* eslint-enable no-unused-vars */
  // </lib:hold-to-edit>
  // <lib:color-set>
  // Generated from lib/color-set.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global parseColor, toHex, savedHex, isPlainObject, SUDOKUPAD_PEN_COLORS, PEN_COLOR_NUMBERS, paletteColors, copiedTable */ // eslint-disable-line no-redeclare
  // A color set is `{ colors, preset, missing, fromPreset }`: the nine #rrggbb colors, the preset they came from, the pens a page preset left with SudokuPad's own,
  // and the preset the dialog's note names them for. A hand edit keeps `fromPreset`, and `missing` less the edited pen, so the note still names the page. Every change makes a whole new record.
  // `presets` is the list of preset ids a script saves beside its colors; any other is Custom.
  const CUSTOM = 'custom'

  // A color picker takes only #rrggbb, so every color is kept as one. A transparent color has none to keep.
  /** @param {unknown} text */
  const hexColor = (text) => {
    const rgb = parseColor(text)
    return rgb ? toHex(rgb) : undefined
  }

  // null when no key 1 to 9 holds a #rrggbb color: nothing is saved, so the install save (Text Anywhere's first use's save) is still owed and may replace
  // what is there. A bad entry beside a usable one shows SudokuPad's own color.
  /**
   * @param {any} data
   * @param {readonly string[]} presets
   * @returns {ColorSet | null}
   */
  function savedColorSet (data, presets) {
    if (!isPlainObject(data) || !PEN_COLOR_NUMBERS.some((n) => savedHex(data[n]))) return null
    const colors = Object.fromEntries(PEN_COLOR_NUMBERS.map((n) => [n, savedHex(data[n]) ?? SUDOKUPAD_PEN_COLORS[n]]))
    return { colors, preset: presets.includes(data.preset) ? data.preset : CUSTOM, missing: [], fromPreset: null }
  }

  // The colors stay under keys 1 to 9, where older versions read them, with the preset's id beside them.
  /** @param {Pick<ColorSet, 'colors' | 'preset'>} set */
  const storedColorSet = ({ colors, preset }) => preset === CUSTOM ? { ...colors } : { ...colors, preset }

  // The set is what gets saved, so an invalid pen or value throws rather than saving a wrong entry.
  /**
   * @param {ColorSet} set
   * @param {string | number} pen
   * @param {string} value
   * @returns {ColorSet}
   */
  function editedColorSet (set, pen, value) {
    if (!PEN_COLOR_NUMBERS.map(String).includes(String(pen))) throw new RangeError(`color-set: ${pen} is not a color number`)
    const hex = hexColor(value)
    if (!hex) throw new RangeError(`color-set: ${value} is not a color`)
    return { colors: { ...set.colors, [pen]: hex }, preset: CUSTOM, missing: set.missing.filter((n) => String(n) !== String(pen)), fromPreset: set.fromPreset }
  }

  // A pasted table passes when it holds a usable color and every color it holds is one: the saved reader would show SudokuPad's own for a bad entry.
  /**
   * @param {any} data
   * @param {readonly string[]} presets
   */
  function pastedColorSet (data, presets) {
    const set = savedColorSet(data, presets)
    return set && PEN_COLOR_NUMBERS.every((n) => !(n in data) || savedHex(data[n])) ? storedColorSet(set) : undefined
  }

  /**
   * @param {any} data
   * @param {readonly string[]} presets
   */
  function copiedColorSet (data, presets) {
    const set = savedColorSet(data, presets)
    return set ? storedColorSet(set) : undefined
  }

  /**
   * @param {string} preset
   * @param {unknown[][]} pages
   * @param {(key: any) => string} readCell
   * @returns {ColorSet}
   */
  function presetColorSet (preset, pages, readCell) {
    const { colors, missing } = paletteColors(preset, pages, readCell)
    return { colors: { ...colors }, preset, missing, fromPreset: preset }
  }

  // Copy's text: every row of the settings table at the value in force, defaults included, so a paste can put one back to its default; the colors only once they are saved.
  /**
   * @param {SettingsRow[]} rows
   * @param {Store} store
   * @param {string} colorsKey
   * @param {readonly string[]} presets
   */
  function copiedSettingsWithColors (rows, store, colorsKey, presets) {
    const copied = copiedTable(rows, store)
    const colors = copiedColorSet(store.getData(colorsKey), presets)
    if (colors) copied[colorsKey] = colors
    return JSON.stringify(copied)
  }

  // `:root:root` outranks a plain `:root` rule whichever stylesheet loads last.
  /**
   * @param {PenColors} colors
   * @param {(pen: number) => string} varOf
   */
  const colorSetCss = (colors, varOf) => [':root:root {', ...PEN_COLOR_NUMBERS.map((n) => `  ${varOf(n)}: ${colors[n]};`), '}'].join('\n')
  /* eslint-enable no-unused-vars */
  // </lib:color-set>

  const PRESET_LABELS = {
    [CUSTOM]: 'Custom',
    [PEN_PRESET]: 'Pen colors',
    ...PALETTE_PRESET_LABELS
  }

  const NOTE_PRESETS = [PEN_PRESET, ...PAGE_PRESETS, SUDOKUPAD_PRESET]

  /** @param {(pen: number) => string} readPenColor */
  const copiedPenColors = (readPenColor) => Object.fromEntries(COLOR_NUMBERS.map((n) => [n, hexColor(readPenColor(n)) ?? SUDOKUPAD_PEN_COLORS[n]]))

  // The dialog names a set's missing pens until the page reloads: a saved set has none.
  /** @param {(pen: number) => string} readPen */
  const penColorSet = (readPen) => ({ colors: copiedPenColors(readPen), preset: PEN_PRESET, missing: [], fromPreset: null })
  // null when nothing usable is saved, which means the first use's save is still owed.
  /** @param {any} saved */
  const readNoteColorSet = (saved) => savedColorSet(saved, NOTE_PRESETS)

  // A palette of a shape the script does not know is the dialog's own note, and does not turn the presets off.
  /** @param {boolean} presetsOff */
  const dialogPalette = (presetsOff) => presetsOff ? { pages: [], note: '' } : readPalettePages(SCRIPT_ID)
  /** @param {number} pageCount */
  const presetOptions = (pageCount) => [PEN_PRESET, ...paletteOptions(pageCount)]

  /**
   * @param {string} preset
   * @param {unknown[][]} pages
   * @param {(key: any) => string} readCell
   * @param {(pen: number) => string} readPen
   */
  const noteColorSet = (preset, pages, readCell, readPen) => preset === PEN_PRESET ? { ...penColorSet(readPen), fromPreset: PEN_PRESET } : presetColorSet(preset, pages, readCell)

  // The same nine colors whatever the pen colors are. With no palette page to darken, the pen colors, which Text Anywhere shows with none saved; Pen Tool
  // Extras' Restore defaults gives SudokuPad's own there instead, since its set is the pen colors themselves.
  /**
   * @param {unknown[][]} pages
   * @param {(key: any) => string} readCell
   * @param {(pen: number) => string} readPen
   */
  const startColorSet = (pages, readCell, readPen) => noteColorSet(pages.length ? START_PRESET : PEN_PRESET, pages, readCell, readPen)

  // Each look setting is one row: its stored `key`, `read` (the one reader, saved or pasted; undefined refuses the value, and the row's fallback stands for a saved one).
  // A reader that never refuses reads a bad paste as a value on purpose.
  // `redraws` marks the looks whose change draws the notes again; `shows` the slider boxes, which change which slider rows the panel has; the others are the sliders' values.
  // An invalid pasted outline reads as Thick, box color as Page and frame as off, so none is counted as skipped; a font is read the same way.
  const lookRowOf = (name, key, read, extra) => ({ name, key, read, fallback: read(undefined), ...extra })
  const LOOKS = [
    lookRowOf('width', WIDTH_KEY, (data) => savedSliderValue(WIDTH_RANGE, data), { fallback: DEFAULT_WIDTH }),
    lookRowOf('opacity', OPACITY_KEY, (data) => savedSliderValue(OPACITY_RANGE, data), { fallback: DEFAULT_OPACITY }),
    lookRowOf('sizeShown', SIZE_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
    lookRowOf('opacityShown', OPACITY_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
    lookRowOf('outline', OUTLINE_KEY, readOutline, { redraws: true }),
    lookRowOf('boxColor', BOX_KEY, readBoxColor, { redraws: true }),
    lookRowOf('frame', FRAME_KEY, readFrame, { redraws: true }),
    lookRowOf('noteFont', FONT_KEY, readFont, { redraws: true })
  ]
  const lookRow = (name) => LOOKS.find((row) => row.name === name)
  // A look at its fallback removes its key, except while its pre-0.45 twin holds a value: copyOldKeys would copy that back at the next start, so the fallback is saved instead.
  /**
   * @param {Store} store
   * @param {SettingsRow} row
   * @param {unknown} value
   */
  function saveLook (store, row, value) {
    if (sameValue(value, row.fallback) && store.getData(oldKey(row.key)) !== null) store.setData(row.key, value)
    else saveRow(store, row, value)
  }
  /**
   * @param {Store} store
   * @param {SettingsRow[]} [looks]
   */
  const readLooks = (store, looks = LOOKS) => readTable(looks, store)
  const dialogDefaults = () => tableDefaults(LOOKS)

  // Copy and Paste leave out the notes, the color picked and the background button.
  const READERS = { [COLORS_KEY]: (data) => pastedColorSet(data, NOTE_PRESETS), ...pasteReaders(LOOKS) }

  /**
   * @param {Store} store
   * @param {SettingsRow[]} [looks]
   */
  const copiedSettings = (store, looks = LOOKS) => copiedSettingsWithColors(looks, store, COLORS_KEY, NOTE_PRESETS)

  /**
   * @param {number[]} point
   * @param {string} text
   * @param {number} color
   * @param {number} size
   * @param {boolean} [background]
   * @param {number} [opacity]
   */
  const textNote = ([x, y], text, color, size, background, opacity = DEFAULT_OPACITY) => ({ kind: TEXT_KIND, color, size, opacity, ...(background ? { bg: true } : {}), text, at: [roundToTenth(x), roundToTenth(y)] })

  // A saved note is checked against the stored format only, not the panel's slider ranges, so a later change to a slider cannot make a note saved before it unreadable.
  const isStoredOpacity = (value) => value === undefined || (isNumber(value) && value > 0 && value <= 100)
  const isStoredSize = (value) => Number.isInteger(value) && value > 0
  const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(isNumber)
  const isBox = (box) => isPoint(box) && box.every((side) => side > 0)
  const isText = (note) => isPlainObject(note) && note.kind === TEXT_KIND && savedColorNumber(note.color) !== undefined && isStoredOpacity(note.opacity) &&
    (note.bg === undefined || note.bg === true) && (note.box === undefined || isBox(note.box)) && isStoredSize(note.size) && typeof note.text === 'string' && note.text.length > 0 &&
    (isPoint(note.at) ? note.fixed === undefined : note.at === undefined && isPoint(note.fixed))
  const isOldEntry = (entry) => isPlainObject(entry) && OLD_KINDS.includes(entry.kind)

  // A puzzle with nothing saved has no notes; saved data that is not a list throws rather than read as none. The list is read note by note:
  // an entry that is not a note, an earlier version's stroke or shape included, is kept, never drawn, and saved back as it is, so `notes` holds notes only.
  /** @param {any} saved */
  function readNotes (saved) {
    if (saved === null || saved === undefined) return { notes: [], kept: [] }
    if (!Array.isArray(saved)) throw new Error(`the saved notes are not a list: ${JSON.stringify(saved).slice(0, 200)}`)
    const read = { notes: [], kept: [] }
    for (const entry of saved) (isText(entry) ? read.notes : read.kept).push(entry)
    return read
  }

  // `unreadable` is the reason when the whole saved value could not be read, and is then copied aside by `loadEnveloped`.
  /**
   * @param {Store} store
   * @param {string} key
   */
  function loadNotes (store, key) {
    const { value, unreadable } = loadEnveloped(store, { key: notesKey(key), read: readNotes })
    return { ...(value ?? { notes: [], kept: [] }), unreadable }
  }

  const notesKey = (key) => NOTES_PREFIX + key
  const restartedKey = (key) => RESTARTED_PREFIX + key
  const changesKey = (key) => CHANGES_PREFIX + key

  function forgetPuzzle (store, key) {
    store.removeData(notesKey(key))
    store.removeData(restartedKey(key))
    store.removeData(changesKey(key))
  }

  const NOTES_INDEX = { prefix: NOTES_PREFIX, indexKey: INDEX_KEY, forget: forgetPuzzle }

  // A puzzle is in the index while it has notes, saved or kept by its Restart.
  /**
   * @param {Store} store
   * @param {string} key
   * @param {TextNote[]} notes
   * @param {any[]} [kept]
   */
  function saveNotesTo (store, key, notes, kept = []) {
    const entries = notes.concat(kept)
    if (entries.length > 0) {
      saveIndexed(store, NOTES_INDEX, key, entries)
      return
    }
    store.removeData(notesKey(key))
    if (store.getData(restartedKey(key)) == null && store.getData(changesKey(key)) == null) store.setData(INDEX_KEY, readKeptIndex(store, NOTES_INDEX).filter((k) => k !== key))
  }

  /**
   * @param {Store} store
   * @param {string} key
   * @param {TextNote[]} notes
   */
  function keepRestartedTo (store, key, notes) {
    if (notes.length > 0) writeAt(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key, restartedKey(key), notes, (k, v) => store.setData(k, v))
    else store.removeData(restartedKey(key))
  }

  // A puzzle's changes join the index with its notes: a record of none is no record.
  /**
   * @param {Store} store
   * @param {string} key
   * @param {{ start: any[], changes: UndoChange[] }} record
   */
  function saveChangesTo (store, key, record) {
    if (record.changes.length === 0) {
      store.removeData(changesKey(key))
      return
    }
    writeAt(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key, changesKey(key), record, (k, v) => saveEnveloped(store, k, v))
  }

  const UNSAVABLE_MESSAGE = 'This puzzle\'s saved notes cannot be read, so Text Anywhere leaves them as they are and does not save notes on this puzzle. Clear all or Restart replaces them.'

  // One puzzle's notes in the saved data. `store` is the script's guarded store (`guard.storeFor`), so a read or write that throws follows the guard's one
  // failure policy; a throw that still reaches here is told through `report(message, id)` and never skips the next step. Saved notes the script cannot read
  // are the browser's and not SudokuPad's, so they are left as they are and never turn the saved data off.
  /** @param {{ store: Store, report: (message: string, id?: string) => void }} deps */
  function noteSession ({ store, report }) {
    // The puzzle the notes were loaded for, so a save lands there even when the page's puzzle has changed since; null before the first load.
    let key = null
    let kept = []
    // False while this puzzle's saved notes cannot be read: no save writes over them but an explicit wipe's.
    let savable = true

    // Once a puzzle, so a second puzzle with an unreadable note is told too.
    const reportKept = () => {
      const unread = kept.filter((entry) => !isOldEntry(entry)).length
      if (unread > 0) report(`${unread} of this puzzle's saved notes could not be read, so Text Anywhere does not show them and keeps them as they are.`, `kept ${key}`)
    }

    // SudokuPad keeps what its Undo brings back after a Restart in memory only, so a load ends it for the notes too.
    function dropRestarted () {
      if (key === null) return
      try {
        store.removeData(restartedKey(key))
      } catch (err) {
        report(`Text Anywhere could not drop the notes Restart cleared: ${err.message}`)
      }
    }

    // Opening a puzzle with notes makes it the newest in the index, as saving does, and writes no notes. An index not yet saved is left for
    // `copyOldKeys`, which saves it once every old puzzle is copied.
    function touchOpened (loaded) {
      if (loaded.notes.length + loaded.kept.length === 0) return
      try {
        if (store.getData(INDEX_KEY) !== null) moveIndexed(store, NOTES_INDEX, readKeptIndex(store, NOTES_INDEX), key)
      } catch (err) {
        report(`Text Anywhere could not keep this puzzle's notes among the ${KEPT_PUZZLES} kept: ${err.message}`)
      }
    }

    return {
      load (puzzle) {
        key = puzzle
        dropRestarted()
        const loaded = loadNotes(store, key)
        kept = loaded.kept
        savable = loaded.unreadable === undefined
        if (!savable) report(UNSAVABLE_MESSAGE, `unsavable ${key}`)
        reportKept()
        touchOpened(loaded)
        return loaded.notes
      },
      save (notes) {
        if (key === null) return
        reportKept()
        if (!savable) {
          report(UNSAVABLE_MESSAGE, `unsavable ${key}`)
          return
        }
        try {
          saveNotesTo(store, key, notes, kept)
        } catch (err) {
          report(`Text Anywhere could not save this puzzle's notes: ${err.message}`)
        }
      },
      // The starting set and changes saved for this puzzle, or null; a record that cannot be read is set aside by `loadEnveloped` and reads as none.
      loadChanges () {
        if (key === null) return null
        try {
          return loadEnveloped(store, { key: changesKey(key), read: readChanges }).value ?? null
        } catch (err) {
          report(`Text Anywhere cannot read this puzzle's note history, so Undo does not bring back its note changes: ${err.message}`)
          return null
        }
      },
      saveChanges (record) {
        if (key === null) return
        try {
          saveChangesTo(store, key, record)
        } catch (err) {
          report(`Text Anywhere could not save this puzzle's note history: ${err.message}`)
        }
      },
      // An explicit wipe (Clear all, Restart) may write over saved notes that could not be read.
      replaceUnreadable () { savable = true },
      keepForRestart (notes) {
        if (key === null) return
        try {
          keepRestartedTo(store, key, notes)
        } catch (err) {
          report(`Text Anywhere could not keep this puzzle's notes for Undo: ${err.message}`)
        }
      },
      restoreAfterRestart () {
        if (key === null) return []
        try {
          return readNotes(store.getData(restartedKey(key))).notes
        } catch (err) {
          report(`Text Anywhere cannot read the notes Restart cleared, so Undo does not bring them back: ${err.message}`)
          return []
        }
      },
      dropRestarted
    }
  }

  const oldKey = (key) => {
    if (key === NOTICE_KEY) return OLD_NOTICE_KEY
    if (key.startsWith(NOTES_PREFIX)) return OLD_NOTES_PREFIX + key.slice(NOTES_PREFIX.length)
    return OLD_KEY_PREFIX + key.slice(KEY_PREFIX.length)
  }

  // A value is copied as it was saved, unreadable or not, so its new key's reader applies lib/store.js's rule to it; a key already saved is never written.
  // False when the old value is still not saved under its new key: the store drops a write the browser refuses (a full localStorage).
  function copyOldKey (store, key) {
    if (store.getData(key) !== null) return true
    const saved = store.getData(oldKey(key))
    if (saved === null) return true
    store.setData(key, saved)
    return store.getData(key) !== null
  }

  // The puzzles' notes are copied only while the new index is unsaved, and the index last, once every puzzle's copy is saved: a puzzle cleared
  // since the copy is not brought back from its old notes, and a copy the browser refused is tried again at the next start. An old index that
  // cannot be read lists no puzzles: their notes stay under the old keys only.
  /** @param {Store} store */
  function copyOldKeys (store) {
    for (const key of [COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, NOTICE_KEY, ...tableKeys(LOOKS)]) copyOldKey(store, key)
    if (store.getData(INDEX_KEY) !== null) return
    let puzzles = []
    try {
      puzzles = readIndex(store.getData(oldKey(INDEX_KEY)))
    } catch (error) {
      console.warn(`text-anywhere: ${error.message}; the notes it lists stay under ${OLD_KEY_PREFIX} keys only`)
    }
    const copied = puzzles.flatMap((puzzle) => [notesKey(puzzle), restartedKey(puzzle)]).map((key) => copyOldKey(store, key))
    if (copied.every(Boolean)) copyOldKey(store, INDEX_KEY)
  }

  // Whether this install has saved any note, color choice or look, so one with no saved colors has been showing the pen colors. The index counts only with a
  // puzzle in it (or unreadable): SudokuPad's Restart saves an empty one on an install that has never had a note.
  /** @param {Pick<Store, 'getData'>} store */
  function hasSavedData (store) {
    const saved = (key) => [key, oldKey(key)].map((name) => store.getData(name)).filter((value) => value !== null)
    if ([COLOR_KEY, BACKGROUND_KEY, COLORS_KEY, ...tableKeys(LOOKS)].some((key) => saved(key).length > 0)) return true
    return saved(INDEX_KEY).some((value) => {
      try {
        return readIndex(value).length > 0
      } catch {
        return true
      }
    })
  }

  const newKey = (key) => key.startsWith(OLD_KEY_PREFIX) ? KEY_PREFIX + key.slice(OLD_KEY_PREFIX.length) : key
  // Settings copied before 0.45.0 name the old keys; a new key beside its old twin wins.
  /** @param {Record<string, any>} data */
  const withNewKeys = (data) => Object.fromEntries(Object.entries(data)
    .filter(([key]) => newKey(key) === key || !Object.hasOwn(data, newKey(key)))
    .map(([key, value]) => [newKey(key), value]))

  // SudokuPad gives the tools the keys Z X C V B N M by their place in getToolNames(). Leaving Text Anywhere out of the
  // list while a keydown is dispatched gives it no key, and keeps every other tool's key where it is without it.
  /**
   * @param {string[]} names
   * @param {any} event
   */
  const toolNamesFor = (names, event) => event && event.type === 'keydown' && event.eventPhase !== 0
    ? names.filter((name) => name !== TOOL_NAME)
    : names

  // SudokuPad marks .controls-main with this class while its Letter tool is on, and the number pad and keys then type letters.
  const LETTER_MODE_CLASS = 'input-letter'
  const TEXT_KEY = 't'

  // T makes Text Anywhere current, except where T is typed. An open note needs no test: only Text Anywhere opens one.
  /**
   * @param {KeyboardEvent} event
   * @param {{ tool: string, letterMode: boolean, dialogOpen: boolean, inField: boolean }} state
   */
  const wantsTextTool = (event, { tool, letterMode, dialogOpen, inField }) =>
    typeof event.key === 'string' && event.key.toLowerCase() === TEXT_KEY && !hasChord(event) && !event.isComposing &&
    tool !== TOOL_NAME && !letterMode && !dialogOpen && !inField

  // <lib:settings-dialog>
  // Generated from lib/settings-dialog.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // A script that copies in panel as well has a second `global` naming SUDOKUPAD_PURPLE, which the linter calls a redeclaration.
  /* global readErrorLog, clearErrorLog, formatErrorLog, SUDOKUPAD_PURPLE, writeStyle, DIALOG_PURPLE, MIN_TARGET_PX, RELEASE_EVENTS, dropUntilPressEnds, claimPress */ // eslint-disable-line no-redeclare
  const SETTINGS_SECTION = { name: 'chinstrapsscripts', label: "ChinStrap's Scripts" }
  const FALLBACK_GROUP = 'experimental'
  const TITLE_MUTED = '#777'
  const CONTROL_HOVER = '#f3e5f5'
  const DIALOG_RULE = '#e3dff0'
  const DIALOG_BUTTON_FACE = '#f1eff5'
  const DIALOG_BUTTON_INK = '#333'
  const DIALOG_BUTTON_BORDER = '#cfc9db'
  const DIALOG_SAVE_BORDER = '#5a3489'
  const DIALOG_SAVE_HOVER = '#4f2d78'
  const DIALOG_TOOLS_HOVER = '#f0edf5'
  // 6.6:1 on the dialog's white, so an error reads apart from the muted gray of a plain message.
  const STATUS_ERROR_COLOR = '#b3261e'
  // SudokuPad pads each text part of a dialog 0 16px, which sets the content column's edges.
  const CONTENT_INSET = '16px'
  // SudokuPad's dialog is white, with Dark Page on as well. What scrolls under the stuck button row is covered with it.
  const DIALOG_FACE = '#fff'
  // How far above the dialog's lower edge the stuck row stays, so a button's focus ring is not cut off. No more than the gap under the row in a dialog that fits.
  const ROW_FOOT_PX = 6
  // More than the height of a row whose buttons wrap onto a second line, so a control the browser scrolls to for the focus comes to rest above the row.
  const ROW_CLEARANCE_PX = 120
  // Percent-encoded; its inner quotes are single, so the url("...") wrapper's double quotes hold it.
  const DROPDOWN_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='${encodeURIComponent(DIALOG_PURPLE)}'/%3E%3C/svg%3E")`
  const FIELD_BORDER = '#b9b0c9'
  const FIELD_FACE = `font-size: 1rem; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${FIELD_BORDER}; border-radius: 6px;`
  const CHECKBOX_PX = 18
  const CHECKBOX_GAP_PX = 8
  // A field under another starts where a checkbox's label does.
  const FIELD_INDENT_PX = CHECKBOX_PX + CHECKBOX_GAP_PX
  const FIELD_INDENT_COLOR = '#444'
  // An inset layer darkens whatever fill the control has.
  const PRESS_LAYER = 'box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / .1)'
  const STATUS_ATTRIBUTE = 'data-role="settings-status"'
  const STATUS_SELECTOR = `[${STATUS_ATTRIBUTE}]`
  const REFUSAL_ATTRIBUTE = 'data-role="refusal"'
  const refusalId = (fieldId) => `${fieldId}-refusal`

  /**
   * @param {Element} dialog
   * @param {string} message
   * @param {{ error?: boolean }} [options]
   */
  function setDialogStatus (dialog, message, { error = false } = {}) {
    const status = /** @type {HTMLElement} */ (dialog.querySelector(STATUS_SELECTOR))
    status.textContent = message
    if (error) status.dataset.tone = 'error'
    else delete status.dataset.tone
  }

  // The next edit takes an error down, so it never stands beside choices made after it; a plain message stays.
  // An edit is a field's `input` (not `change`, which a field fires as it loses focus to Save), a press on one of the script's own buttons in the body (a swatch, a digit key), or Restore defaults.
  // A click elsewhere in the body, and an extra button that edits no field (Reset puzzle size), leave it up.
  /** @param {Element} dialog */
  function clearDialogError (dialog) {
    if (/** @type {HTMLElement} */ (dialog.querySelector(STATUS_SELECTOR)).dataset.tone === 'error') setDialogStatus(dialog, '')
  }

  // A refused typed value is explained under its field, not up in the title row, so the explanation is by the thing it is about (#1513).
  // The script places the slot, since only it knows where "under its field" is in its layout.
  /**
   * @param {string} fieldId
   * @param {string} style
   */
  const refusalSlot = (fieldId, style) => `<div id="${refusalId(fieldId)}" ${REFUSAL_ATTRIBUTE} role="alert" style="${style}"></div>`

  // What a dialog's `changed` or `save` throws to refuse typed values.
  /** @param {{ fieldId: string, message: string }[]} refusals */
  const refusedValues = (refusals) => Object.assign(new Error(refusals.map(({ message }) => message).join('; ')), { refusals })

  /**
   * @param {Element} field
   * @param {Element} slot
   * @param {string} message
   */
  function markRefused (field, slot, message) {
    slot.textContent = message
    field.setAttribute('aria-invalid', 'true')
    field.setAttribute('aria-describedby', slot.id)
  }

  // For a script that sets a refused field itself (Restore defaults, a paste), which fires no `input`.
  /** @param {Element} field */
  function clearRefusal (field) {
    if (!field.hasAttribute('aria-invalid')) return
    field.ownerDocument.getElementById(refusalId(field.id)).textContent = ''
    field.removeAttribute('aria-invalid')
    field.removeAttribute('aria-describedby')
  }

  // Every key is written back even when one throws, and only the first throw goes on; the rest are dropped. The stored values are
  // held by reference, so a script's save must replace a value and never edit one in place.
  /**
   * @param {Store} store
   * @param {readonly string[]} keys
   * @param {() => () => void} [holdMirror]
   */
  function snapshotStore (store, keys, holdMirror = () => () => {}) {
    const before = keys.map((key) => [key, store.getData(key)])
    const putMirrorBack = holdMirror()
    return () => {
      const failures = []
      before.forEach(([key, value]) => {
        try {
          if (value == null) store.removeData(key)
          else store.setData(key, value)
        } catch (error) {
          failures.push(error)
        }
      })
      putMirrorBack()
      if (failures.length > 0) throw failures[0]
    }
  }

  /**
   * @param {any} error
   * @returns {string}
   */
  const errorText = (error) => error?.message ?? String(error)

  /**
   * @param {() => () => void} snapshot
   * @param {() => void} write
   */
  function writeOrRestore (snapshot, write) {
    const restore = snapshot()
    try {
      write()
    } catch (error) {
      try {
        restore()
      } catch (restoreError) {
        throw new Error(`${errorText(error)}; the earlier values could not be put back: ${errorText(restoreError)}`, { cause: error })
      }
      throw error
    }
  }

  // SudokuPad's own double click, `App.DoubleInputTimeout` and `App.DoubleInputDistance`. Written out, since reading them would make the dialog need them, and a drop that is a little off harms less than no dialog.
  const DOUBLE_PRESS_MS = 500
  const DOUBLE_PRESS_PX = 6

  // The first press of a double click takes the dialog away, so the second would land on the board, or on the dialog that opened in its place. It is dropped, its click included.
  // Scripts whose window listeners run before this one stand down for the claim, which ends once the pointer moves away: the next press is then no double click.
  // A panel's settings button and a menu row open the dialog on their click and close none, so nothing is dropped there: the second press lands on the new dialog's overlay and closes it, as it does on a
  // dialog of SudokuPad's own.
  /**
   * @param {PointerEvent} first
   * @param {PageWindow} win
   */
  function dropSecondPress (first, win) {
    const releaseClaim = claimPress()
    const near = (event) => Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY) < DOUBLE_PRESS_PX
    const stop = () => {
      clearTimeout(timer)
      releaseClaim()
      win.removeEventListener('pointermove', onMove, true)
      win.removeEventListener('pointerdown', onPress, true)
    }
    const onMove = (event) => { if (!near(event)) stop() }
    const onPress = (event) => {
      stop()
      if (!near(event)) return
      // A prevented `pointerdown` stops the press's `mousedown` and `mouseup`, but not its `click`.
      event.preventDefault()
      event.stopImmediatePropagation()
      dropUntilPressEnds([...RELEASE_EVENTS, 'click', 'dblclick'], win)
    }
    const timer = setTimeout(stop, DOUBLE_PRESS_MS)
    win.addEventListener('pointermove', onMove, true)
    win.addEventListener('pointerdown', onPress, true)
  }

  /**
   * @param {PointerEvent} press
   * @param {PageWindow} win
   */
  function dropReleaseAndSecondPress (press, win) {
    dropUntilPressEnds(RELEASE_EVENTS, win)
    dropSecondPress(press, win)
  }

  // SudokuPad runs a dialog button's handler on the press and removes the dialog at once, so the release lands on the grid and the pen tool takes it for a click on the cell under the button.
  // Its closeDialog also puts the board's `mousedown` listener back on the window while `press` is still on its way there. The board would take it for a press of its own and, with the
  // release dropped, for a long one, which selects every cell with the digit under the pointer. SudokuPad's own buttons stop their press the same way.
  // There is no `press` when a `?opensetting=` link runs a settings entry (`Timer.runOpensetting`): nothing is stopped or dropped then.
  /**
   * @param {DialogFramework} framework
   * @param {PointerEvent} [press]
   * @param {PageWindow} [win]
   */
  function closeDialogKeepingGrid (framework, press, win = window) {
    press?.stopPropagation()
    framework.closeDialog()
    if (press) dropReleaseAndSecondPress(press, win)
  }

  // SudokuPad also closes a dialog on a press on its overlay, which covers the page. The grid never saw that press, so the release would mark the cell of the pointer's last position on the grid, and a double click's second press would be the grid's own.
  // The listener sits on this dialog's own overlay, so it goes with the dialog and a press on any other dialog's overlay is left alone.
  // SudokuPad's `.dialog-overlay` class is the one hook: if SudokuPad renames it the catch quietly does nothing, and the live test (live/dialog-overlay-press.live.mjs) is what shows it.
  /**
   * @param {Element} dialog
   * @param {PageWindow} [win]
   */
  function keepOverlayPressOffGrid (dialog, win = window) {
    const overlay = dialog.closest?.('.dialog-overlay')
    if (overlay) overlay.addEventListener('pointerdown', (/** @type {PointerEvent} */ event) => { if (event.target === overlay) dropReleaseAndSecondPress(event, win) })
  }

  // The SudokuPad internals this module calls, for a script to spread into the needs of the feature its settings entry and dialog run under.
  // `Framework.getApp` is not among them, so a SudokuPad without it still gets the entry.
  /** @type {FeatureDeclaration['needs']} */
  const SETTINGS_DIALOG_NEEDS = { 'Framework.addSetting': 'function', 'Framework.showDialog': 'function', 'Framework.closeDialog': 'function' }

  // The group of SudokuPad's settings the entry goes in: the scripts' own section, which the first script to start adds.
  // SudokuPad finds a pressed group by its position on the page, and opening its settings appends groups it never draws (`hidden`, one with no name).
  // So the section goes before those, or its collapsed state is saved under one of their names.
  /** @param {DialogFramework} framework */
  function settingsGroup (framework) {
    const isSection = ({ name }) => name === SETTINGS_SECTION.name
    try {
      const groups = framework.settingGroups
      if (groups.some(isSection)) return SETTINGS_SECTION.name
      framework.addGroup({ ...SETTINGS_SECTION })
      const added = groups.findIndex(isSection)
      if (added === -1) return FALLBACK_GROUP
      const undrawn = groups.findIndex(({ name }) => name === undefined || name === 'hidden')
      if (undrawn !== -1 && undrawn < added) groups.splice(undrawn, 0, ...groups.splice(added, 1))
      return SETTINGS_SECTION.name
    } catch {
      // Not the feature's failure: the entry works from Experimental too, so nothing turns off or is logged.
      return FALLBACK_GROUP
    }
  }

  // SudokuPad's showDialog does nothing while its settings dialog is open, so that one closes first; `open` then runs after the close has settled.
  // The entry is added, and `open` runs, under `feature` (a guard feature), so a throw from either turns that feature off.
  /**
   * @param {DialogFramework} framework
   * @param {Feature} feature
   * @param {{ name: string, content: string, open: () => void }} entry
   */
  function addSettingsEntry (framework, feature, { name, content, open }) {
    feature.run(() => framework.addSetting({
      tag: 'button',
      name,
      group: settingsGroup(framework),
      content,
      handler: (press) => {
        closeDialogKeepingGrid(framework, press)
        setTimeout(() => feature.run(open), 0)
      }
    }))
  }

  const COPY_PASTE_PICTURES = {
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    paste: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 9h6M9 13h6M9 17h4"/>'
  }
  /**
   * @param {string} act
   * @param {string} label
   * @param {string} picture
   */
  const titleIconButton = (act, label, picture) =>
    `<button type="button" data-act="${act}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${picture}</svg></button>`

  // As each script's @author header says.
  const AUTHOR = 'ChinStrap'

  // The title rules travel with the row, so they are in the page exactly while the dialog is.
  /** @param {{ prefix: string, name: string, version: string }} title */
  function renderDialogTitle ({ prefix, name, version }) {
    return `<style>${dialogTitleCss(prefix)}</style>` +
      `<div class="${prefix}title-row"><span><b>${name}</b> <small class="${prefix}version">v${version} by ${AUTHOR}</small></span>` +
      `<span ${STATUS_ATTRIBUTE} role="status"></span>` +
      `<span class="${prefix}tools">${titleIconButton('copy-settings', 'Copy settings', COPY_PASTE_PICTURES.copy)}${titleIconButton('paste-settings', 'Paste settings', COPY_PASTE_PICTURES.paste)}</span></div>`
  }

  // SudokuPad styles a dialog's buttons by tag, so a button that is to look like bare text or a bare icon has each of these forced.
  const BARE_BUTTON = 'background: none !important; border: none !important; box-shadow: none !important; margin: 0 !important; width: auto !important; min-width: 0 !important; height: auto !important; cursor: pointer;'
  const ERROR_LOG_ATTRIBUTE = 'data-role="error-log"'
  const ERROR_LOG_SELECTOR = `[${ERROR_LOG_ATTRIBUTE}]`
  const HOMEPAGE_URL = 'https://chinstrap45.github.io/sudokupad-scripts/'

  /** @param {string} prefix */
  function bottomRowCss (prefix) {
    const row = `.${prefix}bottom-row`
    const look = `font-size: .8rem !important; font-weight: 400 !important; color: ${TITLE_MUTED} !important; text-decoration: underline;`
    return [
      // Its links' click areas are taller than their text; the margins take that height back out of the dialog's.
      `${row} { display: flex; align-items: baseline; gap: 12px; margin: -5px 0 -4px; }`,
      `${row} ${ERROR_LOG_SELECTOR} { display: flex; gap: 12px; }`,
      `${row} ${ERROR_LOG_SELECTOR}[hidden] { display: none; }`,
      `${row} a { ${look} line-height: ${MIN_TARGET_PX}px; }`,
      `${row} button { ${BARE_BUTTON} padding: 0 !important; line-height: ${MIN_TARGET_PX}px !important; ${look} }`,
      `${row} a:focus-visible, ${row} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 2px; }`
    ].join('\n')
  }

  // The error log links start hidden: `showErrorLogLinks` brings them out once the dialog is up.
  /** @param {string} prefix */
  function renderBottomRow (prefix) {
    return `<style>${bottomRowCss(prefix)}</style><div class="${prefix}bottom-row">` +
      `<a href="${HOMEPAGE_URL}" target="_blank" rel="noopener">All scripts and help</a>` +
      `<span ${ERROR_LOG_ATTRIBUTE} hidden><button type="button" data-act="copy-error-log">Copy error log</button><button type="button" data-act="clear-error-log">Clear error log</button></span></div>`
  }

  // A log that cannot be read counts as having entries, since clearing it is the way out.
  /**
   * @param {Element} dialog
   * @param {PageWindow} win
   */
  function showErrorLogLinks (dialog, win) {
    let empty = false
    try { empty = readErrorLog(win.localStorage).length === 0 } catch {}
    /** @type {HTMLElement} */ (dialog.querySelector(ERROR_LOG_SELECTOR)).hidden = empty
  }

  const NOT_A_COPY = 'that is not a copy of these settings. Copy them again in the other browser.'
  // The start of every saved key a script's Copy writes, or wrote in an older version, to the script's name.
  const COPY_OWNERS = {
    AdjustableGridLabels_: 'Adjustable Grid Labels',
    AutoRulesResizer_: 'Auto Rules Resizer',
    ColorByDigit_: 'Color by Digit',
    DarkPage_: 'Dark Page',
    PenColor_: 'Pen Tool Extras',
    EdgeMarks_: 'Pen Tool Extras',
    TextAnywhere_: 'Text Anywhere',
    DrawTool_: 'Text Anywhere',
    UiTweaks_: 'UI Tweaks'
  }
  /** @param {string} key */
  const keyStart = (key) => key.slice(0, key.indexOf('_') + 1)

  // A reader returns the value to save, or undefined to refuse it. `upgrade` rewrites the parsed object first, for text copied by an older version.
  // `from` names the other script a copy came from, when no pasted key starts as a key read does.
  /**
   * @param {string} text
   * @param {Record<string, Reader>} readers
   * @param {(data: any) => any} [upgrade]
   * @returns {{ values: Record<string, any>, skipped: number, from?: string }}
   */
  function pastedSettings (text, readers, upgrade = (data) => data) {
    let data
    try {
      data = JSON.parse(text)
    } catch (error) {
      throw new Error(NOT_A_COPY, { cause: error })
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(NOT_A_COPY)
    data = upgrade(data)
    const values = {}
    let skipped = 0
    for (const [key, read] of Object.entries(readers)) {
      if (!Object.hasOwn(data, key)) continue
      const value = read(data[key])
      if (value === undefined) skipped++
      else values[key] = value
    }
    const own = new Set(Object.keys(readers).map(keyStart))
    const starts = Object.keys(data).map(keyStart)
    if (starts.some((start) => own.has(start))) return { values, skipped }
    const other = starts.find((start) => Object.hasOwn(COPY_OWNERS, start))
    return other ? { values, skipped, from: COPY_OWNERS[other] } : { values, skipped }
  }

  /**
   * @param {number} applied
   * @param {number} skipped
   * @param {string} [from]
   */
  function pasteReport (applied, skipped, from) {
    if (from) return `Nothing to paste: that copy is from ${from}. Paste it there.`
    if (applied === 0 && skipped === 0) return 'Nothing to paste: the text holds none of this script\'s settings.'
    return `Pasted ${applied} setting${applied === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} that did not check out` : ''}.`
  }

  /**
   * @param {HTMLElement} root
   * @param {CopyPaste & { snapshot: () => () => void, feature: Feature }} acts
   * @param {PageWindow} win
   */
  function wireActs (root, { copied, readers, upgrade, apply, snapshot, feature }, win) {
    const say = (message, options) => setDialogStatus(root, message, options)
    const acts = {
      'copy-settings': {
        verb: 'copy',
        run: async () => {
          await win.navigator.clipboard.writeText(copied())
          say('Settings copied.')
        }
      },
      'paste-settings': {
        verb: 'paste',
        run: async () => {
          const { values, skipped, from } = pastedSettings(await win.navigator.clipboard.readText(), readers, upgrade)
          if (Object.keys(values).length > 0) feature.runInDialog(() => writeOrRestore(snapshot, () => apply(values)))
          say(pasteReport(Object.keys(values).length, skipped, from))
        }
      },
      'copy-error-log': {
        verb: 'copy the error log',
        run: async () => {
          const log = readErrorLog(win.localStorage)
          if (log.length === 0) {
            showErrorLogLinks(root, win)
            say(formatErrorLog(log))
            return
          }
          await win.navigator.clipboard.writeText(formatErrorLog(log))
          say('Error log copied.')
        }
      },
      'clear-error-log': {
        verb: 'clear the error log',
        run: async () => {
          clearErrorLog(win.localStorage)
          showErrorLogLinks(root, win)
          // The pressed link is gone, and the browser would drop its focus onto the page behind.
          root.focus({ preventScroll: true })
          say('Error log cleared.')
        }
      }
    }
    root.addEventListener('click', async (event) => {
      const act = /** @type {HTMLElement | null} */ (/** @type {Element} */ (event.target).closest('button[data-act]'))?.dataset.act
      if (!Object.hasOwn(acts, act)) return
      event.preventDefault()
      event.stopPropagation()
      try {
        await acts[act].run()
      } catch (error) {
        say(`Could not ${acts[act].verb}: ${errorText(error)}`, { error: true })
      }
    })
  }

  /** @param {string} prefix */
  function dialogTitleCss (prefix) {
    const tools = `.${prefix}tools`
    return [
      `.${prefix}version { opacity: .6; }`,
      `.${prefix}title-row { display: flex; align-items: center; gap: 12px; }`,
      `${tools} { display: flex; align-items: center; gap: 4px; }`,
      `.${prefix}off-note { margin: 6px 0; font-size: .85rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}off-note:empty { display: none; }`,
      // SudokuPad styles a dialog's buttons by tag, so each of these is forced.
      `${tools} button { ${BARE_BUTTON} padding: 4px !important; line-height: 0 !important; color: ${TITLE_MUTED} !important; border-radius: 6px !important; }`,
      `${tools} button:hover { background: ${DIALOG_TOOLS_HOVER} !important; }`,
      `${tools} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 0; }`,
      `${tools} svg { width: 20px; height: 20px; }`,
      `${tools} svg * { fill: none !important; }`,
      // A flex item with no intrinsic width: a long message wraps in the room the title leaves and never widens the dialog.
      `.${prefix}title-row ${STATUS_SELECTOR} { flex: 1 1 0; min-width: 0; contain: inline-size; text-align: right; font-size: .8rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}title-row ${STATUS_SELECTOR}[data-tone="error"] { color: ${STATUS_ERROR_COLOR}; font-weight: 600; }`
    ].join('\n')
  }

  // The fields of every script's dialog. A checkbox goes inside its label, which is its click area, and a `small` is the line that explains a label.
  // SudokuPad styles a dialog's labels by tag, which the body's id outranks. The `:where` parts count for nothing, so a script's own class rule under the same id wins.
  /** @param {string} bodyId */
  function dialogFieldsCss (bodyId) {
    const at = (selector) => `#${bodyId} ${selector}`
    return [
      `${at('label')} { margin: 0; }`,
      `${at('label:where(:has(> input[type=checkbox]))')} { box-sizing: border-box; display: flex; align-items: flex-start; gap: ${CHECKBOX_GAP_PX}px; min-height: ${MIN_TARGET_PX}px; padding: 2px 0; cursor: pointer; }`,
      `${at('input:where([type=checkbox])')} { flex: none; width: ${CHECKBOX_PX}px; height: ${CHECKBOX_PX}px; margin: 1px 0 0; cursor: pointer; }`,
      `${at('input:where([type=range])')} { height: ${MIN_TARGET_PX}px; margin: 0; }`,
      `${at('input:where([type=color])')} { flex: none; width: 44px; height: 30px; margin: 0; padding: 0; cursor: pointer; }`,
      `${at('input:where([type=number])')} { box-sizing: border-box; margin: 0; padding: 4px 10px; ${FIELD_FACE} }`,
      `${at('select')} { box-sizing: border-box; flex: none; margin: 0; padding: 4px 28px 4px 10px; ${FIELD_FACE} appearance: none; background: #fff ${DROPDOWN_ARROW} no-repeat right 10px center; cursor: pointer; }`,
      `${at('small')} { display: block; opacity: .65; }`,
      `${at('[aria-invalid="true"]')} { border-color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]`)} { font-size: .8rem; font-weight: 600; color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]:empty`)} { display: none; }`
    ].join('\n')
  }

  // Scoped by the body's id, so SudokuPad's other dialogs are left alone. SudokuPad styles a dialog's buttons by tag, so each of those is forced.
  /** @param {string} bodyId */
  function dialogShellCss (bodyId) {
    const dialog = `.dialog:has(#${bodyId})`
    const row = `${dialog} .dialog-options`
    return [
      // Inherited by every checkbox, slider and other form control in the dialog, in place of the browser's blue.
      `${dialog} { accent-color: ${SUDOKUPAD_PURPLE}; }`,
      dialogFieldsCss(bodyId),
      // The dialog takes the focus only to have it inside, so it shows no ring of its own.
      `${dialog}:focus { outline: none; }`,
      // The row sits on the text parts' box, so their side padding as its margin puts its edges, the top line's included, on the content column's.
      `${row} { display: flex !important; flex-direction: row !important; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; border-top: 1px solid ${DIALOG_RULE}; margin: 8px ${CONTENT_INSET} 0; padding: 14px 0 2px; box-sizing: border-box; }`,
      // SudokuPad's dialog is what scrolls in a short window, so the row sticks near its lower edge. Positioned and after the content, it paints over it; the box after it covers the strip below, under a button's focus ring.
      // The side margins need no cover: the content is inset as far as they are wide.
      `${row} { position: sticky; bottom: ${ROW_FOOT_PX}px; background: ${DIALOG_FACE}; }`,
      `${row}::after { content: ""; position: absolute; z-index: -1; top: 100%; left: 0; right: 0; height: ${ROW_FOOT_PX}px; background: ${DIALOG_FACE}; }`,
      `${dialog} { scroll-padding-bottom: ${ROW_CLEARANCE_PX}px; }`,
      `${row} button { background: ${DIALOG_BUTTON_FACE} !important; color: ${DIALOG_BUTTON_INK} !important; border: 1px solid ${DIALOG_BUTTON_BORDER} !important; border-radius: 8px !important; font-size: 1rem !important; padding: 0 22px !important; height: 38px !important; line-height: 36px !important; margin: 0 !important; width: auto !important; min-width: 0 !important; flex: none; cursor: pointer; }`,
      `${row} button[data-role="save"] { background: ${DIALOG_PURPLE} !important; color: #fff !important; border: 1px solid ${DIALOG_SAVE_BORDER} !important; font-weight: 600; }`,
      `${row} button:hover { background: ${CONTROL_HOVER} !important; }`,
      `${row} button[data-role="save"]:hover { background: ${DIALOG_SAVE_HOVER} !important; color: #fff !important; }`,
      `${row} button:active { ${PRESS_LAYER} !important; }`,
      `${row} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; }`
    ].join('\n')
  }

  const SAVE_LABEL = 'Save'
  const CANCEL_LABEL = 'Cancel'
  const RESTORE_LABEL = 'Restore defaults'

  const OFF_NOTE_ATTRIBUTE = 'data-role="off-note"'

  // A script whose dialog can turn a feature off while it is open calls this again after the change.
  /**
   * @param {Element} dialog
   * @param {readonly string[]} off
   */
  function setOffNote (dialog, off) {
    dialog.querySelector(`[${OFF_NOTE_ATTRIBUTE}]`).textContent = off.length > 0 ? `Off because SudokuPad changed: ${off.join(', ')}` : ''
  }

  // Runs `draw`, which replaces the body's HTML, and puts the focus back on the control that had it, found by its tag and data attributes. Without this the browser drops the focus onto the page behind.
  /**
   * @param {HTMLElement} body
   * @param {() => void} draw
   * @param {Document} [doc]
   */
  function redrawKeepingFocus (body, draw, doc = document) {
    const focused = body.contains(doc.activeElement) ? doc.activeElement : null
    draw()
    if (!focused) return
    const name = (el) => JSON.stringify([el.tagName, { ...el.dataset }])
    const successor = [...body.querySelectorAll(TAB_STOPS)].find((el) => name(el) === name(focused))
    ;/** @type {HTMLElement} */ (successor ?? body.closest('.dialog')).focus({ preventScroll: true })
  }

  // SudokuPad has no close hook, and a dialog also closes on Escape, on a press on its overlay and when another dialog opens, so `onClosed` runs when the body leaves the page, however it got there.
  // It undoes a preview, so it runs with the feature off too: the throw that turned the feature off may have come after the preview.
  /**
   * @param {Node} body
   * @param {() => void} onClosed
   * @param {Feature} feature
   * @param {{ doc: Document, win: PageWindow }} page
   */
  function watchDialogClosed (body, onClosed, feature, { doc, win }) {
    const observer = new win.MutationObserver(() => {
      if (body.isConnected) return
      observer.disconnect()
      if (!feature.off) return feature.run(onClosed)
      try {
        onClosed()
      } catch (error) {
        // Best effort: the feature is off already, and what the preview left stays until the page reloads.
        console.warn('could not undo what the settings dialog previewed:', error)
      }
    })
    observer.observe(doc.body, { childList: true, subtree: true })
  }

  const TAB_STOPS = 'a[href], button, input, select, textarea, [tabindex]'

  // The dialog itself takes the focus, not its first control, so a key still held from opening it presses nothing.
  // The keys are heard on the document, since the focus is on the page after a redraw removes the focused control. No close of SudokuPad's is announced, so the listener goes at the first key after one.
  /**
   * @param {HTMLElement} dialog
   * @param {string} name
   * @param {Document} doc
   */
  function keepFocusInDialog (dialog, name, doc) {
    for (const [attribute, value] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-label', name]]) dialog.setAttribute(attribute, value)
    dialog.tabIndex = -1
    dialog.focus({ preventScroll: true })
    const onKey = (event) => {
      if (!dialog.isConnected) return doc.removeEventListener('keydown', onKey)
      if (event.defaultPrevented) return
      // The browser clicks a button again on every repeat of a held Enter.
      if (event.key === 'Enter' && event.repeat && event.target.closest?.('button')) return event.preventDefault()
      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return
      const stops = Array.from(/** @type {NodeListOf<HTMLButtonElement>} */ (dialog.querySelectorAll(TAB_STOPS))).filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0)
      const [end, start] = event.shiftKey ? [stops[0], stops.at(-1)] : [stops.at(-1), stops[0]]
      const focused = doc.activeElement
      if (focused !== end && focused !== dialog && dialog.contains(focused)) return
      event.preventDefault()
      start.focus()
    }
    doc.addEventListener('keydown', onKey)
  }

  // SudokuPad runs a dialog button's handler on the press and ignores the click, which is all that Enter and Space make.
  // A screen reader's click can bring a press with it, so a click is told from a press that has acted by that press, not by its `detail`.
  /**
   * @param {HTMLElement} button
   * @param {() => void} handler
   */
  function actOnKeyClick (button, handler) {
    let pressed = false
    for (const type of ['mousedown', 'touchstart']) button.addEventListener(type, () => { pressed = true })
    // A press let go off the button makes no click.
    button.addEventListener('keydown', () => { pressed = false })
    button.addEventListener('click', () => {
      if (!pressed) handler()
      pressed = false
    })
  }

  // Which store a dialog uses (#1109): `save` and the Copy button's `copyPaste.copied` go through the store of the feature that reads the saved data at startup, so a feature turned off by a failed read
  // also drops the dialog's write, and the data that failed to read is never saved over. `snapshot` holds that same store's keys.
  // Escape needs no handler here: SudokuPad's own dialog closes on it.
  // Returns the body container for the script to fill and wire, or null when SudokuPad showed no dialog (it ignores showDialog while another dialog is open).
  /**
   * @param {DialogFramework} framework
   * @param {SettingsDialog} dialog
   * @param {{ doc?: Document, win?: PageWindow }} [page]
   * @returns {HTMLElement | null}
   */
  function showSettingsDialog (framework, { prefix, name, version, bodyId, styleId, css, centerOverBoard = true, off, changed, save, snapshot, feature, copyPaste, restore, extraButtons = [], onClosed }, { doc = document, win = window } = {}) {
    if (typeof snapshot !== 'function') throw new Error(`${name}: a settings dialog needs a snapshot`)
    if (!Array.isArray(off)) throw new Error(`${name}: a settings dialog needs the guard's off list`)
    writeStyle(`settings-dialog-shell-${bodyId}`, dialogShellCss(bodyId), doc)
    if (css) writeStyle(styleId, css, doc)
    const close = (press) => closeDialogKeepingGrid(framework, press, win)
    // After a failed save the script's `changed()` may already read false, so a retry saves again whatever it says.
    let failed = false
    const saveAndClose = (press) => {
      try {
        if (failed || changed()) feature.runInDialog(() => writeOrRestore(snapshot, save))
      } catch (error) {
        failed = true
        // The dialog stays open so the failure is read and the choices are kept.
        showSaveFailure(error)
        return
      }
      close(press)
    }
    const clearError = () => clearDialogError(doc.getElementById(bodyId).closest('.dialog'))
    const showSaveFailure = (error) => {
      const placed = (error?.refusals ?? []).map(({ fieldId, message }) => ({ field: doc.getElementById(fieldId), slot: doc.getElementById(refusalId(fieldId)), message }))
      // A refusal with nowhere to go is said in the status line, so a refused Save never looks like one that did nothing.
      if (placed.length === 0 || placed.some(({ field, slot }) => !field || !slot)) return setDialogStatus(doc.getElementById(bodyId).closest('.dialog'), `Not saved: ${errorText(error)}`, { error: true })
      clearError()
      for (const { field, slot, message } of placed) markRefused(field, slot, `Not saved: ${message}`)
    }
    const buttons = [
      { content: SAVE_LABEL, role: 'save', handler: saveAndClose },
      { content: CANCEL_LABEL, role: 'cancel', handler: close },
      // Restore defaults edits the draft, so it clears an error first. An extra button edits no field (Reset puzzle size) and leaves it.
      ...(restore ? [{ content: RESTORE_LABEL, role: 'restore', handler: () => feature.run(() => { clearError(); restore() }) }] : []),
      ...extraButtons.map((button) => ({ ...button, handler: () => feature.run(button.handler) }))
    ]
    framework.showDialog({
      centerOverBoard,
      parts: [
        { tag: 'text', innerHTML: renderDialogTitle({ prefix, name, version }) },
        { tag: 'text', innerHTML: `<div class="${prefix}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: 'text', innerHTML: `<div id="${bodyId}"></div>` },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
        // Below the footer, so the script's own layout still runs down to the footer line.
        { tag: 'text', innerHTML: renderBottomRow(prefix) }
      ]
    })
    const body = doc.getElementById(bodyId)
    if (!body) return null
    const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
    setOffNote(dialog, off)
    showErrorLogLinks(dialog, win)
    // A feature that a control's change or a button turned off is logged by the time the event gets here.
    for (const type of ['change', 'click']) dialog.addEventListener(type, () => showErrorLogLinks(dialog, win))
    keepOverlayPressOffGrid(dialog, win)
    // A press on a button as well as a field's input, since some scripts' controls are buttons (a swatch, a digit key).
    const clearOnEdit = (event) => { if (event.type !== 'click' || event.target?.closest?.('button')) clearError() }
    for (const type of ['input', 'click']) body.addEventListener(type, clearOnEdit)
    body.addEventListener('input', (event) => clearRefusal(/** @type {Element} */ (event.target)))
    wireActs(dialog, { ...copyPaste, snapshot, feature }, win)
    if (onClosed) watchDialogClosed(body, onClosed, feature, { doc, win })
    // No selector tells the buttons apart but their text, so the shell marks each with its role for the script's stylesheet.
    const row = dialog?.querySelector('.dialog-options')
    if (row) {
      row.querySelectorAll('button').forEach((button, index) => {
        button.dataset.role = buttons[index].role
        actOnKeyClick(button, buttons[index].handler)
      })
    }
    keepFocusInDialog(dialog, name, doc)
    return body
  }
  /* eslint-enable no-unused-vars */
  // </lib:settings-dialog>
  // <lib:sudokupad>
  // Generated from lib/sudokupad.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global Framework */ // eslint-disable-line no-redeclare
  const NOTICE_HOST_ID = 'sudokupad-scripts-notices'
  // SudokuPad's own button purple, as its icons draw it: the one purple of every script's bar, panel and focus ring.
  const SUDOKUPAD_PURPLE = '#6a1b9a'
  const REPORT_URL = 'https://github.com/chinstrap45/sudokupad-scripts/issues/new'
  // A script's install address, its header's `@downloadURL`: every script's id is its file's name.
  /** @param {string} script */
  const installUrl = (script) => `https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/${script}.user.js`
  /**
   * @param {string} name
   * @param {string[]} labels
   */
  const offSentence = (name, labels) => `${name}: ${labels.join(', ')} ${labels.length === 1 ? 'is' : 'are'} off because SudokuPad changed.`
  // The page's assets carry SudokuPad's version as `?v=` (docs/research/sudokupad-version-signal.md); live/cache.mjs reads it the same way.
  const PAGE_VERSION = /\?v=(\d+(?:\.\d+)+)/
  const INTERNAL_KINDS = {
    function: (value) => typeof value === 'function',
    array: Array.isArray,
    integer: Number.isInteger,
    number: (value) => typeof value === 'number',
    object: (value) => Boolean(value) && typeof value === 'object'
  }

  // A path's first part names a root (`Framework`, `ToolPen`): SudokuPad declares them with `const`, so they are not on `window`.
  /**
   * @param {Record<string, any>} roots
   * @param {string} path
   */
  function readInternal (roots, path) {
    const [root, ...keys] = path.split('.')
    return keys.reduce((owner, key) => (owner === undefined || owner === null ? undefined : owner[key]), roots[root])
  }

  /**
   * @param {Record<string, Pick<FeatureDeclaration, 'needs'>>} features
   * @param {Record<string, any>} roots
   * @returns {Map<string, string[]>}
   */
  function lackingInternals (features, roots) {
    const lacking = new Map()
    Object.entries(features).forEach(([name, { needs }]) => {
      const missing = Object.entries(needs).find(([path, kind]) => !INTERNAL_KINDS[kind](readInternal(roots, path)))
      if (missing) lacking.set(missing[0], [...(lacking.get(missing[0]) || []), name])
    })
    return lacking
  }

  /** @param {Document} doc */
  function sudokupadVersion (doc) {
    const found = PAGE_VERSION.exec(doc.documentElement.outerHTML)
    return found ? found[1] : null
  }

  // One key for every script, so a reader finds every feature any script turned off.
  const ERROR_LOG_KEY = 'sudokupad-scripts-error-log'
  const ERROR_LOG_LIMIT = 50
  // A write the browser refuses (a full localStorage) is the browser's doing, not a SudokuPad change.
  /** @param {any} error */
  const isRefusedWrite = (error) => Boolean(error) && error.name === 'QuotaExceededError'

  // A report is a URL, and GitHub refuses a long one.
  const REPORT_STACK_LIMIT = 1200

  // Oldest first. Throws when the storage is blocked or the saved text is not a list, so a caller never mistakes either for an empty log.
  /**
   * @param {Storage} storage
   * @returns {any[]}
   */
  function readErrorLog (storage) {
    const saved = storage.getItem(ERROR_LOG_KEY)
    if (saved === null) return []
    const log = JSON.parse(saved)
    if (!Array.isArray(log)) throw new Error('the saved error log is not a list')
    return log
  }

  // Throws when the storage is blocked, so a caller never reports a clear that did not happen.
  /** @param {Storage} storage */
  function clearErrorLog (storage) {
    storage.removeItem(ERROR_LOG_KEY)
  }

  // V8's stack opens with the error's own line (`TypeError: message`); Firefox's holds only frames.
  /**
   * @param {string} headline
   * @param {unknown} stack
   */
  const withStack = (headline, stack) => (typeof stack !== 'string' || stack === '' ? headline : stack.startsWith(headline) ? stack : `${headline}\n${stack}`)

  /** @param {any[]} log */
  function formatErrorLog (log) {
    if (log.length === 0) return 'The error log is empty.'
    return [...log].reverse().map((record) => [
      `${record.time} ${record.script}@${record.version} on SudokuPad ${record.sudokupad || 'unknown'}: ${record.feature}`,
      `  ${record.url}`,
      record.missing
        ? `  SudokuPad has no ${record.missing}`
        : withStack(record.name ? `${record.name}: ${record.message}` : record.message, record.stack).split('\n').map((line) => `  ${line}`).join('\n')
    ].join('\n')).join('\n\n')
  }

  /** @param {{ name: string, version: string, sudokupad: string | null, off: OffReason[] }} report */
  function reportUrl ({ name, version, sudokupad, off }) {
    const shownVersion = sudokupad || 'unknown'
    const labels = off.map((feature) => feature.label).join(', ')
    const body = [
      `Script: ${name} ${version}`,
      `SudokuPad version: ${shownVersion}`,
      '',
      ...off.map(({ label, why }) => `- ${label}: ${typeof why === 'string' ? `SudokuPad has no ${why}` : withStack(String(why), why && why.stack).slice(0, REPORT_STACK_LIMIT)}`)
    ].join('\n')
    return `${REPORT_URL}?${new URLSearchParams({ title: `${name}: ${labels} off on SudokuPad ${shownVersion}`, body })}`
  }

  const NOTICE_HOST_CSS = 'position: fixed; left: 50%; bottom: 8px; transform: translateX(-50%); z-index: 10000; display: flex; flex-direction: column; gap: 4px; align-items: center;'
  const NOTICE_BAR_CSS = `display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; border-radius: 6px; background: ${SUDOKUPAD_PURPLE}; color: #fff; font: 14px/1.3 sans-serif; box-shadow: 0 2px 6px rgba(0, 0, 0, .3);`
  const NOTICE_LINK_CSS = 'color: #fff; font-weight: bold; text-decoration: underline; white-space: nowrap;'
  const NOTICE_DISMISS_CSS = 'background: none; border: none; color: #fff; font-size: 18px; line-height: 1; padding: 0 4px; cursor: pointer;'

  /** @param {Document} doc */
  function noticeHost (doc) {
    let host = doc.getElementById(NOTICE_HOST_ID)
    if (!host) {
      host = doc.createElement('div')
      host.id = NOTICE_HOST_ID
      host.style.cssText = NOTICE_HOST_CSS
      doc.body.append(host)
    }
    return host
  }

  /** @param {Document} doc */
  function dismissButton (doc) {
    const dismiss = doc.createElement('button')
    dismiss.type = 'button'
    dismiss.textContent = '×'
    dismiss.title = 'Dismiss'
    dismiss.setAttribute('aria-label', 'Dismiss')
    dismiss.style.cssText = NOTICE_DISMISS_CSS
    return dismiss
  }

  /**
   * @param {Document} doc
   * @param {string} text
   * @param {string} href
   */
  function noticeLink (doc, text, href) {
    const link = doc.createElement('a')
    link.href = href
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = text
    link.style.cssText = NOTICE_LINK_CSS
    return link
  }

  // SudokuPad loads some features (`Framework.features.largepuzzle`) as separate files, which may arrive after `Framework.getApp` resolves.
  const LATE_WAIT_MS = 5000
  const LATE_POLL_MS = 50

  // `features` maps a name to `{ label, needs, onSkip, late }`: `label` is what the bar and the console call it, `needs` maps each internal's
  // path to its kind (a key of INTERNAL_KINDS), `onSkip` undoes what the feature left on the page, and a `late` feature's internals are
  // probed by its `whenPresent` instead of by `probe`. `probe`'s `store`, SudokuPad's Framework unless given, holds a dismissal under
  // `<script>-notice`.
  /** @param {{ script: string, name: string, version: string, features: Record<string, FeatureDeclaration> }} guard */
  function createGuard ({ script, name, version, features }) {
    const reasons = []
    let page = null

    const dismissKey = `${script}-notice`
    // A dismissal is saved only under a SudokuPad version read from the page: one saved with none would match every later version that
    // also has none. A store with no getData or setData (a SudokuPad that changed), or one that throws (a frame with storage blocked),
    // cannot save one either. Without a save, a dismissal holds for this page load only.
    const dismissedHere = []
    let storeFailed = false
    const savesDismissals = () => !storeFailed && page.sudokupad !== null && typeof page.store.getData === 'function' && typeof page.store.setData === 'function'
    function useStore (fn) {
      try {
        return fn()
      } catch (error) {
        storeFailed = true
        console.warn(`${script}: a dismissal of the notice bar cannot be saved, so it holds for this page load only:`, error)
        return null
      }
    }
    const dismissed = () => {
      const saved = savesDismissals() ? useStore(() => page.store.getData(dismissKey)) : null
      return [...(saved && saved.version === page.sudokupad && Array.isArray(saved.features) ? saved.features : []), ...dismissedHere]
    }

    // Every feature turned off is kept, shown or not. A blocked or unreadable storage costs the record, never the page. A missing internal
    // is the same fact on every load, so one already recorded for this script version and SudokuPad version is not recorded again: it
    // would push the one-off throw out of the newest 50.
    let sudokupad = null
    let logFailed = false
    function recordFeatureOff (label, why) {
      if (logFailed) return
      const fields = typeof why === 'string' ? { missing: why } : { name: why && why.name, message: String(why && why.message !== undefined ? why.message : why), stack: why && why.stack }
      try {
        const log = readErrorLog(globalThis.localStorage)
        const same = (record) => record.script === script && record.version === version && record.sudokupad === sudokupad && record.feature === label && record.missing === fields.missing
        if (fields.missing && log.some(same)) return
        log.push({ time: new Date().toISOString(), script, version, sudokupad, feature: label, url: globalThis.location.href, ...fields })
        globalThis.localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(log.slice(-ERROR_LOG_LIMIT)))
      } catch (error) {
        logFailed = true
        console.warn(`${script}: the error log cannot be saved, so ${label} and later features turned off are not recorded:`, error)
      }
    }

    let bar = null
    function showNotice () {
      if (bar) bar.remove()
      bar = null
      const gone = dismissed()
      const shown = reasons.filter((reason) => !gone.includes(reason.name))
      if (shown.length === 0 || !page.doc.body) return
      const { doc } = page
      const host = noticeHost(doc)
      bar = doc.createElement('div')
      bar.setAttribute('data-script', script)
      bar.style.cssText = NOTICE_BAR_CSS
      const text = doc.createElement('span')
      text.textContent = offSentence(name, shown.map((reason) => reason.label))
      const update = noticeLink(doc, 'Check for an update', installUrl(script))
      const report = noticeLink(doc, 'Report', reportUrl({ name, version, sudokupad: page.sudokupad, off: shown }))
      const dismiss = dismissButton(doc)
      dismiss.addEventListener('click', () => {
        dismissedHere.push(...shown.map((reason) => reason.name))
        if (savesDismissals()) useStore(() => page.store.setData(dismissKey, { version: page.sudokupad, features: dismissed() }))
        showNotice()
      })
      bar.append(text, update, report, dismiss)
      host.append(bar)
    }

    const told = new Set()
    function tell (text) {
      if (told.has(text) || !page || !page.doc.body) return
      told.add(text)
      const { doc } = page
      const host = noticeHost(doc)
      const message = doc.createElement('div')
      message.setAttribute('data-script', script)
      message.style.cssText = NOTICE_BAR_CSS
      const span = doc.createElement('span')
      span.textContent = text
      const dismiss = dismissButton(doc)
      dismiss.addEventListener('click', () => message.remove())
      message.append(span, dismiss)
      host.append(message)
    }

    const offListeners = []

    // While a dialog action (`runInDialog`) runs, a store write that throws goes on, marked here, through every `run` to the caller.
    let dialogActions = 0
    const storeFailures = new WeakSet()

    function createFeature (featureName, declared) {
      const { label, onSkip } = declared
      const feature = {
        label,
        off: false,
        skip (why, installed = true) {
          if (feature.off) return
          feature.off = true
          reasons.push({ name: featureName, label, why })
          recordFeatureOff(label, why)
          if (installed) {
            console.warn(`${script}: ${label} skipped because SudokuPad changed:`, why)
            try {
              if (onSkip) onSkip()
            } catch (error) {
              // Best effort: the feature is off already, and what it left behind stays until the page reloads.
              console.warn(`${script}: could not undo ${label}:`, error)
            }
          }
          if (page) showNotice()
          offListeners.forEach((listener) => listener())
        },
        // For a `late` feature: runs `fn` once its internals are there; if LATE_WAIT_MS passes without them, turns the feature off. Poll on a
        // timer, since SudokuPad announces no event when a feature file has loaded.
        async whenPresent (fn) {
          const lacking = () => lackingInternals({ [featureName]: declared }, currentRoots())
          // With no app (no `Framework.getApp`) SudokuPad is not the one this script knows, so there is nothing to wait for.
          const patience = currentRoots().app === undefined ? 0 : LATE_WAIT_MS
          for (let waited = 0; lacking().size > 0 && waited < patience; waited += LATE_POLL_MS) {
            await new Promise((resolve) => setTimeout(resolve, LATE_POLL_MS))
          }
          const [missing] = lacking().keys()
          if (missing === undefined) return feature.run(fn)
          reportMissing(missing, [featureName])
        },
        run (fn, fallback = () => {}) {
          if (feature.off) return fallback()
          try {
            return fn()
          } catch (error) {
            if (storeFailures.has(error)) throw error
            feature.skip(error)
            return fallback()
          }
        },
        bind (handler, fallback) {
          return (...args) => feature.run(() => handler(...args), fallback)
        },
        // An action the user asked for in a dialog: its throw goes on to the caller and leaves the feature on, so the caller can write the
        // earlier values back and say why; one with the feature off throws saying so. A store write that fails in it throws on too.
        runInDialog (fn) {
          if (feature.off) throw new Error(`${name} turned off its ${label}`)
          dialogActions++
          try {
            return fn()
          } finally {
            dialogActions--
          }
        },
        // SudokuPad's code runs only through `stock` or `stock.sudokupad`, so a throw from it passes through as SudokuPad's own. After the
        // body's own throw, the original runs only if nothing was sent for this event: a click half sent must not be sent again. A call
        // that sends nothing (`stock.sudokupad(fn, false)`) leaves the original to run.
        wrap (owner, method, body) {
          const original = owner[method]
          owner[method] = function (...args) {
            if (feature.off) return original.apply(this, args)
            let reached = false
            let result
            let failure = null
            const sudokupad = (fn, sends = true) => {
              if (sends) reached = true
              try {
                return fn()
              } catch (error) {
                failure = { error }
                throw error
              }
            }
            const stock = (...stockArgs) => sudokupad(() => { result = original.apply(this, stockArgs); return result })
            stock.sudokupad = sudokupad
            try {
              return body.call(this, stock, ...args)
            } catch (error) {
              if (failure && failure.error === error) throw error
              feature.skip(error)
              return reached ? result : original.apply(this, args)
            }
          }
        }
      }
      return feature
    }

    let currentRoots = () => ({ Framework })
    const guarded = Object.fromEntries(Object.entries(features).map(([featureName, declared]) => [featureName, createFeature(featureName, declared)]))

    function reportMissing (missing, names) {
      names.forEach((featureName) => guarded[featureName].skip(missing, false))
      console.warn(`${script}: ${names.map((featureName) => features[featureName].label).join(', ')} skipped because SudokuPad has no ${missing}`)
    }

    function probe ({ roots, store = Framework, doc = document }) {
      sudokupad = sudokupadVersion(doc)
      const probed = Object.fromEntries(Object.entries(features).filter(([, { late }]) => !late))
      lackingInternals(probed, roots).forEach((names, missing) => reportMissing(missing, names))
      page = { store, doc, sudokupad }
      showNotice()
    }

    // A failure outside every feature turns off this one, named for the script, instead of an unhandled rejection naming nothing.
    const startup = createFeature('startup', { label: 'startup' })
    const startupFailed = (error) => startup.skip(error)
    const catchStartup = (fn) => (...args) => {
      try {
        return Promise.resolve(fn(...args)).catch(startupFailed)
      } catch (error) {
        startupFailed(error)
        return Promise.resolve()
      }
    }

    // Runs `begin` with SudokuPad's app once `Framework.getApp` resolves, after the probe; with no getApp, at once and with no app, so the
    // features that need one are off and the rest start. `roots` gives the probe's roots beyond Framework and the app, read at that time.
    function start (begin, { roots = () => ({}) } = {}) {
      const run = catchStartup((app) => {
        currentRoots = () => ({ Framework, app, ...roots() })
        probe({ roots: currentRoots() })
        return begin(app)
      })
      return typeof Framework.getApp === 'function' ? Framework.getApp().then(run, startupFailed) : run(undefined)
    }

    // A feature's saved data in SudokuPad. A read with the feature off is null, as for a key with nothing saved, and a write is dropped.
    // A write or read that throws turns the feature off and its caller goes on, except in a dialog action, where it throws on (`runInDialog`). A
    // write the browser refuses (a full localStorage) is the browser's doing: it is told to the user and leaves the feature on, so it saves
    // again once space frees. `keep`, the copy of an unreadable value, turns the feature off on any throw, a refusal included, so nothing
    // can save over the original.
    function storeFor (feature) {
      const throwMarked = (error) => {
        if (Object(error) === error) storeFailures.add(error)
        throw error
      }
      const write = (fn) => {
        if (feature.off) return
        try {
          fn()
        } catch (error) {
          if (dialogActions > 0) throwMarked(error)
          if (!isRefusedWrite(error)) return feature.skip(error)
          console.warn(`${script}: ${feature.label} could not save, the browser refused the write:`, error)
          tell(`${name}: the browser has no room left, so ${feature.label} could not be saved.`)
        }
      }
      // In a dialog action a read that throws goes on to the caller, as a write does, so Copy says why it could not read.
      const read = (key) => {
        if (feature.off) return null
        try {
          return Framework.getData(key)
        } catch (error) {
          throwMarked(error)
        }
      }
      return {
        getData: (key) => (dialogActions > 0 ? read(key) : feature.run(() => Framework.getData(key), () => null)),
        setData: (key, value) => write(() => Framework.setData(key, value)),
        removeData: (key) => write(() => Framework.removeData(key)),
        keep: (key, value) => feature.run(() => Framework.setData(key, value))
      }
    }

    const dialogsFor = (feature) => ({
      get settingGroups () { return Framework.settingGroups },
      addGroup: (group) => Framework.addGroup(group),
      addSetting: (setting) => Framework.addSetting(setting),
      showDialog: (options) => Framework.showDialog(options),
      closeDialog: () => feature.run(() => Framework.closeDialog())
    })

    // A button that runs several features still works while one of them is on, and one that runs none is not off.
    /** @param {Feature[]} runs */
    const offNote = (runs) => (runs.length > 0 && runs.every((feature) => feature.off) ? offSentence(name, runs.map((feature) => feature.label)) : null)
    // Bound here, so a listener that throws turns `owner` off instead of escaping the skip that called it.
    /**
     * @param {Feature} owner
     * @param {() => void} listener
     */
    const onOff = (owner, listener) => { offListeners.push(owner.bind(listener)) }

    return { features: guarded, get off () { return reasons.map((reason) => reason.label) }, offNote, onOff, probe, start, catchStartup, storeFor, dialogsFor }
  }
  /* eslint-enable no-unused-vars */
  // </lib:sudokupad>
  // <lib:restart-undo>
  // Generated from lib/restart-undo.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // Which Undo SudokuPad gives to a Restart. Its Undo on an empty undo stack loads the board kept from before the last Restart,
  // `app.preRestartSavedProgress`, which it keeps only when something was entered (docs/research/sudokupad-custom-tool.md § Saving the notes).
  // A script may act in its own 'restarted' handler, so the stack the Restart leaves is read once every handler has run, and an Undo that finds
  // no more than that on it is the Restart's. A reset or a load starts the count again. `wrap` is the caller's guard for the listeners.
  /**
   * @param {SudokuPadApp} app
   * @param {(handler: (...args: any[]) => void) => (...args: any[]) => unknown} wrap
   */
  function trackRestartUndo (app, wrap) {
    let restartLength = 0
    const atRestart = () => app.puzzle.undoStack.length <= restartLength
    // SudokuPad triggers `act` after the action, so what the stack was before an Undo is read off the event before it.
    let wasAtRestart = false
    const read = () => { wasAtRestart = atRestart() }
    const callbacks = []
    app.on('restarted', wrap(() => queueMicrotask(() => { restartLength = app.puzzle.undoStack.length; read() })))
    const forgetRestart = wrap(() => { restartLength = 0; read() })
    for (const event of ['reset', 'progressloaded']) app.puzzle.on(event, forgetRestart)
    app.puzzle.on('act', wrap((_, action) => {
      const was = wasAtRestart
      read()
      if (action?.type === 'undo' && was) callbacks.forEach((fn) => fn())
    }))
    return {
      loadsBoard: () => atRestart() && app.preRestartSavedProgress !== undefined,
      // `fn` runs after the Undo that found the stack where the Restart left it, whether or not that Undo loaded a board.
      onRestartUndo: (fn) => { callbacks.push(fn) }
    }
  }
  /* eslint-enable no-unused-vars */
  // </lib:restart-undo>
  // <lib:undo-marks>
  // Generated from lib/undo-marks.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // Undo marks: a script's own state on SudokuPad's undo stack. A change to the state sends one undo mark, an invisible pen stroke (a pen value SudokuPad stores and
  // never draws, on one cell) in a group of its own, so SudokuPad stores, undoes, redoes, saves and replays it like any pen stroke. Nothing wraps Undo: after each action
  // the state shown is the starting state with the changes of the marks still on the stack applied in order (docs/research/text-anywhere/undo-marker.md).
  // A change is a list of splices, `{ at, removed, added }`, over a list of items (Text Anywhere's notes); `pen`, `row` and `col` are the caller's, so a second script takes its own pen value.

  const plainItem = (item) => JSON.parse(JSON.stringify(item))
  const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  // The change from `before` to `after`: one splice per item that differs when the lists are as long, else one splice between their common start and end.
  /**
   * @param {any[]} before
   * @param {any[]} after
   * @returns {UndoChange}
   */
  function diffItems (before, after) {
    if (before.length === after.length) {
      return before.flatMap((item, at) => sameItems(item, after[at]) ? [] : [{ at, removed: [plainItem(item)], added: [plainItem(after[at])] }])
    }
    let head = 0
    while (head < before.length && head < after.length && sameItems(before[head], after[head])) head++
    let tail = 0
    while (tail < before.length - head && tail < after.length - head && sameItems(before[before.length - 1 - tail], after[after.length - 1 - tail])) tail++
    return [{ at: head, removed: before.slice(head, before.length - tail).map(plainItem), added: after.slice(head, after.length - tail).map(plainItem) }]
  }

  // Where `removed` sits in `items`: at `at` when it is there, else the first place it is found; -1 when it is gone.
  const placeOf = (items, { at, removed }) => {
    if (removed.length === 0) return Math.min(at, items.length)
    const here = (i) => i + removed.length <= items.length && removed.every((item, k) => sameItems(items[i + k], item))
    if (here(at)) return at
    for (let i = 0; i < items.length; i++) if (here(i)) return i
    return -1
  }

  // The list with each splice of `change` applied in order; a splice whose items are gone is skipped, and every item it does not touch stays the same object.
  /**
   * @param {any[]} items
   * @param {UndoChange} change
   */
  function applyChange (items, change) {
    const next = items.slice()
    for (const splice of change) {
      const place = placeOf(next, splice)
      if (place !== -1) next.splice(place, splice.removed.length, ...splice.added.map(plainItem))
    }
    return next
  }

  // The inverse: the splices back to front, each with what it removed and what it added swapped.
  /**
   * @param {any[]} items
   * @param {UndoChange} change
   */
  const unapplyChange = (items, change) => applyChange(items, change.map(({ at, removed, added }) => ({ at, removed: added, added: removed })).reverse())

  // An entry is a mark by its prefix and its place on the stack, never by comparing a whole stack: a reload writes `ds` as `ds:r1c1`.
  /**
   * @param {unknown} entry
   * @param {string} pen
   */
  const isUndoMark = (entry, pen) => typeof entry === 'string' && entry.startsWith(`pe:${pen}`)

  // What the pen tool sends for one stroke, in a group of its own, with the player's selection put back inside it (Color by Digit's `inOneUndoStep` pattern).
  /**
   * @param {{ pen: string, cell: unknown, selected: unknown[] }} mark
   */
  const markEntries = ({ pen, cell, selected }) => [
    { type: 'groupstart' },
    { type: 'deselect' },
    { type: 'select', arg: [cell] },
    { type: 'pen', arg: `${pen}1` },
    { type: 'deselect' },
    ...(selected.length > 0 ? [{ type: 'select', arg: selected }] : []),
    { type: 'groupend' }
  ]

  // Always through `app.act`, never `Puzzle.exec` or `Cell.propSet`. Already inside a group, the mark joins it.
  /**
   * @param {SudokuPadApp} app
   * @param {{ pen: string, row: number, col: number }} where
   */
  function sendUndoMark (app, { pen, row, col }) {
    const entries = markEntries({ pen, cell: app.grid.getCell(row, col), selected: [...app.puzzle.selectedCells] })
    const inside = app.puzzle.inGroup ? entries.slice(1, -1) : entries
    app.act(inside[0])
    try {
      for (const entry of inside.slice(1, -1)) app.act(entry)
    } finally {
      app.act(inside[inside.length - 1])
    }
  }

  // What the stack says to show. Keeps the stack's marks as the positions of their entries, the count of marks whose change is in what is shown, the length of the stack last
  // read and one change for each mark ever sent, in the order of the marks, so a Redo's change waits there. Per action it reads only the entries that action added and the top mark's:
  // an Undo or a selection costs a constant step, and one change is applied for each mark an Undo or Redo crosses. `rebuild` is the one full scan, for a load.
  /**
   * @param {{ pen: string, start?: any[], changes?: UndoChange[] }} saved
   */
  function createMarkTimeline ({ pen, start = [], changes = [] }) {
    let startSet = start.slice()
    let known = changes.slice()
    let positions = []
    let applied = 0
    let length = 0
    let items = start.slice()
    let pending = null

    const withApplied = () => {
      let shown = startSet
      for (let k = 0; k < applied; k++) shown = applyChange(shown, known[k])
      return shown
    }

    function rebuild (stack) {
      positions = []
      for (let i = 0; i < stack.length; i++) if (isUndoMark(stack[i], pen)) positions.push(i)
      length = stack.length
      applied = Math.min(positions.length, known.length)
      items = withApplied()
      return { changed: true, save: false, rebuilt: true }
    }

    function step (stack) {
      const n = stack.length
      const result = { changed: false, save: false, rebuilt: false }
      if (n < length) {
        while (positions.length > 0 && positions[positions.length - 1] >= n) positions.pop()
        while (applied > positions.length) {
          applied--
          items = unapplyChange(items, known[applied])
          result.changed = true
        }
      } else {
        for (let i = length; i < n; i++) {
          if (!isUndoMark(stack[i], pen)) continue
          const k = positions.length
          positions.push(i)
          if (pending) {
            // A new mark ends what Redo held, so only the changes still reachable are kept.
            // Marks on the stack with no saved change (a record lost, or marks from before it) hold an empty one, so each mark keeps its own place in the list.
            known = known.slice(0, k)
            while (known.length < k) known.push([])
            known.push(pending)
            pending = null
            applied = k + 1
            result.save = true
          } else if (applied === k && known[k]) {
            items = applyChange(items, known[k])
            applied = k + 1
            result.changed = true
          }
        }
      }
      length = n
      const top = positions[positions.length - 1]
      if (top !== undefined && !isUndoMark(stack[top], pen)) return rebuild(stack)
      return result
    }

    return {
      shown: () => items,
      rebuild,
      step,
      // The change the next mark on the stack carries, and the notes it leaves: `notes` already hold it.
      record (notes, change) {
        pending = change
        items = notes.slice()
      },
      // An edit with no mark: what is shown becomes `notes`, and the starting set is what they were before every mark applied.
      retarget (notes) {
        items = notes.slice()
        let before = items
        for (let k = applied - 1; k >= 0; k--) before = unapplyChange(before, known[k])
        startSet = before
      },
      // Whether `notes` are what the starting set shows with the first j changes applied, for some j: the saved notes the record describes. Notes something else saved
      // (an older Text Anywhere, a planted value) are not, and the record is then no account of them.
      accounts (notes) {
        const want = JSON.stringify(notes)
        let shown = startSet
        for (let j = 0; ; j++) {
          if (JSON.stringify(shown) === want) return true
          if (j >= known.length) return false
          shown = applyChange(shown, known[j])
        }
      },
      // A puzzle's saved starting set and changes, before `rebuild` reads its stack; with none, an empty stack with nothing shown, which is Restart.
      load ({ start: loaded = [], changes: kept = [] } = {}) {
        startSet = loaded.slice()
        known = kept.slice()
        positions = []
        applied = 0
        length = 0
        items = loaded.slice()
        pending = null
      },
      snapshot: () => ({ start: startSet.map(plainItem), changes: known })
    }
  }

  // `wrap` is the caller's guard for the listeners. `onResult` runs after each step or rebuild with its result.
  /**
   * @param {SudokuPadApp} app
   * @param {(handler: (...args: any[]) => void) => (...args: any[]) => unknown} wrap
   * @param {ReturnType<typeof createMarkTimeline>} timeline
   * @param {(result: { changed: boolean, save: boolean, rebuilt: boolean }) => void} onResult
   */
  function watchUndoMarks (app, wrap, timeline, onResult) {
    app.puzzle.on('act', wrap(() => onResult(timeline.step(app.puzzle.undoStack))))
    app.puzzle.on('progressloaded', wrap(() => onResult(timeline.rebuild(app.puzzle.undoStack))))
  }

  const isSplice = (splice) => splice !== null && typeof splice === 'object' && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added)

  // The saved record of a puzzle's starting set and changes; saved data that is not that throws, so `loadEnveloped` sets it aside.
  /**
   * @param {any} saved
   */
  function readChanges (saved) {
    if (saved === null || saved === undefined) return null
    if (typeof saved !== 'object' || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((change) => Array.isArray(change) && change.every(isSplice))) {
      throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`)
    }
    return saved
  }
  /* eslint-enable no-unused-vars */
  // </lib:undo-marks>
  // Each feature with the SudokuPad internals it cannot work without. A path's first part is a root of `guard.probe`: `Framework`, or `app`, which is what
  // `Framework.getApp` resolves to. Not declared, because a check at startup cannot tell them from "not there yet": `Framework.app.puzzle.puzzleId` and
  // `currentPuzzle` (a puzzle not loaded has neither), and `Framework.app.tool`, a name and not a kind the guard checks.
  /** @type {FeatureDeclaration['needs']} */
  const BOARD = { 'Framework.getApp': 'function', 'Framework.app.svgRenderer.getElem': 'function', 'Framework.app.puzzle': 'object', 'app.puzzle.on': 'function', 'app.on': 'function' }
  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    saved: { label: 'saved notes and settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
    notes: {
      label: 'notes on the board',
      needs: BOARD,
      onSkip () {
        document.getElementById(LAYER_ID)?.remove()
      }
    },
    tool: {
      label: 'Text Anywhere tool',
      needs: { ...BOARD, 'Framework.addTool': 'function', 'Framework.showDialog': 'function', 'app.getToolNames': 'function', 'Framework.app.grid.rows': 'integer', 'Framework.app.grid.cols': 'integer' },
      onSkip () {
        grayToolButton()
        document.getElementById(LAYER_ID)?.classList.remove(ACTIVE_CLASS)
        document.getElementById(PANEL_STYLE_ID)?.remove()
        for (const part of document.querySelectorAll(`.${DELETED_CLASS}, .${DELETED_SAID_CLASS}`)) part.remove()
        hidePanel()
      }
    },
    settings: {
      label: 'settings',
      needs: SETTINGS_DIALOG_NEEDS,
      onSkip () {
        document.querySelector(`.${SETTINGS_CLASS}`)?.remove()
        Framework.closeDialog()
      }
    },
    // Undo straight after a Restart brings back the notes it cleared (docs/research/sudokupad-custom-tool.md § Saving the notes).
    undoRestart: { label: 'undo after Restart', needs: { 'Framework.app.puzzle': 'object', 'Framework.app.puzzle.undoStack': 'array', 'app.puzzle.on': 'function' } },
    // A finished change to the notes puts one undo mark on SudokuPad's undo stack, and the notes shown follow the marks still on it (docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md).
    undoMarks: { label: 'note undo', needs: { 'app.act': 'function', 'Framework.app.puzzle': 'object', 'Framework.app.puzzle.undoStack': 'array', 'app.puzzle.on': 'function' } },
    presets: { label: 'color presets', needs: { 'Framework.app.tools.colour': 'object' } }
  }
  const NUDGE_PX = 1
  const NUDGE_SHIFT_PX = 10
  const NUDGE_MAX_PX = 8
  const NUDGE_SHIFT_MAX_PX = 40
  // Dragging a note pulls it onto the grid and the other notes. On one axis the dragged note's box spans `lo`..`hi` in screen pixels and its selection outline's line
  // lies `reach` past it. The nearest target within SNAP_PX gives the `shift` and the `guide`, where the outline then lies: the grid's `lines` for the outline's line
  // (or a cell's middle for the box's middle), or one of `others`' `{ lo, hi }` boxes for the same edge or middle. A tie goes to the first target found, a cell's.
  const SNAP_PX = 4
  const CELL_UNITS = 64
  // The grid's lines on one axis, from one cell before the first to one cell after the last: the implied ring of cells round the board, drawn nowhere, that notes snap to too.
  /**
   * @param {number} cells
   * @param {(index: number) => number} lineAt
   */
  function gridLines (cells, lineAt) {
    return Array.from({ length: cells + 3 }, (_, i) => lineAt(i - 1))
  }
  /**
   * @param {number} lo
   * @param {number} hi
   * @param {{ lines: number[], others?: { lo: number, hi: number }[], reach?: number }} targets
   */
  function snapAxis (lo, hi, { lines, others = [], reach = 0 }) {
    const middle = (lo + hi) / 2
    let best = null
    const consider = (from, to, guide) => {
      const shift = to - from
      if (Math.abs(shift) <= SNAP_PX && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, guide }
    }
    if (hi + reach >= lines[0] && lo - reach <= lines[lines.length - 1]) {
      lines.forEach((line, i) => {
        consider(lo - reach, line, line)
        consider(hi + reach, line, line)
        if (i < lines.length - 1) consider(middle, (line + lines[i + 1]) / 2, (line + lines[i + 1]) / 2)
      })
    }
    for (const other of others) {
      consider(lo, other.lo, other.lo - reach)
      consider(hi, other.hi, other.hi + reach)
      consider(middle, (other.lo + other.hi) / 2, (other.lo + other.hi) / 2)
    }
    return best
  }
  // A drag only snaps while the solver is placing the note: the pointer slower than SNAP_MAX_SPEED px/ms over the last SPEED_WINDOW_MS, as tldraw does.
  // `samples` are `[x, y, time]` in ms in order; a pointer that has stood still the whole window has no sample in it, or one.
  const SNAP_MAX_SPEED = 0.5
  const SPEED_WINDOW_MS = 100
  // The wait past SPEED_WINDOW_MS before a still pointer's move is drawn again, so the window has surely emptied.
  const SETTLE_SLACK_MS = 20
  /**
   * @param {number[][]} samples
   * @param {number} now
   */
  function pointerSpeed (samples, now) {
    const recent = samples.filter(([, , time]) => time >= now - SPEED_WINDOW_MS)
    if (recent.length < 2) return 0
    const [x, y, time] = recent[0]
    const [lastX, lastY] = recent[recent.length - 1]
    return Math.hypot(lastX - x, lastY - y) / Math.max(now - time, 1)
  }
  /**
   * @param {number[][]} samples
   * @param {number} now
   */
  const isPlacing = (samples, now) => pointerSpeed(samples, now) < SNAP_MAX_SPEED

  // The axis, 0 for x and 1 for y, a move `[dx, dy]` is locked off: the one of lesser movement; a tie keeps x.
  /** @param {number[]} delta */
  const lockedAxis = ([dx, dy]) => Math.abs(dx) >= Math.abs(dy) ? 1 : 0
  /**
   * @param {number[]} delta
   * @param {boolean} locked
   */
  const axisLocked = (delta, locked) => locked ? delta.map((v, axis) => axis === lockedAxis(delta) ? 0 : v) : delta

  const WINDOW_PAD_PX = 20
  /**
   * @param {Rect} box
   * @param {Rect} win
   */
  function viewShift (box, win) {
    const room = { left: win.left + WINDOW_PAD_PX - REACH_MARGIN_PX, top: win.top + WINDOW_PAD_PX - REACH_MARGIN_PX, right: win.right - WINDOW_PAD_PX + REACH_MARGIN_PX, bottom: win.bottom - WINDOW_PAD_PX + REACH_MARGIN_PX }
    const middle = [(box.left + box.right) / 2, (box.top + box.bottom) / 2]
    const [x, y] = reachablePoint(middle, [box.right - box.left, box.bottom - box.top], room)
    return [x - middle[0], y - middle[1]]
  }
  /**
   * @param {number} heldMs
   * @param {boolean} shift
   */
  const nudgeStep = (heldMs, shift) => shift ? heldRamp(heldMs, NUDGE_SHIFT_PX, NUDGE_SHIFT_MAX_PX) : heldRamp(heldMs, NUDGE_PX, NUDGE_MAX_PX)
  // Until Text Anywhere is first made current its colors are not copied yet, so a note drawn by an older version shows in the pen color.
  const noteColorCss = (n) => `var(${colorVar(n)}, var(--puzzle-pencolor-${n}))`

  // `scale` is pixels of the note's box per board unit. A note with no background is padded by its halo's reach, since its box clips what overflows it.
  /**
   * @param {TextNote} note
   * @param {number[]} point
   * @param {number} scale
   * @param {string} backdrop
   * @param {Record<string, any>} look
   * @param {string} [ink] the color the text is drawn in: the note's own, or a shade of it
   */
  function noteStyle (note, [x, y], scale, backdrop, look, ink = noteColorCss(note.color)) {
    const px = (units) => `${roundToTenth(units * scale)}px`
    const [width, height] = note.box ? note.box.map(px) : ['', '']
    const limit = note.box ? 'none' : ''
    const pad = notePadding(note, look.outline)
    const [padX, padY] = pad.map(px)
    return {
      left: `${rem(x - pad[0] * scale)}px`,
      top: `${rem(y - pad[1] * scale)}px`,
      caretColor: ink,
      fontSize: px(note.size),
      width,
      height,
      maxWidth: limit,
      maxHeight: limit,
      color: ink,
      opacity: String(noteOpacity(note)),
      [NOTE_OPACITY_VAR]: String(noteOpacity(note)),
      [NOTE_COLOR_VAR]: ink,
      backgroundColor: note.bg ? boxFill(look.boxColor, noteColorCss(note.color), backdrop) : 'transparent',
      boxShadow: note.bg ? frameShadow(look.frame) : 'none',
      textShadow: note.bg ? 'none' : haloShadow(look.outline, backdrop),
      padding: `${padY} ${padX}`,
      borderRadius: note.bg ? px(BACKGROUND_RADIUS * note.size) : '0'
    }
  }

  /** @param {Run} run */
  const flagStyle = (run) => ({ ...(run.bold && { fontWeight: 'bold' }), ...(run.italic && { fontStyle: 'italic' }), ...(run.underline && { textDecoration: 'underline' }) })

  const isFence = (runs) => Boolean(runs[0]?.fence)

  /** @param {Run[][]} lines */
  function pieceKinds (lines) {
    const pieces = []
    for (let i = 0; i < lines.length; i++) {
      const runs = lines[i]
      if (isFence(runs)) {
        const body = []
        for (i++; i < lines.length && !isFence(lines[i]); i++) body.push(lines[i][0].text)
        if (body.length) pieces.push({ kind: 'code', block: true, empty: false, lines: body })
      } else if (isBullet(runs)) pieces.push({ kind: 'bullet', block: true, empty: false, runs, index: i })
      else if (isSizedLine(runs)) pieces.push({ kind: 'sized', block: true, empty: false, runs })
      else pieces.push({ kind: 'plain', block: false, empty: runs.length === 0, runs })
    }
    return pieces
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { snapAxis, gridLines, SNAP_PX, nudgeStep, NUDGE_PX, NUDGE_SHIFT_PX, HELD_REPEAT_MS, HELD_RAMP_MS, NUDGE_MAX_PX, NUDGE_SHIFT_MAX_PX, VERSION, lackingInternals, FEATURES, READERS, TOOL_NAME, toolNamesFor, wantsTextTool, readNotes, loadNotes, noteSession, puzzleKey, touchIndex, readIndex, saveNotesTo, saveChangesTo, keepRestartedTo, NOTES_PREFIX, RESTARTED_PREFIX, CHANGES_PREFIX, INDEX_KEY, DEFAULT_COLOR, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH, MIN_OPACITY, MAX_OPACITY, DEFAULT_OPACITY, savedColorNumber, readColor, readWidth, readBackground, textSizeFor, OUTLINES, DEFAULT_OUTLINE, OUTLINE_LABELS, readOutline, haloShadow, OUTLINE_EM, noteOpacityPercent, readOpacity, HIT_MARGIN_PX, grownBox, noteAtPoint, pointerSpeed, isPlacing, SNAP_MAX_SPEED, SPEED_WINDOW_MS, lockedAxis, axisLocked, viewShift, WINDOW_PAD_PX, textNote, textRect, noteBox, parseMarkdown, closedSymbols, closedText, isSmallRectangle, RECTANGLE_CLICK_PX, symbolJustTyped, rawOffset, toggledCheck, notesTouched, panelLooks, lookTarget, noteChanged, noteHold, notesAfterClose, indexAfterKeep, followKept, pressCancelledByDelete, touchesBox, heldDelete, restoreDeleted, deletedMessage, barSpot, DELETED_BAR_MS, placedNote, boardView, screenPoint, SHOWN_AT, noteScreenBox, resizedNote, autoSized, CORNERS, reachablePoint, DRAWN_SIZE, BOX_WIDTH_EM, BOX_LINES, LINE_HEIGHT, MIN_BOX_EM, isClick, CLICK_SLOP, SUDOKUPAD_PEN_COLORS, dialogDefaults, presetOptions, noteColorSet, readableShade, shadedAgainst, startColorSet, hasSavedData, dialogPalette, copiedSettings, pastedSettings, copyOldKeys, withNewKeys, NOTICE_KEY, COLOR_KEY, LOOKS, tableKeys, pasteReaders, withPasted, readLooks, changedRows, PRESET_LABELS, COLORS_KEY, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BACKGROUND_KEY, BOX_KEY, FRAME_KEY, FONT_KEY, FONTS, DEFAULT_FONT, FIXED_FONT_STACK, readFont, noteFontFamily, renderFontChoice, sizeStep, steppedNote, heldSliderSteps, HELD_SLIDER_MAX_STEPS, newNoteWidth, nextNoteWidth, REFERENCE_GRID, clearAsk, BOX_PRESETS, DEFAULT_BOX_COLOR, BOX_YELLOW, readBoxColor, boxChoice, boxFill, FRAME_COLOR, readFrame, frameShadow, renderSamplePicks, copiedPenColors, HOLD_TO_EDIT_MS, penColorSet, readNoteColorSet, noteBackdrop, noteStyle, flagStyle, pieceKinds, saveLook, TRAY_CLASS }
  }
  if (typeof document === 'undefined') return

  // The match also covers other crackingthecryptic.com pages, which have no Framework.
  if (typeof Framework === 'undefined') return

  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
  const { saved: storage, notes: boardNotes, tool: textTool, settings: settingsUi, presets, undoRestart, undoMarks } = guard.features
  // The saved data is read and written only here: with no getData, setData or removeData nothing is read, so the defaults show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(settingsUi)

  const boardSvg = () => Framework.app.svgRenderer.getElem()

  // What is drawn above the notes' layer: an open dialog, the menu drawer, any script's popup menu (a role="menu" element on the page) and the deleted bar.
  const ABOVE_NOTES = `.dialog-overlay, #appmenu, [role="menu"], .${DELETED_CLASS}`

  const CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`
  // The control panel's box is larger than what is drawn in it: a div with no text, fill or picture of its own is only layout.
  const CONTROLS_BOX = '#controls'
  const isLayoutOnly = (element) => {
    if (element.tagName !== 'DIV') return false
    const style = window.getComputedStyle(element)
    const ownText = [...element.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== '')
    return !ownText && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none'
  }
  // Inside the controls box, a press is on a control when anything drawn under the pointer there is not layout only (a panel's fill sits under its empty divs).
  const overControl = (event) => {
    if (!(event.target instanceof window.Element)) return false
    if (event.target.closest(CONTROLS) !== null) return true
    const box = event.target.closest(CONTROLS_BOX)
    if (box === null) return false
    return document.elementsFromPoint(event.clientX, event.clientY).some((element) => box.contains(element) && !isLayoutOnly(element))
  }

  // The notes' layer covers the page, above the board's digits and SudokuPad's clock and rules copy (z-index 10) and below its dialogs and menu drawer (1000).
  const LAYER_Z = 20

  function notesLayer () {
    let layer = document.getElementById(LAYER_ID)
    if (!layer) {
      layer = document.createElement('div')
      layer.id = LAYER_ID
      document.body.appendChild(layer)
    }
    return layer
  }

  const eventPoint = (event) => [event.clientX, event.clientY]

  // The board is fitted to the screen by its longer side; newNoteWidth reads a missing size as the 9x9's.
  const gridSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols)

  function boardMap () {
    const svg = boardSvg()
    const ctm = svg.getScreenCTM()
    const through = (matrix) => (/** @type {number[]} */ [x, y]) => {
      const p = new window.DOMPoint(x, y).matrixTransform(matrix)
      return [p.x, p.y]
    }
    const { left, top, right, bottom } = svg.getBoundingClientRect()
    return { box: { left, top, right, bottom }, toBoard: through(ctm.inverse()), toScreen: through(ctm), scale: ctm.a, matrix: [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] }
  }

  // A custom property needs setProperty: assigning to the style's own fields does not set it.
  function applyNoteStyle (element, style) {
    for (const [name, value] of Object.entries(style)) {
      if (name.startsWith('--')) element.style.setProperty(name, value)
      else element.style[name] = value
    }
  }

  // `offset` is how far on screen a move has the note from where it is saved.
  const backdropOf = (note, map, offset = [0, 0]) => noteBackdrop(noteMiddle(note, map, look.outline).map((v, i) => v + offset[i]), map.box)

  // Dark Page's page color, '' without Dark Page.
  const darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim()

  // The color a note's text is drawn in: its own, or, off the board on Dark Page's color or in a box it does not read on, a shade of it. The saved color number stays.
  function noteInk (note, backdrop) {
    const css = noteColorCss(note.color)
    if (backdrop !== MARGIN_COLOR) return css
    const page = darkPageColor()
    if (!page) return css
    const ink = colorSet ? colorSet.colors[note.color] : readPenColor(note.color)
    const light = window.getComputedStyle(document.body).getPropertyValue(BODY_BG_VAR).trim() || BOX_WHITE
    const behind = shadedAgainst(note, look.boxColor, { ink, page, light })
    return (behind && readableShade(ink, behind)) || css
  }

  // What the shades are drawn from, so a change of it draws the notes again; '' without Dark Page, where nothing is shaded.
  function shadeKey () {
    const page = darkPageColor()
    if (!page) return ''
    return JSON.stringify([page, colorSet?.colors ?? COLOR_NUMBERS.map(readPenColor)])
  }
  let shadedFor = ''

  // Dark Page's color and Text Anywhere's own colors reach the page as style elements, in the head or, from a script run before the head was there, beside it.
  function watchShades () {
    const mutations = new window.MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) if (node.nodeName === 'STYLE' && node.parentNode === document.documentElement) mutations.observe(node, { childList: true })
      inFrame('shade', () => { if (shadeKey() !== shadedFor) showBoxes() }, boardNotes)
    })
    mutations.observe(document.head, { childList: true, subtree: true, characterData: true })
    mutations.observe(document.documentElement, { childList: true })
    for (const node of document.documentElement.children) if (node.nodeName === 'STYLE') mutations.observe(node, { childList: true })
  }

  function styleNote (element, note, map) {
    const backdrop = backdropOf(note, map)
    applyNoteStyle(element, noteStyle(note, screenPoint(note, map.toScreen), map.scale, backdrop, look, noteInk(note, backdrop)))
    element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
  }

  // A struck run is drawn by its own line, not `text-decoration: line-through`: the browser paints a decoration's halo shadow over the letters, which hides their top half. Each word and each
  // gap is a piece with its own line (a stylesheet rule), so the line follows the text over a wrapped line, and the text itself stays as it was.
  function struckPieces (text) {
    return text.split(/(\s+)/).filter(Boolean).map((part) => {
      const piece = document.createElement('span')
      piece.className = STRIKE_PIECE_CLASS
      piece.textContent = part
      return piece
    })
  }

  function runElement (run) {
    if (!FLAGS.some((flag) => run[flag])) return run.text
    const element = document.createElement('span')
    if (run.strike) element.append(...struckPieces(run.text))
    else element.textContent = run.text
    element.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(' ')
    Object.assign(element.style, flagStyle(run))
    return element
  }

  function checkBox (checked, lineIndex) {
    const box = document.createElement('span')
    box.className = checked ? `${CHECK_CLASS} ${CHECK_DONE_CLASS}` : CHECK_CLASS
    box.dataset.line = String(lineIndex)
    return box
  }

  function bulletElement ([mark, ...runs], lineIndex) {
    const line = document.createElement('div')
    const indent = markerIndentEm(mark)
    Object.assign(line.style, { marginLeft: `${levelIndentEm(mark)}em`, paddingLeft: `${indent}em`, textIndent: `-${indent}em` })
    const bullet = document.createElement('span')
    if (mark.checked === undefined) bullet.textContent = mark.text
    else {
      bullet.append(checkBox(mark.checked, lineIndex))
      if (mark.checked) line.style.opacity = String(DONE_OPACITY)
    }
    Object.assign(bullet.style, { display: 'inline-block', width: `${indent}em`, textIndent: '0' })
    line.append(bullet, ...runs.map((run) => runElement(mark.checked ? { ...run, strike: true } : run)))
    return line
  }

  function sizedLineElement ([mark, ...runs]) {
    const line = document.createElement('div')
    Object.assign(line.style, { fontSize: `${lineScale([mark])}em`, ...(mark.header ? { fontWeight: 'bold' } : { opacity: String(SUBTEXT_OPACITY) }) })
    line.append(...runs.map(runElement))
    return line
  }

  // A trailing empty line needs a second line feed to show, since a single one at the end of a block is dropped.
  function codeBlockElement (lines) {
    const block = document.createElement('div')
    block.className = `${CODE_CLASS} ${CODE_BLOCK_CLASS}`
    block.textContent = lines.join('\n') + (lines[lines.length - 1] === '' ? '\n' : '')
    return block
  }

  const PIECE_BUILDERS = {
    code: (piece) => [codeBlockElement(piece.lines)],
    bullet: (piece) => [bulletElement(piece.runs, piece.index)],
    sized: (piece) => [sizedLineElement(piece.runs)],
    plain: (piece) => piece.runs.map(runElement)
  }

  const notePieces = (lines) => pieceKinds(lines).map((piece) => ({ block: piece.block, empty: piece.empty, content: PIECE_BUILDERS[piece.kind](piece) }))

  // A block ends its own line, so a line break goes only between two plain lines, and before a block that follows an empty line.
  const breaksBefore = (piece, previous) => piece.block ? previous.empty : !previous.block

  function noteContent (text) {
    const pieces = notePieces(parsedText(text))
    return pieces.flatMap((piece, i) => [...(i && breaksBefore(piece, pieces[i - 1]) ? ['\n'] : []), ...piece.content])
  }

  function newTextBox (note, map) {
    const element = document.createElement('div')
    element.className = `${TEXT_CLASS} ${TEXT_BOX_CLASS}`
    element.textContent = note.text
    styleNote(element, note, map)
    return element
  }

  // <lib:slider-row>
  // Generated from lib/slider-row.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global rem, SUDOKUPAD_PURPLE */ // eslint-disable-line no-redeclare
  const SLIDER_TRACK_REM = 0.8
  const SLIDER_THUMB_REM = 1.1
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
  function sliderRowMarkup (sliderRow, shown, { id, label, range, value }) {
    return shown
      ? `<div class="${sliderRow}" title="${label}"><input type="range" id="${id}" aria-label="${label}" tabindex="-1" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}"></div>`
      : `<div class="${sliderRow}" data-empty></div>`
  }

  // The slider rules alone, so a slider outside a tool panel (a menu) is the panel's slider: the track, the thumb and, on the ids named, the wedge and the fade. `fadeSlider` may be left out.
  /** @param {{ sliderRow: string, wedgeSlider: string, fadeSlider?: string }} names */
  function sliderCss ({ sliderRow, wedgeSlider, fadeSlider }) {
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
  // reach the puzzle, so the focus goes back to the page when the pointer is released. `sliders` is the selector of the block that holds the slider inputs.
  /**
   * @param {string} sliders
   * @param {Document} [doc]
   * @param {PageWindow} [win]
   */
  function installSliderGuards (sliders, doc = document, win = window) {
    doc.addEventListener('mousemove', (event) => {
      if (/** @type {Element} */ (event.target).closest(sliders)) event.stopPropagation()
    }, true)
    win.addEventListener('pointerup', () => {
      const focused = /** @type {HTMLElement | null} */ (doc.activeElement)
      if (focused && focused.matches(`${sliders} input`)) focused.blur()
    }, true)
  }
  /* eslint-enable no-unused-vars */
  // </lib:slider-row>
  // <lib:panel>
  // Generated from lib/panel.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // A script that copies in settings-dialog as well has a second `global` naming SUDOKUPAD_PURPLE, which the linter calls a redeclaration.
  /* global rem, SUDOKUPAD_PURPLE, sliderCss */ // eslint-disable-line no-redeclare
  // A tool's purple panel: SudokuPad's outer keypad size (four rows of a 4rem button between 0.15rem margins) as a grid of the nine
  // color buttons shortened to 2.5rem, a gap, a row of three controls at the full 4rem, and the sliders across the rest. A tray sits behind the last two rows; it is placed in
  // their area but takes no cell, so the buttons fill the row.
  const TRAY_COLOR = '#efeaf4'
  const PANEL_BUTTON_REM = 4
  const COLOR_BUTTON_REM = 2.5
  const PANEL_BUTTON_MARGIN_REM = 0.15
  const PANEL_CELL_REM = rem(PANEL_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM)
  const COLOR_CELL_REM = rem(COLOR_BUTTON_REM + 2 * PANEL_BUTTON_MARGIN_REM)
  const PANEL_HEIGHT_REM = 4 * PANEL_CELL_REM
  const PANEL_COLUMNS = 3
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
  function panelCss ({ panel, colorButton, controlButtons, pressButtons, tray, sliders, sliderRow, picker, wedgeSlider, fadeSlider }) {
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
  const SETTINGS_ICON_VIEWBOX = '-1.51 -2.63 27.882 27.882'
  const SETTINGS_ICON = '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'
  const SETTINGS_ICON_SVG = `<svg viewBox="${SETTINGS_ICON_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SETTINGS_ICON}</svg>`
  /* eslint-enable no-unused-vars */
  // </lib:panel>
  const COLOR_LABEL_REM = 1.7
  // The eye is a square that fills the sliders block's height, with its icon a little smaller.
  const HIDE_BUTTON_REM = 2.8
  const HIDE_ICON_REM = 2.2
  const CONTROL_COLUMNS = { [CLEAR_CLASS]: 1, [BACKGROUND_CLASS]: 2, [SETTINGS_CLASS]: 3 }
  const PANEL = '.tool-textanywhere .controls-input'
  // Under the panel's own button rule, which sets a color and background on every button in it.
  const HIDE_ALL = `${PANEL} button.${HIDE_ALL_CLASS}`
  const controlButtons = Object.keys(CONTROL_COLUMNS).map((name) => `${PANEL} button.${name}`).join(', ')
  const hoverShare = (percent) => `color-mix(in srgb, ${SUDOKUPAD_PURPLE} min(100%, calc(${percent}% / var(${NOTE_OPACITY_VAR}))), transparent)`
  const hoverLook = (outlinePercent, fillPercent) => `outline: 1px solid ${hoverShare(outlinePercent)}; outline-offset: 2px; background-image: linear-gradient(${hoverShare(fillPercent)}, ${hoverShare(fillPercent)});`
  const IDLE_NOTE = `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}, .${SELECTED_CLASS})`
  // The tool button's own rules, which a grayed button keeps once the panel's rules are gone.
  const TOOL_BUTTON_CSS = [
    // SudokuPad's CSS fills the paths in a tool button's icon, which would turn the note into a solid square.
    `#control-${TOOL_NAME} :is(path, circle, rect, ellipse) { fill: none !important; }`,
    // The tool bar is a grid and stock buttons have order 0, so Text Anywhere's stays last whenever another is added.
    `.controls-tool #control-${TOOL_NAME} { order: 1; }`
  ].join('\n')
  // What SudokuPad's tool buttons act on (docs/research/sudokupad-custom-tool.md § The right button).
  const PRESS_TYPES = ['mousedown', 'touchstart']

  const TOOL_BUTTON_CONTENT = `<div class="icon">${BUTTON_ICON}</div>Text`

  // A tool that could not start has no button yet (`Framework.addTool` sits inside the feature), so one is made here, with what SudokuPad's own tool buttons hold.
  function toolButtonOrNew () {
    const existing = document.getElementById(`control-${TOOL_NAME}`)
    if (existing) return existing
    const bar = document.querySelector('.controls-tool')
    if (!bar) return null
    const made = document.createElement('button')
    made.id = `control-${TOOL_NAME}`
    made.dataset.control = TOOL_NAME
    made.innerHTML = TOOL_BUTTON_CONTENT
    bar.append(made)
    return made
  }

  let toolButtonGrayed = false
  // The button of a tool that failed stays, grayed. SudokuPad still has the tool and its handlers on the button, so a press is stopped before them.
  function grayToolButton () {
    if (toolButtonGrayed) return
    const button = toolButtonOrNew()
    if (!button) return
    toolButtonGrayed = true
    writeStyle(TOOL_BUTTON_STYLE_ID, TOOL_BUTTON_CSS)
    nameToolButton(button, SCRIPT_NAME, guard.offNote([textTool]))
    for (const type of PRESS_TYPES) {
      window.addEventListener(type, (event) => {
        if (!button.contains(/** @type {Node} */ (event.target))) return
        event.preventDefault()
        event.stopImmediatePropagation()
      }, { capture: true, passive: false })
    }
  }

  const PANEL_CSS = [
    // The notice bar's look, slimmer to fit above a board that reaches high, with an edge that shows on a dark page.
    `.${DELETED_CLASS} { ${NOTICE_BAR_CSS} position: fixed; z-index: ${DELETED_Z}; box-sizing: border-box; padding-block: 3px; border: 1px solid #fff; white-space: nowrap; }`,
    `.${DELETED_CLASS}[hidden] { display: none; }`,
    `.${DELETED_CLASS} button { min-width: ${MIN_TARGET_PX}px; min-height: ${MIN_TARGET_PX}px; width: auto; height: auto; margin: 0; padding: 2px 10px; border: 0; border-radius: 4px; font: inherit; line-height: 1.3; cursor: pointer; }`,
    `.${DELETED_CLASS} button[data-role="undo"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; font-weight: bold; }`,
    `.${DELETED_CLASS} button[data-role="close"] { ${NOTICE_DISMISS_CSS} }`,
    `.${DELETED_CLASS} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`,
    `.${DELETED_SAID_CLASS} { position: fixed; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }`,
    ...panelCss({ panel: PANEL, colorButton: 'button.digit', controlButtons, pressButtons: HIDE_ALL, tray: TRAY_CLASS, sliders: SLIDERS_CLASS, sliderRow: SLIDER_ROW_CLASS, picker: `${CLASS_PREFIX}picker`, wedgeSlider: SIZE_SLIDER, fadeSlider: OPACITY_SLIDER }),
    `${PANEL} button.digit { text-indent: -999em; overflow: hidden; color: transparent; }`,
    `${PANEL} button.digit:not(.current) { background-color: var(--body-bg); }`,
    `${PANEL} button.digit::after { content: "Aa"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-indent: 0; font-size: ${COLOR_LABEL_REM}rem; font-weight: 600; line-height: 1; }`,
    ...COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"]::after { color: var(${colorVar(n)}); }`),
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
    ...COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"] { grid-row: ${Math.ceil(n / PANEL_COLUMNS)} / span 1; grid-column: ${(n - 1) % PANEL_COLUMNS + 1} / span 1; }`),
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
  const SETTINGS_LABEL = 'Text Anywhere settings'
  const controlIcon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  const CLEAR_LABEL = 'Clear all'
  const DELETE_SELECTED_LABEL = 'Delete the selected notes'
  const HIDE_LABEL = 'Hide all notes'
  const SHOW_LABEL = 'Show all notes'
  const EYE_OPEN_ICON = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  const EYE_SHUT_ICON = '<path d="M2 9C6 17 18 17 22 9"/><path d="M4.3 12.1L3.2 14.5M8.5 14.5L7.8 17M15.5 14.5L16.2 17M19.7 12.1L20.8 14.5"/>'
  const CLEAR_ICON = '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>'
  let color = DEFAULT_COLOR
  // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
  const look = readLooks(/** @type {any} */ ({ getData: () => null }))
  let background = false
  // Text Anywhere's color set, or null until its first colors are saved.
  let colorSet = null
  // No note, color choice or look was saved when the page loaded, so the first colors are the starting ones; otherwise the pen colors this install has been showing.
  let freshInstall = false
  let panelParts = []

  const keypad = () => document.querySelector('.controls-input')

  const unmarkColor = () => { for (const button of keypad().querySelectorAll('button.digit.current')) button.classList.remove('current') }

  function changeOpen (change) {
    writeNote(textBox.index, change(textBox.note))
    showPanelValues()
  }

  function setColor (next) {
    color = next
    savedData.setData(COLOR_KEY, color)
  }

  // An explicit change reaches the notes `lookTarget` names and is also the next note's setting (`setNext`); selecting or opening a note sets nothing.
  function applyLook (change, setNext, continuing) {
    setNext()
    const target = lookTarget(textBox, selected)
    if (target === 'open') changeOpen(change)
    else if (target === 'selected') changeSelected(change, continuing)
    else showPanelValues()
  }

  function targetNotes () {
    const target = lookTarget(textBox, selected)
    return target === 'open' ? [textBox.note] : target === 'selected' ? selectedNotes() : null
  }

  const pickColor = (next) => applyLook((note) => ({ ...note, color: next }), () => setColor(next))

  function showColors () {
    writeStyle(COLORS_STYLE_ID, colorSet ? colorSetCss(colorSet.colors, colorVar) : '')
  }

  const snapshotSave = () => snapshotStore(savedData, [COLORS_KEY, ...tableKeys(LOOKS)], () => {
    const wasColorSet = colorSet
    const wasLooks = { ...look }
    return () => {
      colorSet = wasColorSet
      Object.assign(look, wasLooks)
      showPanelValues()
      showColors()
      if (colorSet) refreshPickers(CLASS_PREFIX, (n) => colorSet.colors[n])
      showBoxes()
    }
  })

  function saveColors (next) {
    colorSet = next
    savedData.setData(COLORS_KEY, storedColorSet(colorSet))
    showColors()
    refreshPickers(CLASS_PREFIX, (n) => colorSet.colors[n])
  }

  function showBoxes () {
    boardNotes.run(() => { if (Framework.app.puzzle.currentPuzzle) redraw() })
  }

  function setLook (name, value) {
    const row = lookRow(name)
    look[name] = value
    saveLook(savedData, row, value)
    if (row.redraws) showBoxes()
    if (row.shows) showSliderRows()
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const DIALOG_CSS = [
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    `#${DIALOG_ID} .${CLASS_PREFIX}section-title { font-weight: 600; margin: 4px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-note { display: inline; margin: 0 0 0 8px; font-weight: 400; font-size: 0.85em; opacity: 0.8; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting { display: grid; grid-template-columns: 4.5em 110px 2.5em; column-gap: 8px; align-items: center; margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row { display: flex; align-items: flex-start; gap: 28px; margin: 4px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row .${CLASS_PREFIX}color-block { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-column { margin-top: 4px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting input { width: 100%; min-width: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}under { margin: 0 0 10px ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; white-space: nowrap; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row .${CLASS_PREFIX}section-title { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; width: auto; height: auto; min-width: 0; margin: 0; padding: 4px 4px 6px; line-height: 1.2; border: 2px solid transparent; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick[aria-pressed="true"] { border-color: #000; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 64px; height: 22px; border-radius: 6px; font-weight: 600; line-height: 1; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample[data-cell] { border: 1px solid rgb(0 0 0 / .25); }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-label { font-size: 0.85em; }`,
    `#${DIALOG_ID} input.${CLASS_PREFIX}swatch[data-role="box-custom"] { display: block; margin: 0 0 6px; }`,
    colorBlockCss(CLASS_PREFIX, `#${DIALOG_ID}`),
    // The pulldowns are as wide as their longest option, not as the dialog's column (after colorBlockCss, whose rule they override).
    `#${DIALOG_ID} .${CLASS_PREFIX}color-choice { width: auto; min-width: 0; }`,
    // The block is as wide as its pulldown, so the swatch grid, which takes the block's width, ends where the pulldown does.
    `#${DIALOG_ID} .${CLASS_PREFIX}color-block { justify-content: start; gap: 4px; margin: 4px 0; }`
  ].join('\n')

  const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor)
  const firstColors = (pages) => freshInstall ? startingColors(pages) : penColorSet(readPenColor)
  // A look saved on a fresh install would make it read as an older one at the next load, so its colors are saved with it.
  const keepStartingColors = () => { if (!colorSet && freshInstall) saveColors(startingColors()) }

  // A pasted value is saved and shown at once, whether or not Text Anywhere is current.
  function applyPasted (values) {
    if (COLORS_KEY in values) saveColors(readNoteColorSet(values[COLORS_KEY]))
    else if (LOOKS.some(({ key }) => key in values)) keepStartingColors()
    for (const { name, key } of LOOKS) if (key in values) setLook(name, values[key])
    showPanelValues()
  }

  function openDialog () {
    const { pages, note: paletteNote } = dialogPalette(presets.off)
    let draft = colorSet ?? firstColors(pages)
    let colorsEdited = false
    let draftLooks = Object.fromEntries(LOOKS.map(({ name }) => [name, look[name]]))
    let draftCustom = savedHex(look.boxColor) ?? BOX_WHITE
    const editedLooks = () => changedRows(LOOKS, draftLooks, look)
    const box = settingsUi.run(() => showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => colorsEdited || editedLooks().length > 0,
      snapshot: snapshotSave,
      feature: settingsUi,
      save: () => {
        if (colorsEdited) saveColors(draft)
        else if (editedLooks().length) keepStartingColors()
        for (const { name } of editedLooks()) setLook(name, draftLooks[name])
        showPanelValues()
      },
      copyPaste: {
        // A copy with the saved settings off says so, rather than copy the defaults as if they were saved.
        copied: () => storage.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        upgrade: withNewKeys,
        apply: (values) => {
          applyPasted(values)
          // The draft takes only what was pasted: an edit to anything else is still there for Save.
          draftLooks = withPasted(LOOKS, draftLooks, values)
          if (BOX_KEY in values) draftCustom = savedHex(look.boxColor) ?? draftCustom
          if (COLORS_KEY in values) {
            draft = colorSet
            colorsEdited = false
          }
          draw()
        }
      },
      restore: () => restoreDefaults()
    }), () => null)
    if (!box) return
    // Like Pen Tool Extras: the draft takes the defaults, and Save or Cancel decides.
    const restoreDefaults = () => {
      draftLooks = { ...draftLooks, ...dialogDefaults() }
      draft = startingColors(pages)
      colorsEdited = true
      draw()
    }
    const sliderRowHtml = ({ name, shown, label, range }) => `<div class="${CLASS_PREFIX}slider-setting">` +
      `<label for="${CLASS_PREFIX}setting-${name}">${label}</label>` +
      `<input type="range" id="${CLASS_PREFIX}setting-${name}" data-role="slider" data-look="${name}" min="${range.min}" max="${range.max}" step="${range.step}" value="${draftLooks[name]}">` +
      `<output data-readout="${name}">${draftLooks[name]}</output></div>` +
      `<label class="${CLASS_PREFIX}under"><input type="checkbox" data-role="shown" data-look="${shown}"${draftLooks[shown] ? ' checked' : ''}>Slider in panel</label>`
    const draw = () => {
      const options = presetChoices(draft.preset, presetOptions(pages.length), PRESET_LABELS)
      const html = `<div class="${CLASS_PREFIX}section-title">Colors</div>` +
        `<div class="${CLASS_PREFIX}colors-row">` +
        renderColorBlock({ prefix: CLASS_PREFIX, label: 'Text color preset', options, swatches: COLOR_NUMBERS.map((n) => ({ key: String(n), value: draft.colors[n], label: `Text color ${n}` })) }) +
        `<div class="${CLASS_PREFIX}slider-column">${Object.values(SLIDER_LOOKS).map(sliderRowHtml).join('')}</div></div>` +
        paletteNoteHtml(paletteNote, PRESETS_LEFT_OUT) +
        (draft.missing.length ? `<div data-role="missing-note">${missingColorsText(draft.missing, draft.fromPreset)}</div>` : '') +
        `<div class="${CLASS_PREFIX}font-row"><span class="${CLASS_PREFIX}section-title">Font</span>${renderFontChoice(draftLooks.noteFont)}</div>` +
        renderSamplePicks({ outline: draftLooks.outline, box: draftLooks.boxColor, custom: draftCustom, frame: draftLooks.frame, textColor: draft.colors[color] })
      redrawKeepingFocus(box, () => { box.innerHTML = html })
    }
    draw()
    // A slider is drafted as it moves, and not drawn again, which would end the drag.
    box.addEventListener('input', settingsUi.bind((event) => {
      const target = event.target
      if (!target.matches('input[data-role="slider"]')) return
      const name = target.dataset.look
      const { read } = Object.values(SLIDER_LOOKS).find((slider) => slider.name === name)
      draftLooks[name] = read(Number(target.value))
      box.querySelector(`output[data-readout="${name}"]`).textContent = draftLooks[name]
    }))
    box.addEventListener('change', settingsUi.bind((event) => {
      const target = event.target
      if (target.matches('input[data-role="shown"]')) draftLooks[target.dataset.look] = target.checked
      else if (target.matches('[data-role="color-choice"]')) {
        draft = noteColorSet(target.value, pages, readCellColor, readPenColor)
        colorsEdited = true
        draw()
      } else if (target.matches('[data-role="font-choice"]')) {
        draftLooks.noteFont = readFont(target.value)
        draw()
      } else if (target.matches('[data-role="box-custom"]')) {
        draftCustom = draftLooks.boxColor = hexColor(target.value)
        draw()
      } else if (target.matches('input[data-role="swatch"]')) {
        draft = editedColorSet(draft, Number(target.dataset.key), target.value)
        colorsEdited = true
        draw()
      }
    }))
    box.addEventListener('click', settingsUi.bind((event) => {
      const button = event.target.closest('button[data-role$="-pick"]')
      if (!button) return
      const { role, value } = button.dataset
      if (role === 'outline-pick') draftLooks.outline = readOutline(value)
      else if (role === 'box-pick') draftLooks.boxColor = value === BOX_CUSTOM ? draftCustom : value
      else if (role === 'frame-pick') draftLooks.frame = value === 'on'
      else return
      draw()
    }))
  }

  const BACKGROUND_ON_LABEL = 'Background: on. Click to turn off'
  const BACKGROUND_OFF_LABEL = 'Background: off. Click to turn on'
  const BACKGROUND_MIXED_LABEL = 'Background: on for some selected notes. Click to turn on for all'
  const BACKGROUND_ICON = `<rect class="${BACKGROUND_FILL_CLASS}" x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".22"/><rect x="3" y="5" width="18" height="14" rx="3" stroke-dasharray="3 3"/>${TEXT_GLYPH}`

  const backgroundShown = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes).bg : background
  }

  function showBackground () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${BACKGROUND_CLASS}`))
    if (!button) return
    const shown = backgroundShown()
    const label = shown === null ? BACKGROUND_MIXED_LABEL : shown ? BACKGROUND_ON_LABEL : BACKGROUND_OFF_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', shown === null ? 'mixed' : String(shown))
  }

  function setBackground (on) {
    background = on
    savedData.setData(BACKGROUND_KEY, on)
  }

  function pressBackground () {
    const on = backgroundShown() !== true
    applyLook(({ bg, ...rest }) => on ? { ...rest, bg: true } : rest, () => setBackground(on))
  }

  const panelValues = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes) : { color, width: look.width, opacity: look.opacity }
  }

  // `read` puts a value off the slider's steps on the default, where the row's reader would refuse it: a slider always sets a look.
  const SLIDER_LOOKS = {
    [SIZE_SLIDER]: { name: 'width', shown: 'sizeShown', label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
    [OPACITY_SLIDER]: { name: 'opacity', shown: 'opacityShown', label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, change: (value) => (note) => ({ ...note, opacity: value }) }
  }

  // A width the panel shows for a note is that note's, scaled to this grid; the next note's is saved in 9x9 units.
  const setNextLook = (name, value) => setLook(name, name === 'width' && targetNotes() ? readWidth(nextNoteWidth(value, gridSize())) : value)

  function slideLook (input) {
    const { name, read, change } = SLIDER_LOOKS[input.id]
    const value = read(Number(input.value))
    applyLook(change(value), () => setNextLook(name, value), true)
  }

  function stepSize (direction, steps = 1) {
    for (let i = 0; i < steps; i++) {
      // The next note takes the first note's new size, as the panel shows it.
      const next = sizeStep(panelValues().width, direction)
      applyLook((note) => steppedNote(note, direction), () => setNextLook('width', readWidth(next)), true)
    }
    showPanelValues()
  }

  // A hidden slider keeps an empty row so the other keeps its place.
  const sliderRowsMarkup = () => Object.entries(SLIDER_LOOKS)
    .map(([id, { name, shown, label, range }]) => sliderRowMarkup(SLIDER_ROW_CLASS, look[shown], { id, label, range, value: look[name] })).join('')

  function showSliderRows () {
    // A paste while another tool is current has no panel on the page.
    const sliderRows = document.querySelector(`.${SLIDER_ROWS_CLASS}`)
    if (sliderRows) sliderRows.innerHTML = sliderRowsMarkup()
  }

  function showPanel () {
    const tray = document.createElement('div')
    tray.className = TRAY_CLASS
    const clear = document.createElement('button')
    clear.className = CLEAR_CLASS
    clear.innerHTML = controlIcon(CLEAR_ICON)
    clear.addEventListener('click', textTool.bind(() => {
      setNotesHidden(false)
      if (selected.length) deleteSelected()
      else confirmClear()
    }))
    const settings = document.createElement('button')
    settings.className = SETTINGS_CLASS
    settings.title = SETTINGS_LABEL
    settings.setAttribute('aria-label', SETTINGS_LABEL)
    settings.innerHTML = SETTINGS_ICON_SVG
    settings.addEventListener('click', settingsUi.bind(openDialog))
    const backgroundButton = document.createElement('button')
    backgroundButton.className = BACKGROUND_CLASS
    backgroundButton.innerHTML = controlIcon(BACKGROUND_ICON)
    backgroundButton.addEventListener('click', textTool.bind(pressBackground))
    const hideAll = document.createElement('button')
    hideAll.className = HIDE_ALL_CLASS
    hideAll.addEventListener('click', textTool.bind(() => setNotesHidden(!notesHidden)))
    const sliderRows = document.createElement('div')
    sliderRows.className = SLIDER_ROWS_CLASS
    sliderRows.innerHTML = sliderRowsMarkup()
    const sliders = document.createElement('div')
    sliders.className = SLIDERS_CLASS
    sliders.append(sliderRows, hideAll)
    // Arrow keys on a slider end in a change.
    sliders.addEventListener('change', textTool.bind(() => {
      releaseHeld()
      returnFocusToNote()
    }))
    sliders.addEventListener('input', textTool.bind((event) => slideLook(event.target)))
    panelParts = [tray, clear, backgroundButton, ...(settingsUi.off ? [] : [settings]), sliders]
    keypad().append(...panelParts)
    showHideAllLook()
    showPanelValues()
  }

  function showPanelValues () {
    if (!panelParts[0]?.isConnected) return
    const looks = panelValues()
    unmarkColor()
    if (looks.color !== null) keypad().querySelector(`button[data-key="${looks.color}"]`).classList.add('current')
    // A slider the dialog hid has no element; one shown and missing throws into the feature guard.
    if (look.sizeShown) { const slider = /** @type {HTMLInputElement} */ (document.getElementById(SIZE_SLIDER)); slider.value = looks.width }
    if (look.opacityShown) { const slider = /** @type {HTMLInputElement} */ (document.getElementById(OPACITY_SLIDER)); slider.value = looks.opacity }
    showBackground()
    const clear = /** @type {HTMLElement} */ (document.querySelector(`.${CLEAR_CLASS}`))
    const label = selected.length ? DELETE_SELECTED_LABEL : CLEAR_LABEL
    clear.title = label
    clear.setAttribute('aria-label', label)
  }

  function hidePanel () {
    for (const part of panelParts) part.remove()
    panelParts = []
  }

  function installColorPickers () {
    installHoldToEdit({ prefix: CLASS_PREFIX, tool: TOOL_NAME, label: 'Text color', colorOf: (n) => colorSet.colors[n], save: (n, value) => saveColors(editedColorSet(colorSet, Number(n), value)), guard: (toggle) => textTool.run(toggle) })
  }

  // A left press in progress: `start` is the index of the note it began on, or -1 for none; `points` its points on the screen, and `pending` those its
  // moves reached since the last frame; `samples` the pointer's `[x, y, time]` of the last SPEED_WINDOW_MS, and `settle` the timer that draws the move again once
  // that window has passed with the pointer still; `move` the notes it moves (each with its index and the note as it was at the press), or null; `shift` and `detail`
  // the press's Shift key and click count; and `rectangle`, the selection rectangle's element once a press on no note has dragged.
  let drag = null
  // Whether a press that Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
  let pressHeld = false
  // A right-drag in progress: the last point it reached, the points its moves reached since the last frame, and the notes it has touched, which go on its release.
  // The right button's `buttons` bit holds it.
  let erasing = null
  // The note open for typing: the index of the text it reopened, or -1 for a new one, the note and its element, which the solver types in.
  let textBox = null
  let handles = []
  // A drag of a resize handle: the note's index in `puzzleNotes`, the note as it was at the press, the corner dragged, the opposite corner on
  // the screen, the dragged corner's offset from the pointer at the press, and the point the last move reached, or null.
  let resizing = null
  // True from a press that only finished a text box until its release, so the press does nothing else on the page.
  let pressFinishedText = false
  let endedByEnter = false
  let puzzleNotes = []
  let selected = []
  // The selection a rectangle being dragged would leave at its release, outlined in place of the selection; null with no rectangle.
  let previewed = null
  const reported = new Set()
  // Each drawn note's element is kept on the note under a symbol, which a spread copies and JSON leaves out, so a moved, recolored or retyped note keeps
  // its element and no save stores it. Its scroll position is kept the same way, for an element put back in the page, which starts unscrolled.
  const NOTE_ELEMENT = Symbol('note element')
  const SCROLL = Symbol('scroll')
  const shownNotes = new WeakMap()
  let groups = null
  let layerFont = ''
  let lastLayout = ''

  const selectedNotes = () => selected.map((i) => puzzleNotes[i])

  // Pointer work waits for the next frame, so a mouse that sends several moves a frame costs one update. Each kind of work keeps only its latest call.
  // Each kind of work belongs to a feature: a note placed again is the notes', and a gesture's work is the tool's.
  const frameWork = new Map()
  let frameRequest = 0
  function runFrame () {
    window.cancelAnimationFrame(frameRequest)
    frameRequest = 0
    const work = [...frameWork.values()]
    frameWork.clear()
    for (const run of work) run()
  }
  function inFrame (kind, run, feature = textTool) {
    frameWork.set(kind, () => feature.run(run))
    if (!frameRequest) frameRequest = window.requestAnimationFrame(runFrame)
  }
  // A release, or anything else that ends a gesture, first does the work its last moves are waiting on.
  function flushFrame () {
    if (frameRequest) runFrame()
  }

  const layoutKey = (map) => JSON.stringify([map.matrix, map.box, window.innerWidth, window.innerHeight])

  // The board moves and scales with the window and SudokuPad's layout, which sets the styles of the board and the boxes round it, so the notes are
  // placed again whenever those change, and the board or the window has moved. A scroll of the page moves the board under the notes' layer, which stays on the window,
  // and writes no attribute, so it is heard on its own.
  const watchedBoards = new WeakSet()
  const placeIfMoved = () => { if (layoutKey(boardMap()) !== lastLayout) renderNotes() }
  const placeSoon = () => inFrame('place', placeIfMoved, boardNotes)

  function watchBoard (svg) {
    if (watchedBoards.has(svg)) return
    watchedBoards.add(svg)
    const mutations = new window.MutationObserver(placeSoon)
    for (let box = svg; box && box !== document.body; box = box.parentElement) mutations.observe(box, { attributes: true, attributeFilter: ['style', 'class', 'viewBox', 'width', 'height', 'transform'] })
    window.addEventListener('scroll', placeSoon, { passive: true })
  }

  const notesOnBoard = (map) => puzzleNotes.map((note) => boardView(note, map.toBoard))

  function noteGroups (layer) {
    if (groups?.board.parentNode !== layer) {
      const [board, screen] = [BOARD_NOTES_CLASS, SCREEN_NOTES_CLASS].map((name) => Object.assign(document.createElement('div'), { className: name }))
      layer.prepend(board, screen)
      groups = { board, screen, css: '' }
    }
    return groups
  }

  // A board change is this one style write: the notes on the board keep their own styles in board units.
  function placeBoardGroup (map) {
    const css = `transform: matrix(${map.matrix.join(', ')}); ${PIXEL_VAR}: ${1 / map.scale}px;`
    if (css === groups.css) return
    groups.board.style.cssText = css
    groups.css = css
  }

  // A note on the board is placed in board units, in the group that carries the board's transform; a fixed one in screen pixels at the board's scale.
  function showNote (element, note, map, backdrop = backdropOf(note, map)) {
    const shown = shownNotes.get(element) ?? {}
    if (shown.text !== note.text) element.replaceChildren(...noteContent(note.text))
    const ink = noteInk(note, backdrop)
    const style = note.fixed ? noteStyle(note, drawnPoint(note), map.scale, backdrop, look, ink) : noteStyle(note, note.at, 1, backdrop, look, ink)
    const drawn = JSON.stringify(style)
    if (drawn !== shown.drawn) {
      applyNoteStyle(element, style)
      element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
    }
    shownNotes.set(element, { ...shown, note, text: note.text, drawn })
  }

  // Puts each group's notes in the order of `puzzleNotes`, moving only the elements out of place. The elements it put back in the page.
  function orderNotes (notes) {
    const kept = new Set(notes.map(({ element }) => element))
    for (const group of [groups.board, groups.screen]) for (const child of [...group.children]) if (!kept.has(child)) child.remove()
    const inserted = []
    for (const group of [groups.board, groups.screen]) {
      let next = group.firstChild
      for (const { element, note } of notes) {
        if ((note.fixed ? groups.screen : groups.board) !== group) continue
        if (element === next) {
          next = next.nextSibling
          continue
        }
        group.insertBefore(element, next)
        inserted.push(element)
      }
    }
    return inserted
  }

  // A note's size depends on these, on the layer's font, and on the board's scale for a fixed note, which is drawn in screen pixels.
  const measuredFor = (note, map) => JSON.stringify([note.text, note.size, note.box, Boolean(note.bg), look.outline, layerFont, note.fixed ? map.scale : null])

  // Measures the notes whose size may have changed, every read before every write: whether its text runs past its box, then, with its scroll bar's
  // room settled, its text's size in board units.
  function measureNotes (notes, map) {
    const stale = notes.filter(({ element, note }) => shownNotes.get(element).measured !== measuredFor(note, map))
    const rooms = stale.map(({ element }) => scrollRoom(element))
    stale.forEach(({ element }, i) => element.classList.toggle(SCROLLS_CLASS, rooms[i] > 1))
    const boxes = stale.map(({ element, note }) => contentBox(element, note.fixed ? 1 : map.scale))
    stale.forEach(({ element, note }, i) => {
      note[DRAWN_SIZE] = [boxes[i].right - boxes[i].left, boxes[i].bottom - boxes[i].top].map((side) => side / map.scale)
      shownNotes.get(element).measured = measuredFor(note, map)
    })
    return stale
  }

  // The open note's element, its outline, the selection outlines, the handles and the selection rectangle sit in the layer beside the two groups, where a redraw leaves them, so the note
  // keeps the focus. Each note keeps its element, and only what changed is written: a board change is one write to the board group.
  function renderNotes () {
    const layer = notesLayer()
    const svg = boardSvg()
    watchBoard(svg)
    const map = boardMap()
    lastLayout = layoutKey(map)
    shadedFor = shadeKey()
    const font = noteFontFamily(look.noteFont, window.getComputedStyle(svg).fontFamily)
    if (font !== layerFont) layer.style.fontFamily = layerFont = font
    noteGroups(layer)
    placeBoardGroup(map)
    const claimed = new Set()
    const notes = puzzleNotes.flatMap((note, index) => {
      if (textBox && textBox.index === index) return []
      if (!note[NOTE_ELEMENT] || claimed.has(note[NOTE_ELEMENT])) note[NOTE_ELEMENT] = Object.assign(document.createElement('div'), { className: TEXT_CLASS })
      const element = note[NOTE_ELEMENT]
      claimed.add(element)
      showNote(element, note, map)
      element.classList.toggle(SELECTED_CLASS, selected.includes(index))
      return [{ element, note, index }]
    })
    const inserted = orderNotes(notes)
    // The color behind a note comes from where its middle is, which its drawn size sets, so a note is styled again once measured.
    for (const { element, note } of measureNotes(notes, map)) showNote(element, note, map)
    for (const element of inserted) element.scrollTop = shownNotes.get(element).note[SCROLL] ?? 0
    if (!drag?.move && !resizing) showFixedReachable(notes, map)
    if (drag?.move) showMove(drag, map)
    if (textBox) showTextBox(map)
    else showHandles(drag?.move ? null : selectedBox(map))
    if (!drag?.move) showSelection(map)
    if (hoverPoint) showHover()
    placeDeletedBar()
  }

  // A fixed note the window or the layout has put out of reach is drawn at the nearest point inside the window, and its stored
  // point is left as it is: a short-lived small window (devtools opened, a window snap) never moves a note for good. Only the solver's own move or resize saves
  // a new point. A note being dragged or resized is left to follow the pointer, and is drawn in reach once it is let go.
  function showFixedReachable (notes, map) {
    const fixed = notes.filter(({ note }) => note.fixed)
    if (fixed.length === 0) return
    for (const { element, note } of fixed) {
      const point = reachOf(note, map)
      if (point[0] === note.fixed[0] && point[1] === note.fixed[1]) delete note[SHOWN_AT]
      else note[SHOWN_AT] = { from: note.fixed, point }
      showNote(element, note, map)
    }
  }

  function reachOf (note, map) {
    const { left, right, top, bottom } = noteScreenBox(note, map, look.outline)
    const win = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    // The box is where the note is drawn now, which may not be its stored point, so the middle is taken from the stored point by the box's own offset from the drawn one.
    const drawn = drawnPoint(note)
    const toMiddle = noteMiddle(note, map, look.outline).map((v, i) => v - drawn[i])
    const reached = reachablePoint(note.fixed.map((v, i) => v + toMiddle[i]), [right - left, bottom - top], win)
    return roundPoint(reached.map((v, i) => v - toMiddle[i]))
  }

  // Restyles the open note and puts the handles on its corners. The note is shown moved in from the window's edge when its box would cross it: the view of it,
  // `textBox.shift`, is a translation of its element, and its note's point is never changed.
  function showTextBox (map) {
    const { element, note } = textBox
    element.style.translate = ''
    styleNote(element, note, map)
    element.classList.toggle(EMPTY_CLASS, typedText(element) === '')
    markScrolling(element)
    const { left, top, right, bottom } = element.getBoundingClientRect()
    const shift = viewShift({ left, top, right, bottom }, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
    element.style.translate = `${shift[0]}px ${shift[1]}px`
    textBox.shift = shift
    textBox.box = { left: left + shift[0], top: top + shift[1], right: right + shift[0], bottom: bottom + shift[1] }
    showHandles(textBox.box)
    showSelection(map)
    showEdgeCursor(hoverPoint)
  }

  const cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => (corner[i] < 0) !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i])

  const selectedBox = (map) => selected.length === 1 ? noteScreenBox(puzzleNotes[selected[0]], map, look.outline) : null

  function placeOver (element, { left, top, right, bottom }, offset = [0, 0]) {
    Object.assign(element.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` })
  }

  function showSelection (map, offset = [0, 0]) {
    const outlines = textBox ? [{ box: textBox.box, color: noteInk(textBox.note, backdropOf(textBox.note, map)) }] : (previewed ?? selected).map((index) => ({ box: noteScreenBox(puzzleNotes[index], map, look.outline) }))
    const layer = notesLayer()
    const shown = [...layer.querySelectorAll(`.${SELECTION_CLASS}`)]
    for (const element of shown.slice(outlines.length)) element.remove()
    outlines.forEach(({ box, color }, i) => {
      const element = /** @type {HTMLElement} */ (shown[i] ?? layer.appendChild(Object.assign(document.createElement('div'), { className: SELECTION_CLASS })))
      element.classList.toggle(OPEN_OUTLINE_CLASS, Boolean(color))
      element.style.outlineColor = color ?? ''
      placeOver(element, box, offset)
    })
  }

  const cornerCursor = (corner) => corner[0] * corner[1] > 0 ? 'nwse-resize' : 'nesw-resize'

  // Every element on the page shows `cursor` until this is called with null, so a drag keeps its cursor when the pointer runs ahead of what it drags.
  function holdCursor (cursor) {
    const root = document.documentElement
    root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null)
    if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR)
    else root.style.setProperty(HELD_CURSOR_VAR, cursor)
  }

  function showHandles (box) {
    if (!box) {
      for (const { element } of handles) element.remove()
      handles = []
      return
    }
    if (handles.length === 0) {
      handles = Object.values(CORNERS).map((corner) => {
        const element = document.createElement('div')
        element.className = `${HANDLE_CLASS} ${ENTERING_CLASS}`
        element.style.cursor = cornerCursor(corner)
        element.addEventListener('mousedown', textTool.bind((event) => startResize(event, corner)))
        element.addEventListener('dblclick', textTool.bind(resetSize))
        element.addEventListener('touchstart', (event) => event.stopPropagation())
        notesLayer().append(element)
        return { element, corner }
      })
      // A layout read settles the handles at opacity 0, and dropping the class then is what fades them in.
      window.getComputedStyle(handles[0].element).getPropertyValue('opacity')
      for (const { element } of handles) element.classList.remove(ENTERING_CLASS)
    }
    for (const { element, corner } of handles) {
      const [x, y] = cornerPoint(box, corner)
      element.style.left = `${roundToTenth(x - HANDLE_PX / 2)}px`
      element.style.top = `${roundToTenth(y - HANDLE_PX / 2)}px`
    }
  }

  // A note's text box, inside its padding, on the screen. `unit` is screen pixels per pixel of the note's own box: the board's scale for a note on the board.
  function contentBox (element, unit = 1) {
    const { left, top, right, bottom } = element.getBoundingClientRect()
    const style = window.getComputedStyle(element)
    const pad = (side) => parseFloat(style[`padding${side}`]) * unit
    return { left: left + pad('Left'), top: top + pad('Top'), right: right - pad('Right'), bottom: bottom - pad('Bottom') }
  }

  const readNote = (index) => textBox ? textBox.note : puzzleNotes[index]

  function writeNote (index, note) {
    if (textBox) {
      textBox.note = note
      showTextBox(boardMap())
    } else {
      puzzleNotes[index] = note
      renderNotes()
    }
  }

  const resizedIndex = () => textBox ? textBox.index : selected.length === 1 ? selected[0] : null

  // A press on a handle, with any button, keeps the note's focus and never reaches SudokuPad; only the left button resizes.
  function startResize (event, corner) {
    event.preventDefault()
    event.stopPropagation()
    const index = resizedIndex()
    if (event.button !== PRIMARY_BUTTON || index === null) return
    endNudge()
    pressHeld = true
    const note = readNote(index)
    const element = textBox ? textBox.element : note[NOTE_ELEMENT]
    const unit = textBox || note.fixed ? 1 : boardMap().scale
    const box = contentBox(element, unit)
    const [x, y] = eventPoint(event)
    const shift = textBox?.shift ?? [0, 0]
    const grabbed = cornerPoint(box, corner)
    const anchor = cornerPoint(box, corner, true).map((v, i) => v - shift[i])
    const autoSize = unresizedSize(element, unit)
    resizing = { index, note, corner, anchor, offset: [grabbed[0] - x, grabbed[1] - y], autoSize, to: null }
    holdCursor(cornerCursor(corner))
  }

  // The size in board units the note has with no box, measured live because a typed or resized note's stored size is stale. Clearing the box styles for one synchronous
  // read paints nothing between, but resets the scroll, so it is put back.
  function unresizedSize (element, unit) {
    const { style } = element
    const kept = ['width', 'height', 'maxWidth', 'maxHeight'].map((name) => [name, style[name]])
    const { scrollTop } = element
    kept.forEach(([name]) => { style[name] = '' })
    const box = contentBox(element, unit)
    kept.forEach(([name, value]) => { style[name] = value })
    element.scrollTop = scrollTop
    return [box.right - box.left, box.bottom - box.top].map((side) => side / boardMap().scale)
  }

  // A release the page never saw leaves the button up on the next move, which ends the resize.
  function resizeMove (event) {
    if (!resizing) return
    event.stopImmediatePropagation()
    const released = !(event.buttons & PRIMARY_HELD)
    if (released || resizedIndex() === null) {
      // A resize Ctrl's tool switch ended still has its button down, so its press stays held.
      if (released) pressHeld = false
      loseResize(event)
      return
    }
    if (resizing.cancelled) return
    resizing.to = eventPoint(event)
    inFrame('resize', showResize)
  }

  function showResize () {
    if (!resizing?.to || resizing.cancelled) return
    const { index, note, corner, anchor, offset, autoSize, to } = resizing
    const map = boardMap()
    // The anchor is where the note's box lies without the view shift of an open note, so the pointer is taken out of that shift too.
    const shift = textBox?.shift ?? [0, 0]
    const resized = resizedNote(note, anchor, [to[0] + offset[0] - shift[0], to[1] + offset[1] - shift[1]], map, corner, autoSize)
    writeNote(index, resized)
  }

  // A pointer lost mid-resize cancels it as Escape does, so nothing the release never confirmed is saved.
  function loseResize (event) {
    if (!resizing.cancelled && resizedIndex() !== null) cancelResize()
    endResize(event)
  }

  function endResize (event) {
    if (!resizing) return
    event?.stopImmediatePropagation()
    flushFrame()
    const { index, note, cancelled } = resizing
    resizing = null
    holdCursor(null)
    if (cancelled || textBox || String(puzzleNotes[index]?.box) === String(note.box)) return
    // The note as it was at the press is the notes before the resize; the drag's moves changed only it.
    const before = puzzleNotes.slice()
    before[index] = note
    keepDrawnPoints([index], boardMap())
    renderNotes()
    snapToPixels([index])
    saveNotes(before)
  }

  function resetSize () {
    const index = resizedIndex()
    if (index === null) return
    const note = readNote(index)
    if (!textBox && !note.box) return
    const before = puzzleNotes.slice()
    writeNote(index, autoSized(note))
    if (!textBox) {
      snapToPixels([index])
      saveNotes(before)
    }
  }

  const scrollRoom = (element) => element.scrollHeight - element.clientHeight
  // A pixel of rounding is not text past the box.
  function markScrolling (element) {
    element.classList.toggle(SCROLLS_CLASS, scrollRoom(element) > 1)
  }

  // Whether the notes are hidden by the eye. Not saved, so a reload shows them, and not an undo step.
  let notesHidden = false

  function showHideAllLook () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${HIDE_ALL_CLASS}`))
    if (!button) return
    const label = notesHidden ? SHOW_LABEL : HIDE_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(notesHidden))
    button.innerHTML = controlIcon(notesHidden ? EYE_SHUT_ICON : EYE_OPEN_ICON)
  }

  // Hiding closes the open note and ends the selection, so nothing is left to act on unseen. A hidden note can be neither hit nor snapped to: no gesture can reach one.
  function setNotesHidden (hide) {
    if (hide === notesHidden) return
    if (hide && textBox) finishText()
    notesHidden = hide
    notesLayer().classList.toggle(HIDDEN_CLASS, hide)
    if (hide) select([])
    else redraw()
    showHideAllLook()
  }

  // The note an event's target is in, or null; only while Text Anywhere is current is a note ever the target.
  const noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID} .${TEXT_CLASS}`) : null

  // The note the wheel is over. Under another tool the notes take no pointer, so the topmost drawn note whose box holds the point answers, unless a
  // dialog, the menu drawer, a script's popup menu or the deleted bar, which sit above the notes, is the wheel's target.
  function wheelNote (event) {
    if (notesLayer().classList.contains(ACTIVE_CLASS)) return noteOf(event)
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return null
    return noteAt(eventPoint(event), 0)
  }

  // The topmost drawn note whose screen box, grown by `margin` px, holds `point`, as its element, or null. The notes on the board are under the fixed ones.
  function noteAt (point, margin) {
    if (notesHidden) return null
    const map = boardMap()
    const drawn = puzzleNotes.filter((note) => note[NOTE_ELEMENT]?.isConnected)
    const onTop = [...drawn.filter((note) => !note.fixed), ...drawn.filter((note) => note.fixed)]
    return onTop[noteAtPoint(onTop.map((note) => noteScreenBox(note, map, look.outline)), point, margin)]?.[NOTE_ELEMENT] ?? null
  }

  const indexOfNote = (element) => element ? puzzleNotes.findIndex((note) => note[NOTE_ELEMENT] === element) : -1

  const pressedNote = (event) => noteOf(event) ?? noteAt(eventPoint(event), HIT_MARGIN_PX)

  // A note within the hit margin of the pointer but not under it shows its hover look from a class, since :hover needs the pointer on the element.
  let hoverPoint = null
  function showHover () {
    const layer = notesLayer()
    const near = hoverPoint && layer.classList.contains(ACTIVE_CLASS) && !drag && !erasing && !resizing ? noteAt(hoverPoint, HIT_MARGIN_PX) : null
    for (const element of layer.querySelectorAll(`.${HOVERED_CLASS}`)) if (element !== near) element.classList.remove(HOVERED_CLASS)
    near?.classList.add(HOVERED_CLASS)
  }

  const WHEEL_UNITS = { [window.WheelEvent.DOM_DELTA_LINE]: (element) => parseFloat(window.getComputedStyle(element).fontSize) * LINE_HEIGHT, [window.WheelEvent.DOM_DELTA_PAGE]: (element) => element.clientHeight }

  // The wheel over a note with text past its box scrolls it, under any tool, and never reaches SudokuPad, until the note can scroll no further that
  // way; Ctrl+wheel stays the browser's zoom.
  function scrollNote (event) {
    if (event.ctrlKey || event.deltaY === 0) return
    const element = wheelNote(event)
    if (!element || !element.classList.contains(SCROLLS_CLASS)) return
    const room = event.deltaY < 0 ? element.scrollTop : scrollRoom(element) - element.scrollTop
    if (room < 1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    element.scrollTop += event.deltaY * (WHEEL_UNITS[event.deltaMode]?.(element) ?? 1)
    const note = shownNotes.get(element)?.note
    if (note) note[SCROLL] = element.scrollTop
  }

  function redraw () {
    renderNotes()
    showPanelValues()
  }

  function select (indices) {
    selected = [...new Set(indices)].sort((a, b) => a - b)
    if (selected.length === 0) stopHold()
    redraw()
  }

  // The solver loses work they think is kept, so each failure is shown once a page in SudokuPad's own dialog. Its
  // showDialog does nothing while another dialog is open, so the failure is shown at the next save instead.
  function report (message, id = message) {
    console.warn(`text-anywhere: ${message}`)
    if (reported.has(id) || document.querySelector('.dialog-overlay')) return
    reported.add(id)
    textTool.run(() => Framework.showDialog({
      parts: [{ tag: 'text', content: message }, { tag: 'options', options: [{ tag: 'button', content: OK_LABEL }] }],
      centerOverBoard: true
    }))
  }

  function forgetParsedTexts () {
    const texts = new Set(puzzleNotes.map((note) => note.text))
    for (const text of parsedTexts.keys()) if (!texts.has(text)) parsedTexts.delete(text)
  }

  const savedNotes = noteSession({ store: savedData, report })

  function writeNotes (notes = puzzleNotes) {
    forgetParsedTexts()
    savedNotes.save(notes)
  }

  // The notes as the undo marks on SudokuPad's undo stack describe them (lib/undo-marks.js). Used only while the undo marks feature is on.
  const marks = createMarkTimeline({ pen: UNDO_MARK.pen })
  const marking = () => !undoMarks.off

  // A gesture that finished with notes unlike `before` sends one undo mark carrying the change; the notes in memory already hold it.
  function sendMark (before) {
    const change = diffItems(before, puzzleNotes)
    if (change.length === 0) return
    loadedMarks = null
    marks.record(puzzleNotes, change)
    undoMarks.run(() => sendUndoMark(Framework.app, UNDO_MARK))
  }

  // Any edit after a Restart ends what Undo can bring back. `before`, the notes before a gesture that sends an undo mark, is given by that gesture only; any other
  // edit has no mark, so it becomes part of the starting set the marks apply to.
  function saveNotes (before) {
    savedNotes.dropRestarted()
    writeNotes()
    if (!marking()) return
    if (before) {
      sendMark(before)
      return
    }
    // An edit with no mark of its own is part of the starting set, so what a gesture in progress held is no longer what its mark would change.
    gestureHold.drop()
    loadedMarks = null
    if (textBox) textBox.before = puzzleNotes.slice()
    marks.retarget(puzzleNotes)
    savedNotes.saveChanges(marks.snapshot())
  }

  // The notes before the slider drag, held key or nudge in progress; its release sends one mark for all of its saves.
  const gestureHold = noteHold()

  // A change a gesture is still making is saved as it goes, with no mark.
  function saveHeld () {
    savedNotes.dropRestarted()
    writeNotes()
  }

  // The gesture ended: one undo mark for everything it changed since `gestureHold.start`.
  function releaseHeld () {
    const before = gestureHold.end()
    if (before) saveNotes(before)
  }

  // An Undo or Redo of a mark, or a load of the stack, changed the notes the marks describe: they are shown, and saved as the notes now.
  function showMarkedNotes () {
    gestureHold.drop()
    endGesture()
    if (textBox) closeTextBox()
    const chosen = selectedNotes()
    puzzleNotes = marks.shown().slice()
    selected = chosen.map((note) => puzzleNotes.indexOf(note)).filter((i) => i !== -1)
    writeNotes()
    // A held Undo key or a replay playing acts many times a frame, and the notes are drawn once.
    inFrame('undoMarks', redraw, undoMarks)
  }

  function followMarks ({ changed, save, rebuilt }) {
    // SudokuPad's saved progress can arrive after the puzzle loaded, so the stack read at the load was not final.
    if (rebuilt && loadedMarks) reconcileMarks(loadedMarks)
    if (save) savedNotes.saveChanges(marks.snapshot())
    if (changed) showMarkedNotes()
  }

  // What the last load read: the notes saved, and the record (starting set and changes) they came with, kept until a gesture or Restart.
  let loadedMarks = null

  // Shows the record's notes for the stack as it is now. A reload soon after a gesture can come before SudokuPad has saved the gesture's mark, while the saved notes already
  // hold it: they are then an edit with no mark, what is shown, and the starting set is what they were before the marks still on the stack, so no mark's change is applied twice.
  function reconcileMarks ({ saved, record }) {
    marks.load(record)
    marks.rebuild(Framework.app.puzzle.undoStack)
    if (JSON.stringify(marks.shown()) !== JSON.stringify(saved)) {
      marks.retarget(saved)
      savedNotes.saveChanges(marks.snapshot())
    }
  }

  // The puzzle's saved notes are the starting set unless it has a saved record of its own: notes saved before undo marks existed show with no mark on the stack.
  function loadMarks () {
    if (!marking()) return
    undoMarks.run(() => {
      const saved = puzzleNotes
      const record = savedNotes.loadChanges()
      marks.load(record ? { start: readNotes(record.start).notes, changes: record.changes } : { start: saved })
      // Saved notes the record does not describe (planted, or saved by an older Text Anywhere) are a starting set of their own, and the record goes.
      if (record && !marks.accounts(saved)) {
        marks.load({ start: saved })
        savedNotes.saveChanges(marks.snapshot())
      }
      loadedMarks = { saved, record: marks.snapshot() }
      reconcileMarks(loadedMarks)
      puzzleNotes = marks.shown().slice()
    })
  }

  // A change that goes on (a slider's input events, a held size key) is saved as it goes and sends its one mark at its release; any other is one mark now.
  function changeSelected (change, continuing) {
    gestureHold.start(puzzleNotes)
    for (const i of selected) puzzleNotes[i] = change(puzzleNotes[i])
    if (continuing) saveHeld()
    else releaseHeld()
    redraw()
  }

  function keepNotes (keep) {
    const kept = []
    const stillSelected = []
    const marks = puzzleNotes.map((note, i) => keep(note, i))
    puzzleNotes.forEach((note, i) => {
      if (!marks[i]) return
      if (selected.includes(i)) stillSelected.push(kept.length)
      kept.push(note)
    })
    const removed = kept.length !== puzzleNotes.length
    puzzleNotes = kept
    selected = stillSelected
    if (removed) keepMarked(marks)
    return removed
  }

  function keepMarked (marks) {
    const next = followKept({ textBoxIndex: textBox ? textBox.index : null, resizing }, marks)
    if (textBox) textBox.index = next.textBoxIndex
    resizing = next.resizing
  }

  function deleteSelected () {
    // Cancelled before the notes go, while its indexes still hold, so its release does nothing.
    if (pressCancelledByDelete(drag)) cancelDrag()
    // A resize in progress is put back first, so Undo returns the note as it was at the press.
    if (resizing && !resizing.cancelled) cancelResize()
    const gone = selected
    const before = puzzleNotes.slice()
    deleteNotes((_, i) => !gone.includes(i))
    saveNotes(before)
    redraw()
  }

  // The last delete, held for its bar's Undo; null once undone, closed, timed out or dropped. It is never saved and never a SudokuPad undo step.
  let deleted = null
  let deletedTimer
  const noteKey = (note) => note[NOTE_ELEMENT]

  function deleteNotes (keep) {
    const before = puzzleNotes
    if (!keepNotes(keep)) return false
    deleted = heldDelete(before, puzzleNotes, noteKey)
    showDeletedBar()
    return true
  }

  const DELETED_BAR_KEYS = ['Enter', ' ', 'Tab', 'Shift']
  const deletedBar = () => /** @type {HTMLElement | null} */ (document.querySelector(`.${DELETED_CLASS}`))

  // The announcing region is on the page before the first delete: a screen reader misses text that arrives with its region.
  function buildDeletedBar () {
    const bar = Object.assign(document.createElement('div'), { className: DELETED_CLASS, hidden: true })
    bar.setAttribute('role', 'group')
    bar.setAttribute('aria-label', 'Deleted notes')
    const message = document.createElement('span')
    const button = (role, content, press) => {
      const made = Object.assign(document.createElement('button'), { type: 'button', textContent: content })
      made.dataset.role = role
      made.addEventListener('click', textTool.bind(press))
      return made
    }
    const close = button('close', '×', dropDeleted)
    close.title = 'Close'
    close.setAttribute('aria-label', 'Close')
    bar.append(message, button('undo', 'Undo', undoDelete), close)
    // As SudokuPad's own buttons do: a press on the bar is the bar's, and reaches no tool and no cell.
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick']) bar.addEventListener(type, (event) => event.stopPropagation())
    for (const type of ['pointerenter', 'focusin']) bar.addEventListener(type, () => clearTimeout(deletedTimer))
    bar.addEventListener('pointerleave', textTool.bind(countDownDeleted))
    bar.addEventListener('focusout', textTool.bind((event) => { if (!bar.contains(event.relatedTarget)) countDownDeleted() }))
    const said = Object.assign(document.createElement('div'), { className: DELETED_SAID_CLASS })
    said.setAttribute('role', 'status')
    document.body.append(said, bar)
  }

  function showDeletedBar () {
    const bar = deletedBar()
    if (!bar) return
    const message = deletedMessage(deleted.gone.length)
    bar.querySelector('span').textContent = message
    bar.hidden = false
    document.querySelector(`.${DELETED_SAID_CLASS}`).textContent = message
    placeDeletedBar()
    countDownDeleted()
  }

  // Its time starts over once the pointer and the keyboard focus have both left it.
  function countDownDeleted () {
    clearTimeout(deletedTimer)
    const bar = deletedBar()
    if (!deleted || !bar || bar.matches(':hover') || bar.matches(':focus-within')) return
    deletedTimer = setTimeout(textTool.bind(dropDeleted), DELETED_BAR_MS)
  }

  function dropDeleted () {
    deleted = null
    clearTimeout(deletedTimer)
    const bar = deletedBar()
    if (!bar) return
    bar.hidden = true
    document.querySelector(`.${DELETED_SAID_CLASS}`).textContent = ''
  }

  function placeDeletedBar () {
    const bar = deletedBar()
    if (!deleted || !bar) return
    const rect = (selector) => document.querySelector(selector)?.getBoundingClientRect() ?? new window.DOMRect()
    // Measured at the window's left, so no edge squeezes it.
    bar.style.left = bar.style.top = '0'
    const { width, height } = bar.getBoundingClientRect()
    const { left, top } = barSpot([width, height], { window: { width: window.innerWidth, height: window.innerHeight }, topbar: rect('.topbar').bottom, board: boardSvg().getBoundingClientRect(), controls: rect(CONTROLS_BOX) })
    bar.style.left = `${left}px`
    bar.style.top = `${top}px`
  }

  function undoDelete () {
    if (!deleted) return
    // A gesture or an open note holds indexes the returning notes would shift.
    endGesture()
    if (textBox) finishText()
    const held = deleted
    dropDeleted()
    setNotesHidden(false)
    const chosen = selectedNotes()
    const before = puzzleNotes.slice()
    puzzleNotes = restoreDeleted(puzzleNotes, held, noteKey)
    selected = chosen.map((note) => puzzleNotes.indexOf(note))
    saveNotes(before)
    redraw()
  }

  // With the focus on the bar, Enter and Space press its button and Tab and Shift+Tab move along it, so none is SudokuPad's, which would take Shift+Tab.
  function keepDeletedBarKeys (event) {
    if (!(event.target instanceof window.Element) || !event.target.closest(`.${DELETED_CLASS}`)) return
    if (!DELETED_BAR_KEYS.includes(event.key)) return
    event.stopImmediatePropagation()
  }

  // A new note starts at screen point `point`: its first line's middle is on the point, so its stored point is a half line up. Whether it is pinned to the board or fixed on the
  // screen is decided by the point clicked.
  function newNote (point, map) {
    const size = textSizeFor(newNoteWidth(look.width, gridSize()))
    const placed = placedNote(textNote(map.toBoard(point), '', color, size, background, look.opacity), point, map)
    const halfLine = LINE_HEIGHT * size / 2
    return placed.fixed
      ? { ...placed, fixed: roundPoint([placed.fixed[0], placed.fixed[1] - halfLine * map.scale]) }
      : { ...placed, at: roundPoint([placed.at[0], placed.at[1] - halfLine]) }
  }

  // The text node and offset under screen point `[x, y]`: Chromium names the first call, older browsers only the second.
  function caretAt ([x, y]) {
    const position = document.caretPositionFromPoint?.(x, y)
    if (position) return { node: position.offsetNode, offset: position.offset }
    const range = document.caretRangeFromPoint?.(x, y)
    return range ? { node: range.startContainer, offset: range.startOffset } : null
  }

  function shownCaretIndex (element, point) {
    const caret = caretAt(point)
    if (!caret || !(element === caret.node || element.contains(caret.node))) return null
    const range = document.createRange()
    range.setStart(element, 0)
    range.setEnd(caret.node, caret.offset)
    return range.toString().length
  }

  // The offset in `raw` of the character that `shown` has at `index`: the shown text is the raw text with its markers left out and a bullet put in, so
  // each shown character is matched to the next like one in the raw text, and a shown character with no like one after the last match has none. An index past the end is the end.
  /**
   * @param {string} raw
   * @param {string} shown
   * @param {number} index
   */
  function rawOffset (raw, shown, index) {
    let cursor = 0
    for (let i = 0; i < Math.min(index, shown.length); i++) {
      const found = raw.indexOf(shown[i], cursor)
      if (found !== -1) cursor = found + 1
    }
    if (index >= shown.length) return raw.length
    const next = raw.indexOf(shown[index], cursor)
    return next === -1 ? cursor : next
  }

  // The note is typed in place: `index` names the text to reopen, with the caret at screen point `point` (the end of its text with none), or -1 for a new one starting at `point`. Opening a note ends the selection.
  function openText (index, point) {
    setNotesHidden(false)
    selected = []
    const map = boardMap()
    const note = index === -1 ? newNote(point, map) : { ...puzzleNotes[index] }
    // The note the solver double-clicked shows its text without markers, and the open one shows them, so the caret is worked out against the closed one before it goes.
    const closed = index === -1 ? null : note[NOTE_ELEMENT]
    const shownIndex = closed && point ? shownCaretIndex(closed, point) : null
    const shownText = closed?.textContent
    const element = newTextBox(note, map)
    element.contentEditable = 'plaintext-only'
    element.spellcheck = false
    // As SudokuPad's own buttons do: a press in the note is the note's, and never reaches a tool.
    for (const type of ['mousedown', 'touchstart']) element.addEventListener(type, (event) => event.stopPropagation())
    element.addEventListener('blur', textTool.bind((event) => {
      if (!textBox || textBox.element !== element) return
      if (isPanelControl(event.relatedTarget)) textBox.caret = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null
      else finishText()
    }))
    // Typing grows the box, which carries the handles and may start the text scrolling.
    element.addEventListener('input', textTool.bind((event) => {
      if (!textBox || textBox.element !== element) return
      // Only a typed character completes a symbol: deleting, pasting and Undo leave the text as it is.
      if (event.inputType === 'insertText') {
        textBox.swapCaret = replaceTypedSymbol()
        splitTypingUndo()
      }
      showTextBox(boardMap())
      clearTimeout(openNoteSaveTimer)
      openNoteSaveTimer = setTimeout(textTool.bind(saveOpenNote), OPEN_NOTE_SAVE_MS)
    }))
    // `before` is the notes the session's one undo mark changes.
    textBox = { index, note, element, before: puzzleNotes.slice() }
    notesLayer().append(element)
    redraw()
    element.focus()
    window.getSelection().selectAllChildren(element)
    window.getSelection().collapseToEnd()
    if (shownIndex !== null && element.firstChild) window.getSelection().collapse(element.firstChild, rawOffset(note.text, shownText, shownIndex))
  }

  // A symbol the last typed character completed is typed over with its sign, as an insertion, so the caret stays after it and the browser's Undo can give the typed characters back.
  function replaceTypedSymbol () {
    const selection = window.getSelection()
    const { anchorNode, anchorOffset } = selection
    if (!selection.isCollapsed || anchorNode?.nodeType !== window.Node.TEXT_NODE || !textBox.element.contains(anchorNode)) return null
    // A line break is a text node of its own, so the whole note is read, for whether the caret is in code, and the pair is then found in the caret's node.
    const toCaret = document.createRange()
    toCaret.setStart(textBox.element, 0)
    toCaret.setEnd(anchorNode, anchorOffset)
    const nodeStart = toCaret.toString().length - anchorOffset
    const found = symbolJustTyped(textBox.element.textContent, nodeStart + anchorOffset)
    if (!found || found.start < nodeStart) return null
    const range = document.createRange()
    range.setStart(anchorNode, found.start - nodeStart)
    range.setEnd(anchorNode, found.end - nodeStart)
    selection.removeAllRanges()
    selection.addRange(range)
    document.execCommand('insertText', false, found.symbol)
    // `sum` ends before the character typed after it, which the insertion carried the caret behind.
    if (found.end - nodeStart !== anchorOffset) selection.modify('move', 'forward', 'character')
    return { node: selection.anchorNode, offset: selection.anchorOffset }
  }

  function caretIsAt (spot) {
    const { isCollapsed, anchorNode, anchorOffset } = window.getSelection()
    return Boolean(spot) && isCollapsed && anchorNode === spot.node && anchorOffset === spot.offset
  }

  // Chromium undoes a run of typed characters as one step; putting the caret back where it is ends the run, so Ctrl+Z takes one character at a time.
  function splitTypingUndo () {
    const selection = window.getSelection()
    if (!selection.rangeCount) return
    const range = selection.getRangeAt(0)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  // The focus went to a panel button (`caret` was saved then, null with no caret); the note takes it back, once.
  function returnFocusToNote () {
    if (!textBox || !('caret' in textBox)) return
    const { element, caret } = textBox
    delete textBox.caret
    element.focus()
    if (!caret) return
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(caret)
  }

  const isPanelControl = (target) => Boolean(target?.closest?.(`${PANEL} button.digit[data-key], ${PANEL} .${SLIDERS_CLASS}, ${PANEL} .${BACKGROUND_CLASS}`))

  const typedText = (element) => element.textContent.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')

  // The open note is saved with the rest of the notes, as typed so far, once typing pauses and when the page is hidden or unloaded, so a reload or a crashed tab
  // keeps it. The notes in memory are not changed: finishing the note decides them.
  const OPEN_NOTE_SAVE_MS = 500
  let openNoteSaveTimer

  // What the open note's text becomes when it closes. A last word `sum` becomes a sigma before the trailing spaces go, so a sigma the typist undid stays the word.
  function closingText ({ index, element }) {
    const typed = typedText(element)
    return typed === (index === -1 ? '' : puzzleNotes[index].text) ? typed : closedText(closedSymbols(typed))
  }

  // An empty note is saved as no note, which is what closing it does; one never saved leaves the saved notes as they are.
  function saveOpenNote () {
    clearTimeout(openNoteSaveTimer)
    if (!textBox) return
    const text = closingText(textBox)
    if (text === '' && !textBox.saved) return
    const { index, note } = textBox
    textBox.saved = true
    writeNotes(notesAfterClose(puzzleNotes, index, note, text).notes)
  }

  function closeTextBox () {
    clearTimeout(openNoteSaveTimer)
    const open = textBox
    textBox = null
    resizing = null
    holdCursor(null)
    open.element.remove()
    showHandles(null)
    return open
  }

  // The index of the note it leaves, or -1 when it was empty.
  function finishText () {
    const open = closeTextBox()
    const back = returnTool
    returnTool = null
    const { index, note, saved } = open
    const text = closingText(open)
    const resized = index !== -1 && String(note.box) !== String(puzzleNotes[index].box)
    let left = index
    const changed = noteChanged(note, text, index === -1 ? null : puzzleNotes[index])
    if (changed) ({ notes: puzzleNotes, index: left } = notesAfterClose(puzzleNotes, index, note, text))
    renderNotes()
    if (changed && resized && text !== '') snapToPixels([index])
    // A save made while typing is written over, even when the note ended as it began; that is no edit, so it leaves what Undo can bring back after a Restart.
    if (changed) saveNotes(open.before)
    else if (saved) writeNotes()
    showPanelValues()
    if (back && Framework.app.tool === TOOL_NAME) Framework.app.changeTool(back)
    return left
  }

  // The tool a double click on a note switched from, which the box's closing goes back to; null when the solver is in the tool on their own.
  let returnTool = null

  // A double click on a note's drawn text opens the note from any other tool, and is SudokuPad's no more: SudokuPad's own double click selects the cells like the one pressed. The first
  // press of the double click went to SudokuPad as a single click; its second is taken here, in the capture phase before SudokuPad's listeners.
  function openNoteOnDoubleClick (event) {
    if (event.button !== PRIMARY_BUTTON || event.detail < 2 || textBox || Framework.app.tool === TOOL_NAME || !notesLayer() || overControl(event)) return
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return
    const point = eventPoint(event)
    const index = indexOfNote(noteAt(point, 0))
    if (index === -1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    // The tool the solver is in, not the one a held Shift or Ctrl has switched to for as long as it is held.
    const before = Framework.app.prevTool || Framework.app.tool
    Framework.app.changeTool(TOOL_NAME)
    openText(index, point)
    returnTool = before
  }

  // SudokuPad's key listeners are on the document and the window, and its App's in the document's capture phase, so
  // a key typed in the box is stopped in the window's capture phase, before them all. Its default is left alone, so
  // the note types, edits, pastes and composes as any editable text does, and F5 does what it does anywhere.
  function keepBoxKeys (event) {
    // The Enter that closed a note is released after the box is gone, and SudokuPad would end the selection on it. A key
    // pressed since means that release never came (a Mac sends no keyup for a key released under Cmd).
    if (event.type === 'keydown') endedByEnter = false
    if (event.type === 'keyup' && event.key === 'Enter' && endedByEnter) {
      endedByEnter = false
      event.stopImmediatePropagation()
      return
    }
    if (!textBox || event.target !== textBox.element) return
    event.stopImmediatePropagation()
    if (event.type !== 'keydown' || event.isComposing) return
    if (event.key === 'Tab') event.preventDefault()
    // The first plain Backspace right after a swap is the browser's Undo, as on other platforms' autocorrect; any other key clears the swap's caret.
    if (event.key === 'Backspace' && caretIsAt(textBox.swapCaret)) {
      event.preventDefault()
      document.execCommand('undo')
      // Undo leaves the text it gave back selected, and the next character typed would replace it.
      window.getSelection().collapseToEnd()
    }
    textBox.swapCaret = null
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault()
      if (resizing && !resizing.cancelled) return cancelResize()
      endedByEnter = event.key === 'Enter'
      const left = finishText()
      // A box a double click opened in another mode closes back into that mode, where nothing is selected.
      if (left !== -1 && Framework.app.tool === TOOL_NAME) select([left])
    }
  }

  // Notes are off Undo and Redo, and a gesture holds them as they were at the press: an Undo or Redo mid-gesture would take a step off SudokuPad's stack that the player did not mean to (#1308).
  // The press stays held after Ctrl has switched SudokuPad to Centre and ended the drag, so the tool is read as stopCellCopy reads it. The key's default is left alone.
  // Pen Tool Extras has no twin: its strokes are SudokuPad's own undo steps, so an Undo mid-stroke is SudokuPad's to act on (docs/agents/keys.md).
  function stopUndoInGesture (event) {
    if (pressHeld && (isCommandKey(event, 'KeyZ') || isCommandKey(event, 'KeyY')) && underTextAnywhere()) event.stopImmediatePropagation()
  }

  const dialogIsOpen = () => document.querySelector('.dialog') !== null

  function switchOnT (event) {
    const state = {
      tool: Framework.app.tool,
      letterMode: document.querySelector('.controls-main')?.classList.contains(LETTER_MODE_CLASS) === true,
      dialogOpen: dialogIsOpen(),
      inField: typedIntoField(event)
    }
    if (!wantsTextTool(event, state)) return
    event.preventDefault()
    Framework.app.changeTool(TOOL_NAME)
  }

  // SudokuPad's cell copy (feature-cellpaste.js) runs on Ctrl+C or Cmd+C and throws for a tool with no entry in its SmartSelectToolOrder, which Text Anywhere lacks.
  // It reads the tool the key was pressed under (prevTool while Ctrl has switched to Centre), so Ctrl still switches and only the copy is stopped. The key's default is left
  // alone, so a copy in an open note is still the browser's.
  const underTextAnywhere = () => (Framework.app.prevTool || Framework.app.tool) === TOOL_NAME
  const isCommandKey = (event, code) => (event.ctrlKey || event.metaKey) && event.code === code
  function stopCellCopy (event) {
    if (isCommandKey(event, 'KeyC') && underTextAnywhere()) event.stopImmediatePropagation()
  }

  // SudokuPad's buttons and dialogs stop their mousedown, so a press outside the box finishes it from the window's
  // capture phase, before any of them. A press on a control that works on the open note (isPanelControl) leaves it open.
  function finishTextOnPress (event) {
    // A press whose release never came leaves nothing for this one.
    forgetPress()
    if (!textBox || textBox.element.contains(event.target) || isHandle(event.target) || isPanelControl(event.target)) return
    // A left press on another note goes on to select it, and to drag it. So does one on the open note's edge, on the note as it closes: its closed box is not the open one's
    // (trailing blank lines go, and the open one may be shifted clear of the window's edge), so it is not looked for again by position.
    const left = event.button === PRIMARY_BUTTON
    const onEdge = left && onOpenEdge(eventPoint(event))
    // A note under the deleted bar is not what was pressed.
    const onBar = event.target instanceof window.Element && event.target.closest(`.${DELETED_CLASS}`) !== null
    const onOther = left && !onEdge && !onBar && pressedNote(event)
    // A press that goes on to select or move a note is the tool's own work, so the box's closing no longer goes back to the tool before.
    if (onEdge || onOther) returnTool = null
    const closed = finishText()
    edgeNote = onEdge && closed !== -1 ? puzzleNotes[closed][NOTE_ELEMENT] : null
    pressFinishedText = !(onOther || edgeNote)
  }

  function forgetPress () {
    pressFinishedText = false
    edgeNote = null
  }

  const isHandle = (target) => handles.some(({ element }) => element === target)

  let edgeNote = null

  const onOpenEdge = (point) => Boolean(textBox) && inBox(point, grownBox(textBox.box, HIT_MARGIN_PX)) && !inBox(point, textBox.box)

  // The move cursor over the open note's edge, which lies outside its element and so cannot carry a cursor of its own.
  let edgeCursor = false
  function showEdgeCursor (point) {
    const over = Boolean(point) && !drag && !resizing && onOpenEdge(point)
    if (over !== edgeCursor) holdCursor(over ? 'move' : null)
    edgeCursor = over
  }

  // A press on a panel button keeps the focus in the open note, so its caret stays. A slider takes the focus, and the note gets it back when the
  // pointer is released, even when the slider did not move.
  function keepNoteFocus (event) {
    if (textBox && isPanelControl(event.target) && !event.target.closest(`.${SLIDERS_CLASS} input`)) event.preventDefault()
  }

  function tickCheck (element, box) {
    const index = indexOfNote(element)
    if (index === -1) return
    const before = puzzleNotes.slice()
    puzzleNotes[index] = { ...puzzleNotes[index], text: toggledCheck(puzzleNotes[index].text, Number(box.dataset.line)) }
    saveNotes(before)
    redraw()
  }

  // Keeps the pointer's samples of the last SPEED_WINDOW_MS and draws a move again once the pointer has stood still that long, so a note held near a line then snaps.
  function recordSample (d, point) {
    const now = window.performance.now()
    d.samples = [...d.samples.filter(([, , time]) => time >= now - SPEED_WINDOW_MS), [...point, now]]
    clearTimeout(d.settle)
    if (d.move) d.settle = setTimeout(() => { if (drag === d) inFrame('drag', dragMoves) }, SPEED_WINDOW_MS + SETTLE_SLACK_MS)
  }

  function clearDrag (d, between = () => {}) {
    clearTimeout(d.settle)
    between()
    d.rectangle?.remove()
    if (previewed) {
      previewed = null
      showSelection(boardMap())
    }
  }

  /** @param {(ended?: any) => void} [click] */
  function endDrag (click = () => {}) {
    const ended = drag
    drag = null
    clearDrag(ended, () => holdCursor(null))
    if (ended.cancelled) return
    if (isClick(ended.points)) click(ended)
    else if (ended.move) endMove(ended)
    else if (ended.start === -1) selectInRectangle(ended, click)
  }

  // Cancelling a drag puts the notes back where they were at the press. The press stays the tool's until its release, which then does nothing.
  function cancelDrag () {
    const d = drag
    if (d.move) clearMove(d)
    clearDrag(d)
    Object.assign(d, { move: null, rectangle: null, pending: [], cancelled: true })
    redraw()
  }

  function cancelResize () {
    const { index, note } = resizing
    resizing.cancelled = true
    writeNote(index, note)
  }

  // A press that never moved opens no text box. A lost pointer (a blur, a tool switch, a move with the button up) cancels an erase, a move and a resize as Escape does, so nothing is saved that the release never confirmed.
  // A held Ctrl or Shift switches the tool for as long as it is held with the button still down, which loses nothing: `kept` lets the move end as the release would.
  function endGesture (kept = false) {
    stopHold()
    sizeHold.stop()
    releaseHeld()
    flushFrame()
    erasing = null
    if (!kept) pressHeld = false
    if (drag && !kept && !drag.cancelled) cancelDrag()
    if (drag) endDrag()
    if (resizing && !kept) loseResize()
    saveNudge()
  }

  // The second press of a double-click has a click count (`detail`) of 2.
  function clickNote ({ start, points, shift, detail }) {
    if (start === -1) {
      if (selected.length) select([])
      else openText(-1, points[0])
    } else if (detail >= 2) openText(start, points[0])
    else if (shift) select(selected.includes(start) ? selected.filter((i) => i !== start) : [...selected, start])
    else select([start])
  }

  function rectangleBox ({ points }) {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]]
    return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) }
  }

  const notesInRectangle = (d, map) => notesHidden ? [] : notesTouched(notesOnBoard(map), map.toBoard(d.points[0]), map.toBoard(d.points[d.points.length - 1]), look.outline)

  function showRectangle (d) {
    if (!d.rectangle) {
      d.rectangle = document.createElement('div')
      d.rectangle.className = RECTANGLE_CLASS
      notesLayer().appendChild(d.rectangle)
    }
    const box = rectangleBox(d)
    placeOver(d.rectangle, { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height })
    const map = boardMap()
    previewed = rectangleSelection(d, notesInRectangle(d, map))
    showSelection(map)
  }

  const rectangleSelection = (d, touched) => d.shift ? [...new Set([...selected, ...touched])] : touched

  function selectInRectangle (d, click) {
    const map = boardMap()
    const touched = notesInRectangle(d, map)
    if (touched.length === 0 && isSmallRectangle(d.points)) return click(d)
    select(rectangleSelection(d, touched))
  }

  const dragDelta = (d, [px, py] = d.points[d.points.length - 1]) => [px - d.points[0][0], py - d.points[0][1]]
  const dragOffset = (d, point) => axisLocked(dragDelta(d, point), holdShift)

  // While a move is in progress each moving note's element follows the pointer by a translation, in the units of its own group, and nothing is drawn again.
  function showMove (d, map) {
    const { offset: [dx, dy], guides } = snappedOffset(d, map)
    // The release drops the note where this showed it, so it never jumps.
    d.shown = [dx, dy]
    showHandles(null)
    showSelection(map, [dx, dy])
    showGuides(guides)
    const dark = darkPageColor() !== ''
    for (const { note } of d.move) {
      const element = note[NOTE_ELEMENT]
      if (!element) continue
      // On Dark Page the note takes the look of where it is over now: its shade, its halo and a Page box.
      if (dark) showNote(element, note, map, backdropOf(note, map, [dx, dy]))
      const [x, y] = screenPoint(note, map.toScreen)
      const [tx, ty] = note.fixed ? [dx, dy] : map.toBoard([x + dx, y + dy]).map((v, i) => v - note.at[i])
      element.style.translate = `${tx}px ${ty}px`
      element.style.opacity = String(noteOpacity(note) * MOVING_OPACITY)
    }
  }

  function snappedOffset (d, map) {
    const raw = dragOffset(d)
    const note = puzzleNotes[d.start]
    if (!note) return { offset: raw, guides: [] }
    const reach = SELECTION_OFFSET_PX + SELECTION_OUTLINE_PX / 2
    const lines = (axis) => gridLines(Framework.app.grid[axis === 0 ? 'cols' : 'rows'], (k) => map.toScreen(axis === 0 ? [k * CELL_UNITS, 0] : [0, k * CELL_UNITS])[axis])
    const box = noteScreenBox(note, map, look.outline)
    const others = puzzleNotes.filter((other, i) => !d.move.some(({ index }) => index === i)).map((other) => noteScreenBox(other, map, look.outline))
    const snaps = [['left', 'right'], ['top', 'bottom']].map(([near, far], axis) => snapAxis(box[near] + raw[axis], box[far] + raw[axis], {
      lines: lines(axis), reach, others: others.map((other) => ({ lo: other[near], hi: other[far] }))
    }))
    // A fast drag passes the lines freely: only a note being placed is pulled. With Shift held the locked axis stays as it is, and only the free one is pulled.
    if (!isPlacing(d.samples, window.performance.now())) return { offset: raw, guides: [] }
    const locked = holdShift ? lockedAxis(dragDelta(d)) : -1
    if (locked !== -1) snaps[locked] = null
    const offset = raw.map((v, axis) => v + (snaps[axis]?.shift ?? 0))
    // The pull may carry a note past what the pointer left reachable, so then the note stays where the pointer put it.
    if (!movedBy(d.move, offset, map).every(({ middle }) => reachable(middle))) return { offset: raw, guides: [] }
    // The pressed note then lands on whole device pixels, as it will once let go, and a guide moves with it so the outline lies on its guide.
    const ratio = window.devicePixelRatio
    // Read at the first move, before any translation moves the note, and not at the press, which a click never needs.
    d.origin ??= (({ left, top }) => [left, top])(note[NOTE_ELEMENT].getBoundingClientRect())
    const crisp = d.origin.map((side, axis) => Math.round((side + offset[axis]) * ratio) / ratio - side - offset[axis])
    return { offset: offset.map((v, axis) => v + crisp[axis]), guides: snaps.map((snap, axis) => snap ? snap.guide + crisp[axis] : null) }
  }

  function showGuides (guides) {
    const layer = notesLayer()
    ;['x', 'y'].forEach((axis, i) => {
      let line = /** @type {HTMLElement | null} */ (layer.querySelector(`.${GUIDE_CLASS}[data-axis="${axis}"]`))
      if (guides?.[i] == null) return line?.remove()
      line ??= layer.appendChild(Object.assign(document.createElement('div'), { className: GUIDE_CLASS }))
      line.dataset.axis = axis
      const at = `${roundToTenth(guides[i] - GUIDE_PX / 2)}px`
      const thick = `${GUIDE_PX}px`
      Object.assign(line.style, axis === 'x' ? { left: at, top: '0', width: thick, height: '100%' } : { top: at, left: '0', height: thick, width: '100%' })
    })
  }

  function clearMove (d) {
    showGuides(null)
    for (const { note } of d.move) if (note[NOTE_ELEMENT]) Object.assign(note[NOTE_ELEMENT].style, { translate: '', opacity: String(noteOpacity(note)) })
  }

  function dragMoves () {
    if (!drag || drag.cancelled) return
    const d = drag
    const map = boardMap()
    for (const point of d.pending.splice(0)) if (!d.move || moveKeepsReachable(d, point, map)) d.points.push(point)
    if (isClick(d.points)) return
    if (d.move) {
      holdCursor('move')
      showMove(d, map)
    } else if (d.start === -1) showRectangle(d)
  }

  /**
   * @param {any[]} moves
   * @param {number[]} offset
   * @param {any} map
   */
  const movedBy = (moves, [dx, dy], map) => moves.map(({ index, note }) => {
    const [x, y] = screenPoint(note, map.toScreen)
    const [middleX, middleY] = noteMiddle(note, map, look.outline)
    return { index, note, point: [x + dx, y + dy], middle: [middleX + dx, middleY + dy] }
  })

  function place (moved, map) {
    for (const { index, note, point } of moved) puzzleNotes[index] = placedNote(note, point, map)
  }

  // Moves each note of `indices` by the part of a device pixel that puts its drawn left and top on whole device pixels, so its text is never rendered soft between pixels,
  // and draws them again when any moved. Run after the notes are drawn where they were put, since it reads their elements.
  function snapToPixels (indices) {
    const ratio = window.devicePixelRatio
    const map = boardMap()
    const shifts = indices.flatMap((index) => {
      const element = puzzleNotes[index][NOTE_ELEMENT]
      if (!element?.isConnected) return []
      const { left, top } = element.getBoundingClientRect()
      return [{ index, shift: [left, top].map((side) => Math.round(side * ratio) / ratio - side) }]
    })
    const moving = shifts.filter(({ shift }) => shift.some((side) => Math.abs(side) > PIXEL_SNAP_EPSILON_PX))
    if (moving.length === 0) return
    for (const { index, shift } of moving) {
      const [x, y] = screenPoint(puzzleNotes[index], map.toScreen)
      puzzleNotes[index] = placedNote(puzzleNotes[index], [x + shift[0], y + shift[1]], map)
    }
    renderNotes()
  }

  // A note stays where a press can still reach it: its middle inside the window.
  const reachable = (point) => inBox(point, { left: 0, top: 0, right: window.innerWidth - 1, bottom: window.innerHeight - 1 })

  const moveKeepsReachable = (d, point, map) => movedBy(d.move, dragOffset(d, point), map).every(({ middle }) => reachable(middle))

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const DELETE_KEYS = { Delete: true, Backspace: true }
  let nudged = false

  function nudgeSelected (direction, step) {
    const map = boardMap()
    const moved = movedBy(selected.map((index) => ({ index, note: puzzleNotes[index] })), direction.map((v) => v * step), map)
    if (!moved.every(({ middle }) => reachable(middle))) return
    gestureHold.start(puzzleNotes)
    place(moved, map)
    keepDrawnPoints(selected, map)
    nudged = true
    hideChrome()
    redraw()
    // Below one device pixel a nudge is finer than the grid, and rounding to it would take a tap back to where it began.
    if (NUDGE_PX * window.devicePixelRatio >= 1) snapToPixels(selected)
  }

  // The outline and the handles are hidden while arrow keys nudge, so the notes are easier to line up by eye, and come back CHROME_BACK_MS after the last nudge or on a pointer move.
  const CHROME_BACK_MS = 300
  let chromeTimer = null
  function hideChrome () {
    notesLayer().classList.add(NUDGING_CLASS)
    clearTimeout(chromeTimer)
    chromeTimer = setTimeout(showChrome, CHROME_BACK_MS)
  }

  function showChrome () {
    if (chromeTimer === null) return
    clearTimeout(chromeTimer)
    chromeTimer = null
    notesLayer().classList.remove(NUDGING_CLASS)
  }

  function saveNudge () {
    if (!nudged) return
    nudged = false
    releaseHeld()
  }

  // A move or a resize holds its notes as they were at the press, so a nudge still running ends there.
  function endNudge () {
    stopHold()
    saveNudge()
  }

  const heldArrows = new Set()
  let holdStart = 0
  let holdShift = false
  let holdTimer = null

  function stopHold () {
    clearInterval(holdTimer)
    holdTimer = null
    heldArrows.clear()
  }

  function repeatNudge () {
    if (selected.length === 0) return stopHold()
    const step = nudgeStep(Date.now() - holdStart, holdShift)
    if (step === 0) return
    const direction = [...heldArrows].reduce(([x, y], key) => [x + ARROWS[key][0], y + ARROWS[key][1]], [0, 0])
    nudgeSelected(direction, step)
  }

  function pressArrow (key, shift) {
    nudgeSelected(ARROWS[key], shift ? NUDGE_SHIFT_PX : NUDGE_PX)
    if (heldArrows.size === 0) {
      holdStart = Date.now()
      holdTimer = setInterval(repeatNudge, HELD_TICK_MS)
    }
    heldArrows.add(key)
  }

  // With nothing selected a hold steps the next note's size. A dialog stops it, as Pen Tool Extras' thickness hold: a step behind this script's own dialog would be undone by its Save.
  const sizeHold = sliderKeyHold((hold) => {
    if (textBox || drag || resizing || dialogIsOpen()) return sizeHold.stop()
    const steps = heldSliderSteps(Date.now() - hold.start)
    if (steps > 0) stepSize(hold.direction, steps)
  })

  function pressSizeKey (code, direction) {
    stepSize(direction)
    sizeHold.press(code, direction)
  }

  function releaseKey (event) {
    sizeHold.release(event.code)
    releaseHeld()
    heldArrows.delete(event.key)
    if (heldArrows.size > 0) return
    endNudge()
  }

  function endMove (d) {
    const before = puzzleNotes.slice()
    const map = boardMap()
    place(movedBy(d.move, d.shown, map), map)
    clearMove(d)
    const indices = d.move.map(({ index }) => index)
    keepDrawnPoints(indices, map)
    renderNotes()
    snapToPixels(indices)
    saveNotes(before)
  }

  // The solver's own move or resize keeps the point a fixed note will be drawn at, so a note dropped partly past the window's edge stays where it is seen.
  function keepDrawnPoints (indices, map) {
    for (const i of indices) if (puzzleNotes[i].fixed) puzzleNotes[i] = { ...puzzleNotes[i], fixed: reachOf(puzzleNotes[i], map) }
  }

  function endErase () {
    const { touched } = erasing
    erasing = null
    const before = puzzleNotes.slice()
    if (!deleteNotes((note) => !touched.has(note))) return
    saveNotes(before)
    redraw()
  }

  // An unsaved nudge is dropped too: saving it later would overwrite the notes Undo keeps after a Restart.
  function cancelInput () {
    stopHold()
    nudged = false
    gestureHold.drop()
    if (drag?.move) clearMove(drag)
    if (drag) clearDrag(drag)
    drag = null
    showChrome()
    erasing = null
    resizing = null
    holdCursor(null)
    selected = []
    if (textBox) closeTextBox()
  }

  function showSavedNotes () {
    cancelInput()
    dropDeleted()
    puzzleNotes = []
    setNotesHidden(false)
    puzzleNotes = savedNotes.load(currentPuzzleKey())
    loadMarks()
    forgetParsedTexts()
    redraw()
  }

  // The saved strokes and shapes of an earlier version, and the entries that failed their check, are the session's kept entries and are left as they are.
  function clearNotes () {
    puzzleNotes = []
    cancelInput()
    dropDeleted()
    savedNotes.replaceUnreadable()
  }

  function clearAll () {
    const before = puzzleNotes.slice()
    clearNotes()
    saveNotes(before)
    redraw()
  }

  // Restart keeps the notes before it saves them cleared, so the Undo that brings back what SudokuPad's Restart cleared brings them back too.
  function restartNotes () {
    if (!undoRestart.off) savedNotes.keepForRestart(puzzleNotes)
    clearNotes()
    writeNotes()
    // Restart empties SudokuPad's stack, so no mark is left and the starting set is empty too.
    loadedMarks = null
    if (marking()) {
      marks.load()
      savedNotes.saveChanges(marks.snapshot())
    }
    redraw()
  }

  function restoreRestarted () {
    const restored = savedNotes.restoreAfterRestart()
    if (restored.length === 0) return
    setNotesHidden(false)
    cancelInput()
    const first = puzzleNotes.length
    puzzleNotes = puzzleNotes.concat(restored)
    saveNotes()
    // So the solver sees which notes came back.
    if (Framework.app.tool === TOOL_NAME) select(restored.map((_, i) => first + i))
    else redraw()
  }

  function touchAlong (from, to, map) {
    const [a, b] = [from, to].map(map.toScreen)
    for (const note of puzzleNotes) {
      if (touchesBox(grownBox(noteScreenBox(note, map, look.outline), HIT_MARGIN_PX), a, b)) erasing.touched.add(note)
    }
  }

  function touchMoves () {
    if (!erasing) return
    const map = boardMap()
    for (const point of erasing.pending.splice(0)) {
      const at = map.toBoard(point)
      touchAlong(erasing.last, at, map)
      erasing.last = at
    }
  }

  // SudokuPad gives a tool every button's mousedown; the browser opens its menu on the press on Linux and on the
  // release on Windows, so it is suppressed everywhere but over the controls for as long as Text Anywhere is current.
  // On Windows a right-drag that ends over a control still opens the menu there.
  function suppressMenu (event) {
    if (Framework.app.tool === TOOL_NAME && !overControl(event)) event.preventDefault()
  }

  function confirmClear () {
    const ask = clearAsk(puzzleNotes.length)
    if (!ask) return
    textTool.run(() => Framework.showDialog({
      parts: [
        { tag: 'text', content: ask.question },
        { tag: 'options', options: [{ tag: 'button', content: ask.button }, { tag: 'button', content: CANCEL_LABEL }] }
      ],
      onButton: textTool.bind((label) => { if (label === ask.button) clearAll() }),
      centerOverBoard: true
    }))
  }

  const toolHandlers = {
    name: TOOL_NAME,
    isTool: true,
    // A press that starts a drag returns true, so SudokuPad starts no drag of its own and selects no cell. A press that
    // only finished a text box does nothing else on the page.
    handleInputdown (event) {
      if (event.type !== 'mousedown' || drag || erasing || overControl(event)) return false
      if (pressFinishedText) return true
      const map = boardMap()
      const point = eventPoint(event)
      if (event.button === SECONDARY_BUTTON) {
        if (notesHidden) return true
        const at = map.toBoard(point)
        erasing = { last: at, pending: [], touched: new Set() }
        pressHeld = true
        touchAlong(at, at, map)
        return true
      }
      if (event.button !== PRIMARY_BUTTON) return false
      const element = edgeNote ?? pressedNote(event)
      edgeNote = null
      const box = event.target.closest(`.${CHECK_CLASS}`)
      if (element && box) {
        tickCheck(element, box)
        return true
      }
      const start = indexOfNote(element)
      const shift = event.shiftKey
      if (start !== -1 && !shift && !selected.includes(start)) select([start])
      if (start !== -1 && !shift) endNudge()
      const move = start === -1 || shift ? null : selected.map((index) => ({ index, note: puzzleNotes[index] }))
      drag = { start, move, points: [point], pending: [], samples: [[...point, window.performance.now()]], settle: null, shift, detail: event.detail, rectangle: null }
      pressHeld = true
      return true
    },
    // A release the page never saw (off the window, or under another tool) leaves the button up on the next move.
    handleInputMove (event) {
      if (event.type === 'mousemove' && (erasing || drag) && !(event.buttons & (erasing ? SECONDARY_HELD : PRIMARY_HELD))) {
        endGesture()
        return false
      }
      if (erasing) {
        erasing.pending.push(eventPoint(event))
        inFrame('erase', touchMoves)
        return true
      }
      if (!drag) return false
      if (event.type === 'mousemove') holdShift = event.shiftKey
      if (drag.cancelled) return true
      // The browser goes on sending a held drag's moves past the window's edge, so the frame checks each one.
      drag.pending.push(eventPoint(event))
      recordSample(drag, eventPoint(event))
      inFrame('drag', dragMoves)
      return true
    },
    handleInputup (event) {
      flushFrame()
      if (erasing) {
        erasing.pending.push(eventPoint(event))
        touchMoves()
        endErase()
        return true
      }
      if (!drag) return false
      // A click acts only on the release of Text Anywhere's own press, never on a release or click alone.
      endDrag(clickNote)
      return true
    },
    handleToolEnter () {
      if (!colorSet) saveColors(firstColors())
      notesLayer().classList.add(ACTIVE_CLASS)
      showPanel()
    },
    handleToolExit () {
      returnTool = null
      notesLayer().classList.remove(ACTIVE_CLASS)
      hoverPoint = null
      showHover()
      showChrome()
      endGesture(Framework.app.prevTool === TOOL_NAME)
      if (textBox) finishText()
      selected = []
      renderNotes()
      hidePanel()
      unmarkColor()
    },
    // A digit key or keypad button gets the button's data-value. With Text Anywhere current it picks a color, and no key
    // or button enters anything in a cell.
    handleToolButton (value) {
      const picked = savedColorNumber(value)
      // A held erase, move or resize keeps the notes as they were at the press, and a color pick would be put back by its end.
      if (picked !== undefined && !erasing && !drag && !resizing) pickColor(picked)
      return true
    },
    // SudokuPad calls every tool's handleKeydown first, and true ends the keydown there. Shift would otherwise switch to Corner for as long as it is held (that
    // tool's tempKey), and a drag with it held would never reach Text Anywhere.
    handleKeydown (event) {
      if (Framework.app.tool !== TOOL_NAME) return false
      holdShift = event.shiftKey
      if (event.key === 'Shift') {
        if (drag?.move) inFrame('drag', dragMoves)
        return true
      }
      if (event.key === 'Escape' && erasing) {
        erasing = null
        return true
      }
      // A key that changes notes would replace the ones the erase touched, so it waits for the release.
      if (erasing && (ARROWS[event.key] || SLIDER_STEP_KEYS[event.key] || DELETE_KEYS[event.key])) return true
      if (event.key === 'Escape' && drag && !drag.cancelled) {
        cancelDrag()
        return true
      }
      if (event.key === 'Escape' && resizing && !resizing.cancelled) {
        cancelResize()
        return true
      }
      if (event.key === 'Enter' && !hasChord(event) && !event.shiftKey && selected.length === 1 && !textBox && !drag) {
        event.preventDefault()
        openText(selected[0])
        return true
      }
      // With the Size slider out of the panel a step would have nothing to show it on, as Pen Tool Extras' + and - with its Thickness slider hidden.
      const sizeDirection = hasChord(event) || !look.sizeShown ? undefined : SLIDER_STEP_KEYS[event.key]
      if (sizeDirection && !textBox) {
        // A gesture holds its notes as they were at the press, and its release would put the old size back.
        if (!drag && !resizing) pressSizeKey(event.code, sizeDirection)
        return true
      }
      // A nudge would move or save a note the gesture holds as it was at the press.
      if ((drag?.move || resizing) && ARROWS[event.key]) return true
      if (selected.length === 0) return false
      if (event.key === 'Escape') select([])
      else if (ARROWS[event.key]) pressArrow(event.key, event.shiftKey)
      else if (DELETE_KEYS[event.key]) deleteSelected()
      else return false
      return true
    },
    // SudokuPad calls every tool's handleKeyup too. An arrow, Delete or Backspace released with Shift still held would otherwise switch to Corner (its tempKey), which leaves
    // this tool and ends the selection. A Delete or Backspace leaves nothing selected, so its release is claimed with or without a selection, whether or not its press deleted a note.
    handleKeyup (event) {
      holdShift = event.shiftKey
      if (event.key === 'Shift' && drag?.move) inFrame('drag', dragMoves)
      if (Framework.app.tool !== TOOL_NAME) return false
      if (DELETE_KEYS[event.key]) return true
      return selected.length > 0 && Boolean(ARROWS[event.key])
    }
  }

  // SudokuPad calls these. A throw from one turns the Text Anywhere tool off, and the event goes on to SudokuPad's own tools.
  const tool = Object.fromEntries(Object.entries(toolHandlers).map(([name, handler]) => [name, typeof handler === 'function' ? (...args) => textTool.run(() => handler(...args), () => false) : handler]))

  const start = (app) => {
    if (!storage.off) copyOldKeys(savedData)
    freshInstall = !hasSavedData(savedData)
    color = readColor(savedData.getData(COLOR_KEY))
    Object.assign(look, readLooks(savedData))
    background = readBackground(savedData.getData(BACKGROUND_KEY))
    colorSet = readNoteColorSet(savedData.getData(COLORS_KEY))
    showColors()
    // The features are independent: one that fails to install costs the others nothing.
    textTool.run(() => {
      writeStyle(PANEL_STYLE_ID, PANEL_CSS)
      buildDeletedBar()
      textTool.wrap(app, 'getToolNames', function (stock) { return toolNamesFor(stock(), this.currentEvent) })
      Framework.addTool({
        button: { name: TOOL_NAME, title: SCRIPT_NAME, content: TOOL_BUTTON_CONTENT },
        tool
      })
      window.addEventListener('contextmenu', textTool.bind(suppressMenu))
      installColorPickers()
      window.addEventListener('blur', textTool.bind(() => endGesture()))
      installSliderGuards(`.${SLIDERS_CLASS}`)
      window.addEventListener('pointerdown', textTool.bind(finishTextOnPress), { capture: true })
      window.addEventListener('mousedown', textTool.bind(openNoteOnDoubleClick), { capture: true })
      window.addEventListener('mousedown', textTool.bind(keepNoteFocus), { capture: true })
      // After the slider guards' own release handler, which takes the focus off the slider.
      window.addEventListener('pointerup', textTool.bind(returnFocusToNote), { capture: true })
      window.addEventListener('pointerup', textTool.bind(forgetPress), { capture: true })
      for (const type of PRESS_END_EVENTS) window.addEventListener(type, textTool.bind(() => { pressHeld = false }), { capture: true })
      window.addEventListener('wheel', textTool.bind(scrollNote), { capture: true, passive: false })
      window.addEventListener('mousemove', textTool.bind(resizeMove), { capture: true })
      window.addEventListener('mousemove', textTool.bind((event) => {
        showChrome()
        hoverPoint = overControl(event) ? null : eventPoint(event)
        showEdgeCursor(isHandle(event.target) ? null : hoverPoint)
        inFrame('hover', showHover)
      }), { capture: true })
      window.addEventListener('mouseout', textTool.bind((event) => {
        if (event.relatedTarget) return
        hoverPoint = null
        inFrame('hover', showHover)
      }), { capture: true })
      window.addEventListener('mouseup', textTool.bind(endResize), { capture: true })
      for (const type of ['keydown', 'keypress', 'keyup']) window.addEventListener(type, textTool.bind(keepBoxKeys), { capture: true })
      for (const type of ['keydown', 'keypress', 'keyup']) window.addEventListener(type, textTool.bind(keepDeletedBarKeys), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopCellCopy), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopUndoInGesture), { capture: true })
      window.addEventListener('keydown', textTool.bind(switchOnT), { capture: true })
      window.addEventListener('keyup', textTool.bind(releaseKey), { capture: true })
      window.addEventListener('pagehide', textTool.bind(saveOpenNote))
      document.addEventListener('visibilitychange', textTool.bind(() => {
        if (document.visibilityState !== 'hidden') return
        sizeHold.stop()
        releaseHeld()
        saveOpenNote()
      }))
    })
    // A tool off at the probe never ran its feature, so its skip undid nothing and no button is on the page.
    if (textTool.off) grayToolButton()
    addSettingsEntry(dialogs, settingsUi, { name: 'textanywhere', content: SCRIPT_NAME, open: openDialog })
    undoMarks.run(() => watchUndoMarks(app, undoMarks.bind, marks, followMarks))
    boardNotes.run(() => {
      watchShades()
      app.puzzle.on('loaded', boardNotes.bind(showSavedNotes))
      app.on('restarted', boardNotes.bind(restartNotes))
      if (app.puzzle.currentPuzzle) showSavedNotes()
    })
    // The Undo that loads the board from before a Restart brings the notes back. With nothing entered SudokuPad keeps no board, but its first
    // Undo after the Restart, past any selection made since, still brings the notes back.
    undoRestart.run(() => trackRestartUndo(app, undoRestart.bind).onRestartUndo(restoreRestarted))
  }
  guard.start(start)
})()
