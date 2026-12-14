// ==UserScript==
// @name         SudokuPad Dark Page
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.7.102
// @author       ChinStrap
// @description  Makes the page black around the puzzle, or another color chosen in a settings dialog. The control buttons, the two tool panels and the dialog's dimmed background go dark too, and puzzle colors stay as intended, unlike SudokuPad's dark mode.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/dark-page.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/dark-page.user.js
// ==/UserScript==

(function () {
  'use strict'

  // GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
  const VERSION = '0.7.102'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'dark-page'
  const SCRIPT_NAME = 'Dark Page'
  const CLASS_PREFIX = 'dark-page-'
  const STYLE_ID = `${CLASS_PREFIX}style`
  const BOARD_ID = 'svgrenderer'
  // The page color and every other rule apply only while a board is on the page; a page with none keeps its own colors.
  const PAGE = `body:has(#${BOARD_ID})`
  const DATA_KEY = 'DarkPage_color'
  const DEFAULT_COLOR = '#000000'
  // The dialog's six swatches: black and five dark colors of distinct hue, each dark enough that the page takes light text.
  const PAGE_SWATCHES = [
    { name: 'Black', color: DEFAULT_COLOR },
    { name: 'Navy', color: '#14264d' },
    { name: 'Green', color: '#0f3a1f' },
    { name: 'Plum', color: '#471a52' },
    { name: 'Brown', color: '#4a2c14' },
    { name: 'Slate', color: '#38424f' }
  ]
  /**
   * The index in PAGE_SWATCHES of the swatch a color is, or -1 for a color that is none (the Custom button is marked).
   * @param {string} color
   */
  const swatchIndexOf = (color) => PAGE_SWATCHES.findIndex((swatch) => swatch.color === color.toLowerCase())
  // SudokuPad's own buttons are light `#eee`, which glare on a dark page. An on button (`.selected`,
  // or `.selectedperm` on Select) keeps SudokuPad's fill and gets BUTTON_ACCENT as its border.
  const BUTTON_BG = '#2a2a2a'
  const BUTTON_ACCENT = '#d2a8f0'
  const BUTTON_BORDER = '#4a4a4a'
  const BUTTON_GROUPS = ['.controls-app', '.controls-tool', '.controls-aux']
  // Pen Tool Extras' and Text Anywhere's trays, light purple boxes behind their panels' control buttons. Each panel's color buttons carry a `data-key`; every other button in it sits on the tray.
  // These names are the other scripts'; test/cross-script-names.test.js holds them equal.
  const PEN_TOOL_EXTRAS_TRAY_CLASS = 'pen-tool-extras-tray'
  const TEXT_ANYWHERE_TRAY_CLASS = 'text-anywhere-tray'
  const TRAYS = [PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS].map((tray) => `.${tray}`)
  const TRAY_PANELS = TRAYS.map((tray) => `.controls-input:has(${tray})`)
  const TRAY_BUTTON = 'button:not([data-key])'
  // Auto Rules Resizer's font bar, on the page's body beside the rules pane, wears SudokuPad's button face, so it goes dark with SudokuPad's buttons.
  const RULES_FONT_BAR_ID = 'auto-rules-resizer-font'
  const SCRIPT_BUTTONS = [`#${RULES_FONT_BAR_ID} button`]
  // A step above a black page and below BUTTON_BG, as the light tray sits between SudokuPad's white page and its white buttons.
  const TRAY_BG = '#1d1a20'
  // SudokuPad's own overlay is rgba(60, 60, 60, .7), which lightens any page darker than #3c3c3c.
  const OVERLAY_BG = 'rgb(0 0 0 / 0.6)'
  // The page color in force, on the body for a script that draws on the page: Text Anywhere's notes off the board take it.
  const PAGE_COLOR_VAR = '--dark-page-color'
  // Material 3 state layers: BUTTON_ACCENT at 8% (hover) and 10% (press) over BUTTON_BG, worked out by hand; recompute both when either of those changes.
  const BUTTON_HOVER_BG = '#37343a'
  const BUTTON_PRESS_BG = '#3b373e'
  // The page's own text pair. Pure white or black never falls below about 4.58:1 on any page color, where the
  // shared LIGHT_TEXT and DARK_TEXT (#ddd, #222) fall to 3.5:1 on a mid gray.
  const PAGE_LIGHT_TEXT = '#ffffff'
  const PAGE_DARK_TEXT = '#000000'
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

  const SETTING_ROWS = [{ name: 'color', key: DATA_KEY, fallback: DEFAULT_COLOR, read: (data) => savedHex(data) }]

  // Throws when storage cannot be read.
  /** @param {Store} store */
  const readPageColor = (store) => readTable(SETTING_ROWS, store).color

  // Framework keeps its saved data in localStorage under `<Framework.LocalDataPrefix>_<name>` (`makeDataKey`), a color as
  // the plain string: the live checks in the `at document-start` block of `live/dark-page/dark-page.live.mjs` fail if SudokuPad changes either.
  const LOCAL_DATA_KEY = `svencodes_${DATA_KEY}`
  // The saved color read straight from storage, for when Framework does not exist yet. Throws when storage is blocked.
  /** @param {Pick<Storage, 'getItem'>} storage */
  const earlyColor = (storage) => savedHex(storage.getItem(LOCAL_DATA_KEY)) ?? null

  const READERS = pasteReaders(SETTING_ROWS)

  // The color in force, the default included, so a paste can put a page back to the default.
  /** @param {Store} store */
  const copiedSettings = (store) => JSON.stringify(copiedTable(SETTING_ROWS, store))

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

  // No SudokuPad variable is declared: its theme variables sit on `:root` and color the grid too. PAGE_COLOR_VAR is Dark Page's own.
  // `!important` outranks SudokuPad's rules, `.setting-darkmode`'s included. The board's own box
  // (`#svgrenderer`) takes `--body-bg`, what SudokuPad gives `body`: the puzzle has no background and
  // shows `body` through it, and the svg's box clips everything the puzzle draws, so no drawn pixel
  // lies on the page color. The replay readout is the `::after` of `.controls-input`, drawn on the
  // page. Svg-painted icons and color swatch fills keep their colors.
  /** @param {string} pageColor */
  function buildCss (pageColor) {
    const rule = (selector, ...declarations) => `${selector} { ${declarations.map((d) => `${d} !important`).join('; ')} }`
    const pageRule = (selectors, ...declarations) => rule(selectors.map((selector) => `${PAGE} ${selector}`).join(', '), ...declarations)
    const textColor = textColorFor(pageColor, PAGE_LIGHT_TEXT, PAGE_DARK_TEXT)
    const trayButtons = (state) => TRAY_PANELS.map((panel) => `${panel} ${TRAY_BUTTON}${state}`)
    // A tray button that is on (`aria-pressed`) keeps the tray's fill under its outline, as it does on a light page.
    const offTrayButton = ':not([aria-pressed="true"])'
    // Every button that wears SudokuPad's dark face while it is off: SudokuPad's, the trays' and the other scripts'. `state` is a pseudo-class, none at rest.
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
      pageRule(['.controls-input::after'], `border-color: ${BUTTON_BORDER}`)
    ]
    return [
      rule(PAGE, `background-color: ${pageColor}`, `${PAGE_COLOR_VAR}: ${pageColor}`),
      pageRule([`#${BOARD_ID}`], 'background-color: var(--body-bg)'),
      pageRule(['.controls-footer', '.controls-footer a'], `color: ${textColor}`),
      pageRule(['.controls-input::after'], `color: ${textColor}`),
      // The buttons go dark on the shared light-text test, not on Dark Page's own text pair.
      ...(textColorFor(pageColor) === LIGHT_TEXT ? darkRules : [])
    ].join('\n')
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
  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    savedPageColor: { label: 'saved color', needs: { 'Framework.getData': 'function' } },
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
  const { savedPageColor, settings: settingsEntry } = guard.features

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VERSION, READERS, DATA_KEY, copiedSettings, pastedSettings, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, buildCss, PAGE, BOARD_ID, STYLE_ID, PAGE_COLOR_VAR, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, lackingInternals, FEATURES }
  }
  if (typeof document === 'undefined') return

  // The page color goes in before the first paint, so the page is never SudokuPad's white first. The board's `#svgrenderer`
  // is in the page's own HTML, so `PAGE` matches as soon as the parser reaches it (the board watch below has the restyle that can
  // lag). A page whose storage cannot be read gets the default.
  let pageColor = DEFAULT_COLOR
  try {
    pageColor = earlyColor(window.localStorage) || DEFAULT_COLOR
  } catch (e) {
    // Best effort: `start` reads the color through Framework, which reports a storage it cannot read.
  }

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = buildCss(pageColor)
  // Neither `document.head` nor, in some injectors, `document.documentElement` exists yet: the style goes in as the parser creates one.
  const attach = () => (document.head || document.documentElement).appendChild(style)
  if (document.documentElement) attach()
  else {
    new window.MutationObserver((records, observer) => {
      if (!document.documentElement) return
      observer.disconnect()
      attach()
    }).observe(document, { childList: true })
  }

  // Chrome can leave `body` unrestyled for `:has()` while the page is parsing, painting SudokuPad's white with the rule in place
  // (docs/research/dark-page/load-flash.md). Writing the rules again as the parser adds the board restyles it.
  if (document.readyState === 'loading') {
    const boardWatch = new window.MutationObserver(() => {
      if (!document.getElementById(BOARD_ID)) return
      boardWatch.disconnect()
      style.textContent = buildCss(pageColor)
    })
    boardWatch.observe(document, { childList: true, subtree: true })
    // A page with no board.
    document.addEventListener('DOMContentLoaded', () => boardWatch.disconnect())
  }

  // Save and Copy go through the store of the feature that reads the color at startup (lib/settings-dialog.js).
  const savedColorStore = guard.storeFor(savedPageColor)

  function saveColor (color) {
    saveTable(savedColorStore, SETTING_ROWS, { color })
    pageColor = color
    style.textContent = buildCss(pageColor)
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const INPUT_ID = `${CLASS_PREFIX}input`
  const SWATCH_CLASS = `${CLASS_PREFIX}swatch`
  const CUSTOM_CLASS = `${CLASS_PREFIX}custom`
  // One row of six swatches and Custom… (not the three-column palette of lib/color-block.js, which carries a pulldown above it), the marked one ringed. The page behind the dialog is the preview, so the dialog holds only the swatches. The color input lies unseen over the Custom… box, so a press on the box is a press on the input and opens the browser's picker.
  const DIALOG_CSS = [
    `#${DIALOG_ID} .${CLASS_PREFIX}color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 6px 0; position: relative; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}color-label { display: block; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap { position: relative; display: inline-block; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap:focus-within { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; border-radius: 8px; }`,
    `#${DIALOG_ID} .${SWATCH_CLASS} { width: 36px; height: 36px; padding: 0; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; cursor: pointer; }`,
    `#${DIALOG_ID} .${CUSTOM_CLASS} { display: block; box-sizing: border-box; height: 36px; padding: 0 10px; line-height: 32px; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; background: #fff; color: #222; font-size: 14px; }`,
    `#${DIALOG_ID} .${SWATCH_CLASS}[aria-pressed="true"], #${DIALOG_ID} .${CUSTOM_CLASS}[data-marked="true"] { border-color: ${SUDOKUPAD_PURPLE}; box-shadow: 0 0 0 2px #fff, 0 0 0 4px ${SUDOKUPAD_PURPLE}; }`,
    `#${DIALOG_ID} #${INPUT_ID} { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }`
  ].join('\n')
  const dialogs = guard.dialogsFor(settingsEntry)
  // `pageColor` is set only after the write, so the stored color is all a failed Save or Paste can leave changed.
  const snapshotSave = () => snapshotStore(savedColorStore, tableKeys(SETTING_ROWS))

  function openDialog () {
    let picked = pageColor
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => picked !== pageColor,
      // However the dialog closes (Save, Cancel, Escape), the page goes back to the saved color; a Save has already made it the saved one.
      onClosed: () => { style.textContent = buildCss(pageColor) },
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => saveColor(picked),
      copyPaste: {
        copied: () => savedPageColor.runInDialog(() => copiedSettings(savedColorStore)),
        readers: READERS,
        // The draft takes the paste only once it is saved, so a paste that failed leaves the dialog showing what it showed.
        apply: (values) => {
          if (!(DATA_KEY in values)) return
          saveColor(values[DATA_KEY])
          show(pageColor)
        }
      },
      restore: () => show(DEFAULT_COLOR)
    })
    if (!body) return
    const swatches = PAGE_SWATCHES.map((swatch) => `<button type="button" class="${SWATCH_CLASS}" data-color="${swatch.color}" title="${swatch.name}" aria-label="${swatch.name}" style="background-color: ${swatch.color}"></button>`).join('')
    body.innerHTML = `<label class="${CLASS_PREFIX}color-label" for="${INPUT_ID}">Page color</label><div class="${CLASS_PREFIX}color-row">${swatches}<span class="${CLASS_PREFIX}custom-wrap"><span class="${CUSTOM_CLASS}">Custom…</span><input type="color" id="${INPUT_ID}" value="${picked}"></span></div>`
    const input = /** @type {HTMLInputElement} */ (document.getElementById(INPUT_ID))
    const buttons = /** @type {HTMLButtonElement[]} */ ([...body.querySelectorAll(`.${SWATCH_CLASS}`)])
    const custom = /** @type {HTMLElement} */ (body.querySelector(`.${CUSTOM_CLASS}`))
    const preview = () => {
      const marked = swatchIndexOf(picked)
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === marked)))
      custom.dataset.marked = String(marked < 0)
      style.textContent = buildCss(picked)
    }
    const show = (color) => {
      picked = color
      input.value = color
      preview()
    }
    preview()
    // One listener for the swatches; a press on Custom… lands on the color input, which opens the picker itself.
    body.addEventListener('click', settingsEntry.bind((event) => {
      const swatch = /** @type {HTMLElement} */ (event.target).closest(`.${SWATCH_CLASS}`)
      if (swatch) show(/** @type {HTMLElement} */ (swatch).dataset.color)
    }))
    // `input` fires while the picker moves.
    input.addEventListener('input', settingsEntry.bind(() => { picked = input.value.toLowerCase(); preview() }))
  }

  // At DOMContentLoaded Framework exists (before the app is ready). What it reads is the saved color, and the early
  // read is corrected to it, "nothing saved" included; a read that fails keeps the color already painted.
  function start () {
    // Tampermonkey can run this before SudokuPad's deferred scripts, at 'interactive' too, so with no Framework it starts again at DOMContentLoaded (#1641). After
    // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
    if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', startPage, { once: true })
    guard.probe({ roots: { Framework } })
    const saved = savedPageColor.run(() => readPageColor(Framework), () => pageColor)
    if (saved !== pageColor) {
      pageColor = saved
      style.textContent = buildCss(pageColor)
    }
    // The entry waits for the app, as every other script's does; with no getApp it goes in now, as theirs do.
    const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: 'darkpage', content: SCRIPT_NAME, open: openDialog })
    if (typeof Framework.getApp !== 'function') return addEntry()
    return Framework.getApp().then(addEntry)
  }
  const startPage = guard.catchStartup(start)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPage)
  else startPage()
})()
