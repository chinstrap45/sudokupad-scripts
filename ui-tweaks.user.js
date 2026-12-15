// ==UserScript==
// @name         SudokuPad UI Tweaks
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.1.119
// @author       ChinStrap
// @description  Small changes to SudokuPad, each chosen in a settings dialog.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/ui-tweaks.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/ui-tweaks.user.js
// ==/UserScript==

/* global ToolLetter */

(function boot () {
  'use strict'

  // GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
  const VERSION = '0.1.119'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'ui-tweaks'
  const SCRIPT_NAME = 'UI Tweaks'
  const CLASS_PREFIX = 'ui-tweaks-'
  const STYLE_ID = `${CLASS_PREFIX}style`
  // Each option's saved boolean is kept under its own key, which is also its name in Copy settings.
  const OPTIONS = [
    { id: 'tab', key: 'UiTweaks_tab', label: 'Tab never switches to letters', hint: 'The button and / still switch. Alt, Shift and Alt+Tab leave the pad as it was.', default: true },
    { id: 'buttonOnly', key: 'UiTweaks_buttonOnly', label: 'Only the letter button switches to letters', hint: 'No key turns letters on, / still turns them off, and puzzles open on digits.', default: false },
    { id: 'hideSelect', key: 'UiTweaks_hideSelect', label: 'Hide the Select button', hint: 'The other buttons in the row close up.', default: false },
    { id: 'wrapButtons', key: 'UiTweaks_wrapButtons', label: 'Wrap buttons', hint: 'The bottom row of tool buttons wraps onto a second line after five. It has no effect with Auto Color Cells or Adjustable Grid Labels installed, which already wrap it.', default: false },
    { id: 'rightDrag', key: 'UiTweaks_rightDrag', label: 'Right-drag pans only when zoomed in', hint: 'With SudokuPad\'s Test Large Puzzle UI on, a right-drag pans the board only after you zoom in, and zooming back out centers it again.', default: true },
    { id: 'wheelMode', key: 'UiTweaks_wheelMode', label: 'Mouse wheel changes mode', hint: 'Over the board or the tool buttons, the wheel selects the next or previous tool button, wrapping round. With Test Large Puzzle UI on, Shift+wheel zooms the board instead.', default: false }
  ]
  const DIGIT_PAD = 'digitPad'
  const DIGIT_PAD_LABEL = 'Digit pad size'
  const DIGIT_PAD_STEPS = [{ label: 'Smaller', percent: 80 }, { label: 'Normal', percent: 100 }, { label: 'Larger', percent: 125 }, { label: 'Largest', percent: 150 }]
  const DIGIT_PAD_SIZES = DIGIT_PAD_STEPS.map((step) => step.percent)
  const DIGIT_PAD_DEFAULT = 100
  const DIGIT_PAD_KEY = 'UiTweaks_digitPad'
  // The eight percentages an earlier build offered; a saved one reads as the nearest step, a tie going to the one nearer Normal.
  const OLD_DIGIT_PAD_PERCENTS = [80, 90, 100, 110, 120, 130, 140, 150]
  const nearestStep = (percent) => DIGIT_PAD_SIZES.reduce((best, size) => {
    const [gap, bestGap] = [Math.abs(size - percent), Math.abs(best - percent)]
    return gap < bestGap || (gap === bestGap && Math.abs(size - DIGIT_PAD_DEFAULT) < Math.abs(best - DIGIT_PAD_DEFAULT)) ? size : best
  })
  const savedDigitPad = (data) => (DIGIT_PAD_SIZES.includes(data) || OLD_DIGIT_PAD_PERCENTS.includes(data) ? nearestStep(data) : undefined)

  // The digit halo (docs/research/digit-outline-halo/README.md): a size in px, 0 for Off, behind every board text SudokuPad's Outlines on digits strokes (docs/research/sudokupad-board-text-groups.md).
  const MARK_HALO = 'markHalo'
  const MARK_HALO_LABEL = 'Halo size'
  const MARK_HALO_SIZES = [0, 2, 4, 6, 8, 10]
  const MARK_HALO_KEY = 'UiTweaks_markHalo'
  const MARK_HALO_DEFAULT = 0
  const savedMarkHalo = (data) => (MARK_HALO_SIZES.includes(data) ? data : undefined)

  // How solid the halo is, in percent: the alpha of its color.
  const HALO_STRENGTH = 'haloStrength'
  const HALO_STRENGTH_LABEL = 'Halo strength'
  const HALO_STRENGTHS = [50, 70, 85, 100]
  const HALO_STRENGTH_KEY = 'UiTweaks_haloStrength'
  const HALO_STRENGTH_DEFAULT = 70
  const savedHaloStrength = (data) => (HALO_STRENGTHS.includes(data) ? data : undefined)

  // The sizes of digits (givens and entered) and of center and corner marks, in percent of SudokuPad's own (docs/research/sudokupad-digit-size.md).
  const DIGIT_SIZE = 'digitSize'
  const DIGIT_SIZES = [100, 105, 110, 115, 120]
  const DIGIT_SIZE_DEFAULT = 100
  const DIGIT_SIZE_KEY = 'UiTweaks_digitSize'
  const savedDigitSize = (data) => (DIGIT_SIZES.includes(data) ? data : undefined)
  const CENTER_MARK_SIZE = 'centerMarkSize'
  const CORNER_MARK_SIZE = 'cornerMarkSize'
  const MARK_SIZES = [100, 110, 120, 130]
  const MARK_SIZE_DEFAULT = 100
  const CENTER_MARK_SIZE_KEY = 'UiTweaks_centerMarkSize'
  const CORNER_MARK_SIZE_KEY = 'UiTweaks_cornerMarkSize'
  const savedMarkSize = (data) => (MARK_SIZES.includes(data) ? data : undefined)

  // The options with a choice that adds more than 100 ms to an entry's redraw on Sudokuvania 2 (docs/research/ui-tweaks/slow-board-text-choices.md).
  const SLOW_OPTIONS = [MARK_HALO]
  const SLOW_NOTE = '* can slow a very large puzzle.'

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

  const OPTION_ROWS = [
    ...OPTIONS.map((option) => ({ name: option.id, key: option.key, fallback: option.default, read: savedBoolean })),
    { name: DIGIT_PAD, key: DIGIT_PAD_KEY, fallback: DIGIT_PAD_DEFAULT, read: savedDigitPad },
    { name: MARK_HALO, key: MARK_HALO_KEY, fallback: MARK_HALO_DEFAULT, read: savedMarkHalo },
    { name: HALO_STRENGTH, key: HALO_STRENGTH_KEY, fallback: HALO_STRENGTH_DEFAULT, read: savedHaloStrength },
    { name: DIGIT_SIZE, key: DIGIT_SIZE_KEY, fallback: DIGIT_SIZE_DEFAULT, read: savedDigitSize },
    { name: CENTER_MARK_SIZE, key: CENTER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize },
    { name: CORNER_MARK_SIZE, key: CORNER_MARK_SIZE_KEY, fallback: MARK_SIZE_DEFAULT, read: savedMarkSize }
  ]
  const DEFAULT_OPTIONS = tableDefaults(OPTION_ROWS)

  /** @param {Store} store */
  const readOptions = (store) => readTable(OPTION_ROWS, store)

  // An option at its default leaves no key, so a default that changes later reaches everyone who never chose another.
  /**
   * @param {Store} store
   * @param {Record<string, unknown>} options
   */
  const saveOptions = (store, options) => saveTable(store, OPTION_ROWS, options)

  const READERS = pasteReaders(OPTION_ROWS)

  /** @param {Store} store */
  const copiedSettings = (store) => JSON.stringify(copiedTable(OPTION_ROWS, store))

  // What a paste leaves in force: the options now saved, with only the pasted ones changed, so a box ticked in the dialog and not saved is not saved by it.
  /**
   * @param {Record<string, unknown>} current
   * @param {Record<string, unknown>} values
   */
  const pastedOptions = (current, values) => withPasted(OPTION_ROWS, current, values)

  // <lib:bottom-row>
  // Generated from lib/bottom-row.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  const BOTTOM_ROW = '.controls-aux'
  // SudokuPad's own rules make this row wrap and size its buttons in rem under a scale transform, so a cap in rem holds five a row at every window size, whichever script added which button. !important because an inline max-width on the row beats a stylesheet cap.
  const BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`

  // The button joins the bottom row SudokuPad already wraps; with no such row Framework skips it. SudokuPad binds button handlers only to buttons present when the controls were built, so a button added later needs refreshControls. Its onClick is left empty: the script's own listeners (lib/arrow-menu.js) take the press before SudokuPad sees it.
  /**
   * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
   * @param {Pick<SudokuPadApp, 'refreshControls'>} app
   * @param {{ name: string, title: string, content: string }} button
   */
  function installBottomRowButton (framework, app, { name, title, content }) {
    framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick () {} })
    app.refreshControls()
  }
  /* eslint-enable no-unused-vars */
  // </lib:bottom-row>
  // <lib:wrap-index>
  // Generated from lib/wrap-index.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /**
   * @param {number} index
   * @param {number} delta
   * @param {number} count
   */
  const wrapIndex = (index, delta, count) => (((index + delta) % count) + count) % count
  /* eslint-enable no-unused-vars */
  // </lib:wrap-index>
  const TOGGLE_KEY = '/'
  const TAB_KEY = 'Tab'
  // SudokuPad's own key for the saved letter mode.
  const LETTER_MODE_KEY = 'ToolLetter_letterMode'

  // SudokuPad's toggle handler also stops Tab's default, so focus stays on the puzzle; keep that.
  /** @param {Event} event */
  function ignoreKey (event) {
    event.preventDefault()
  }

  /**
   * @param {any} handlers
   * @param {any} inert
   */
  function withInertTab (handlers, inert) {
    if (!Array.isArray(handlers)) return null
    const toggle = handlers.find((entry) => entry.key === TOGGLE_KEY)
    if (!toggle) return null
    const isTabToggle = (entry) => entry.key === TAB_KEY && entry.handler === toggle.handler
    if (!handlers.some(isTabToggle)) return null
    return handlers.map((entry) => (isTabToggle(entry) ? { ...entry, handler: inert } : entry))
  }

  // Every key still bound to the toggle then only turns letters off. SudokuPad hands the key to its tools from a page field too, where it is left to be typed.
  function withOffOnlyToggle (handlers) {
    const { handler: toggle } = handlers.find((entry) => entry.key === TOGGLE_KEY)
    function turnOff (event) {
      if (typedIntoField(event)) return
      if (this.letterMode) return toggle.call(this, event)
      event.preventDefault()
    }
    return handlers.map((entry) => (entry.handler === toggle ? { ...entry, handler: turnOff } : entry))
  }

  /**
   * @param {any[]} handlers
   * @param {{ tab?: boolean, buttonOnly?: boolean }} options
   */
  function letterKeyHandlers (handlers, { tab, buttonOnly }) {
    const inert = withInertTab(handlers, ignoreKey)
    if (!inert) return null
    const chosen = tab ? inert : handlers
    return buttonOnly ? withOffOnlyToggle(chosen) : chosen
  }

  // SudokuPad's held Alt or Shift sets `tempSwitch` before it calls setLetterMode, which then records no `prevMode`, so the release
  // restores and saves `undefined` (docs/research/sudokupad-letter-tool.md). A switch that is saved ends the temporary one.
  /**
   * @param {{ tab?: boolean, buttonOnly?: boolean }} options
   * @param {any} tool
   * @param {(letterMode?: any, tempSwitch?: any) => any} stock
   * @param {any} [letterMode]
   * @param {any} [tempSwitch]
   */
  function setLetterModeUnder (options, tool, stock, letterMode, tempSwitch) {
    if (!options.tab && !options.buttonOnly) return stock(letterMode, tempSwitch)
    if (tempSwitch) {
      if (options.buttonOnly) {
        tool.tempSwitch = false
        return
      }
      tool.prevMode = tool.letterMode
    } else if (letterMode !== undefined) {
      tool.tempSwitch = false
    }
    return stock(letterMode, tempSwitch)
  }

  // SudokuPad reads a saved "undefined" back as that string, which is truthy, so it opens on letters.
  /**
   * @param {any} mode
   * @param {{ tab?: boolean, buttonOnly?: boolean }} options
   */
  const opensOnDigits = (mode, { tab, buttonOnly }) => (buttonOnly && Boolean(mode)) || (tab && mode === 'undefined')

  // SudokuPad's keydown handler returns early on an auto-repeat, so the swapped Tab entry never sees a held Tab. A repeated Tab is stopped
  // here instead, so a dialog keeps its normal Tab.
  /**
   * @param {{ key: string, repeat?: boolean }} event
   * @param {{ toolOn: boolean, dialogOpen: boolean }} state
   */
  function isHeldTabToStop (event, { toolOn, dialogOpen }) {
    return event.key === TAB_KEY && event.repeat === true && toolOn && !dialogOpen
  }
  // SudokuPad sizes every controls button 4rem square and the digit font 2rem (1.4rem in the corner and centre tools), and refits #controls to its box on each resize, so a size in rem is refitted with the rest of the column.
  const DIGIT_BUTTON_REM = 4
  const DIGIT_FONT_REM = 2
  const DELETE_EXTRA_REM = 0.3
  const DIGIT_FONT_SMALL_REM = 1.4
  function digitPadCss (percent) {
    if (percent === DIGIT_PAD_DEFAULT) return false
    const scaled = (value) => rem(value * percent / 100)
    const side = `${scaled(DIGIT_BUTTON_REM)}rem`
    const deleteWidth = `${rem(2 * scaled(DIGIT_BUTTON_REM) + DELETE_EXTRA_REM)}rem`
    return [
      // SudokuPad puts the pen line-mode box at 13rem, over the Delete row of 4rem rows: three rows and a 1rem gap.
      `.penlinemode { top: ${rem(3 * scaled(DIGIT_BUTTON_REM) + 1)}rem !important; height: ${side} !important; }`,
      `.controls-input button.digit { flex: 0 0 ${side} !important; width: ${side} !important; height: ${side} !important; font-size: ${scaled(DIGIT_FONT_REM)}rem !important; }`,
      // SudokuPad's own 8.3rem: two digit columns of 4rem and their 0.3rem of margin, less the Delete key's own margin.
      `.controls-input button[data-control="delete"] { flex: 0 0 ${deleteWidth} !important; width: ${deleteWidth} !important; height: ${side} !important; }`,
      `.tool-corner .controls-input button.digit, .tool-centre .controls-input button.digit { font-size: ${scaled(DIGIT_FONT_SMALL_REM)}rem !important; }`
    ].join('\n')
  }
  // One notch of Chrome's wheel in pixel mode, and what a line of Firefox's wheel (three to a notch) or a page counts as.
  const WHEEL_NOTCH = 100
  const WHEEL_LINE = WHEEL_NOTCH / 3
  // A trackpad stream is added up until a notch is full; a pause this long, or a turn the other way, drops what was left over.
  const WHEEL_PAUSE_MS = 400

  // Shift+wheel arrives as a sideways scroll (`deltaY` 0, `deltaX` set), so with Shift the delta is whichever one is set; a sideways swipe without Shift is no step.
  /** @param {{ deltaX?: number, deltaY: number, deltaMode?: number, shiftKey?: boolean }} event */
  function wheelDelta (event) {
    const delta = event.deltaY || (event.shiftKey ? event.deltaX : 0)
    return event.deltaMode === 1 ? delta * WHEEL_LINE : event.deltaMode === 2 ? Math.sign(delta) * WHEEL_NOTCH : delta
  }

  /**
   * @param {{ rest: number, at: number }} state
   * @param {number} delta
   * @param {number} now
   */
  function accumulateWheel ({ rest, at }, delta, now) {
    const kept = now - at > WHEEL_PAUSE_MS || Math.sign(rest) === -Math.sign(delta) ? 0 : rest
    const total = kept + delta
    const steps = Math.trunc(total / WHEEL_NOTCH) || 0
    return { steps, state: { rest: total - steps * WHEEL_NOTCH, at: now } }
  }

  // `index` is -1 when the current tool is on no button: down then goes to the first, up to the last.
  /**
   * @param {number} index
   * @param {number} count
   * @param {number} steps
   */
  const steppedIndex = (index, count, steps) => wrapIndex(index < 0 && steps < 0 ? 0 : index, steps, count)
  const HIDE_SELECT_CSS = `${BOTTOM_ROW} [data-control="select"] { display: none !important; }`

  const SVG_NS = 'http://www.w3.org/2000/svg'
  // A group's own stroke would paint its halo over the groups below it, so the halos are one layer of copies, over SudokuPad's pen and under the marks, so the halo cuts a pen line
  // round each digit (docs/research/digit-outline-halo/README.md § One layer, § Over the pen).
  const HALO_LAYER_ID = `${CLASS_PREFIX}halo-layer`
  const HALO_CLASS = `${CLASS_PREFIX}halo`
  const HALO_TOP_CLASS = `${CLASS_PREFIX}halo-top`
  const HALO_CELL_GROUPS = ['cell-givens', 'cell-values', 'cell-candidates', 'cell-pencilmarks']
  // #underlay, #cages and #overlay hold shapes as well as text (docs/research/sudokupad-board-text-groups.md).
  const HALO_MIXED_GROUPS = ['underlay', 'cages', 'overlay']
  const HALO_GROUPS = [...HALO_MIXED_GROUPS, ...HALO_CELL_GROUPS]
  // The groups that lie under the layer: their texts are copied over it too.
  const HALO_UNDER_GROUPS = [...HALO_MIXED_GROUPS, 'cell-givens']
  const MIXED_SHAPE_SELECTOR = ':is(rect, circle, ellipse, path, polygon)'
  // A puzzle's own textStroke is written into the text's inline style (SvgRenderer.renderText; f-puzzles' white text gets a black one), so that stroke stays.
  const SETTER_STROKE = ':not([style*="stroke:"])'
  // The halo's color is --puzzle-outlines' color alone: the variable is itself translucent (alpha 0.7), and the strength is the halo's whole alpha.
  const HALO_COLOR = 'rgb(from var(--puzzle-outlines) r g b / 1)'
  // A copy is filled and stroked in the halo color, so the stroke of width `size` reaches size / 2 past the glyph, as SudokuPad's own stroke of that width does.
  // The strength is the opacity of the whole group, so two strokes that overlap show one even shade. A copy's own styles are inline, on its tspans too
  // (a center mark is one <text> with a <tspan> per digit), hence !important and both selectors.
  /**
   * @param {string} group the selector of the group that holds the copies
   * @param {number} size
   * @param {number} strength percent
   */
  const haloStrokeCss = (group, size, strength) =>
    `${group} text, ${group} tspan { fill: ${HALO_COLOR} !important; fill-opacity: 1 !important; stroke: ${HALO_COLOR} !important; stroke-opacity: 1 !important; stroke-width: ${size}px !important; stroke-linejoin: round !important; stroke-linecap: round !important; paint-order: normal !important; }\n` +
    `${group} { opacity: ${strength / 100}; }`
  /**
   * @param {number} size
   * @param {number} strength percent
   */
  function haloCss (size, strength) {
    if (!size) return false
    const texts = [...HALO_CELL_GROUPS.map((id) => `#svgrenderer #${id} text`), ...HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} text${SETTER_STROKE}`)]
    return `${texts.join(', ')} { stroke: none !important; }\n` +
      haloStrokeCss(`#${HALO_LAYER_ID} > .${HALO_CLASS}`, size, strength)
  }

  // What a copy needs to draw as its text does: it carries no class or id, so no rule of SudokuPad's or a script's reaches it.
  const COPIED_STYLES = ['display', 'visibility', 'opacity', 'font-family', 'font-size', 'font-style', 'font-weight', 'font-variant', 'letter-spacing', 'text-transform',
    'text-anchor', 'dominant-baseline', 'transform', 'transform-origin', 'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'paint-order']
  /** @param {Element} text */
  function copyText (text) {
    const copy = /** @type {Element} */ (text.cloneNode(true))
    const from = [text, ...text.querySelectorAll('*')]
    for (const [i, part] of [copy, ...copy.querySelectorAll('*')].entries()) {
      const computed = window.getComputedStyle(from[i])
      for (const name of ['id', 'class', 'style']) part.removeAttribute(name)
      for (const name of COPIED_STYLES) /** @type {SVGElement} */ (part).style.setProperty(name, computed.getPropertyValue(name))
    }
    return copy
  }

  /**
   * @param {Element} parent
   * @param {string} cls
   */
  function childGroup (parent, cls) {
    const found = [...parent.children].find((child) => child.getAttribute('class') === cls)
    if (found) return found
    const made = parent.appendChild(document.createElementNS(SVG_NS, 'g'))
    made.setAttribute('class', cls)
    return made
  }

  // The mixed groups' shapes that hide what is under them.
  const opaqueShapes = () => /** @type {SVGGeometryElement[]} */ ([...document.querySelectorAll(HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} ${MIXED_SHAPE_SELECTOR}`).join(', '))])
    .filter((shape) => {
      const { fill, fillOpacity, opacity } = window.getComputedStyle(shape)
      return fill !== 'none' && !fill.startsWith('rgba') && Number(fillOpacity) === 1 && Number(opacity) === 1
    })

  // Whether a later shape hides the text's middle. A copy would bring such a text back over it.
  /**
   * @param {SVGGraphicsElement} text
   * @param {SVGGeometryElement[]} shapes
   */
  function isCovered (text, shapes) {
    const box = text.getBBox()
    const middle = new window.DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(text.getCTM() ?? undefined)
    return shapes.some((shape) => Boolean(text.compareDocumentPosition(shape) & window.Node.DOCUMENT_POSITION_FOLLOWING) &&
      shape.isPointInFill(middle.matrixTransform(shape.getCTM()?.inverse())))
  }

  // SudokuPad's fog hides a layer's clues by a mask on the layer, so the copies of its texts carry what the layer is hidden by.
  /**
   * @param {Element} copies
   * @param {Element} source
   * @param {string} opacity the source's computed opacity, read before any write
   */
  function hideAs (copies, source, opacity) {
    for (const name of ['mask', 'clip-path']) {
      const value = source.getAttribute(name)
      if (value === null) copies.removeAttribute(name)
      else copies.setAttribute(name, value)
    }
    ;/** @type {SVGElement} */ (copies).style.opacity = opacity
  }

  // Each group's copies by the text they were made from: a change to one text re-copies that text and leaves every other copy in its group the same node.
  /** @typedef {{ under: Element, over?: Element }} HaloEntry */
  /** @type {Map<string, Map<Element, HaloEntry>>} */
  const haloCopies = new Map()

  // What a redraw does: a group id to the texts to re-copy, or null for the whole group.
  /** @typedef {Map<string, Set<Element> | null>} HaloPlan */
  /** @returns {HaloPlan} */
  const wholeBoard = () => new Map(HALO_GROUPS.map((id) => [id, null]))

  /**
   * Reads a text's copy: null when the text is not shown or a shape covers it. The copy stays detached, so reading a text's rects, box and styles writes nothing to the page.
   * @param {Element} text
   * @param {SVGGeometryElement[] | undefined} shapes the opaque shapes of a mixed group
   */
  function readCopy (text, shapes) {
    const shown = text.getClientRects().length > 0 && !(shapes && isCovered(/** @type {SVGGraphicsElement} */ (text), shapes))
    return shown ? copyText(text) : null
  }

  // Takes a text's copies out of the layer and the map.
  /**
   * @param {Map<Element, HaloEntry>} entries
   * @param {Element} text
   */
  function dropCopies (entries, text) {
    entries.get(text)?.under.remove()
    entries.get(text)?.over?.remove()
    entries.delete(text)
  }

  /** @param {HaloPlan} plan */
  function drawHaloCopies (plan) {
    const board = document.querySelector('#svgrenderer')
    if (!board) return
    const givens = board.querySelector('#cell-givens')
    if (!givens) throw new Error('#cell-givens is missing from the board')
    const marks = board.querySelector('#cell-pencilmarks')
    if (!marks) throw new Error('#cell-pencilmarks is missing from the board')
    /** @type {Element | null} */
    let layer = document.getElementById(HALO_LAYER_ID)
    const rebuilt = !layer || layer.nextElementSibling !== marks
    if (rebuilt) plan = wholeBoard()
    // Reads first: the mixed groups' shapes only when one of them changed, then each text's copy.
    const shapes = [...plan].some(([id, only]) => HALO_MIXED_GROUPS.includes(id) && (!only || only.size > 0)) ? opaqueShapes() : undefined
    const reads = []
    for (const [id, only] of plan) {
      const source = board.querySelector(`#${id}`)
      if (!source) continue
      const mixed = HALO_MIXED_GROUPS.includes(id)
      const all = [...source.querySelectorAll('text')]
      const texts = only ? all.filter((text) => only.has(text)) : all
      reads.push({ id, source, copiedOver: HALO_UNDER_GROUPS.includes(id), all, whole: !only, opacity: window.getComputedStyle(source).opacity, copies: texts.map((text) => [text, readCopy(text, mixed ? shapes : undefined)]) })
    }
    if (rebuilt) {
      layer?.remove()
      haloCopies.clear()
      layer = document.createElementNS(SVG_NS, 'g')
      layer.id = HALO_LAYER_ID
      layer.setAttribute('pointer-events', 'none')
      marks.before(layer)
    }
    const halo = childGroup(/** @type {Element} */ (layer), HALO_CLASS)
    const top = childGroup(/** @type {Element} */ (layer), HALO_TOP_CLASS)
    for (const { id, source, copiedOver, all, whole, opacity, copies } of reads) {
      const under = childGroup(halo, id)
      const over = copiedOver ? childGroup(top, id) : undefined
      if (whole) {
        const entries = new Map()
        const shown = copies.filter(([, copy]) => copy)
        for (const [text, copy] of shown) entries.set(text, { under: /** @type {Element} */ (copy), over: copiedOver ? /** @type {Element} */ (copy).cloneNode(true) : undefined })
        under.replaceChildren(...[...entries.values()].map((entry) => entry.under))
        over?.replaceChildren(...[...entries.values()].map((entry) => /** @type {Element} */ (entry.over)))
        haloCopies.set(id, entries)
      } else {
        const entries = haloCopies.get(id) ?? new Map()
        haloCopies.set(id, entries)
        for (const text of entries.keys()) if (!source.contains(text)) dropCopies(entries, text)
        const at = new Map(all.map((text, i) => [text, i]))
        for (const [text, copy] of copies) {
          const old = entries.get(text)
          if (!copy) {
            dropCopies(entries, text)
            continue
          }
          const entry = { under: copy, over: copiedOver ? /** @type {Element} */ (copy.cloneNode(true)) : undefined }
          if (old) {
            old.under.replaceWith(entry.under)
            if (old.over && entry.over) old.over.replaceWith(entry.over)
          } else {
            // A new copy goes before the copy of the next text after it, so the copies stay in the texts' order.
            let next
            for (let i = /** @type {number} */ (at.get(text)) + 1; i < all.length && !next; i++) next = entries.get(all[i])
            under.insertBefore(entry.under, next?.under ?? null)
            if (over && entry.over) over.insertBefore(entry.over, next?.over ?? null)
          }
          entries.set(text, entry)
        }
      }
      hideAs(under, source, opacity)
      if (over) hideAs(over, source, opacity)
    }
  }

  const HALO_GROUP_SELECTOR = HALO_GROUPS.map((id) => `#svgrenderer #${id}`).join(', ')
  // The plan a change to the page makes: the texts a record touched, or a whole group when a record cannot say which text it changed (a shape of one mixed group can cover or uncover a text of another).
  // A class or a style sheet that may have restyled the texts re-copies every group.
  /** @param {MutationRecord[]} records */
  function haloPlanOf (records) {
    /** @type {HaloPlan} */
    const plan = new Map()
    /** @param {string[]} ids */
    const whole = (ids) => ids.forEach((id) => plan.set(id, null))
    /**
     * @param {string} id
     * @param {Element | undefined} [text]
     */
    const touch = (id, text) => {
      const only = plan.get(id)
      if (only === null) return
      if (!plan.has(id)) plan.set(id, new Set())
      if (text) /** @type {Set<Element>} */ (plan.get(id)).add(text)
    }
    for (const { type, target, addedNodes, removedNodes } of records) {
      const element = target instanceof window.Element ? target : target.parentElement
      if (!element || element.closest(`#${HALO_LAYER_ID}`)) continue
      const group = element.closest(HALO_GROUP_SELECTOR)
      if (group) {
        const ids = HALO_MIXED_GROUPS.includes(group.id) ? HALO_MIXED_GROUPS : [group.id]
        const inText = element.closest('text')
        if (inText) touch(group.id, inText)
        else if (type !== 'childList') whole(ids)
        else {
          for (const node of [...addedNodes, ...removedNodes]) {
            if (!(node instanceof window.Element)) continue
            if (ids === HALO_MIXED_GROUPS && (node.matches(MIXED_SHAPE_SELECTOR) || node.querySelector(MIXED_SHAPE_SELECTOR))) whole(ids)
            else for (const text of node.matches('text') ? [node] : node.querySelectorAll('text')) touch(group.id, text)
          }
          touch(group.id)
        }
      } else if (element.id === 'svgrenderer' || element.closest('head') || (type !== 'childList' && (element === document.body || element === document.documentElement)) ||
        [...addedNodes, ...removedNodes].some((node) => node instanceof window.Element && (node.id === 'svgrenderer' || node.querySelector('#svgrenderer') || node.matches('style, link')))) {
        return wholeBoard()
      }
    }
    return plan
  }

  // The board's own changes, and the page's: the style nodes and the classes and styles of <html> and <body>, where a rule that restyles the texts comes from, and the board's arrival.
  /** @type {MutationObserver[]} */
  let haloWatches = []
  /** @type {Element | null} */
  let watchedBoard = null
  const stopHaloWatches = () => {
    for (const watch of haloWatches) watch.disconnect()
    haloWatches = []
    watchedBoard = null
  }
  // Draws the layer and keeps it in step with the board, or takes both away. The observers run before the next paint, so no frame shows stale copies.
  /** @param {boolean} on */
  function watchHaloCopies (on) {
    stopHaloWatches()
    haloCopies.clear()
    document.getElementById(HALO_LAYER_ID)?.remove()
    if (!on) return
    /** @param {MutationRecord[]} records */
    const keepInStep = (records) => digitHalo.run(() => {
      // The observers run one after another, so this one's callback takes what the others have queued, never drops it unread.
      const plan = haloPlanOf([...records, ...haloWatches.flatMap((watch) => watch.takeRecords())])
      if (plan.size > 0) drawHaloCopies(plan)
      watchBoard()
      for (const watch of haloWatches) watch.takeRecords()
    })
    const board = new window.MutationObserver(keepInStep)
    const page = new window.MutationObserver(keepInStep)
    const roots = new window.MutationObserver(keepInStep)
    haloWatches = [board, page, roots]
    // <html> and <body> by their own attributes only; the document by what is added or removed; the head by every change.
    roots.observe(document.documentElement, { attributes: true })
    if (document.body) roots.observe(document.body, { attributes: true })
    page.observe(document.documentElement, { subtree: true, childList: true })
    page.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true })
    const watchBoard = () => {
      const now = document.querySelector('#svgrenderer')
      if (now === watchedBoard) return
      board.disconnect()
      watchedBoard = now
      if (now) board.observe(now, { subtree: true, childList: true, attributes: true, characterData: true })
    }
    watchBoard()
    digitHalo.run(() => drawHaloCopies(wholeBoard()))
    for (const watch of haloWatches) watch.takeRecords()
  }

  // SudokuPad's center mark is 1.2rem (1.3rem under Large digits) up to 5 digits and, from 6, a percent of its parent: 65% at 10 digits and for 9 under Large digits.
  // A mark's width is measured at SudokuPad 0.616.0 on a cell 70.59 px across (docs/research/center-marks-on-colored-cells/README.md § Crowding), in the same px.
  // A 9-digit mark's width under Large digits was read as the same as without it, so the 6 to 10 digit widths serve both.
  const CELL_WIDTH = 70.59
  const CENTER_MARK_WIDTHS = { 1: 12.13, 2: 24.27, 3: 36.4, 4: 48.53, 5: 60.67, 6: 59.56, 7: 61.77, 8: 61.77, 9: 59.56, 10: 66.18 }
  const LARGE_CENTER_MARK_WIDTHS = { ...CENTER_MARK_WIDTHS, 1: 13.24, 2: 26.47, 3: 39.71, 4: 52.94, 5: 66.18 }
  const CENTER_COUNT_PERCENTS = { 6: 97, 7: 90, 8: 80, 9: 70, 10: 65 }
  const LARGE_DIGITS_COUNT_PERCENTS = { 9: 65 }
  /**
   * The scale of a center mark of `count` digits at a step of `percent`: the step, held to the largest hundredth at which the mark still fits its cell's width.
   * @param {number} percent
   * @param {number} count
   * @param {boolean} [large] under Large digits
   */
  function centerMarkScale (percent, count, large = false) {
    const widths = large ? LARGE_CENTER_MARK_WIDTHS : CENTER_MARK_WIDTHS
    const width = widths[/** @type {keyof typeof CENTER_MARK_WIDTHS} */ (count)]
    return Math.min(percent / 100, Math.floor(CELL_WIDTH / width * 100) / 100)
  }
  // `always` writes the rules at 100 too: the page needs none there, since SudokuPad's own sizes stand, but a copy outside #svgrenderer has no such rules to fall back on.
  /**
   * @param {number} percent
   * @param {{ cls?: string, scope?: string, always?: boolean }} [where]
   */
  function centerMarkCss (percent, { cls = '.cell-candidate', scope = '', always = false } = {}) {
    if (percent === MARK_SIZE_DEFAULT && !always) return false
    const at = (/** @type {boolean} */ large) => `${large ? '.setting-largedigits ' : ''}${scope ? `${scope} ` : ''}${cls}`
    const rule = (/** @type {number} */ count, /** @type {string} */ size, /** @type {boolean} */ large) =>
      `${at(large)}[data-count="${count}"] { font-size: calc(${size} * ${centerMarkScale(percent, count, large)}) !important; }`
    const counts = [1, 2, 3, 4, 5]
    return [
      `${at(false)} { font-size: calc(1.2rem * ${percent / 100}) !important; }`,
      `${at(true)} { font-size: calc(1.3rem * ${percent / 100}) !important; }`,
      ...counts.map((count) => rule(count, '1.2rem', false)),
      ...Object.entries(CENTER_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, false)),
      ...counts.map((count) => rule(count, '1.3rem', true)),
      ...Object.entries(LARGE_DIGITS_COUNT_PERCENTS).map(([count, of]) => rule(Number(count), `${of}%`, true))
    ].join('\n')
  }
  /**
   * @param {number} percent
   * @param {{ cls?: string, scope?: string, always?: boolean }} [where]
   */
  const cornerMarkCss = (percent, { cls = '.cell-pencilmark', scope = '', always = false } = {}) => (percent !== MARK_SIZE_DEFAULT || always) && [
    `${scope ? `${scope} ` : ''}${cls} { font-size: calc(1.1rem * ${percent / 100}) !important; }`,
    `.setting-largedigits ${scope ? `${scope} ` : ''}${cls} { font-size: calc(1.3rem * ${percent / 100}) !important; }`
  ].join('\n')

  // SudokuPad draws a given and an entered digit at 3rem, with and without Large digits. Its Custom Puzzle Font sets a size per font by a class on the body,
  // which a 3rem rule would override, so under one the digits keep the font's own size.
  const NO_PUZZLE_FONT = 'body:not([class*="puzzlefont-"])'
  /**
   * @param {number} percent
   * @param {{ classes?: string[], scope?: string, always?: boolean }} [where]
   */
  const digitSizeCss = (percent, { classes = [`${NO_PUZZLE_FONT} .cell-given`, `${NO_PUZZLE_FONT} .cell-value`], scope = '', always = false } = {}) => (percent !== DIGIT_SIZE_DEFAULT || always) &&
    `${classes.map((cls) => `${scope ? `${scope} ` : ''}${cls}`).join(', ')} { font-size: calc(3rem * ${percent / 100}) !important; }`

  // The sample board at the top of Board text: one row of five cells, each holding one kind of board text, drawn with the draft options.
  // Most of SudokuPad's board rules are scoped to #svgrenderer, so the sample carries its own copy of the stroke, fill and sizes (docs/research/sudokupad-digit-size.md,
  // sudokupad-text-stroke.md, sudokupad-board-text-groups.md), and its halo is drawn by the same rules as the board's.
  const SAMPLE_ID = `${CLASS_PREFIX}sample`
  const SAMPLE_CELL = 64
  const SAMPLE_COLORS = ['4', '8', '9', 'r', '3']
  // SudokuPad's own geometry (docs/research/ui-tweaks/sample-board-geometry.md).
  const SAMPLE_TEXT_Y = 0.56 * SAMPLE_CELL
  const CAGE_INSET = 0.08 * SAMPLE_CELL
  const CAGE_LABEL_X = 0.035 * SAMPLE_CELL
  const CAGE_LABEL_Y = 0.162 * SAMPLE_CELL
  const CAGE_LABEL_BOX_CLASS = 'sample-label-box'
  /** @param {Record<string, any>} options */
  function sampleBoardCss (options) {
    const scope = `#${SAMPLE_ID}`
    const halo = options[MARK_HALO]
    return [
      `${scope} text { fill: var(--color-black, #000); stroke: var(--puzzle-outlines); stroke-width: var(--text-stroke-width); stroke-linecap: butt; stroke-linejoin: miter; paint-order: stroke fill; font-family: Tahoma, Roboto, Arial, sans-serif; text-anchor: middle; dominant-baseline: middle; }`,
      `${scope} .sample-given { fill: var(--puzzle-given, #000); }`,
      `${scope} .sample-value { fill: var(--puzzle-value, #1d6ae5); }`,
      digitSizeCss(options[DIGIT_SIZE], { classes: ['.sample-given', '.sample-value'], scope, always: true }),
      `${scope} .sample-candidate { fill: var(--puzzle-candidate, #000); }`,
      `${scope} .sample-pencilmark { fill: var(--puzzle-pencilmark, #000); }`,
      `${scope} .sample-label { font-size: 13px; text-anchor: start; }`,
      centerMarkCss(options[CENTER_MARK_SIZE], { cls: '.sample-candidate', scope, always: true }),
      cornerMarkCss(options[CORNER_MARK_SIZE], { cls: '.sample-pencilmark', scope, always: true }),
      halo && `${scope} text { stroke: none !important; }\n${haloStrokeCss(`${scope} .${HALO_CLASS}`, halo, options[HALO_STRENGTH])}`
    ].filter(Boolean).join('\n')
  }
  /**
   * @param {Record<string, any>} options
   * @param {{ compactMarks?: boolean }} [settings] SudokuPad's own settings that rewrite a mark's text; the ones that only move it reach the sample through its classes.
   */
  function sampleBoardSvg (options, { compactMarks = false } = {}) {
    const size = SAMPLE_CELL
    const cells = SAMPLE_COLORS.map((key, i) => `<rect x="${i * size}" y="0" width="${size}" height="${size}" fill="var(--cell-color-${key}, #ccc)" fill-opacity="var(--cell-color-opacity, 0.6)" stroke="#888" stroke-width="1"/>`)
    const text = (/** @type {string} */ cls, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ content, /** @type {string} */ extra = '') => `<text class="${cls}" x="${x}" y="${y}"${extra}>${content}</text>`
    const centered = (/** @type {string} */ cls, /** @type {number} */ cell, /** @type {string} */ content, /** @type {string} */ extra = '') => text(cls, rem(cell * size + size / 2), rem(SAMPLE_TEXT_Y), content, extra)
    const left = 4 * size + CAGE_INSET
    const right = 5 * size - CAGE_INSET
    // SudokuPad's Compact marks writes a run of 5 or more center marks as a range, and counts the range's characters.
    const nine = compactMarks ? '1-9' : '123456789'
    const texts = [
      centered('sample-given', 0, '5'),
      centered('sample-value', 1, '7'),
      centered('sample-candidate', 2, nine, ` data-count="${nine.length}"`),
      // SudokuPad's own `.pm-N` rules move each corner mark from the middle of its cell, under Large digits too, and its alt marks rules,
      // on `.cell-pencilmark[data-val]`, place it by its value instead.
      ...['1', '2', '3'].map((digit, i) => centered(`sample-pencilmark cell-pencilmark pm-${i}`, 3, digit, ` data-val="${digit}"`)),
      centered('sample-candidate', 3, '4567', ' data-count="4"'),
      text('sample-label', rem(4 * size + CAGE_LABEL_X), rem(CAGE_LABEL_Y), '15')
    ].join('')
    const shapes = [
      `<path class="sample-cage" d="M${rem(left)} ${rem(CAGE_INSET)} H${rem(right)} V${rem(size - CAGE_INSET)} H${rem(left)} Z" fill="none" stroke="#000" stroke-width="1.5" stroke-dasharray="5 3" shape-rendering="geometricPrecision"/>`,
      // Sized from the total's text once it is on the page (fitCageLabelBox).
      `<rect class="${CAGE_LABEL_BOX_CLASS}" fill="rgba(255,255,255,0.9)" stroke="none"/>`
    ].join('')
    return `<svg id="${SAMPLE_ID}" viewBox="0 0 ${size * SAMPLE_COLORS.length} ${size}" width="${size * SAMPLE_COLORS.length}" role="img" aria-label="A sample of the board text at these settings" style="max-width: 100%; height: auto; display: block;">` +
      `<style>${sampleBoardCss(options)}</style>` +
      `${cells.join('')}${shapes}${options[MARK_HALO] ? `<g class="${HALO_CLASS}">${texts}</g>` : ''}${texts}</svg>`
  }
  // SudokuPad draws the box behind a cage total from the text's own bounds, 2 px lower at the top and 3 px shorter.
  /** @param {Element} holder */
  function fitCageLabelBox (holder) {
    const label = /** @type {SVGTextElement} */ (holder.querySelector('.sample-label'))
    const box = /** @type {Element} */ (holder.querySelector(`.${CAGE_LABEL_BOX_CLASS}`))
    const { x, y, width, height } = label.getBBox()
    for (const [name, value] of Object.entries({ x, y: y + 2, width, height: height - 3 })) box.setAttribute(name, String(value))
  }

  /** @param {Record<string, any>} options */
  function buildCss (options) {
    return [options.hideSelect && HIDE_SELECT_CSS, options.wrapButtons && BOTTOM_ROW_CSS, digitPadCss(options[DIGIT_PAD]), haloCss(options[MARK_HALO], options[HALO_STRENGTH]), digitSizeCss(options[DIGIT_SIZE]), centerMarkCss(options[CENTER_MARK_SIZE]), cornerMarkCss(options[CORNER_MARK_SIZE])].filter(Boolean).join('\n')
  }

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
  // <lib:settings-dialog>
  // Generated from lib/settings-dialog.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // A script that copies in panel as well has a second `global` naming SUDOKUPAD_PURPLE, which the linter calls a redeclaration.
  /* global readErrorLog, clearErrorLog, formatErrorLog, SUDOKUPAD_PURPLE, writeStyle, DIALOG_PURPLE, MIN_TARGET_PX, RELEASE_EVENTS, dropUntilPressEnds, claimPress */ // eslint-disable-line no-redeclare
  const SETTINGS_SECTION = { name: 'chinstrapsscripts', label: "ChinStrap's Script Settings" }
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
  // A pulldown wears the purple SudokuPad's own controls do.
  const SELECT_FACE = `font-size: 1rem; font-weight: 500; color: ${DIALOG_PURPLE}; border: 2px solid ${DIALOG_PURPLE}; border-radius: 6px;`
  const CHECKBOX_PX = 18
  const CHECKBOX_GAP_PX = 8
  // SudokuPad draws its own toggle switch, 2.4rem wide, on `input.setting-toggle::after`; the dialog gives the input that room, which is 38 px at the usual 16 px root.
  const SWITCH_PX = 38
  // A field under another starts where a switch's label does.
  const FIELD_INDENT_PX = SWITCH_PX + CHECKBOX_GAP_PX
  // SudokuPad defines this custom property for its switch's picture; with it missing a plain checkbox stays, which would be invisible with `appearance: none`.
  const SWITCH_PICTURE_PROPERTY = '--icon-toggle'
  const SWITCH_CLASS = 'setting-toggle'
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
   * @param {string} word
   * @param {string} picture
   */
  const titleButton = (act, word, picture) =>
    `<button type="button" data-act="${act}" title="${word} settings" aria-label="${word} settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${picture}</svg>${word}</button>`

  // As each script's @author header says.
  const AUTHOR = 'ChinStrap'

  // The title rules travel with the row, so they are in the page exactly while the dialog is.
  /** @param {{ prefix: string, name: string }} title */
  function renderDialogTitle ({ prefix, name }) {
    return `<style>${dialogTitleCss(prefix)}</style>` +
      `<div class="${prefix}title-row"><span><b>${name}</b></span>` +
      `<span ${STATUS_ATTRIBUTE} role="status"></span>` +
      `<span class="${prefix}tools">${titleButton('copy-settings', 'Copy', COPY_PASTE_PICTURES.copy)}${titleButton('paste-settings', 'Paste', COPY_PASTE_PICTURES.paste)}</span></div>`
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
      `.${prefix}version { margin-left: auto; font-size: .8rem; color: ${TITLE_MUTED}; }`,
      // Its links' click areas are taller than their text; the margins take that height back out of the dialog's.
      `${row} { display: flex; align-items: baseline; gap: 12px; margin: -5px 0 -4px; }`,
      `${row} ${ERROR_LOG_SELECTOR} { display: flex; gap: 12px; }`,
      `${row} ${ERROR_LOG_SELECTOR}[hidden] { display: none; }`,
      `${row} a { ${look} line-height: ${MIN_TARGET_PX}px; }`,
      `${row} button { ${BARE_BUTTON} padding: 0 !important; line-height: ${MIN_TARGET_PX}px !important; ${look} }`,
      `${row} a:focus-visible, ${row} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 2px; }`
    ].join('\n')
  }

  // `detailsPage` is a file of the site.
  // The error log links start hidden: `showErrorLogLinks` brings them out once the dialog is up.
  /** @param {{ prefix: string, name: string, version: string, detailsPage?: string }} row */
  function renderBottomRow ({ prefix, name, version, detailsPage }) {
    const help = detailsPage ? `<a href="${HOMEPAGE_URL}${detailsPage}" target="_blank" rel="noopener">Help: the ${name} page</a>` : `<a href="${HOMEPAGE_URL}" target="_blank" rel="noopener">All scripts and help</a>`
    return `<style>${bottomRowCss(prefix)}</style><div class="${prefix}bottom-row">${help}` +
      `<span ${ERROR_LOG_ATTRIBUTE} hidden><button type="button" data-act="copy-error-log">Copy error log</button><button type="button" data-act="clear-error-log">Clear error log</button></span>` +
      `<small class="${prefix}version">v${version} by ${AUTHOR}</small></div>`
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
    ColorByDigit_: 'Auto Color Cells',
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
      `.${prefix}title-row { display: flex; align-items: center; gap: 12px; }`,
      `${tools} { display: flex; align-items: center; gap: 4px; }`,
      `.${prefix}off-note { margin: 6px 0; font-size: .85rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}off-note:empty { display: none; }`,
      // SudokuPad styles a dialog's buttons by tag, so each of these is forced.
      `${tools} button { ${BARE_BUTTON} display: inline-flex !important; align-items: center; gap: 4px; padding: 4px 6px !important; font-size: .8rem !important; font-weight: 400 !important; line-height: 1 !important; color: ${TITLE_MUTED} !important; border-radius: 6px !important; }`,
      `${tools} button:hover { background: ${DIALOG_TOOLS_HOVER} !important; }`,
      `${tools} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 0; }`,
      `${tools} svg { width: 18px; height: 18px; }`,
      `${tools} svg * { fill: none !important; }`,
      // A flex item with no intrinsic width: a long message wraps in the room the title leaves and never widens the dialog.
      `.${prefix}title-row ${STATUS_SELECTOR} { flex: 1 1 0; min-width: 0; contain: inline-size; text-align: right; font-size: .8rem; color: ${TITLE_MUTED}; }`,
      `.${prefix}title-row ${STATUS_SELECTOR}[data-tone="error"] { color: ${STATUS_ERROR_COLOR}; font-weight: 600; }`
    ].join('\n')
  }

  // The fields of every script's dialog. A checkbox goes inside its label, which is its click area, and a `small` is the line that explains a label.
  // SudokuPad styles a dialog's labels by tag, which the body's id outranks. The `:where` parts count for nothing, so a script's own class rule under the same id wins.
  // With `switches`, a checkbox of SWITCH_CLASS is SudokuPad's own toggle switch, which its stylesheet draws on `input.setting-toggle::after`.
  /**
   * @param {string} bodyId
   * @param {boolean} [switches]
   */
  function dialogFieldsCss (bodyId, switches = false) {
    const at = (selector) => `#${bodyId} ${selector}`
    const switchRules = switches
      ? [
          `${at(`input.${SWITCH_CLASS}`)} { position: relative; flex: none; box-sizing: border-box; width: 2.4rem; height: 1.2rem; margin: 1px 0 0; padding: 0; border: 0; background: none; appearance: none; cursor: pointer; }`,
          `${at(`input.${SWITCH_CLASS}:focus-visible`)} { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; }`
        ]
      // SudokuPad's `input.setting-toggle::after` rule would still cover the checkbox, so it is taken off.
      : [`${at(`input.${SWITCH_CLASS}::after`)} { content: none; }`]
    return [
      `${at('label')} { margin: 0; }`,
      `${at('label:where(:has(> input[type=checkbox]))')} { box-sizing: border-box; display: flex; align-items: flex-start; gap: ${CHECKBOX_GAP_PX}px; min-height: ${MIN_TARGET_PX}px; padding: 2px 0; cursor: pointer; }`,
      `${at('input:where([type=checkbox])')} { flex: none; width: ${CHECKBOX_PX}px; height: ${CHECKBOX_PX}px; margin: 1px 0 0; cursor: pointer; }`,
      `${at('input:where([type=range])')} { height: ${MIN_TARGET_PX}px; margin: 0; }`,
      `${at('input:where([type=color])')} { flex: none; width: 44px; height: 30px; margin: 0; padding: 0; cursor: pointer; }`,
      `${at('input:where([type=number])')} { box-sizing: border-box; margin: 0; padding: 4px 10px; ${FIELD_FACE} }`,
      `${at('select')} { box-sizing: border-box; flex: none; margin: 0; padding: 4px 28px 4px 10px; ${SELECT_FACE} appearance: none; background: #fff ${DROPDOWN_ARROW} no-repeat right 10px center; cursor: pointer; }`,
      `${at('small')} { display: block; opacity: .65; }`,
      `${at('[aria-invalid="true"]')} { border-color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]`)} { font-size: .8rem; font-weight: 600; color: ${STATUS_ERROR_COLOR}; }`,
      `${at(`[${REFUSAL_ATTRIBUTE}]:empty`)} { display: none; }`,
      ...switchRules
    ].join('\n')
  }

  // Scoped by the body's id, so SudokuPad's other dialogs are left alone. SudokuPad styles a dialog's buttons by tag, so each of those is forced.
  /**
   * @param {string} bodyId
   * @param {boolean} [switches]
   */
  function dialogShellCss (bodyId, switches = false) {
    const dialog = `.dialog:has(#${bodyId})`
    const row = `${dialog} .dialog-options`
    return [
      // Inherited by every checkbox, slider and other form control in the dialog, in place of the browser's blue.
      `${dialog} { accent-color: ${SUDOKUPAD_PURPLE}; }`,
      dialogFieldsCss(bodyId, switches),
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

  /** @param {Document} doc */
  const hasSwitchPicture = (doc) => Boolean(doc.defaultView?.getComputedStyle(doc.documentElement).getPropertyValue(SWITCH_PICTURE_PROPERTY).trim())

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
  function showSettingsDialog (framework, { prefix, name, version, detailsPage, bodyId, styleId, css, centerOverBoard = true, off, changed, save, snapshot, feature, copyPaste, restore, extraButtons = [], onClosed }, { doc = document, win = window } = {}) {
    if (typeof snapshot !== 'function') throw new Error(`${name}: a settings dialog needs a snapshot`)
    if (!Array.isArray(off)) throw new Error(`${name}: a settings dialog needs the guard's off list`)
    writeStyle(`settings-dialog-shell-${bodyId}`, dialogShellCss(bodyId, hasSwitchPicture(doc)), doc)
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
        { tag: 'text', innerHTML: renderDialogTitle({ prefix, name }) },
        { tag: 'text', innerHTML: `<div class="${prefix}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
        { tag: 'text', innerHTML: `<div id="${bodyId}"></div>` },
        { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
        // Below the footer, so the script's own layout still runs down to the footer line.
        { tag: 'text', innerHTML: renderBottomRow({ prefix, name, version, detailsPage }) }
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
  // <lib:welcome-bar>
  // Generated from lib/welcome-bar.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global noticeHost, dismissButton, writeStyle, SETTINGS_SECTION, NOTICE_BAR_CSS, SUDOKUPAD_PURPLE, CONTROL_HOVER */ // eslint-disable-line no-redeclare
  const WELCOME_BAR_CLASS = 'sudokupad-scripts-welcome-bar'
  const WELCOME_BAR_STYLE_ID = 'sudokupad-scripts-welcome-bar-style'
  const welcomeBarCss = () => [
    // The host is as wide as half the window, which would wrap the text.
    `.${WELCOME_BAR_CLASS} { ${NOTICE_BAR_CSS} width: max-content; max-width: 96vw; box-sizing: border-box; }`,
    // It would cover the foot of a SudokuPad dialog, where the settings dialog has the scripts' own entries.
    `body:has(.dialog-overlay) .${WELCOME_BAR_CLASS} { display: none; }`,
    // SudokuPad gives every button on the page the size of its own.
    `.${WELCOME_BAR_CLASS} button { height: 28px; min-width: 28px; flex: none; }`,
    `.${WELCOME_BAR_CLASS} [data-act="open-options"] { background: #fff; color: ${SUDOKUPAD_PURPLE}; border: none; border-radius: 4px; padding: 4px 10px; font: bold 14px/1.3 sans-serif; white-space: nowrap; cursor: pointer; }`,
    `.${WELCOME_BAR_CLASS} [data-act="open-options"]:hover { background: ${CONTROL_HOVER}; }`,
    `.${WELCOME_BAR_CLASS} button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`
  ].join('\n')

  // A script's saved answer is `<script>` and this: outside its settings, so Restore defaults and Copy settings leave it alone.
  const WELCOME_BAR_SUFFIX = '-welcome-bar'

  // The guard's declaration of the bar's feature, for the script `script`.
  /** @param {string} script @returns {FeatureDeclaration} */
  const welcomeBarFeature = (script) => ({
    label: 'welcome bar',
    needs: { 'Framework.getData': 'function', 'Framework.setData': 'function' },
    onSkip: () => document.querySelectorAll(`.${WELCOME_BAR_CLASS}[data-welcome-bar="${script}"]`).forEach((el) => el.remove())
  })

  // The bar of a script that shows nothing on the page, so a new install does not look broken. It is up on every load until a button
  // answers it. It has no `data-script`, which marks a bar that reports a fault. `feature` owns `store`, and `settings` is the feature
  // that opens the dialog.
  /** @param {{ script: string, name: string, store: Store, feature: Feature, settings: Feature, open: () => void }} options */
  function offerWelcomeBar ({ script, name, store, feature, settings, open }) {
    if (feature.off || settings.off) return
    const key = `${script}${WELCOME_BAR_SUFFIX}`
    // A read that throws turns the feature off and answers null; `run` below then does nothing.
    if (store.getData(key) !== null) return
    feature.run(() => {
      writeStyle(WELCOME_BAR_STYLE_ID, welcomeBarCss())
      const bar = document.createElement('div')
      bar.className = WELCOME_BAR_CLASS
      bar.setAttribute('data-welcome-bar', script)
      const text = document.createElement('span')
      text.textContent = `${name} is on. Its options: Settings › ${SETTINGS_SECTION.label} › ${name}`
      const openButton = document.createElement('button')
      openButton.type = 'button'
      openButton.setAttribute('data-act', 'open-options')
      openButton.textContent = 'Open options'
      const dismiss = dismissButton(document)
      const answer = () => {
        bar.remove()
        window.removeEventListener('keydown', keepPressKeys, true)
        store.setData(key, true)
      }
      // SudokuPad's own Enter checks the puzzle, and its Space picks the next tool and keeps the browser from pressing the button.
      const keepPressKeys = feature.bind((event) => {
        if (['Enter', 'NumpadEnter', 'Space'].includes(event.code) && bar.contains(event.target)) event.stopPropagation()
      })
      openButton.addEventListener('click', feature.bind(() => {
        answer()
        settings.run(open)
      }))
      dismiss.addEventListener('click', feature.bind(answer))
      window.addEventListener('keydown', keepPressKeys, true)
      bar.append(text, openButton, dismiss)
      noticeHost(document).append(bar)
    })
  }
  /* eslint-enable no-unused-vars */
  // </lib:welcome-bar>
  // <lib:sudokupad>
  // Generated from lib/sudokupad.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global Framework */ // eslint-disable-line no-redeclare
  const NOTICE_HOST_ID = 'sudokupad-scripts-notices'
  // SudokuPad's own button purple, as its icons draw it: the one purple of every script's bar, panel and focus ring.
  const SUDOKUPAD_PURPLE = '#6a1b9a'
  const REPORT_URL = 'https://github.com/chinstrap45/sudokupad-scripts/issues/new'
  // A script's install address, its header's `@downloadURL`. A script's id is its file's name, but where the file moved and the id
  // kept the old name so saved settings carry over (#1620).
  const MOVED_FILES = { 'color-by-digit': 'auto-color-cells' }
  /** @param {string} script */
  const installUrl = (script) => `https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/${MOVED_FILES[script] ?? script}.user.js`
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
  // SudokuPad's Large Puzzle UI pans on a right-drag at every zoom, because its size guard compares with a limit that is never reached
  // (docs/research/large-puzzle-ui-right-drag.md). The feature binds its handlers as properties of itself and reads them off `this` each time
  // it adds or removes one, so a wrapper put there before any pan starts is the one both calls see. Wrapping `handleMousemove` rather than
  // listening on `window` leaves `mousedown` and `mouseup` alone, so a right click still reaches the scripts. The feature's own handler stops
  // every right-button move it handles, so at zoom 1 those moves now reach the page and the scripts too. `isOn` is read at each call, so the
  // wrapper stays in place when the option is turned off. Returns `recentre`, which puts the board at the centre when the limit is in force.
  /**
   * @param {any} feature
   * @param {() => unknown} isOn
   */
  function limitRightDrag (feature, isOn) {
    const { handleMousemove, handleZoomInOut } = feature
    const atZoom1 = () => isOn() && feature.zoomLevel <= 1
    // `panPos` exists only once the setting has been turned on (docs/research/large-puzzle-ui-right-drag.md).
    const recentre = () => {
      if (!atZoom1() || !feature.panPos) return
      feature.panPos = [0, 0]
      feature.updateTransform()
    }
    feature.handleMousemove = function (...args) {
      if (!atZoom1()) return handleMousemove.apply(this, args)
    }
    // A zoom back to 1 puts the board at the centre, so a pan made while zoomed in never stays at zoom 1.
    feature.handleZoomInOut = function (...args) {
      const result = handleZoomInOut.apply(this, args)
      recentre()
      return result
    }
    return recentre
  }

  // SudokuPad's cell color tool takes any number of palette pages, but its stylesheet names only the thirty stock keys (docs/research/sudokupad-color-tool.md).
  const STOCK_COLOR_KEYS = new Set('0123456789abcdefghijklmnopqrst')
  const ADDED_PAGE_SIZE = 10
  // SudokuPad lowercases a key as it paints a cell, and saved progress and replays split on `/`, `,` and `_`. Three pages' worth.
  const ADDED_COLOR_KEYS = ['u', 'v', 'w'].flatMap((letter) => Array.from({ length: ADDED_PAGE_SIZE }, (_, n) => `${letter}${n}`))
  const ADDED_PAGE_PRESETS = [
    ['rgb(255, 179, 186)', 'rgb(255, 223, 186)', 'rgb(255, 255, 186)', 'rgb(186, 255, 201)', 'rgb(186, 225, 255)', 'rgb(213, 186, 255)', 'rgb(255, 186, 240)', 'rgb(196, 164, 132)', 'rgb(176, 196, 196)'],
    ['rgb(128, 0, 0)', 'rgb(154, 99, 36)', 'rgb(128, 128, 0)', 'rgb(70, 153, 144)', 'rgb(0, 0, 117)', 'rgb(230, 25, 75)', 'rgb(60, 180, 75)', 'rgb(67, 99, 216)', 'rgb(245, 130, 49)'],
    ['rgb(170, 255, 195)', 'rgb(255, 216, 177)', 'rgb(220, 190, 255)', 'rgb(250, 190, 212)', 'rgb(255, 250, 200)', 'rgb(66, 212, 244)', 'rgb(191, 239, 69)', 'rgb(240, 50, 230)', 'rgb(169, 169, 169)']
  ]

  /** @param {string} key */
  const cssName = (key) => key.replace(/[^\w-]/g, (c) => `\\${c.codePointAt(0).toString(16)} `)

  // The button rule names `.digit` so that it outranks SudokuPad's blank `button.digit:after`, whose stylesheet is linked after the scripts' styles.
  /** @param {{ colors: Record<string, string> }} palette */
  const colorPageCss = (palette) => Object.keys(palette.colors)
    .filter((key) => !STOCK_COLOR_KEYS.has(key))
    .flatMap((key) => {
      const name = cssName(key)
      return [
        `.tool-colour button.digit[data-value="${name}"]:after { background: var(--cell-color-${name}); }`,
        `.color-${name} { fill: var(--cell-color-${name}); }`
      ]
    })
    .join('\n')

  /** @param {string} key */
  const canPaint = (key) => key === key.toLowerCase() && !/[/,_]/.test(key)

  // A palette with each key SudokuPad cannot paint with renamed to a free added key, in the palette's own order, so the same palette
  // always renames the same way. Null when there is nothing to rename, or the value is no palette object.
  /** @param {any} palette */
  function paintablePalette (palette) {
    if (!palette?.colors || !Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) return null
    const free = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key))
    const names = new Map(Object.keys(palette.colors).filter((key) => !canPaint(key)).slice(0, free.length).map((key, at) => [key, free[at]]))
    if (names.size === 0) return null
    const named = (key) => names.get(key) ?? key
    return {
      ...palette,
      colors: Object.fromEntries(Object.entries(palette.colors).map(([key, color]) => [named(key), color])),
      pages: palette.pages.map((page) => page.map(named))
    }
  }

  // A page the script made, or could have: every key is one it hands out. A page of the solver's own making is left to them.
  /** @param {string[]} page */
  const isAddedPage = (page) => page.length > 0 && page.every((key) => ADDED_COLOR_KEYS.includes(key))
  /** @param {{ pages: string[][] }} palette */
  const addedPageCount = (palette) => palette.pages.filter(isAddedPage).length

  /** @param {{ colors: Record<string, string>, pages: string[][] }} palette */
  function addColorPage (palette) {
    const keys = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key)).slice(0, ADDED_PAGE_SIZE)
    if (keys.length < ADDED_PAGE_SIZE) return null
    const preset = ADDED_PAGE_PRESETS[addedPageCount(palette) % ADDED_PAGE_PRESETS.length]
    const colors = ['transparent', ...preset]
    return {
      ...palette,
      colors: { ...palette.colors, ...Object.fromEntries(keys.map((key, at) => [key, colors[at]])) },
      pages: [...palette.pages, keys]
    }
  }

  // A key another page shows stays.
  /** @param {{ colors: Record<string, string>, pages: string[][] }} palette */
  function removeColorPage (palette) {
    const at = palette.pages.findLastIndex(isAddedPage)
    if (at < 0) return null
    const pages = palette.pages.filter((page, index) => index !== at)
    const shown = new Set(pages.flat())
    const colors = Object.fromEntries(Object.entries(palette.colors).filter(([key]) => shown.has(key) || !palette.pages[at].includes(key)))
    return { ...palette, colors, pages }
  }

  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    saved: { label: 'saved options', needs: { 'Framework.getData': 'function' } },
    letterKeys: { label: 'letter key handling', needs: { 'Framework.getApp': 'function', 'ToolLetter.tool.keyHandlers': 'array', 'ToolLetter.tool.setLetterMode': 'function', 'Framework.app.tools': 'object' } },
    rightDrag: {
      label: 'right drag limit',
      late: true,
      needs: {
        'Framework.features.largepuzzle.handleMousemove': 'function',
        'Framework.features.largepuzzle.handleZoomInOut': 'function',
        'Framework.features.largepuzzle.updateTransform': 'function'
      }
    },
    colorPages: { label: 'extra color pages', needs: { 'Framework.app.tools': 'object', 'Framework.app.tools.colour.setPalette': 'function', 'Framework.app.tools.colour.savePalette': 'function' } },
    wheel: { label: 'mouse wheel', needs: { 'Framework.app.tools': 'object' } },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
    digitHalo: {
      label: 'digit halo',
      needs: {},
      onSkip () {
        watchHaloCopies(false)
        writeBoardStyle()
      }
    },
    settings: {
      label: 'settings',
      needs: {
        ...SETTINGS_DIALOG_NEEDS,
        'Framework.setData': 'function',
        'Framework.removeData': 'function'
      },
      onSkip () {
        Framework.closeDialog()
      }
    }
  }
  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
  const { saved, letterKeys, rightDrag, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VERSION, sampleBoardSvg, OPTIONS, DIGIT_PAD_LABEL, DIGIT_PAD_STEPS, MARK_HALO_SIZES, HALO_STRENGTHS, DIGIT_SIZES, MARK_SIZES, SLOW_OPTIONS, SLOW_NOTE, CELL_WIDTH, CENTER_MARK_WIDTHS, LARGE_CENTER_MARK_WIDTHS, centerMarkScale, DEFAULT_OPTIONS, readOptions, saveOptions, pastedOptions, READERS, copiedSettings, pastedSettings, buildCss, withInertTab, ignoreKey, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop, lackingInternals, FEATURES, limitRightDrag, WHEEL_NOTCH, wheelDelta, accumulateWheel, steppedIndex, colorPageCss, paintablePalette, addColorPage, removeColorPage, addedPageCount }
  }
  if (typeof document === 'undefined') return

  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })

  let options = DEFAULT_OPTIONS
  let swapped = null

  function applyLetterKeys (chosen) {
    letterKeys.run(() => {
      if (swapped) swapped.tool.keyHandlers = swapped.original
      swapped = null
      if (!chosen.tab && !chosen.buttonOnly) return
      const tool = ToolLetter.tool
      const changed = letterKeyHandlers(tool.keyHandlers, chosen)
      if (!changed) throw new Error('the letter tool has no Tab binding to the toggle')
      swapped = { tool, original: tool.keyHandlers }
      tool.keyHandlers = changed
    })
  }

  // Wrapped once, reading the options at each call.
  function wrapSetLetterMode () {
    letterKeys.run(() => letterKeys.wrap(ToolLetter.tool, 'setLetterMode', function (stock, letterMode, tempSwitch) {
      return setLetterModeUnder(options, this, stock, letterMode, tempSwitch)
    }))
  }

  // SudokuPad's letter tool has no blur handler, so a temporary switch whose key is released in another window stays on.
  function listenForBlur () {
    window.addEventListener('blur', () => letterKeys.run(() => {
      if (options.tab && ToolLetter.tool.tempSwitch) ToolLetter.tool.setLetterMode()
    }))
  }

  // Runs once, at startup, whether or not SudokuPad's letter tool has read the saved mode yet.
  function openOnDigits (store) {
    letterKeys.run(() => {
      if (!opensOnDigits(store.getData(LETTER_MODE_KEY), options)) return
      store.setData(LETTER_MODE_KEY, false)
      const tool = ToolLetter.tool
      if (!tool.letterMode) return
      // Only an enabled tool has a number pad to redraw.
      if (tool.isEnabled) tool.setLetterMode(false)
      else tool.letterMode = false
    })
  }

  const COLOR_STYLE_ID = `${CLASS_PREFIX}color-pages`
  const writeColorRules = (palette) => writeStyle(COLOR_STYLE_ID, colorPageCss(palette))

  // setColor, the edit mode's write, changes only the variable the rules already read, so setPalette is the one method to follow.
  function showColorPages () {
    colorPages.run(() => {
      const tool = Framework.app.tools.colour
      colorPages.wrap(tool, 'setPalette', function (stock, palette) {
        const result = stock(paintablePalette(palette) ?? palette)
        writeColorRules(this.palette)
        return result
      })
      // SudokuPad may have read the saved palette before this ran.
      if (!tool.palette) return
      const renamed = paintablePalette(tool.palette)
      if (!renamed) return writeColorRules(tool.palette)
      tool.setPalette(renamed)
      tool.savePalette(renamed)
    })
  }

  /** @param {(palette: any) => any} change */
  function changeColorPages (change) {
    colorPages.run(() => {
      const tool = Framework.app.tools.colour
      const next = change(tool.palette)
      if (!next) return
      tool.setPalette(next)
      tool.savePalette(next)
    })
  }

  // The board is put at the centre when the option comes on with Large Puzzle UI at zoom 1, since no right-drag can then do it.
  let recentreBoard = () => {}

  // With the halo's copies off, SudokuPad's own outline stays on the text.
  function writeBoardStyle () {
    writeStyle(STYLE_ID, buildCss(digitHalo.off ? { ...options, [MARK_HALO]: 0 } : options))
  }

  function applyOptions (next) {
    const padChanged = next[DIGIT_PAD] !== options[DIGIT_PAD]
    const rightDragTurnedOn = next.rightDrag && !options.rightDrag
    options = next
    if (rightDragTurnedOn) recentreBoard()
    watchHaloCopies(Boolean(next[MARK_HALO]) && !digitHalo.off)
    writeBoardStyle()
    applyLetterKeys(next)
    // SudokuPad fits #controls to its box only on a resize, so a size change is not seen until one.
    if (padChanged) window.dispatchEvent(new Event('resize'))
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const DIALOG_CSS = [
    `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 6px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}choice { display: flex; align-items: center; gap: 12px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}heading { margin: 14px 0 4px; font-weight: bold; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample-holder { margin: 6px 0 10px; }`,
    `#${DIALOG_ID} [data-color-page] { font: inherit; min-height: ${MIN_TARGET_PX}px; margin: 4px 8px 4px 0; padding: 4px 12px; }`,
    `#${DIALOG_ID} [data-color-page]:disabled { opacity: 0.5; }`,
    // The notice bars sit at the foot of the page, where this dialog's buttons reach on a laptop's height, so they go to the top while it is open.
    `body:has(#${DIALOG_ID}) #${NOTICE_HOST_ID} { top: 8px !important; bottom: auto !important; }`
  ].join('\n')
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the options at startup (lib/settings-dialog.js).
  const savedOptionsStore = guard.storeFor(saved)
  const snapshotSave = () => snapshotStore(savedOptionsStore, tableKeys(OPTION_ROWS), () => {
    const was = options
    return () => applyOptions(was)
  })

  const optionRow = (option) =>
    `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${option.id}"><span>${option.label}<small>${option.hint}</small></span></label>`

  /**
   * One pulldown row of the dialog.
   * @param {string} name
   * @param {string} label
   * @param {{ value: number, text: string }[]} choices
   * @param {string} hint
   */
  const selectRow = (name, label, choices, hint) => `<div class="${CLASS_PREFIX}option"><label class="${CLASS_PREFIX}choice">${label}${SLOW_OPTIONS.includes(name) ? ' *' : ''}<select data-option="${name}">${choices.map((choice) => `<option value="${choice.value}">${choice.text}</option>`).join('')}</select></label><small>${hint}</small></div>`
  const DIGIT_PAD_ROW = selectRow(DIGIT_PAD, DIGIT_PAD_LABEL, DIGIT_PAD_STEPS.map((step) => ({ value: step.percent, text: step.label })), 'Smaller or larger digit buttons. SudokuPad fits the whole controls column to the window, so the digits grow most on a large screen, and on a laptop the other buttons shrink to make room.')
  const MARK_SIZE_CHOICES = MARK_SIZES.map((size) => ({ value: size, text: `${size}%` }))
  const BOARD_TEXT_ROWS = `<div class="${CLASS_PREFIX}heading">Board text</div><div class="${CLASS_PREFIX}sample-holder"></div>` +
    selectRow(MARK_HALO, MARK_HALO_LABEL, MARK_HALO_SIZES.map((size) => ({ value: size, text: size === MARK_HALO_DEFAULT ? 'Off' : `${size} px` })), "An outline in SudokuPad's outline color behind every number on the board (givens, entered digits, center and corner marks, cage totals and the text of overlays and underlays), so they read on colored cells. While it is on, SudokuPad's own outline is off on that text. Larger sizes cost more on big puzzles.") +
    selectRow(HALO_STRENGTH, HALO_STRENGTH_LABEL, HALO_STRENGTHS.map((percent) => ({ value: percent, text: `${percent}%` })), 'How solid the halo is. Lower is fainter.') +
    selectRow(DIGIT_SIZE, 'Digit size', DIGIT_SIZES.map((size) => ({ value: size, text: `${size}%` })), 'Bigger givens and entered digits. A custom puzzle font keeps its own size.') +
    selectRow(CENTER_MARK_SIZE, 'Center mark size', MARK_SIZE_CHOICES, 'Bigger center marks. A mark stops growing where it would run past its cell.') +
    selectRow(CORNER_MARK_SIZE, 'Corner mark size', MARK_SIZE_CHOICES, 'Bigger corner marks. They stay in their cell but may overlap each other or a center mark.') +
    `<small class="${CLASS_PREFIX}slow-note">${SLOW_NOTE}</small>`
  // These buttons act at once, outside the Save/Cancel draft: the pages live in SudokuPad's own saved palette, not in UI Tweaks' options.
  const COLOR_PAGE_ROWS = `<div class="${CLASS_PREFIX}heading">Color pages</div><div class="${CLASS_PREFIX}option">` +
    '<button type="button" data-color-page="add">Add color page</button> <button type="button" data-color-page="remove">Remove last added page</button>' +
    "<small>A page of nine more cell colors, after SudokuPad's three. Takes effect at once. Recolor a page with SudokuPad's Alt edit mode.</small></div>"
  const SELECT_ROWS = [DIGIT_PAD, MARK_HALO, HALO_STRENGTH, DIGIT_SIZE, CENTER_MARK_SIZE, CORNER_MARK_SIZE]

  function openDialog () {
    const draft = { ...options }
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changedRows(OPTION_ROWS, draft, options).length > 0,
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => {
        saveOptions(savedOptionsStore, draft)
        applyOptions({ ...draft })
      },
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(savedOptionsStore)),
        readers: READERS,
        apply: (values) => {
          const next = pastedOptions(options, values)
          saveOptions(savedOptionsStore, next)
          applyOptions(next)
          OPTION_ROWS.filter((row) => row.key in values).forEach((row) => {
            draft[row.name] = next[row.name]
            showDraft(row.name)
          })
        }
      },
      restore: () => restoreDefaults()
    })
    if (!body) return
    const field = (name) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-option="${name}"]`))
    const drawSample = () => {
      const holder = body.querySelector(`.${CLASS_PREFIX}sample-holder`)
      if (!holder) return
      holder.innerHTML = sampleBoardSvg(draft, { compactMarks: Boolean(Framework.getSetting('compactmarks')) })
      fitCageLabelBox(holder)
    }
    const showDraft = (name) => {
      if (SELECT_ROWS.includes(name)) field(name).value = String(draft[name])
      else field(name).checked = draft[name]
      drawSample()
    }
    const restoreDefaults = () => OPTION_ROWS.forEach((row) => {
      draft[row.name] = DEFAULT_OPTIONS[row.name]
      showDraft(row.name)
    })
    body.innerHTML = OPTIONS.map(optionRow).join('') + DIGIT_PAD_ROW + BOARD_TEXT_ROWS + COLOR_PAGE_ROWS
    const colorPageButton = (act) => /** @type {HTMLButtonElement} */ (body.querySelector(`[data-color-page="${act}"]`))
    const showPageButtons = () => {
      const palette = colorPages.run(() => Framework.app.tools.colour.palette)
      colorPageButton('add').disabled = !palette || !addColorPage(palette)
      colorPageButton('remove').disabled = !palette || !removeColorPage(palette)
    }
    for (const act of ['add', 'remove']) {
      colorPageButton(act).addEventListener('click', settingsEntry.bind((event) => {
        changeColorPages(event.currentTarget.dataset.colorPage === 'add' ? addColorPage : removeColorPage)
        showPageButtons()
      }))
    }
    showPageButtons()
    OPTION_ROWS.forEach((row) => {
      showDraft(row.name)
      field(row.name).addEventListener('change', settingsEntry.bind((event) => {
        draft[row.name] = SELECT_ROWS.includes(row.name) ? Number(event.target.value) : event.target.checked
        drawSample()
      }))
    })
  }

  function listenForHeldTab () {
    document.addEventListener('keydown', (event) => {
      letterKeys.run(() => {
        if (!swapped || !options.tab) return
        const toolOn = Object.values(Framework.app.tools).includes(swapped.tool)
        if (isHeldTabToStop(event, { toolOn, dialogOpen: document.querySelector('.dialog') !== null })) event.preventDefault()
      })
    }, true)
  }

  const BOARD = '#board'
  const TOOL_BAR = '.controls-tool'
  // The buttons in the order they are drawn: the bar fills a column down, then the next one, and another script's button can sit out of page order.
  // A button of the bar that selects no tool (another script's replay button) is left out: pressing it changes no tool, so stepping would stop on it.
  function toolButtonsOnScreen () {
    return /** @type {HTMLElement[]} */ ([...document.querySelectorAll(`${TOOL_BAR} > button`)])
      .filter((button) => Object.hasOwn(Framework.app.tools, button.dataset.control) && button.getClientRects().length > 0)
      .map((button) => ({ button, box: button.getBoundingClientRect() }))
      .sort((a, b) => Math.round(a.box.left) - Math.round(b.box.left) || a.box.top - b.box.top)
      .map(({ button }) => button)
  }

  function stepTool (steps) {
    const buttons = toolButtonsOnScreen()
    if (buttons.length === 0) return
    // A SudokuPad without a current tool name would read as "on no button" and stick on the first or last one, so the feature turns off instead.
    if (typeof Framework.app.tool !== 'string') throw new Error('SudokuPad\'s app has no current tool name')
    const current = buttons.findIndex((button) => button.id === `control-${Framework.app.tool}`)
    const button = buttons[steppedIndex(current, buttons.length, steps)]
    const { left, top, width, height } = button.getBoundingClientRect()
    // SudokuPad acts on a button's press, not its click, and ignores a press at (0, 0) as a keyboard's simulated click.
    button.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window, clientX: left + width / 2, clientY: top + height / 2 }))
  }

  // Something that scrolls under the pointer (a Text Anywhere note with text past its box) keeps the wheel, whichever script's listener runs first.
  function scrollsUnder (target, boundary) {
    for (let element = target; element && element !== boundary; element = element.parentElement) {
      const { overflowY } = window.getComputedStyle(element)
      if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) return true
    }
    return false
  }

  // SudokuPad's Large Puzzle UI zooms on `#board`'s own capture listener, which reads `deltaY` alone, so this window capture listener runs first: it
  // keeps a plain wheel from reaching the board and passes a Shift+wheel on as a wheel event of its own (docs/research/large-puzzle-ui-right-drag.md).
  function listenForWheel () {
    let state = { rest: 0, at: 0 }
    window.addEventListener('wheel', (event) => wheel.run(() => {
      if (!options.wheelMode || !event.isTrusted || hasChord(event)) return
      const target = /** @type {Element} */ (event.target)
      const overBoard = target.closest?.(BOARD)
      if (!overBoard && !target.closest?.(TOOL_BAR)) return
      if (scrollsUnder(event.target, overBoard)) return
      const delta = wheelDelta(event)
      if (delta === 0) return
      if (event.shiftKey) {
        if (!overBoard) return
        event.preventDefault()
        event.stopPropagation()
        const { clientX, clientY, deltaMode } = event
        document.querySelector(BOARD).dispatchEvent(new window.WheelEvent('wheel', { bubbles: true, cancelable: true, view: window, clientX, clientY, deltaMode, deltaY: delta }))
        return
      }
      event.preventDefault()
      event.stopPropagation()
      const next = accumulateWheel(state, delta, performance.now())
      state = next.state
      if (next.steps !== 0) stepTool(next.steps)
    }), { capture: true, passive: false })
  }

  const start = () => {
    listenForWheel()
    showColorPages()
    wrapSetLetterMode()
    applyOptions(saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS))
    openOnDigits(savedOptionsStore)
    rightDrag.whenPresent(() => { recentreBoard = limitRightDrag(Framework.features.largepuzzle, () => options.rightDrag) })
    listenForHeldTab()
    listenForBlur()
    addSettingsEntry(dialogs, settingsEntry, { name: 'uitweaks', content: SCRIPT_NAME, open: openDialog })
    offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog })
  }
  guard.start(start, { roots: () => ({ ToolLetter: typeof ToolLetter === 'undefined' ? undefined : ToolLetter }) })
})()
