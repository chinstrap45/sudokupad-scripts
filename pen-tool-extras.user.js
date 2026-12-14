// ==UserScript==
// @name         SudokuPad Pen Tool Extras
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      1.34.1
// @author       ChinStrap
// @description  Adds to SudokuPad's pen tool: customizable pen colors, dashed and arrow lines, and marks at cell centers, on cell edges and at grid corners. It turns SudokuPad's pen tool on.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/pen-tool-extras.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/pen-tool-extras.user.js
// ==/UserScript==

/* global ToolPen */

(function boot () {
  'use strict'

  // 1. Core: the settings table, the install steps, the style writer and shared constants
  // The script cannot read its own header (GM_info is absent without Tampermonkey), so @version is repeated here.
  const VERSION = '1.34.1'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'pen-tool-extras'
  const SCRIPT_NAME = 'Pen Tool Extras'
  const CLASS_PREFIX = 'pen-tool-extras-'
  const STYLE_ID = `${CLASS_PREFIX}style`
  const GRID_SELECTOR = '#svgrenderer'
  const PEN_LAYER = '#cell-pen'
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
  // SudokuPad draws free lines, the cell circle and the cross 5 wide (in cell units, a cell being 64) and the edge X 2.5 wide. The slider's value is the first width
  // and everything else scales with it.
  const THICKNESS = { min: 1, max: 16, step: 0.5, fallback: 5 }
  // A page 2 dash's length in line widths; 0 draws dots.
  const DASH = { min: 0, max: 8, step: 1, fallback: 3 }
  // Scales the distance between two page 3 arrows' middles (see `arrowGapOf`); 5 gives a run of arrows rather than a solid row.
  const ARROW_SPACING = { min: 3, max: 12, step: 1, fallback: 5 }
  // SudokuPad draws every pen mark with `.cell-pen { opacity: 0.8 }` (tool-pen.css), so 80 leaves the marks as they are; 20 is the floor where a mark still shows.
  const OPACITY = { min: 20, max: 100, step: 5, fallback: 80 }
  const OPACITY_LABEL = 'Opacity'
  // The outline's width on each side of the pen layer's shape, in cell units. It does not scale with the thickness; 1 shows over a colored cell and a digit without covering the digits beside a line, and nobody wants more than 4 (Chris, 2026-12-01).
  const OUTLINE_WIDTH = { min: 0.5, max: 4, step: 0.5, fallback: 1 }
  // The pen values (the `pen-<value>` class of a stroke) SudokuPad draws at the full width, from `docs/research/sudokupad-pen-edge-marks.md`: the free lines, and 5 and 6
  // (the cell circle and cross). Not 3, 4, b and c (the edge X marks, half the width), nor h to z (the marks this script adds, also half).
  const FULL_WIDTH_VALUES = ['1', '2', '5', '6', '7', '8', '9', 'a', 'd', 'e', 'f', 'g']
  // The lines among them, which a dashed page draws as dashes: the cell circle and cross (5 and 6) stay solid. The diagonal ones span a cell's diagonal, 64 * sqrt(2); the others, 64.
  const DIAGONAL_LINES = ['d', 'e', 'f', 'g']
  const ORTHOGONAL_LINES = FULL_WIDTH_VALUES.filter((v) => v !== '5' && v !== '6' && !DIAGONAL_LINES.includes(v))
  const CELL_UNITS = 64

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
  // <lib:pointer-session>
  // Generated from lib/pointer-session.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global PRESS_END_EVENTS */
  // Capture phase, so a page handler that stops a release cannot leave the session listening.
  // The object form: Node's EventTarget, which the tests use, keeps a listener removed with a bare `true`.
  const CAPTURE = { capture: true }

  /**
   * @param {EventTarget} target
   * @param {{ move: (event: any) => void, end?: (event: any) => void }} handlers
   */
  function trackPointer (target, { move, end = () => {} }) {
    const finish = (event) => {
      stop()
      end(event)
    }
    const stop = () => {
      target.removeEventListener('pointermove', move, CAPTURE)
      PRESS_END_EVENTS.forEach((type) => target.removeEventListener(type, finish, CAPTURE))
    }
    target.addEventListener('pointermove', move, CAPTURE)
    PRESS_END_EVENTS.forEach((type) => target.addEventListener(type, finish, CAPTURE))
    return stop
  }
  /* eslint-enable no-unused-vars */
  // </lib:pointer-session>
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

  // Data saved before a name existed reads as true.
  function decodeFlags (names, data) {
    const saved = isPlainObject(data) ? data : {}
    return Object.fromEntries(names.map((name) => [name, saved[name] !== false]))
  }

  const doNothing = () => {}

  const OLD_MARK_NAMES = { circle: 'dot', cornerCircle: 'cornerDot' }

  /** @typedef {{ label?: string, section?: string, box?: string, under?: string, title?: string, labels?: Record<string, string> }} DialogRow A settings row's place in the dialog. */
  // `effect` runs once `inForce` holds the new value; the style is written after the effects, so an effect need not.
  /**
   * @param {string} key
   * @param {SliderRange & { fallback: number }} range
   * @param {() => void} [effect]
   * @param {DialogRow} [dialog]
   */
  function slider (key, range, effect, dialog) {
    return { key, fallback: range.fallback, read: (data) => savedSliderValue(range, data), effect, range, dialog }
  }

  /**
   * @param {string} key
   * @param {() => void} [effect]
   * @param {DialogRow} [dialog]
   */
  function flag (key, effect, dialog) {
    return { key, fallback: true, read: savedBoolean, effect, dialog }
  }

  /**
   * @param {string} key
   * @param {string[]} names
   * @param {() => void} [effect]
   * @param {DialogRow} [dialog]
   * @param {{ normalize?: (data: any) => Record<string, boolean>, legacyNames?: string[] }} [options]
   */
  function flags (key, names, effect, dialog, { normalize = (data) => decodeFlags(names, data), legacyNames = [] } = {}) {
    const accepts = (data) => isPlainObject(data) && Object.keys(data).length > 0 && Object.entries(data).every(([name, value]) => (names.includes(name) || legacyNames.includes(name)) && typeof value === 'boolean')
    return { key, fallback: decodeFlags(names), read: (data) => accepts(data) ? normalize(data) : undefined, effect, dialog }
  }

  // The line mode is saved its own way. A row `under` a box is hidden while that box is unticked.
  const SETTING_TABLE = {
    thickness: slider('PenColor_thickness', THICKNESS, adoptThickness, { label: 'Thickness', section: 'Line settings', box: 'show' }),
    opacity: slider('PenColor_opacity', OPACITY, adoptOpacity, { label: OPACITY_LABEL, section: 'Line settings', box: 'show' }),
    dash: slider('PenColor_dash', DASH, syncPenPanel, { label: 'Dash length', under: 'lineStyles.dashed' }),
    arrowSpacing: slider('PenColor_arrowspacing', ARROW_SPACING, adoptArrowSpacing, { label: 'Arrow spacing', under: 'lineStyles.arrows' }),
    outlineWidth: slider('PenColor_outlinewidth', OUTLINE_WIDTH, adoptOutline, { label: 'Outline width', under: 'outline' }),
    outline: flag('PenColor_outline', adoptOutline, { label: 'White outlines', section: 'Other' }),
    // The saved key predates the right click: it keeps its name so old saves read the same.
    eraseClicks: flag('PenColor_middleerase', doNothing, { label: 'Right click erase', section: 'Other' }),
    dragColor: { ...flag('PenColor_dragcolor', doNothing, { label: 'Drag from a line uses its color', section: 'Other' }), fallback: false },
    lineStyles: flags('PenColor_linestyles', ['dashed', 'arrows'], adoptLineStyles,
      { section: 'Line styles', labels: { dashed: 'Dashed lines', arrows: 'Directional arrow lines' } }),
    show: flags('PenColor_sliders', ['thickness', 'opacity'], adoptShow, { title: 'Show this slider in the pen panel' }),
    // The marks table is built by hand in the dialog, so this row has no section.
    marks: flags('EdgeMarks_marks', ['x', 'directions', 'circle', 'cornerX', 'cornerCircle', 'cellCircle', 'cellCross', 'cellDot'], doNothing, {}, { normalize: normalizeMarkSettings, legacyNames: Object.values(OLD_MARK_NAMES) })
  }
  const SETTING_NAMES = Object.keys(SETTING_TABLE)
  const SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { name, ...SETTING_TABLE[name] }]))
  const SETTING_ROWS = Object.values(SETTINGS)

  /**
   * @param {Record<string, any>} draft
   * @param {string} path
   * @param {boolean} checked
   */
  function draftWithBox (draft, path, checked) {
    const [name, flagName, ...rest] = path.split('.')
    const fallback = Object.hasOwn(SETTINGS, name) ? SETTINGS[name].fallback : undefined
    const known = rest.length === 0 && (flagName === undefined ? typeof fallback === 'boolean' : isPlainObject(fallback) && Object.hasOwn(fallback, flagName))
    if (!known) throw new Error(`pen-tool-extras: the dialog box path "${path}" names no box of the settings table`)
    return { ...draft, [name]: flagName === undefined ? checked : { ...draft[name], [flagName]: checked } }
  }

  const settingDefaults = () => tableDefaults(SETTING_ROWS)
  /** @param {Store} store */
  const readSettings = (store) => readTable(SETTING_ROWS, store)
  /**
   * @param {Record<string, unknown>} draft
   * @param {Record<string, unknown>} current
   */
  const changedSettings = (draft, current) => changedRows(SETTING_ROWS, draft, current).map((row) => row.name)

  // A write that throws leaves `current` as it was, so a retry finds the same settings changed and their effects still run.
  /**
   * @param {Store} store
   * @param {Record<string, unknown>} draft
   * @param {Record<string, unknown>} current
   */
  function saveChangedSettings (store, draft, current) {
    const changed = changedSettings(draft, current)
    saveTable(store, changed.map((name) => SETTINGS[name]), draft)
    changed.forEach((name) => { current[name] = draft[name] })
    return changed
  }

  /** @param {string[]} names */
  function effectsOf (names) {
    return [...new Set(names.map((name) => SETTINGS[name].effect))]
  }

  // SudokuPad stores a segment on an edge shared by two cells as the right (7) or bottom (8) edge of the cell before it, and as the left (9) or top (a) edge only on the grid's own
  // border, so lineSegment prefers the values in this order.
  const LINE_VALUES = [...ORTHOGONAL_LINES, ...DIAGONAL_LINES]
  // Where `renderPen` starts and ends each line value, as [row, col] offsets in cells from its cell's top left corner. A line dragged from start to end is dragged the way
  // SudokuPad draws it (forward).
  const LINE_PATHS = {
    1: [[0.5, 0.5], [0.5, 1.5]],
    2: [[0.5, 0.5], [1.5, 0.5]],
    7: [[0, 1], [1, 1]],
    8: [[1, 0], [1, 1]],
    9: [[0, 0], [1, 0]],
    a: [[0, 0], [0, 1]],
    d: [[0.5, 0.5], [-0.5, 1.5]],
    e: [[0.5, 0.5], [1.5, 1.5]],
    f: [[0, 1], [1, 0]],
    g: [[0, 0], [1, 1]]
  }

  /**
   * @param {string} value
   * @param {number} row
   * @param {number} col
   */
  function linePoints (value, row, col) {
    return LINE_PATHS[value].map(([r, c]) => [row + r, col + c])
  }

  /** @type {FeatureDeclaration['needs']} */
  const PEN_ACTIONS = {
    'ToolPen.tool.actStart': 'function',
    'ToolPen.tool.actAdd': 'function',
    'ToolPen.tool.actSend': 'function',
    'ToolPen.tool.clickCell': 'function',
    'ToolPen.tool._actList': 'array'
  }
  /** @type {FeatureDeclaration['needs']} */
  const GRID_SIZE = { 'Framework.app.grid.getCell': 'function', 'Framework.app.grid.rows': 'integer', 'Framework.app.grid.cols': 'integer' }
  /** @type {FeatureDeclaration['needs']} */
  const CELLS = { 'Framework.app.puzzle.cells': 'array' }
  // Each install step starts once `Framework.getApp` says the app is ready, so without it every one is off.
  /** @type {FeatureDeclaration['needs']} */
  const APP = { 'Framework.getApp': 'function' }
  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    saved: { label: 'saved settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
    // The panel's settings button goes with the step, so one already showing is taken out now rather than at the next change to the page.
    settings: {
      label: 'settings',
      needs: SETTINGS_DIALOG_NEEDS,
      onSkip () {
        syncPenPanel()
        Framework.closeDialog()
      }
    },
    colors: { label: 'colors', needs: { ...APP, 'Framework.app.tools.colour': 'object' } },
    // The install save runs once the app is ready and waits for the color tool to hold a palette; one that is not ready in time turns only this off, and the pen keeps SudokuPad's own colors.
    colorSave: { label: 'color save', needs: { ...APP, 'Framework.setData': 'function' } },
    // With pen pages off the pad cannot turn back from page 2 or 3, so it and the pen go back to page 1.
    pages: {
      label: 'pen pages',
      needs: { ...APP, 'ToolPen.tool.setSelectedColor': 'function', 'ToolPen.tool.handleToolEnter': 'function', 'ToolPen.tool.handleToolExit': 'function' },
      onSkip () {
        setPadPage(0)
        putStockPenBack()
        syncPenPanel()
      }
    },
    arrowLines: {
      label: 'arrow lines',
      needs: { ...APP, 'Framework.app.svgRenderer.renderPen': 'function', 'Framework.app.svgRenderer.renderPart': 'function', ...PEN_ACTIONS, ...CELLS }
    },
    dragHint: { label: 'line preview', needs: { ...APP, 'ToolPen.tool.drawLineHint': 'function' } },
    marks: {
      label: 'marks',
      needs: {
        ...APP,
        ...PEN_ACTIONS,
        'ToolPen.tool.getInputRc': 'function',
        ...GRID_SIZE,
        'Framework.app.svgRenderer.renderPen': 'function',
        'Framework.app.svgRenderer.constructor.rcToPathData': 'function',
        'Framework.app.svgRenderer.constructor.CellSize': 'number',
        'Framework.app.xyToRCExact': 'function',
        'Framework.app.constructor.DoubleInputDistance': 'number',
        ...CELLS
      }
    },
    // `lineMode` is not on the tool on every page load, so the pulldown the sliders sit beside is what is watched (checkPanelRow).
    penPanel: {
      label: 'pen panel',
      needs: { ...APP, 'ToolPen.tool': 'object' },
      onSkip () {
        applyStyle()
        syncPenPanel()
      }
    },
    penErase: {
      label: 'pen erase',
      needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.getInputRc': 'function', 'Framework.app.xyToRCExact': 'function', ...GRID_SIZE, ...CELLS }
    },
    dragColor: {
      label: 'line color pickup',
      needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.drawLineHint': 'function', 'ToolPen.tool.getInputRc': 'function', 'Framework.app.xyToRCExact': 'function', ...GRID_SIZE, ...CELLS }
    },
    lineReplace: {
      label: 'line replace',
      needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.getEraseMode': 'function', 'ToolPen.tool.handleDragEnd': 'function', 'ToolPen.tool.cellHasPen': 'function', ...CELLS }
    },
    penTool: {
      label: 'automatic pen tool',
      needs: { ...APP, 'Framework.getSetting': 'function', 'Framework.setSetting': 'function' }
    }
  }
  const inForce = settingDefaults()

  // SudokuPad calls `clickCell` on the release, with no event, so the button is read from the pointer events before it.
  let lastButton = 0

  // The pen of the line or mark the current press started on, which the drag draws in instead of the selected pen; else null.
  let lentPen = null

  const isEraseButton = (button) => button === SECONDARY_BUTTON && inForce.eraseClicks

  function trackButton () {
    const remember = (event) => { lastButton = event.button }
    window.addEventListener('pointerdown', remember, true)
    window.addEventListener('pointerup', remember, true)
  }

  // `holds` is asked of each pen stroke of a cell, as [value, color character].
  function redrawCells (holds) {
    Framework.app.puzzle.cells.forEach((cell) => {
      if ((cell.pen || []).some(holds)) cell.renderContent(true)
    })
  }

  function sendActs (tool, acts) {
    acts.forEach((act) => tool.actAdd(act))
    tool.actSend()
  }

  // The panel rules are left out once SudokuPad's line mode pulldown, whose row they take, is not ours to hide.
  function applyStyle () {
    writeStyle(STYLE_ID, [
      colorSetCss(active.colors, penColorVar),
      buildThicknessCss(inForce.thickness),
      buildOpacityCss(inForce.opacity),
      buildOutlineCss(inForce.outline),
      buildPagesCss(inForce.thickness, inForce.dash),
      buildFeedbackCss(inForce.dash),
      DOT_FILL_CSS,
      pickerCss(CLASS_PREFIX, 'pen'),
      DIALOG_CSS,
      steps.penPanel.off ? '' : PANEL_CSS
    ].join('\n'))
  }

  function saveSettings (draft) {
    const changed = saveChangedSettings(savedData, draft, inForce)
    if (!changed.length) return
    effectsOf(changed).forEach((effect) => effect())
    applyStyle()
  }

  function layerIn (id, beside) {
    /** @type {Element | null} */
    let layer = document.getElementById(id)
    const penLayer = document.querySelector(PEN_LAYER)
    if (!layer && penLayer) {
      layer = document.createElementNS(SVG_NAMESPACE, 'g')
      layer.id = id
      if (beside) penLayer.after(layer)
      else penLayer.appendChild(layer)
    }
    return layer
  }

  // 2. Pen colors: the saved set, derived colors and edit mode
  // The saved pen colors' key, from a script this one replaced, kept so its saved data still reads.
  const COLORS_KEY = 'PenColor_colors'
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

  const COLOR_TOOL_TIMEOUT_MS = 10000
  /**
   * @template T
   * @param {() => T} check
   * @param {{ timeoutMs: number, what: string, pollMs?: number }} options
   */
  async function whenReady (check, { timeoutMs, what, pollMs = 100 }) {
    const deadline = Date.now() + timeoutMs
    for (let value = check(); ; value = check()) {
      if (value !== null && value !== undefined && value !== false) return value
      if (Date.now() >= deadline) throw new Error(`${what} not ready after ${timeoutMs} ms`)
      await new Promise((resolve) => setTimeout(resolve, pollMs))
    }
  }

  function waitForColorTool () {
    return whenReady(readyColorTool, { timeoutMs: COLOR_TOOL_TIMEOUT_MS, what: 'the color tool' })
  }
  const PEN_COLOR_KEYS = PEN_COLOR_NUMBERS.map(String)
  // A pen color preset's id is saved beside the colors under `preset`; a set with none, or one not in SAVED_PRESETS, is Custom. UNSAVED is SudokuPad's own colors before the install save, never saved.
  const SAVED_PRESETS = [...PAGE_PRESETS, SUDOKUPAD_PRESET]
  const UNSAVED = 'unsaved'

  // null means the install save is still owed.
  /** @param {any} data */
  const readPenColors = (data) => savedColorSet(data, SAVED_PRESETS)

  const READERS = {
    ...pasteReaders(SETTING_ROWS),
    [COLORS_KEY]: (data) => pastedColorSet(data, SAVED_PRESETS)
  }
  /** @param {Store} store */
  const copiedSettings = (store) => copiedSettingsWithColors(SETTING_ROWS, store, COLORS_KEY, SAVED_PRESETS)

  // Only the install save (`wait`, then page 1 darkened, or `save` with no color tool at all) changes the colors without the user.
  /**
   * @param {any} data
   * @param {boolean} hasColorTool
   */
  function startupPenColors (data, hasColorTool) {
    const saved = readPenColors(data)
    if (saved) return { load: saved }
    return hasColorTool ? { wait: true } : { save: SUDOKUPAD_COLOR_SET }
  }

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
  // <lib:pen-claims>
  // Generated from lib/pen-claims.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // Every pen value (the first character of a pen entry) that is spoken for, so no two claim one: a cell holds one entry per value. A script that stores a new value claims
  // it here and reads it from here. Which characters work as a value: docs/research/sudokupad-pen-edge-marks.md § Pen values past `z`.
  // A value stays lowercase, because SudokuPad lowercases a pen value when it undoes or replays one. SudokuPad's own stop at `g`.
  const PEN_CLAIMS = {
    // SudokuPad's own lines, edge X marks and cell circle and cross.
    sudokuPad: { values: ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'c', 'd', 'e', 'f', 'g'] },
    // Pen Tool Extras: the marks it adds on a cell's right, bottom, left and top edge, on a grid corner (lib/pen-marks.js says what each position means) and in a cell's middle.
    edgeRight: { values: ['h', 'i', 'j'] },
    edgeBottom: { values: ['k', 'l', 'm'] },
    edgeLeft: { values: ['n', 'o', 'p'] },
    edgeTop: { values: ['q', 'r', 's'] },
    cornerTopLeft: { values: ['t', 'w'] },
    cornerBottomRight: { values: ['u', 'x'] },
    cornerFar: { values: ['v', 'y'] },
    cellDot: { values: ['z'] },
    // Text Anywhere's undo mark (lib/undo-marks.js), always on r1c1. SudokuPad stores it and draws nothing.
    textAnywhereUndoMark: { values: ['ß'], row: 0, col: 0 }
  }
  /* eslint-enable no-unused-vars */
  // </lib:pen-claims>
  // <lib:pen-marks>
  // Generated from lib/pen-marks.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // Where a pen mark sits, read off the cell it is stored on (docs/research/sudokupad-pen-edge-marks.md). Pen Tool Extras draws these marks and Adjustable Grid Labels
  // reads a pressed one to tell which cells the press touched. The values Pen Tool Extras adds are claimed in lib/pen-claims.js.
  /* global PEN_CLAIMS */
  // Keyed by the pen value of SudokuPad's own edge X on a cell's right, bottom, left and top edge. An edge between two cells is stored on one of them. `midpoint` is the
  // edge's middle as a [row, col] offset from the cell's top left corner. `added` is the values Pen Tool Extras adds on that edge.
  const PEN_EDGE_MARKS = {
    3: { midpoint: [0.5, 1], added: PEN_CLAIMS.edgeRight.values },
    4: { midpoint: [1, 0.5], added: PEN_CLAIMS.edgeBottom.values },
    b: { midpoint: [0.5, 0], added: PEN_CLAIMS.edgeLeft.values },
    c: { midpoint: [0, 0.5], added: PEN_CLAIMS.edgeTop.values }
  }

  // A grid corner is stored as a mark on one cell. `br` is a cell's bottom right corner, which is every corner with a cell up and to the left of it, so a corner shared by four
  // cells is stored once; `tl` is the top left corner, for the grid's top and left edge; `far` is the top right corner of the top row's last cell or the bottom left corner of the
  // bottom row's first, the two grid corners the other kinds cannot reach. Each kind lists the X, then the circle.
  const PEN_CORNER_VALUES = { tl: PEN_CLAIMS.cornerTopLeft.values, br: PEN_CLAIMS.cornerBottomRight.values, far: PEN_CLAIMS.cornerFar.values }

  /**
   * @param {string} kind
   * @param {number} row
   * @param {number} col
   * @param {number} cols
   */
  function penCornerPoint (kind, row, col, cols) {
    switch (kind) {
      case 'br': return [row + 1, col + 1]
      case 'tl': return [row, col]
      default: return row === 0 && col === cols - 1 ? [row, col + 1] : [row + 1, col]
    }
  }

  // Where a mark of `value` stored on (row, col) sits, as [row, col] in cell units: an edge mark its edge's middle, a corner mark its corner. Null for any other value (a
  // cell mark, a line, a value neither script knows).
  /**
   * @param {string} value
   * @param {number} row
   * @param {number} col
   * @param {number} cols
   */
  function penMarkPoint (value, row, col, cols) {
    for (const [edge, { midpoint: [dr, dc], added }] of Object.entries(PEN_EDGE_MARKS)) {
      if (value === edge || added.includes(value)) return [row + dr, col + dc]
    }
    for (const [kind, values] of Object.entries(PEN_CORNER_VALUES)) {
      if (values.includes(value)) return penCornerPoint(kind, row, col, cols)
    }
    return null
  }
  /* eslint-enable no-unused-vars */
  // </lib:pen-marks>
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

  // SudokuPad's own colors read no page, so their set needs no color tool.
  const SUDOKUPAD_COLOR_SET = presetColorSet(SUDOKUPAD_PRESET, [], () => undefined)

  const PRESET_LABELS = {
    ...PALETTE_PRESET_LABELS,
    [CUSTOM]: 'Custom',
    [UNSAVED]: 'SudokuPad (unsaved)'
  }

  // Strokes (`.pencolor-N`) and the tool's button swatches both read these variables; the eraser has its own fixed color and no variable.
  // SudokuPad's `tool-pen.css` loads when the pen tool is enabled, so a plain `:root` rule would lose to it by coming first; `:root:root` outranks it whichever loads last.
  const penColorVar = (n) => `--puzzle-pencolor-${n}`

  // The set in force. Until the install save it is SudokuPad's own, which is what the page shows with no override.
  let active = { ...SUDOKUPAD_SET, preset: UNSAVED, fromPreset: UNSAVED }

  // Read once per dialog open, as Text Anywhere's dialog does, so a bad palette warns once and not on every redraw.
  const dialogPalette = () => steps.colors.off ? { pages: [], note: '' } : readPalettePages(SCRIPT_ID)

  function adoptColors (set) {
    active = set
    applyStyle()
    refreshPickers(CLASS_PREFIX, (n) => set.colors[n])
  }

  function saveColors (set) {
    savedData.setData(COLORS_KEY, storedColorSet(set))
    adoptColors(set)
  }

  const snapshotSave = () => snapshotStore(savedData, [COLORS_KEY, ...tableKeys(SETTING_ROWS)], () => {
    const wasActive = active
    const wasSettings = { ...inForce }
    return () => {
      active = wasActive
      Object.assign(inForce, wasSettings)
      effectsOf(SETTING_NAMES).forEach((effect) => effect())
      adoptColors(wasActive)
    }
  })

  function savePenColor (pen, value) {
    saveColors(editedColorSet(active, pen, value))
  }

  // A page change before the pickers are installed has no edit mode to end.
  let endPenEditMode = () => {}
  function installPenPickers () {
    endPenEditMode = installHoldToEdit({ prefix: CLASS_PREFIX, tool: 'pen', label: 'Pen color', colorOf: (n) => active.colors[n], save: savePenColor, guard: (toggle) => steps.colors.run(toggle) }).endEditMode
  }

  // 3. Pen pages: the pages, line styles and the page button
  // The pen pages in paging order. Page N's characters line up with PEN_COLOR_KEYS, so a recolor changes the pen on every page.
  // A stroke stores the character after its value (`pc:a`), and any lowercase letter draws, undoes and replays (docs/research/sudokupad-pen-tool.md, "Pen colors past nine").
  // Page 1 is SudokuPad's own and stays first: stock SudokuPad can select only its characters.
  // A pen value has no direction, so an arrow page's pen is two characters: `chars` for a line dragged the way SudokuPad draws the value, `reverse` for the other way.
  // Only `chars` is ever selected.
  const PEN_PAGES = [
    { chars: PEN_COLOR_KEYS, dashed: false },
    { chars: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], dashed: true },
    { chars: ['j', 'l', 'n', 'p', 'r', 't', 'v', 'x', 'z'], reverse: ['k', 'm', 'o', 'q', 's', 'u', 'w', 'y', '0'], dashed: false, arrowLines: true }
  ]
  // SudokuPad's own `ToolPen_color` stays a digit: stock SudokuPad throws when the pen tool opens on a letter there, and this script may be removed with the letter saved.
  const PEN_KEY = 'PenColor_pen'
  const PAGE_BUTTON = `${CLASS_PREFIX}page`
  const PAGE_ATTRIBUTE = 'data-pen-page'

  const COLOR_CHARS = new Map(PEN_PAGES.flatMap((page, index) => page.chars.flatMap((pen, i) => {
    const entry = (forward) => ({ pen, page: index, number: PEN_COLOR_KEYS[i], forward, reverse: page.arrowLines ? page.reverse[i] : undefined })
    return page.arrowLines ? [[pen, entry(true)], [page.reverse[i], entry(false)]] : [[pen, entry(null)]]
  })))

  // An arrow page's reverse characters are on no button, so they are no pen.
  function penOf (pen) {
    const entry = COLOR_CHARS.get(pen)
    return entry && entry.pen === pen ? entry : undefined
  }

  /** @param {string} pen */
  function penPageOf (pen) {
    const entry = penOf(pen)
    return entry ? entry.page : -1
  }

  /** @param {string} pen */
  function penNumber (pen) {
    const entry = penOf(pen)
    return entry && entry.number
  }

  /**
   * @param {number} page
   * @param {string} number
   */
  function penCharOn (page, number) {
    return PEN_PAGES[page].chars[PEN_COLOR_KEYS.indexOf(number)]
  }

  const hasModifier = (event) => hasChord(event) || event.shiftKey

  /**
   * @param {KeyboardEvent} event
   * @param {number} page
   */
  function digitKeyPen (event, page) {
    if (hasModifier(event) || typedIntoField(event)) return null
    return PEN_COLOR_KEYS.includes(event.key) ? penCharOn(page, event.key) : null
  }

  // SudokuPad's own pen tool does nothing with these keys (docs/research/sudokupad-pen-tool.md § + and -). A held key repeats on Text Anywhere's ramp, timed by the
  // script (see HELD_REPEAT_MS), so a keydown with `event.repeat` is ignored.
  function thicknessKeyDirection (event) {
    const direction = SLIDER_STEP_KEYS[event.key]
    return !direction || event.repeat || hasChord(event) || typedIntoField(event) ? null : direction
  }

  /**
   * @param {KeyboardEvent} event
   * @param {number} thickness
   */
  function thicknessKeyStep (event, thickness) {
    const direction = thicknessKeyDirection(event)
    return direction === null ? null : steppedSlider(THICKNESS, thickness, direction)
  }

  /**
   * @param {number} direction
   * @param {number} heldMs
   * @param {number} thickness
   */
  const heldThicknessStep = (direction, heldMs, thickness) => steppedSlider(THICKNESS, thickness, direction * heldSliderSteps(heldMs))

  // SudokuPad's `getData` parses what it reads, so a saved '3' comes back as the number 3.
  /** @param {any} data */
  function normalizePen (data) {
    const pen = typeof data === 'number' ? String(data) : data
    return typeof pen === 'string' && penPageOf(pen) !== -1 ? pen : null
  }

  /** @param {Record<string, boolean>} styles */
  function enabledPages (styles) {
    return PEN_PAGES.map((_, index) => index).filter((index) => index === 0 || (PEN_PAGES[index].arrowLines ? styles.arrows : styles.dashed))
  }

  // `page` may itself be a page that is not enabled.
  /**
   * @param {number} page
   * @param {number} delta
   * @param {Record<string, boolean>} styles
   */
  function stepEnabledPage (page, delta, styles) {
    const enabled = enabledPages(styles)
    let next = page
    do next = wrapIndex(next, delta, PEN_PAGES.length)
    while (!enabled.includes(next))
    return next
  }

  /**
   * @param {string} pen
   * @param {Record<string, boolean>} styles
   */
  function pageAfterSave (pen, styles) {
    const page = penPageOf(pen)
    return page === -1 || enabledPages(styles).includes(page) ? pen : penNumber(pen)
  }

  const swatchMask = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}") center / 100% no-repeat`
  // Page 1 has no page attribute selector, so it applies with the extra pages off too, where nothing sets the attribute; the pages after it outrank it by that attribute.
  const swatchRule = (n, page, svg) => {
    const mask = swatchMask(svg)
    return `.tool-pen button[data-key="${n}"]${page === 1 ? '' : `[${PAGE_ATTRIBUTE}="${page}"]`}:after { background-color: var(--puzzle-pencolor-${n}); -webkit-mask: ${mask}; mask: ${mask}; }`
  }
  // A dash of 0 is a zero-length dash with the round cap `.cell-pen` already has.
  // `:root:root` outranks SudokuPad's own rules whichever stylesheet loads last.
  /**
   * @param {number} thickness
   * @param {number} dash
   */
  function buildPagesCss (thickness, dash) {
    const rules = PEN_PAGES.flatMap((page, index) => PEN_COLOR_KEYS.map((n) => swatchRule(n, index + 1, pageSwatch(page, dash, 0))))
    COLOR_CHARS.forEach(({ page: index, number }, c) => {
      if (index === 0) return
      rules.push(`.pencolor-${c} { stroke: var(--puzzle-pencolor-${number}); }`)
      // A line is stroked and an arrow is filled, in the same color: the arrows' path has no stroke of its own.
      if (PEN_PAGES[index].arrowLines) rules.push(`:root:root .pencolor-${c} [data-arrow-line-part='arrows'] { fill: var(--puzzle-pencolor-${number}); stroke: none; }`)
    })
    PEN_PAGES.forEach((page, index) => {
      if (index === 0 || !page.dashed) return
      const colors = `:is(${page.chars.map((char) => `.pencolor-${char}`).join(',')})`
      const lines = (values, length) => `:root:root .cell-pen:is(${values.map((v) => `.pen-${v}`).join(',')})${colors} { ${dashDeclarations(thickness, dash, length)} }`
      rules.push(lines(ORTHOGONAL_LINES, CELL_UNITS), lines(DIAGONAL_LINES, CELL_UNITS * Math.SQRT2))
    })
    return rules.join('\n')
  }

  // The slant is atan(28 / 40), the rise over the run of the line the button first showed. Above the line is a dot for each enabled page with the current one
  // filled, as SudokuPad's color tool's page button has.
  const PAGE_BUTTON_ANGLE = 35
  // The viewBox of the icon that shows each page's style (the page the button turns to), drawn 34 px on its longest side and centred on its ink: see LINE_MODE_ICON_VIEWBOX.
  const PAGE_ICON_VIEWBOX = ['0.09 -2.31 24.352 24.352', '0 -2.5 24.6 24.6', '0.12 -2.18 24.352 24.352']
  /**
   * @param {number} current
   * @param {number} dash
   * @param {Record<string, boolean>} styles
   */
  function renderPageIcon (current, dash, styles) {
    const next = stepEnabledPage(current, 1, styles)
    const pages = enabledPages(styles)
    const dots = pages.map((page, i) =>
      `<circle cx="${20 - 3 * (pages.length - i - 1)}" cy="3" r="1.1" data-page-dot="${page === current ? 'filled' : 'outline'}"${page === current ? '' : ' fill="none"'}/>`)
    return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="${PAGE_ICON_VIEWBOX[next]}">` +
      `<g data-page-sample="${next + 1}" ${SWATCH_PAINT}>${swatchPicture(PEN_PAGES[next], dash, PAGE_BUTTON_ANGLE)}</g>` +
      `<g stroke="currentColor" fill="currentColor" stroke-width="0.5">${dots.join('')}</g></svg>`
  }

  // Lines already drawn in a page that is not enabled still draw: its rules stay in the style.
  function adoptLineStyles () {
    steps.pages.run(() => {
      const pen = pageAfterSave(selectedPen(), inForce.lineStyles)
      if (pen === selectedPen()) return
      if (ToolPen.tool.active) ToolPen.tool.setSelectedColor(pen)
      else savedData.setData(PEN_KEY, pen)
    })
    syncPenPanel()
  }

  const PAGE_BUTTON_LABEL = 'Next pen page'

  function removePageButtons () {
    document.querySelectorAll(`.${PAGE_BUTTON}`).forEach((el) => el.remove())
  }

  function putStockPenBack () {
    const pen = selectedPen()
    if (penPageOf(pen) >= 1) ToolPen.tool.setSelectedColor(penNumber(pen))
  }

  // SudokuPad's own selection reads `ToolPen_color` with `getData`, which parses a saved '3' into the number 3, so the selection can be a number.
  const selectedPen = () => String(ToolPen.tool.selectedColor)

  function currentPage () {
    return Math.max(0, penPageOf(selectedPen()))
  }

  // As SudokuPad's color tool does for its pages, each button keeps its `data-key` and takes the pen's character as its `data-value` (and title), since the button press and the
  // selection both read `data-value`. Button 0 is not a pen.
  function setPadPage (page) {
    document.querySelectorAll('.controls-input button[data-key]').forEach((/** @type {HTMLElement} */ button) => {
      const index = PEN_COLOR_KEYS.indexOf(button.dataset.key)
      if (index === -1) return
      const pen = PEN_PAGES[page].chars[index]
      button.dataset.value = pen
      button.setAttribute('title', pen)
      button.setAttribute(PAGE_ATTRIBUTE, String(page + 1))
    })
  }

  // The picture is only rewritten when what it shows changed, so the page's mutation watcher does not loop on it.
  // With pen pages off the button stays, grayed, and says why: its press and the wheel over it already do nothing then.
  function syncPageButton (pulldown) {
    const show = () => {
      if (!hasPageToTurnTo()) return removePageButtons()
      let button = /** @type {HTMLElement | null} */ (document.querySelector(`.${PAGE_BUTTON}`))
      if (!button) {
        pulldown.insertAdjacentHTML('afterend', `<button class="${PAGE_BUTTON}" data-control="penpage"></button>`)
        button = /** @type {HTMLElement} */ (document.querySelector(`.${PAGE_BUTTON}`))
      }
      nameToolButton(button, PAGE_BUTTON_LABEL, guard.offNote([steps.pages]))
      // With the step off the pen is not read, so this stays safe as the step's own fallback: a throw there would leave the guard and turn the pen panel off.
      const page = steps.pages.off ? 0 : currentPage()
      const shown = `${page}:${inForce.dash}:${enabledPages(inForce.lineStyles)}`
      if (button.dataset.shown === shown) return
      button.innerHTML = renderPageIcon(page, inForce.dash, inForce.lineStyles)
      button.dataset.shown = shown
    }
    steps.pages.run(show, show)
  }

  const hasPageToTurnTo = () => enabledPages(inForce.lineStyles).length > 1

  function turnPage (delta) {
    const number = penNumber(selectedPen()) || PEN_COLOR_KEYS[0]
    ToolPen.tool.setSelectedColor(penCharOn(stepEnabledPage(currentPage(), delta, inForce.lineStyles), number))
  }

  // The selected pen is saved under PEN_KEY, and `ToolPen_color` keeps only its color number. After a
  // reload SudokuPad has selected that number on the first page; the saved pen replaces it when its color
  // number is that one, so a number changed by stock SudokuPad (the script removed for a while) wins.
  function restoreSelectedPen (saved) {
    if (saved && saved !== selectedPen() && penNumber(saved) === selectedPen()) ToolPen.tool.setSelectedColor(saved)
  }

  const pageAfterSavedPen = (pen) => pen && pageAfterSave(pen, inForce.lineStyles)

  function installPenPages (tool) {
    // SudokuPad's own looks for the button holding the color, so the pad shows the pen's page first, and it
    // saves the pen to `ToolPen_color`, which is put back to the color number the moment it returns.
    // Its own read of `ToolPen_color` gives a number for a digit (`getData` parses), so the color is a string here.
    steps.pages.wrap(tool, 'setSelectedColor', function (stock, color) {
      const pen = String(color)
      const page = penPageOf(pen)
      if (page === -1) return stock(color)
      if (page !== currentPage()) endPenEditMode()
      setPadPage(page)
      stock(pen)
      savedData.setData('ToolPen_color', penNumber(pen))
      savedData.setData(PEN_KEY, pen)
      syncPenPanel()
    })
    // SudokuPad's own enter selects the saved color number through the wrapper above, which saves it as the
    // pen, so the saved pen is read first.
    steps.pages.wrap(tool, 'handleToolEnter', function (stock) {
      const saved = pageAfterSavedPen(normalizePen(savedData.getData(PEN_KEY)))
      stock()
      restoreSelectedPen(saved)
    })
    // The panel's buttons are shared with the other tools, which read their `data-value`.
    steps.pages.wrap(tool, 'handleToolExit', function (stock) {
      stock()
      setPadPage(0)
    })
    // SudokuPad asks every tool's `handleKeydown` before its key handlers, and stops at the first that answers, so
    // answering a digit here keeps it from the tool's own digit handler, which never selects a pen, and
    // answering Tab here also keeps it from the letter tool's Tab binding (which does nothing in the pen tool in
    // SudokuPad now, with UI Tweaks' Tab option on or not), and the key's default of moving the focus is stopped.
    // Shift+Tab is left alone: a held Shift is the letter tool's own temporary switch.
    if (typeof tool.handleKeydown !== 'function') tool.handleKeydown = () => false
    steps.pages.wrap(tool, 'handleKeydown', function (stock, event) {
      const penToolOn = Framework.app.tool === this.name
      const digitPen = penToolOn && digitKeyPen(event, currentPage())
      if (digitPen) {
        event.preventDefault()
        tool.setSelectedColor(digitPen)
        return true
      }
      if (!hasPageToTurnTo() || !penToolOn || event.code !== 'Tab' || hasModifier(event)) return stock(event)
      event.preventDefault()
      turnPage(1)
      return true
    })
    document.addEventListener('click', (event) => steps.pages.run(() => {
      if (/** @type {Element} */ (event.target).closest(`.${PAGE_BUTTON}`)) turnPage(1)
    }))
    // The wheel turns the page only over the page button, as SudokuPad's color tool does over its own, and like that one it does not cancel the wheel.
    document.addEventListener('wheel', (event) => steps.pages.run(() => {
      const target = /** @type {Element} */ (event.target)
      if (event.deltaY === 0 || !hasPageToTurnTo() || !target.closest(`.${PAGE_BUTTON}`)) return
      turnPage(event.deltaY < 0 ? -1 : 1)
    }))
    if (tool.active) restoreSelectedPen(pageAfterSavedPen(normalizePen(savedData.getData(PEN_KEY))))
  }

  // 4. Dashed lines
  // The round caps take half a line width of the `stroke-dasharray` gap at each end, so the gap that shows is one line width less: this keeps it at least one, on a straight
  // and a diagonal piece alike.
  const MIN_DASH_GAP_PER_THICKNESS = 2
  const DOT_SPACING_PER_THICKNESS = 2

  // With the spacing exactly `length / dots` the last dot falls on the segment's end, where the browser draws no zero-length dash, so a line's far end would have no dot;
  // shrinking the spacing puts it a hair before the end (0.0064 of a unit on a cell of 64).
  const END_DOT_SHRINK = 0.9999
  // Each segment of a line is its own path with its own pattern, so a whole number of periods is fitted to the segment's `length`. A dash of 0 is dots (a zero-length dash
  // with the round cap), with a dot on both ends of the segment. With a dash, the pattern is shifted to start half a dash in, so a segment starts and ends with half a dash and
  // the two halves at a cell boundary make one whole dash: the ends of a line, every turn and every join between cells are inked, as a solid line has a point there. A dash too
  // long for the segment to hold a gap of MIN_DASH_GAP_PER_THICKNESS line widths is shortened to leave one, so a page 2 line never draws solid.
  function dashPattern (thickness, dash, length) {
    if (dash === 0) {
      return { on: 0, gap: END_DOT_SHRINK * length / Math.max(1, Math.round(length / (DOT_SPACING_PER_THICKNESS * thickness))), offset: 0 }
    }
    const minGap = MIN_DASH_GAP_PER_THICKNESS * thickness
    let periods = Math.max(1, Math.round(length / ((dash + DOT_SPACING_PER_THICKNESS) * thickness)))
    while (periods > 1 && length / periods - dash * thickness < minGap) periods--
    const period = length / periods
    const on = Math.min(dash * thickness, period - minGap)
    return { on, gap: period - on, offset: on / 2 }
  }

  function dashDeclarations (thickness, dash, length) {
    const { on, gap, offset } = dashPattern(thickness, dash, length)
    return `stroke-dasharray: ${on} ${gap};${dash === 0 ? '' : ` stroke-dashoffset: ${offset};`}`
  }
  const SWATCH_LINE = { width: 3, from: 2, to: 22, middle: 12 }
  // The dash layout was worked out at width 2. The width 3 round caps add 0.5 to each end of a dash, so each dash is 1 shorter and each gap 1 longer to show the same gaps, and
  // the offset moves by half of that to keep each dash centred. A dot (a dash of 0) cannot be shorter.
  const SWATCH_PATTERN_WIDTH = 2
  // The scale at which a head sticks out 2.4 past the width 3 line, whatever the arrow spacing.
  const SWATCH_ARROW_SCALE = 0.4588
  function swatchDashes (dash) {
    const { on, gap } = dashPattern(SWATCH_PATTERN_WIDTH, dash, SWATCH_LINE.to - SWATCH_LINE.from)
    const shown = Math.max(0, on - 1)
    return { on: shown, gap: gap + 1, offset: shown / 2 }
  }
  const swatchArrows = () => arrowHeads([SWATCH_LINE.from, SWATCH_LINE.middle], [SWATCH_LINE.to, SWATCH_LINE.middle], arrowHeadScaleOf(THICKNESS.fallback) * SWATCH_ARROW_SCALE, 2)
  // `currentColor`, so one picture works both as a CSS mask and inline.
  const SWATCH_PAINT = "fill='none' stroke='currentColor' stroke-linecap='round'"
  function swatchPicture (page, dash, angle) {
    const { on, gap, offset } = swatchDashes(dash)
    const round = (x) => Math.round(x * 1000) / 1000
    const dashes = page.dashed ? ` stroke-dasharray='${round(on)} ${round(gap)}' stroke-dashoffset='${round(offset)}'` : ''
    const line = `<path d='M${SWATCH_LINE.from} ${SWATCH_LINE.middle}H${SWATCH_LINE.to}' stroke-width='${SWATCH_LINE.width}'${dashes}/>${page.arrowLines ? `<path d='${swatchArrows()}' fill='currentColor' stroke='none'/>` : ''}`
    return `<g transform='rotate(${-angle} ${SWATCH_LINE.middle} ${SWATCH_LINE.middle})'>${line}</g>`
  }
  /** @typedef {{ chars: string[], reverse?: string[], dashed: boolean, arrowLines?: boolean }} PenPage */
  /**
   * @param {PenPage} page
   * @param {number} dash
   * @param {number} angle
   */
  const pageSwatch = (page, dash, angle) => `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' ${SWATCH_PAINT}>${swatchPicture(page, dash, angle)}</svg>`

  // 5. Arrow lines
  // An arrow is a filled triangle on the line: its base `halfWidth` out to each side of the line's middle and `halfLength` back from it, its tip `halfLength` forward, all times
  // `arrowHeadScaleOf`.
  const ARROW_LINE = { halfLength: 1.4375, halfWidth: 2.125, line: 1 }

  /** @param {string} char */
  function arrowLineWayOf (char) {
    const entry = COLOR_CHARS.get(char)
    return entry ? entry.forward : null
  }

  /**
   * @param {string} pen
   * @param {boolean | null} forward
   */
  function directionCharOf (pen, forward) {
    const entry = penOf(pen)
    return forward || !entry || !entry.reverse ? pen : entry.reverse
  }

  /** @typedef {{ r: number, c: number }} Rc A point in cell units. */
  /** @typedef {{ type: string, arg?: any }} Act One of SudokuPad's queued actions. */
  /**
   * @param {Rc} from
   * @param {Rc} to
   */
  function lineSegment (from, to) {
    for (const value of LINE_VALUES) {
      const [start, end] = LINE_PATHS[value]
      for (const forward of [true, false]) {
        const [a, b] = forward ? [start, end] : [end, start]
        const row = from.r - a[0]
        const col = from.c - a[1]
        if (row >= 0 && col >= 0 && Number.isInteger(row) && Number.isInteger(col) && row + b[0] === to.r && col + b[1] === to.c) return { value, row, col, forward }
      }
    }
    return null
  }

  // The tool queues one select and one pen action per value over all the cells that hold it, whichever way each was dragged; here the cells of the two ways are split into two
  // actions of the same group, so one undo still takes the whole drag back.
  /**
   * @param {Act[]} acts
   * @param {Rc[]} path
   * @param {string} pen
   */
  function splitLineActs (acts, path, pen) {
    const ways = new Map()
    for (let i = 1; i < path.length; i++) {
      const segment = lineSegment(path[i - 1], path[i])
      if (segment) ways.set(`${segment.row},${segment.col},${segment.value}`, segment.forward)
    }
    const out = []
    for (let i = 0; i < acts.length; i++) {
      const [select, draw] = [acts[i], acts[i + 1]]
      if (!(select.type === 'select' && draw && draw.type === 'pen' && LINE_VALUES.includes(draw.arg))) {
        out.push(select)
        continue
      }
      const cellsOf = (forward) => select.arg.filter((cell) => {
        const way = ways.get(`${cell.row},${cell.col},${draw.arg}`)
        if (way === undefined) throw new RangeError(`pen-tool-extras: no segment of the drag draws ${draw.arg} on row ${cell.row}, col ${cell.col}`)
        return way === forward
      })
      ;[true, false].map((forward) => [forward, cellsOf(forward)]).filter(([, cells]) => cells.length).forEach(([forward, cells], k) => {
        if (k) out.push({ type: 'deselect' })
        out.push({ type: 'select', arg: cells }, { type: 'pen', arg: draw.arg + directionCharOf(pen, forward) })
      })
      i++
    }
    return out
  }

  const pointText = ([x, y]) => `${rem(x)} ${rem(y)}`

  const arrowHeadScaleOf = (thickness) => 0.8 * THICKNESS.fallback * (thickness / THICKNESS.fallback) ** 0.8
  const arrowGapOf = (thickness, spacing) => spacing * 8 * (thickness / THICKNESS.fallback) ** 0.2

  /**
   * @param {number[]} from
   * @param {number[]} to
   * @param {number} headScale
   * @param {number} count
   */
  function arrowHeads (from, to, headScale, count) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    const [half, wide] = [ARROW_LINE.halfLength * headScale, ARROW_LINE.halfWidth * headScale]
    let arrows = ''
    for (let i = 0; i < count; i++) {
      const along = (i + 0.5) * length / count
      const [x, y] = [from[0] + ux * along, from[1] + uy * along]
      /** @type {[number, number][]} */
      const corners = [[x - ux * half - uy * wide, y - uy * half + ux * wide], [x + ux * half, y + uy * half], [x - ux * half + uy * wide, y - uy * half - ux * wide]]
      arrows += `M${pointText(corners[0])}L${pointText(corners[1])}L${pointText(corners[2])}Z`
    }
    return arrows
  }

  // Whole arrows are fitted to the segment, so two segments in a row space them alike across their join. Every segment holds at least one arrow, so a line never loses its direction.
  function arrowRun (from, to, thickness, spacing) {
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / arrowGapOf(thickness, spacing)))
    return arrowHeads(from, to, arrowHeadScaleOf(thickness), count)
  }

  /**
   * @param {string} value
   * @param {boolean} forward
   * @param {number} row
   * @param {number} col
   * @param {number} thickness
   * @param {number} spacing
   */
  function arrowLine (value, forward, row, col, thickness, spacing) {
    const points = linePoints(value, row, col)
    const [from, to] = (forward ? points : points.reverse()).map(([r, c]) => [c * CELL_UNITS, r * CELL_UNITS])
    return {
      line: `M${pointText(from)}L${pointText(to)}`,
      arrows: arrowRun(from, to, thickness, spacing),
      lineWidth: ARROW_LINE.line * thickness
    }
  }

  // An arrow line's class holds a page 3 color character, as in `cell-pen pen-1 pencolor-j`.
  /** @param {any} opts */
  function arrowLineOf (opts) {
    const match = /(?:^|\s)pencolor-(\S+)$/.exec(opts.className || '')
    return match && LINE_VALUES.includes(opts.value) ? arrowLineWayOf(match[1]) : null
  }

  // The group carries the classes the line would have had, so the color, the opacity and the eraser's lookups act on it as on any stroke; the arrows' fill is set in CSS, with the group's color.
  function renderArrowLine (renderer, opts, forward) {
    const shape = arrowLine(opts.value, forward, opts.row, opts.col, inForce.thickness, inForce.arrowSpacing)
    const group = renderer.renderPart({ target: 'cell-pen', type: 'g', attr: { class: opts.className } })
    ;[['line', shape.line], ['arrows', shape.arrows]].forEach(([name, d]) => {
      const path = document.createElementNS(SVG_NAMESPACE, 'path')
      path.setAttribute('d', d)
      if (name === 'line') path.setAttribute('stroke-width', String(shape.lineWidth))
      path.setAttribute('data-arrow-line-part', name)
      group.appendChild(path)
    })
    return group
  }

  // An arrow's size and spacing are fixed when it is drawn, so a change of thickness, and a wrap that came after the cell was drawn, need a redraw.
  function redrawArrowLines () {
    steps.arrowLines.run(() => redrawCells((valueColor) => LINE_VALUES.includes(valueColor[0]) && arrowLineWayOf(valueColor[1]) !== null))
  }

  // Only a drag leaves a path; a click's and the right click erase's sends have none.
  const isDrawingDrag = (tool) => !tool.eraseMode && Array.isArray(tool.currentPath)

  // The line type is the pen's page, so both ways of an arrow pen are one type; a color no page holds draws solid, as page 1 does.
  const lineTypeOf = (color) => Math.max(0, penPageOf(lineIdentityOf(color)))

  /**
   * @param {{ pen: string[] }} cell
   * @param {string} value
   * @param {string} pen
   */
  function holdsLineOfType (cell, value, pen) {
    return cell.pen.some((entry) => entry[0] === value && lineTypeOf(entry.slice(1)) === lineTypeOf(pen))
  }

  // SudokuPad's pen action only toggles by value: a segment held by another type is taken off before the drag's own action adds it.
  /** @param {Act[]} acts */
  function lineReplaceActs (acts) {
    return acts.flatMap((act, i) => {
      const draw = acts[i + 1]
      if (!(act.type === 'select' && draw?.type === 'pen' && LINE_VALUES.includes(draw.arg[0]))) return [act]
      const value = draw.arg[0]
      const held = act.arg.filter((cell) => cell.pen.some((entry) => entry[0] === value))
      return held.length ? [{ type: 'select', arg: held }, { type: 'pen', arg: value }, { type: 'deselect' }, act] : [act]
    })
  }

  // SudokuPad decides erase or draw, and which segments a drag touches, by `cellHasPen`: for the length of those two calls it asks for the drag's line type too.
  function installLineReplace (tool) {
    const byType = function (stock, ...args) {
      const stockHasPen = this.cellHasPen
      const asStock = (cell, value) => stock.sudokupad(() => stockHasPen.call(this, cell, value), false)
      // `run`, so a throw of the script's own check inside SudokuPad's call turns the step off rather than passing as SudokuPad's.
      const typed = (cell, value) => LINE_VALUES.includes(value)
        ? steps.lineReplace.run(() => holdsLineOfType(cell, value, lentPen ?? selectedPen()), () => asStock(cell, value))
        : asStock(cell, value)
      return withOwnProperty(this, 'cellHasPen', typed, () => stock(...args))
    }
    steps.lineReplace.wrap(tool, 'getEraseMode', byType)
    steps.lineReplace.wrap(tool, 'handleDragEnd', byType)
    // A drag that draws holds a segment only where its type differs.
    steps.lineReplace.wrap(tool, 'actSend', function (stock, ...args) {
      if (isDrawingDrag(this)) this._actList.splice(0, this._actList.length, ...lineReplaceActs(this._actList))
      return stock(...args)
    })
  }

  // A line dragged with a page 3 pen is stored with the character of the way each segment was dragged: the tool queues its actions (and its path) before `actSend` sends them, so
  // they are rewritten there. A drag that erases queues the value alone, which removes the line whichever way it was stored, and is left as it is.
  function installArrowLines (app, tool) {
    steps.arrowLines.wrap(Object.getPrototypeOf(app.svgRenderer), 'renderPen', function (stock, opts = {}) {
      const forward = arrowLineOf(opts)
      return forward === null ? stock(opts) : renderArrowLine(this, opts, forward)
    })
    steps.arrowLines.wrap(tool, 'actSend', function (stock, ...args) {
      if (isDrawingDrag(this) && arrowLineWayOf(selectedPen()) !== null) {
        this._actList.splice(0, this._actList.length, ...splitLineActs(this._actList, this.currentPath, selectedPen()))
      }
      return stock(...args)
    })
    redrawArrowLines()
  }

  // 6. Marks: edge marks, grid-corner marks, cell marks and the marks layer
  const overGridInPenTool = (app, event) => app.tool === 'pen' && Boolean(event.target.closest && event.target.closest(GRID_SELECTOR))

  // Every edge mark, grid-corner mark and cell circle, cross and dot is drawn here, last in the pen layer: SudokuPad adds a cell's strokes in cell order, so a later
  // cell's line would otherwise cover an earlier cell's mark. The pen layer's opacity then fades marks and lines as one picture.
  const MARKS_LAYER_ID = `${CLASS_PREFIX}marks`
  // SudokuPad's own edge X values with the values this script adds on each edge, in ADDED_ORDER (lib/pen-marks.js). A click on an edge is always one of these
  // four. `directions` is the shapes dirA and dirB draw.
  const EDGE_DIRECTIONS = { 3: ['>', '<'], 4: ['^', 'v'], b: ['>', '<'], c: ['^', 'v'] }
  const EDGES = Object.fromEntries(Object.entries(PEN_EDGE_MARKS).map(([edge, { added }]) => [edge, { added, directions: EDGE_DIRECTIONS[edge] }]))
  const EDGE_X = Object.keys(EDGES)
  const ADDED_ORDER = ['dirA', 'dirB', 'circle']
  const EDGE_CYCLE = {
    types: ['x', 'circle', 'dirA', 'dirB'],
    setting: { x: 'x', dirA: 'directions', dirB: 'directions', circle: 'circle' }
  }
  // A grid corner has no edge direction for an arrow to name, so it cycles an X and a circle.
  const CORNER_CYCLE = {
    types: ['x', 'circle'],
    setting: { x: 'cornerX', circle: 'cornerCircle' }
  }
  // An edge's midpoint is 0.5 from its corners and a cell's middle 0.71, so neither comes near 0.2, which is a circle about 24 px across at a cell 60 px wide. It takes the corner end
  // of an edge click (SudokuPad's edge zone reaches 0.57 along the side from the midpoint).
  const CORNER_RADIUS = 0.2
  // On a big grid the cells are small, and a zone in cell units shrinks with them: at a 40 px cell 0.2 is 8 px. Both zones are held to at least this many screen pixels (Excalidraw and tldraw keep their
  // hit margin a constant size on screen too), and each stops at a cap: an edge click 0.3 from a corner stays an edge, and a centre line and the edge line beside it (0.5 apart) never both hit.
  const HIT_FLOOR_PX = 10
  const CORNER_RADIUS_MAX = 0.3
  const LINE_HIT_RADIUS_MAX = 0.24
  // How a grid corner is stored on one cell: lib/pen-marks.js.
  const CORNER_VALUES = PEN_CORNER_VALUES
  // A click in a cell's middle cycles SudokuPad's own circle (5) and cross (6), then the dot.
  const CELL_CYCLE = {
    types: ['circle', 'cross', 'dot'],
    setting: { circle: 'cellCircle', cross: 'cellCross', dot: 'cellDot' },
    values: { circle: '5', cross: '6', dot: PEN_CLAIMS.cellDot.values[0] }
  }
  const STOCK_CELL_VALUES = [CELL_CYCLE.values.circle, CELL_CYCLE.values.cross]
  const CIRCLE = 'o'
  const CIRCLE_RADIUS_PER_HALF_SIZE = 0.83
  const DOT = '.'
  // About a fifth of a cell across with the default stroke: 2 * 0.65 * 8 + 2.5 is 12.9 of 64 units.
  const DOT_RADIUS_PER_HALF_SIZE = 0.65
  // A pen stroke has no fill, so the dot is filled in its pen's color by the color character it was stored with, on every page.
  const DOT_FILL_CSS = [...COLOR_CHARS].map(([c, { number }]) => `:root:root .cell-pen.pen-${CELL_CYCLE.values.dot}.pencolor-${c} { fill: var(--puzzle-pencolor-${number}); }`).join('\n')
  // The shape each added value draws.
  /** @type {Map<string, string>} */
  const ADDED_MARKS = new Map([
    ...Object.values(EDGES).flatMap(({ added, directions }) =>
      ADDED_ORDER.map((type, i) => /** @type {[string, string]} */ ([added[i], type === 'circle' ? CIRCLE : directions[i]]))),
    ...Object.values(CORNER_VALUES).flatMap((values) =>
      CORNER_CYCLE.types.map((type, i) => /** @type {[string, string]} */ ([values[i], type === 'x' ? 'x' : CIRCLE]))),
    /** @type {[string, string]} */ ([CELL_CYCLE.values.dot, DOT])
  ])
  const GROWING_MARKS = [...EDGE_X, ...ADDED_MARKS.keys()]
  const MARK_VALUES = [...EDGE_X, '5', '6', ...ADDED_MARKS.keys()]

  // Data saved before the corner boxes or the cell boxes existed has no entry for them, so they read as ticked. A circle box saved under its old name reads as the new one, which wins when both are
  // there; the result holds only the new names, so the next save writes those.
  /** @param {any} data */
  function normalizeMarkSettings (data) {
    const saved = isPlainObject(data) ? data : {}
    const underOldNames = Object.fromEntries(Object.entries(OLD_MARK_NAMES).map(([name, old]) => [name, saved[old]]))
    return decodeFlags(Object.keys(SETTINGS.marks.fallback), { ...underOldNames, ...saved })
  }

  /** @typedef {{ types: string[], setting: Record<string, string> }} Cycle The mark types a click steps through, and the setting that ticks each. */
  /**
   * @param {string} current
   * @param {Record<string, boolean>} settings
   * @param {Cycle} cycle
   */
  function stepType (current, settings, cycle) {
    const order = [...cycle.types, 'empty']
    const from = order.indexOf(current)
    // `empty` is in the order, so some step always matches.
    return Array.from(order, (_, step) => order[wrapIndex(from, step + 1, order.length)]).find((type) => type === 'empty' || settings[cycle.setting[type]])
  }

  function planCycleClick (cycle, valueOf, present, settings) {
    if (!cycle.types.some((type) => settings[cycle.setting[type]])) return null
    const held = cycle.types.filter((type) => present.includes(valueOf[type]))
    const next = stepType(held.length ? held[0] : 'empty', settings, cycle)
    return {
      remove: held.map((type) => valueOf[type]),
      add: next === 'empty' ? null : valueOf[next]
    }
  }

  // The marks a click at one place steps through: the cell that stores them, every value of theirs, and `plan(present, settings)`, the click's step. `valueOf` maps each type of `cycle` to its pen value.
  function marksOf (cell, cycle, valueOf) {
    return { cell, values: Object.values(valueOf), plan: (present, settings) => planCycleClick(cycle, valueOf, present, settings) }
  }

  /**
   * @param {number} base
   * @param {number} cap
   * @param {number} cellPx
   */
  function hitRadiusAt (base, cap, cellPx) {
    return Math.min(cap, Math.max(base, HIT_FLOOR_PX / cellPx))
  }

  // A cell's side in screen pixels, from two points 100 px apart. A size that is not a positive number throws, which turns off the feature that asked, rather than leaving every hit test to fail on NaN.
  function cellPixels () {
    const [from, to] = [Framework.app.xyToRCExact(0, 0), Framework.app.xyToRCExact(100, 0)]
    const size = 100 / Math.hypot(to.r - from.r, to.c - from.c)
    if (!(size > 0 && Number.isFinite(size))) throw new Error(`pen-tool-extras: xyToRCExact gave a cell size of ${size} px`)
    return size
  }

  const cornerRadiusNow = () => hitRadiusAt(CORNER_RADIUS, CORNER_RADIUS_MAX, cellPixels())

  // A point just outside the grid is measured too, so the outer corners can be clicked.
  /**
   * @param {number} r
   * @param {number} c
   * @param {number} rows
   * @param {number} cols
   * @param {number} [radius]
   */
  function cornerAt (r, c, rows, cols, radius = CORNER_RADIUS) {
    const row = Math.max(0, Math.min(rows, Math.round(r)))
    const col = Math.max(0, Math.min(cols, Math.round(c)))
    return Math.hypot(r - row, c - col) < radius ? { row, col } : null
  }

  // `penCornerPoint` (lib/pen-marks.js) is the inverse.
  /**
   * @param {number} row
   * @param {number} col
   * @param {number} rows
   * @param {number} cols
   */
  function cornerStorage (row, col, rows, cols) {
    if (row >= 1 && col >= 1) return { kind: 'br', row: row - 1, col: col - 1 }
    if (row < rows && col < cols) return { kind: 'tl', row, col }
    return { kind: 'far', row: row === 0 ? 0 : rows - 1, col: row === 0 ? cols - 1 : 0 }
  }

  // Relative to the point the mark is centred on, `s` being the half-size in SudokuPad's units; 'x' is SudokuPad's own edge X.
  /**
   * @param {string} shape
   * @param {number} s
   */
  function shapePath (shape, s) {
    const r = CIRCLE_RADIUS_PER_HALF_SIZE * s
    switch (shape) {
      case '>': return ` m ${-0.6 * s},${-s} l${1.2 * s},${s} l${-1.2 * s},${s}`
      case '<': return ` m ${0.6 * s},${-s} l${-1.2 * s},${s} l${1.2 * s},${s}`
      case '^': return ` m ${-s},${0.6 * s} l${s},${-1.2 * s} l${s},${1.2 * s}`
      case 'v': return ` m ${-s},${-0.6 * s} l${s},${1.2 * s} l${s},${-1.2 * s}`
      case 'x': return ` m ${-s},${-s} l${2 * s},${2 * s} m ${-2 * s},0 l${2 * s},${-2 * s}`
      case CIRCLE: return ` m ${-r},0 a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`
      case DOT: {
        const d = DOT_RADIUS_PER_HALF_SIZE * s
        return ` m ${-d},0 a ${d},${d} 0 1,0 ${2 * d},0 a ${d},${d} 0 1,0 ${-2 * d},0`
      }
      default: throw new Error(`pen-tool-extras: no shape named ${shape}`)
    }
  }

  /**
   * @param {string} value
   * @param {number} row
   * @param {number} col
   * @param {number} cols
   */
  function addedMark (value, row, col, cols) {
    const shape = ADDED_MARKS.get(value)
    if (!shape) return null
    const point = value === CELL_CYCLE.values.dot ? [row + 0.5, col + 0.5] : penMarkPoint(value, row, col, cols)
    return { point, shape }
  }

  /** @param {Act[] | null} acts */
  function isEdgeActs (acts) {
    return acts !== null && acts.length === 2 && acts[0].type === 'select' && acts[1].type === 'pen' && EDGE_X.includes(acts[1].arg)
  }

  // SudokuPad's own cell click queues a `select` and then one or two toggles of its circle and cross.
  function isCellActs (acts) {
    return acts !== null && acts.length >= 2 && acts[0].type === 'select' && acts.slice(1).every((act) => act.type === 'pen' && STOCK_CELL_VALUES.includes(act.arg))
  }

  // What SudokuPad's own click hit, from the actions it queued: the marks of an edge or of a cell's middle, or null when it hit neither.
  /** @param {Act[] | null} acts */
  function clickedMarks (acts) {
    if (isEdgeActs(acts)) {
      const edge = acts[1].arg
      const added = ADDED_ORDER.map((type, i) => [type, EDGES[edge].added[i]])
      return marksOf(acts[0].arg[0], EDGE_CYCLE, { x: edge, ...Object.fromEntries(added) })
    }
    if (isCellActs(acts)) return marksOf(acts[0].arg[0], CELL_CYCLE, CELL_CYCLE.values)
    return null
  }

  /**
   * @param {string} kind
   * @param {any} cell
   */
  function cornerMarks (kind, cell) {
    const [x, circle] = CORNER_VALUES[kind]
    return marksOf(cell, CORNER_CYCLE, { x, circle })
  }

  /** @param {any} cell */
  function penValuesOf (cell) {
    return (cell.pen || []).map((valueColor) => valueColor[0])
  }

  /** @typedef {{ cell: any, values: string[] }} HeldMarks A cell and the mark values meant on it. */
  /** @param {HeldMarks} marks */
  function holdsMark (marks) {
    return marks.values.some((value) => penValuesOf(marks.cell).includes(value))
  }

  // The marks a click at `point` reaches, for the click and the erase alike: `marks` is marksOf's `{ cell, values, plan }`, or null.
  // A grid corner within `radius` is checked first, and taken when `takesCorner(marks)` says so: `corner` is then true, and SudokuPad's own click does not run.
  // Otherwise `corner` is false and `queued` is what `stockActs(point)`, SudokuPad's own click there, queued, null when it queued nothing.
  /**
   * @param {Rc} point
   * @param {{ grid: any, radius: number, takesCorner: (marks: HeldMarks) => boolean, stockActs: (point: Rc) => Act[] | null }} options
   */
  function marksAtPoint (point, { grid, radius, takesCorner, stockActs }) {
    const corner = cornerAt(point.r, point.c, grid.rows, grid.cols, radius)
    if (corner !== null) {
      const { kind, row, col } = cornerStorage(corner.row, corner.col, grid.rows, grid.cols)
      const marks = cornerMarks(kind, grid.getCell(row, col))
      if (takesCorner(marks)) return { marks, corner: true, queued: null }
    }
    const queued = stockActs(point)
    return { marks: clickedMarks(queued), corner: false, queued }
  }

  /**
   * @param {any} cell
   * @param {{ remove: string[], add: string | null }} plan
   */
  function planActs (cell, plan) {
    return [
      { type: 'select', arg: [cell] },
      ...plan.remove.map((arg) => ({ type: 'pen', arg })),
      ...(plan.add === null ? [] : [{ type: 'pen', arg: plan.add }])
    ]
  }

  // A stroke SudokuPad has just added displaces the marks layer, so it goes back as the last child. The cell still holds the same element, so erasing, undo and a redraw remove it from wherever it is.
  function keepMarksAbove (part, isMark) {
    const layer = marksLayer()
    if (!layer) return
    if (isMark && part && part.parentNode !== layer) layer.appendChild(part)
    if (layer.parentNode.lastChild !== layer) layer.parentNode.appendChild(layer)
  }

  // SudokuPad's own `renderPen` has no case for the values and gives the path no `d`; it copies every option onto the path, so passing `d` is enough.
  function wrapRenderPenMarks (renderer) {
    const proto = Object.getPrototypeOf(renderer)
    const size = renderer.constructor.CellSize
    steps.marks.wrap(proto, 'renderPen', function (stock, opts = {}) {
      const mark = addedMark(opts.value, opts.row, opts.col, Framework.app.grid.cols)
      const part = stock(mark === null ? opts : { ...opts, d: this.constructor.rcToPathData([mark.point]) + shapePath(mark.shape, size * 0.125) })
      keepMarksAbove(part, MARK_VALUES.includes(opts.value))
      return part
    })
  }

  function withOwnProperty (owner, name, value, fn) {
    const hadOwn = Object.hasOwn(owner, name)
    const ownValue = owner[name]
    owner[name] = value
    try {
      return fn()
    } finally {
      if (hadOwn) owner[name] = ownValue
      else delete owner[name]
    }
  }

  // The actions `click` (SudokuPad's own `clickCell`) queues, with its `actSend` held back. Acts queued and never sent mean SudokuPad changed how a click is sent, which throws.
  function queuedActs (tool, click) {
    let queued = null
    try {
      withOwnProperty(tool, 'actSend', function () { queued = this._actList.slice() }, click)
      if (queued === null && tool._actList.length) throw new Error('clickCell queued its acts but never sent them')
    } finally {
      tool._actList.length = 0
    }
    return queued
  }

  const cornerTicked = () => inForce.marks.cornerX || inForce.marks.cornerCircle
  const pointerRc = (event) => Framework.app.xyToRCExact(event.clientX, event.clientY)

  function marksAtPointNow (point, takesCorner, stockActs) {
    return marksAtPoint(point, { grid: Framework.app.grid, radius: cornerRadiusNow(), takesCorner, stockActs })
  }

  // A click within the corner radius (CORNER_RADIUS, floored for small cells) of a grid corner is a corner click, checked first. Otherwise the original `clickCell` runs unchanged, so its edge-versus-cell hit test decides what
  // was clicked, its `actSend` held back to see the actions it queued. The actions still go out through `actSend`, one group per click, so one undo reverses one click. A right click while the erase is on
  // is left to the erase; a right click with the erase off steps the mark as SudokuPad's own right click, which acts as a left click, does.
  function wrapClickCell (tool, original) {
    steps.marks.wrap(tool, 'clickCell', function (stock, ...args) {
      if (isEraseButton(lastButton)) return stock(...args)
      // SudokuPad's own `clickCell` hit-tests `getInputRc()`, the pointer in cell units, and so does this.
      // Only SudokuPad's own call is inside `stock.sudokupad`, so the unsent-acts throw of `queuedActs` is the script's and switches marks off.
      const { marks, corner, queued } = marksAtPointNow(this.getInputRc(), cornerTicked, () => queuedActs(this, () => stock.sudokupad(() => original.apply(this, args), false)))
      if (marks === null) {
        if (queued !== null) stock.sudokupad(() => sendActs(this, queued))
        return
      }
      const plan = marks.plan(penValuesOf(marks.cell), inForce.marks)
      if (plan === null) return
      // A corner's acts start their own group: SudokuPad's click, which starts one, did not run.
      stock.sudokupad(() => {
        if (corner) this.actStart()
        sendActs(this, planActs(marks.cell, plan))
      })
    })
  }

  // SudokuPad calls `clickCell` only for a press that moved under `App.DoubleInputDistance` (6 px), and a pen line needs about 0.7 of a cell: a press between the two did nothing (#1065).
  // It counts as a click when no line was sent and every point of it hits the same target; that is tested after the release, since SudokuPad's own click would disturb a drag in progress.
  function installSlidClick (app, tool, sudokupadClick) {
    const targetAt = (point) => {
      const { marks, corner } = marksAtPointNow(point, cornerTicked, () => stockClickActsAt(tool, sudokupadClick, point))
      return marks === null ? null : `${corner}:${marks.cell.row},${marks.cell.col}:${marks.values.join()}`
    }
    let press = null
    // A line along one edge stays on one target, so a line sent is what ends the press as a click.
    steps.marks.wrap(tool, 'actSend', (stock, ...args) => {
      if (press) press.sent = true
      return stock(...args)
    })
    window.addEventListener('pointerdown', steps.marks.bind((event) => {
      press = null
      if (event.button !== 0 || pressIsClaimed() || !overGridInPenTool(app, event)) return
      const point = pointerRc(event)
      const mine = { at: event, point, path: [point], sent: false }
      press = mine
      trackPointer(window, {
        move: steps.marks.bind((moveEvent) => {
          if (press === mine) mine.path.push(pointerRc(moveEvent))
        }, () => { press = null }),
        end: steps.marks.bind((endEvent) => {
          // SudokuPad takes its click from the release's `mouseup`, which follows this `pointerup` in the same task.
          setTimeout(steps.marks.bind(() => {
            if (press !== mine) return
            press = null
            const moved = Math.hypot(endEvent.clientX - mine.at.clientX, endEvent.clientY - mine.at.clientY)
            if (endEvent.type !== 'pointerup' || mine.sent || app.tool !== 'pen' || moved < app.constructor.DoubleInputDistance) return
            const targets = new Set([...mine.path, pointerRc(endEvent)].map(targetAt))
            if (targets.size !== 1) return
            withOwnProperty(tool, 'getInputRc', () => mine.point, () => tool.clickCell())
          }, () => { press = null }), 0)
        }, () => { press = null })
      })
    }, () => { press = null }), true)
  }

  // Wrapped after the pen erase and the arrow lines, so a mark's click and its rendering come first and the marks layer stays on top of an arrow line.
  function installMarks (app, tool, sudokupadClick) {
    wrapRenderPenMarks(app.svgRenderer)
    wrapClickCell(tool, sudokupadClick)
    installSlidClick(app, tool, sudokupadClick)
    // Cells drawn before the wrap hold values the old `renderPen` drew as nothing (this script's marks) or in the pen layer (every mark).
    redrawCells((valueColor) => MARK_VALUES.includes(valueColor[0]))
  }

  function marksLayer () {
    return layerIn(MARKS_LAYER_ID, false)
  }

  // 7. Right click erase
  const LINE_HIT_RADIUS = 0.2
  // A drag is tested every this many cells along its way, so a fast move cannot step over a line (LINE_HIT_RADIUS) or a mark.
  const ERASE_SAMPLE_STEP = 0.1

  // An arrow pen's two direction characters are one pen.
  /** @param {string} color */
  function lineIdentityOf (color) {
    const entry = COLOR_CHARS.get(color)
    return entry ? entry.pen : color
  }

  function distanceToSegment (point, a, b) {
    const [dr, dc] = [b[0] - a[0], b[1] - a[1]]
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dr + (point[1] - a[1]) * dc) / (dr * dr + dc * dc)))
    return Math.hypot(point[0] - (a[0] + t * dr), point[1] - (a[1] + t * dc))
  }

  /** @typedef {{ value: string, row: number, col: number, color?: string }} Segment One line value on a cell. */
  /**
   * @param {number[]} point
   * @param {Segment[]} segments
   * @param {number} radius
   */
  function segmentNear (point, segments, radius) {
    let best = null
    let bestDistance = radius
    for (const segment of segments) {
      const distance = distanceToSegment(point, ...linePoints(segment.value, segment.row, segment.col))
      if (distance <= bestDistance) {
        best = segment
        bestDistance = distance
      }
    }
    return best
  }

  /**
   * @param {Segment[]} segments
   * @param {Segment} start
   */
  function connectedLine (segments, start) {
    const pen = lineIdentityOf(start.color)
    const key = (point) => point.join(',')
    const at = new Map()
    for (const segment of segments) {
      if (lineIdentityOf(segment.color) !== pen) continue
      for (const point of linePoints(segment.value, segment.row, segment.col)) {
        if (!at.has(key(point))) at.set(key(point), [])
        at.get(key(point)).push(segment)
      }
    }
    const found = new Set([start])
    const queue = [start]
    while (queue.length) {
      const segment = queue.pop()
      for (const point of linePoints(segment.value, segment.row, segment.col)) {
        for (const next of at.get(key(point)) || []) {
          if (found.has(next)) continue
          found.add(next)
          queue.push(next)
        }
      }
    }
    return [...found]
  }

  // The bare value toggles a stroke or a mark off whichever color character it was stored with. One group sends the actions, so one undo restores everything erased.
  /**
   * @param {Segment[]} segments
   * @param {HeldMarks[]} marks
   * @param {(row: number, col: number) => any} cellAt
   */
  function eraseActs (segments, marks, cellAt) {
    const cellsOf = Map.groupBy(segments, ({ value }) => value)
    const groups = [
      ...[...cellsOf].map(([value, group]) => [{ type: 'select', arg: group.map(({ row, col }) => cellAt(row, col)) }, { type: 'pen', arg: value }]),
      ...marks.map(({ cell, values }) => [{ type: 'select', arg: [cell] }, ...values.map((arg) => ({ type: 'pen', arg }))])
    ]
    return groups.flatMap((group, i) => i === 0 ? group : [{ type: 'deselect' }, ...group])
  }

  /** @param {any[]} cells */
  function lineSegmentsOf (cells) {
    return cells.flatMap((cell) => (cell.pen || [])
      .filter((valueColor) => LINE_VALUES.includes(valueColor[0]))
      .map((valueColor) => ({ value: valueColor[0], row: cell.row, col: cell.col, color: valueColor.slice(1) })))
  }

  // SudokuPad's own `clickCell` hit-tests `getInputRc()`, which is put at the point for the call.
  function stockClickActsAt (tool, stockClick, { r, c }) {
    return withOwnProperty(tool, 'getInputRc', () => ({ r, c }), () => queuedActs(tool, () => stockClick.apply(tool, [])))
  }

  // A corner is taken only when it holds a mark, ticked or not, so a mark drawn before its box was
  // unticked still erases, and an empty corner leaves the edge or cell middle there to be found.
  function heldMarksAt (tool, stockClick, point) {
    const { marks } = marksAtPointNow(point, holdsMark, () => stockClickActsAt(tool, stockClick, point))
    if (marks === null) return null
    const present = penValuesOf(marks.cell)
    const values = marks.values.filter((value) => present.includes(value))
    return values.length ? { cell: marks.cell, values } : null
  }

  function startErase (firstPoint) {
    return { segments: lineSegmentsOf(Framework.app.puzzle.cells), lines: new Set(), marks: new Map(), at: firstPoint }
  }

  // The line a press at `point` hits.
  function lineAtPoint (segments, point, cellPx) {
    return segmentNear([point.r, point.c], segments, hitRadiusAt(LINE_HIT_RADIUS, LINE_HIT_RADIUS_MAX, cellPx))
  }

  /** @typedef {{ segments: Segment[], lines: Set<Segment>, marks: Map<any, Set<string>>, at: Rc }} Erase What a right drag has crossed so far. */
  /**
   * @param {(point: Rc) => HeldMarks | null} marksAt
   * @param {Erase} erase
   * @param {Rc} point
   * @param {number} cellPx
   */
  function crossPoint (marksAt, erase, point, cellPx) {
    const hit = lineAtPoint(erase.segments, point, cellPx)
    if (hit !== null) {
      connectedLine(erase.segments, hit).forEach((segment) => erase.lines.add(segment))
      return
    }
    const found = marksAt(point)
    if (found === null) return
    const values = erase.marks.get(found.cell) || new Set()
    found.values.forEach((value) => values.add(value))
    erase.marks.set(found.cell, values)
  }

  /**
   * @param {(point: Rc) => HeldMarks | null} marksAt
   * @param {Erase} erase
   * @param {Rc} to
   * @param {number} cellPx
   */
  function crossTo (marksAt, erase, to, cellPx) {
    const length = Math.hypot(to.r - erase.at.r, to.c - erase.at.c)
    const samples = Math.max(1, Math.ceil(length / ERASE_SAMPLE_STEP))
    for (let i = 1; i <= samples; i++) {
      const t = i / samples
      crossPoint(marksAt, erase, { r: erase.at.r + t * (to.r - erase.at.r), c: erase.at.c + t * (to.c - erase.at.c) }, cellPx)
    }
    erase.at = to
  }

  function finishErase (tool, erase) {
    const marks = [...erase.marks].map(([cell, values]) => ({ cell, values: [...values] }))
    const acts = eraseActs([...erase.lines], marks, (row, col) => Framework.app.grid.getCell(row, col))
    tool.actStart()
    // The tool's `currentPath` may be a drag cut short by a key, not this erase, so the arrow lines' send must not split these acts along it.
    withOwnProperty(tool, 'currentPath', null, () => sendActs(tool, acts))
  }

  // A right press over the grid in the pen tool starts an erase and has its default prevented, which stops SudokuPad's own draw. A prevented `pointerdown` also stops the browser sending `mousedown`, `mouseup` and so SudokuPad's `clickCell` (checked live), so no pen mark or drag
  // follows.
  // The press's own coordinates are hit-tested, not SudokuPad's cached pointer position, which a dialog stops updating.
  // The browser's menu stays shut: Linux raises it on the press, over the grid, and Windows on the release, wherever the drag ended, so a right press owes it one refusal.
  function installPenErase (app, tool, sudokupadClick) {
    const marksAt = (point) => heldMarksAt(tool, sudokupadClick, point)
    let erase = null
    let menuOwed = false
    // A press that was not over the grid (just off its edge) still reaches `clickCell` on the release: it makes no mark.
    steps.penErase.wrap(tool, 'clickCell', (stock, ...args) => isEraseButton(lastButton) ? undefined : stock(...args))
    // A press an open menu or edit mode takes off the grid (lib/press-claim.js) erases nothing.
    const erasePress = (event) => isEraseButton(event.button) && !pressIsClaimed() && overGridInPenTool(app, event)
    const resetErase = () => { erase = null; menuOwed = false }
    window.addEventListener('pointerdown', steps.penErase.bind((event) => {
      resetErase()
      if (!erasePress(event)) return
      // The point is read before the default is prevented, so a failure leaves the press to SudokuPad.
      const point = pointerRc(event)
      event.preventDefault()
      const started = startErase(point)
      erase = started
      menuOwed = true
      crossPoint(marksAt, started, point, cellPixels())
      // A `pointerup` comes only once the last button is up, whichever it is, so a drag with a second button pressed ends at that release.
      trackPointer(window, {
        move: steps.penErase.bind((moveEvent) => {
          if (erase === started && (moveEvent.buttons & SECONDARY_HELD)) {
            crossTo(marksAt, started, pointerRc(moveEvent), cellPixels())
          }
        }, resetErase),
        end: steps.penErase.bind((endEvent) => {
          if (erase !== started) return
          erase = null
          if (endEvent.type === 'pointercancel') return
          crossTo(marksAt, started, pointerRc(endEvent), cellPixels())
          finishErase(tool, started)
        }, resetErase)
      })
    }, resetErase), true)
    // Escape, a lost window or the pen tool exiting (a tool key) each drop the erase: the release then finds none and sends nothing, and the menu is still owed its refusal.
    const dropErase = () => { erase = null }
    window.addEventListener('keydown', steps.penErase.bind((event) => {
      if (event.key === 'Escape') dropErase()
    }, resetErase), true)
    window.addEventListener('blur', steps.penErase.bind(dropErase, resetErase))
    // Not one of the step's needs: without `handleToolExit` only this cancel is missing, and the erase still works.
    if (typeof tool.handleToolExit === 'function') {
      steps.penErase.wrap(tool, 'handleToolExit', (stock, ...args) => {
        dropErase()
        return stock(...args)
      })
    }
    document.addEventListener('contextmenu', steps.penErase.bind((event) => {
      const overGrid = inForce.eraseClicks && overGridInPenTool(app, event)
      if (overGrid || menuOwed) event.preventDefault()
      menuOwed = false
    }, resetErase), true)
  }

  // The pen of the line or mark at `point`, a line first as the right click erase takes it, or null.
  function penAtPoint (tool, stockClick, point) {
    const line = lineAtPoint(lineSegmentsOf(Framework.app.puzzle.cells), point, cellPixels())
    if (line !== null) return lineIdentityOf(line.color) || null
    const mark = heldMarksAt(tool, stockClick, point)
    if (mark === null) return null
    const held = mark.cell.pen.find((valueColor) => valueColor[0] === mark.values[0])
    return lineIdentityOf(held.slice(1)) || null
  }

  // SudokuPad reads `selectedColor` when it draws a drag's preview and when it sends the drag, so the pressed line's pen is lent to
  // the tool for those two calls alone: the selected pen never changes, and a press that draws nothing clicks with it. Installed
  // after the other wraps, so the arrow lines read the lent pen too.
  function installDragColor (app, tool, sudokupadClick) {
    const borrow = (stock, ...args) => lentPen === null ? stock(...args) : withOwnProperty(tool, 'selectedColor', lentPen, () => stock(...args))
    steps.dragColor.wrap(tool, 'drawLineHint', borrow)
    steps.dragColor.wrap(tool, 'actSend', borrow)
    // A press that ends in a click drew nothing, so the click is the selected pen's.
    steps.dragColor.wrap(tool, 'clickCell', (stock, ...args) => {
      lentPen = null
      return stock(...args)
    })
    window.addEventListener('pointerdown', steps.dragColor.bind((event) => {
      lentPen = null
      if (!inForce.dragColor || event.button !== PRIMARY_BUTTON || pressIsClaimed() || !overGridInPenTool(app, event)) return
      lentPen = penAtPoint(tool, sudokupadClick, pointerRc(event))
    }, () => { lentPen = null }), true)
  }

  // 8. Line look: thickness, opacity, white outline and the hint layer
  // The drag highlight (`.penhint`, also the erase highlight) is moved here, right above the pen layer, so the pen layer's opacity does not fade it.
  const HINT_LAYER_ID = `${CLASS_PREFIX}hint`
  const MARK_PER_THICKNESS = 0.5
  // Edge and corner marks keep their size up to the default thickness and grow above it, to 1 + MARK_GROWTH times at the largest, by a CSS scale (which also resizes
  // marks already drawn) about the mark's middle. At 16 an edge X then reaches 12.8 from its middle against the line's half width of 8, so it clears a line of the same thickness.
  const MARK_GROWTH = 0.6
  // The outline is made in two steps. The layer's alpha is first grown square by OUTLINE_SQUARE_SHARE of the width, so a thin shape (a one-wide dot) is wide enough for
  // the second step to keep; then it is blurred and cut at OUTLINE_CUT, which rounds the corners a square growth alone steps round and adds the rest of the width. Along a
  // straight edge the blurred alpha falls to OUTLINE_CUT at OUTLINE_CUT_SIGMAS blur widths (the normal curve's 95th percentile) out, which sets the blur width. The cut is a steep
  // ramp (OUTLINE_SOFTNESS per unit of alpha) so the edge is not jagged. A blur alone dims a thin shape below the cut at the largest widths, and its outline fades to a faint halo.
  const OUTLINE_SQUARE_SHARE = 1 / 3
  const OUTLINE_CUT = 0.05
  const OUTLINE_CUT_SIGMAS = 1.645
  const OUTLINE_SOFTNESS = 16
  const OUTLINE_FILTER_ID = `${CLASS_PREFIX}outline-filter`
  // A CSS `filter: url(#id)` needs the filter's element in the document.
  const OUTLINE_HOLDER_ID = `${CLASS_PREFIX}outline-holder`
  // The filter's region, in cell units, is far past any grid (100000 is over 1500 cells): the default region is a margin of the layer's bounding box, which gives a lone
  // horizontal line no height to hold an outline in.
  const OUTLINE_REGION = { min: -100000, size: 200000 }

  /** @param {number} thickness */
  function markGrowthScale (thickness) {
    if (thickness <= THICKNESS.fallback) return 1
    const grown = 1 + MARK_GROWTH * (thickness - THICKNESS.fallback) / (THICKNESS.max - THICKNESS.fallback)
    return Math.round(grown * 1e4) / 1e4
  }

  // The marks are scaled by markGrowthScale about their middle (`fill-box` is the path's own box, which is centred on the edge midpoint or corner), and their stroke width is
  // divided by that scale so the stroke stays as thick and only the mark's length grows. Lines are never scaled. `:root:root` outranks SudokuPad's `.cell-pen` and `.pen-3`
  // width rules whichever stylesheet loads last, and the two lists share no value, so no value has two width rules.
  /** @param {number} thickness */
  function buildThicknessCss (thickness) {
    const selector = (values) => values.map((v) => `:root:root .cell-pen.pen-${v}`).join(', ')
    const scale = markGrowthScale(thickness)
    return [
      `${selector(FULL_WIDTH_VALUES)} { stroke-width: ${thickness}; }`,
      `${selector(GROWING_MARKS)} { stroke-width: ${thickness * MARK_PER_THICKNESS / scale}; transform: scale(${scale}); transform-box: fill-box; transform-origin: center; }`
    ].join('\n')
  }

  // SudokuPad's own rule gives each stroke path `opacity: 0.8`, and each segment of a line is its own path, so strokes that overlap darken where they do. Here the paths are
  // solid and the group they are drawn in carries the opacity, so the layer fades as one picture and an overlap shows the same as the rest of its stroke (where two colors
  // cross, the later one covers the earlier). `:root:root` outranks SudokuPad's rule whichever stylesheet loads last.
  /** @param {number} opacity */
  function buildOpacityCss (opacity) {
    return `:root:root .cell-pen { opacity: 1; }\n:root:root ${PEN_LAYER} { opacity: ${opacity / 100}; }`
  }

  // SudokuPad's `.penhint` is 16 wide and 0.6 opaque whatever the pen (tool-pen.css).
  const HINT_WIDTH = 16
  const HINT_OPACITY = 0.6
  const HINT_ERASE_OPACITY = 0.5
  const HINT_ARROWS_CLASS = `${CLASS_PREFIX}hint-arrows`

  /** @param {number} dash */
  function buildFeedbackCss (dash) {
    const colorsOf = (pages) => pages.flatMap((page) => page.chars.map((char, i) => [char, PEN_COLOR_KEYS[i]]))
    const dashed = PEN_PAGES.filter((page) => page.dashed).flatMap((page) => page.chars)
    return [
      // The hint layer fades as one picture, so an arrowhead over the line shows the line's shade. The erase hint keeps its stock 0.5 overall.
      `:root:root #${HINT_LAYER_ID} { opacity: ${HINT_OPACITY}; }`,
      `:root:root #${HINT_LAYER_ID} .penhint { opacity: 1; }`,
      `:root:root #${HINT_LAYER_ID} .penhint.pencolor-erase { opacity: calc(${HINT_ERASE_OPACITY} / ${HINT_OPACITY}); }`,
      `:root:root .penhint:is(${dashed.map((char) => `.pencolor-${char}`).join(', ')}) { ${dashDeclarations(HINT_WIDTH, dash, CELL_UNITS)} }`,
      ...colorsOf(PEN_PAGES.filter((page) => page.arrowLines)).map(([char, key]) =>
        `:root:root .${HINT_ARROWS_CLASS}.pencolor-${char} { fill: var(--puzzle-pencolor-${key}); stroke: none; }`)
    ].join('\n')
  }

  // A filter runs on the layer's picture before its opacity does, so the outline fades with the marks. The highlight (`.penhint`) is in its own group beside the layer, so it is not outlined.
  /** @param {boolean} outline */
  function buildOutlineCss (outline) {
    return outline ? `:root:root ${PEN_LAYER} { filter: url(#${OUTLINE_FILTER_ID}); }` : ''
  }

  // The layer's alpha is grown in the two steps described at OUTLINE_SQUARE_SHARE, as one shape, so the outline does not cut across where lines join or cross. The filter works
  // in sRGB so the layer's own colors pass through unchanged.
  /** @param {number} width */
  function renderOutlineFilter (width) {
    const { min, size } = OUTLINE_REGION
    const square = Math.round(width * OUTLINE_SQUARE_SHARE * 1000) / 1000
    return `<svg id="${OUTLINE_HOLDER_ID}" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${OUTLINE_FILTER_ID}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB" x="${min}" y="${min}" width="${size}" height="${size}">` +
      `<feMorphology in="SourceAlpha" operator="dilate" radius="${square}" result="squared"/>` +
      `<feGaussianBlur in="squared" stdDeviation="${Math.round((width - square) / OUTLINE_CUT_SIGMAS * 1000) / 1000}" result="blurred"/>` +
      `<feComponentTransfer in="blurred" result="grown"><feFuncA type="linear" slope="${OUTLINE_SOFTNESS}" intercept="${Math.round((0.5 - OUTLINE_SOFTNESS * OUTLINE_CUT) * 1000) / 1000}"/></feComponentTransfer>` +
      '<feFlood flood-color="#ffffff" result="white"/>' +
      '<feComposite in="white" in2="grown" operator="in" result="halo"/>' +
      '<feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge></filter></svg>'
  }

  function adoptArrowSpacing () {
    redrawArrowLines()
    syncPenPanel()
  }

  function adoptThickness () {
    redrawArrowLines()
    document.querySelectorAll(`#${THICKNESS_SLIDER}`).forEach((/** @type {HTMLInputElement} */ el) => { el.value = inForce.thickness })
  }

  function adoptOpacity () {
    document.querySelectorAll(`#${OPACITY_SLIDER}`).forEach((/** @type {HTMLInputElement} */ el) => { el.value = inForce.opacity })
  }

  function adoptOutline () {
    const holder = document.getElementById(OUTLINE_HOLDER_ID)
    holder?.remove()
    if (inForce.outline) document.body.insertAdjacentHTML('beforeend', renderOutlineFilter(inForce.outlineWidth))
  }

  function hintLayer () {
    return layerIn(HINT_LAYER_ID, true)
  }

  // SudokuPad draws the drag highlight inside the pen layer; it moves to the layer beside it, so the pen layer's opacity and outline do not touch it.
  function installHintLayer (tool) {
    steps.dragHint.wrap(tool, 'drawLineHint', function (stock, ...args) {
      stock(...args)
      const layer = hintLayer()
      if (layer && this.linePart && this.linePart.parentNode !== layer) layer.appendChild(this.linePart)
      drawHintArrows(this, layer, args[0])
    })
    // SudokuPad removes the hint itself on the release's `mouseup`, and the arrowheads go with the press.
    PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, () => steps.dragHint.run(removeHintArrows), true))
  }

  // The hint is one fat stroke whatever the pen, so an arrow pen's drag shows its arrowheads beside it, sized for the hint's width.
  let hintArrows = null

  function removeHintArrows () {
    hintArrows?.remove()
    hintArrows = null
  }

  function hintArrowsPath (path, spacing) {
    return path.slice(1).map((to, i) => arrowRun([path[i].c * CELL_UNITS, path[i].r * CELL_UNITS], [to.c * CELL_UNITS, to.r * CELL_UNITS], HINT_WIDTH, spacing)).join('')
  }

  function drawHintArrows (tool, layer, path) {
    const pen = selectedPen()
    if (!layer || !tool.linePart || tool.eraseMode || arrowLineWayOf(pen) === null || !Array.isArray(path) || path.length < 2) return removeHintArrows()
    if (hintArrows === null) {
      hintArrows = document.createElementNS(SVG_NAMESPACE, 'path')
      hintArrows.setAttribute('class', `${HINT_ARROWS_CLASS} pencolor-${pen}`)
      layer.appendChild(hintArrows)
    }
    hintArrows.setAttribute('d', hintArrowsPath(path, inForce.arrowSpacing))
  }

  // 9. Pen panel: the pen panel sliders and line mode
  const THICKNESS_SLIDER = `${CLASS_PREFIX}thickness`
  const OPACITY_SLIDER = `${CLASS_PREFIX}opacity`
  const SLIDERS = `${CLASS_PREFIX}sliders`
  const SLIDER_ROW = `${CLASS_PREFIX}slider`
  const LINE_MODE_PULLDOWN = '.tool-pen .penlinemode'
  const LINE_MODE_KEY = 'ToolPen_linemode'
  const LINE_MODES = [['both', 'Center and edge'], ['centeronly', 'Center only'], ['edgeonly', 'Edge only']]

  // 'both' is SudokuPad's own default.
  /** @param {any} data */
  function normalizeLineMode (data) {
    return LINE_MODES.some(([value]) => value === data) ? data : LINE_MODES[0][0]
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
  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
  const steps = guard.features
  // The saved data is read and written only here: with the saved settings off nothing is read, so the defaults show, and nothing is kept.
  const savedData = guard.storeFor(steps.saved)
  const dialogs = guard.dialogsFor(steps.settings)
  const openSettings = () => steps.settings.run(openDialog)
  const LINE_MODE_BUTTON = `${CLASS_PREFIX}mode`
  const SETTINGS_BUTTON = `${CLASS_PREFIX}settings`
  const SETTINGS_LABEL = 'Pen Tool Extras settings'
  const TRAY_CLASS = `${CLASS_PREFIX}tray`
  const CONTROL_BUTTONS = [LINE_MODE_BUTTON, PAGE_BUTTON, SETTINGS_BUTTON]
  const PEN_PANEL = '.tool-pen .controls-input'
  const controlButtons = CONTROL_BUTTONS.map((name) => `${PEN_PANEL} button.${name}`).join(', ')
  const PANEL_CSS = [
    `${LINE_MODE_PULLDOWN} { display: none; }`,
    ...panelCss({ panel: PEN_PANEL, colorButton: 'button[data-key]', controlButtons, tray: TRAY_CLASS, sliders: SLIDERS, sliderRow: SLIDER_ROW, picker: `${CLASS_PREFIX}picker`, wedgeSlider: THICKNESS_SLIDER, fadeSlider: OPACITY_SLIDER }),
    // Each control has its own column, so the gear stays in the third when the page button is left out.
    ...CONTROL_BUTTONS.map((name, i) => `${PEN_PANEL} button.${name} { order: ${i + 1}; grid-column: ${i + 1}; }`),
    `.${LINE_MODE_BUTTON} svg, .${PAGE_BUTTON} svg, .${SETTINGS_BUTTON} svg { width: 2.6rem; height: 2.6rem; }`,
    // SudokuPad's CSS fills every `svg path`, which would turn the icon's lines into blobs.
    `.${LINE_MODE_BUTTON} path, .${SETTINGS_BUTTON} path, .${SETTINGS_BUTTON} circle { fill: none !important; }`
  ].join('\n')

  const LINE_MODE_ICON_LINES = {
    center: '<path data-line="center" d="M7.5 7.5H16.5V16.5"/>',
    edge: '<path data-line="edge" d="M3 12H12V21"/>'
  }
  // Each icon is drawn at one size, 34 px on the longest side of its visible ink, centred on its ink, at 1200x900 (docs/research/pen-tool-extras/pen-tool-extras-panel-redesign-mockup.png). The
  // corrections were measured from rendered pixels, one for each picture an icon can show, and live in its viewBox (live/pen-tool-extras/pen-tool-extras-panel-layout.live.mjs measures them again).
  const LINE_MODE_ICON_VIEWBOX = { both: '-0.62 -0.8 25.059 25.059', centeronly: '0.25 -0.57 24 24', edgeonly: '-0.54 -0.7 24.882 24.882' }
  const LINE_MODE_ICON_SHOWS = { both: ['center', 'edge'], centeronly: ['center'], edgeonly: ['edge'] }

  /** @param {any} lineMode */
  function nextLineMode (lineMode) {
    const values = LINE_MODES.map(([value]) => value)
    return values[wrapIndex(values.indexOf(normalizeLineMode(lineMode)), 1, values.length)]
  }

  // The hover label is SudokuPad's own label for the current mode.
  /** @param {any} lineMode */
  function renderLineModeButton (lineMode) {
    const mode = normalizeLineMode(lineMode)
    const label = escapeHtml(LINE_MODES.find(([value]) => value === mode)[1])
    return `<button class="${LINE_MODE_BUTTON}" data-control="penlinemode-step" data-mode="${mode}" title="${label}" aria-label="${label}">` +
      `<svg viewBox="${LINE_MODE_ICON_VIEWBOX[mode]}" fill="none" stroke="currentColor" aria-hidden="true"><path data-grid d="M3 3h18v18H3zM12 3v18M3 12h18" stroke-opacity="0.55" stroke-width="1"/>` +
      `<g stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${LINE_MODE_ICON_SHOWS[mode].map((name) => LINE_MODE_ICON_LINES[name]).join('')}</g></svg></button>`
  }

  // A hidden slider keeps an empty row so the other keeps its place.
  /**
   * @param {number} thickness
   * @param {number} opacity
   * @param {Record<string, boolean>} show
   */
  function renderPanelSliders (thickness, opacity, show) {
    if (!show.thickness && !show.opacity) return ''
    return `<div class="${SLIDERS}">` +
      sliderRowMarkup(SLIDER_ROW, show.thickness, { id: THICKNESS_SLIDER, label: 'Thickness', range: THICKNESS, value: thickness }) +
      sliderRowMarkup(SLIDER_ROW, show.opacity, { id: OPACITY_SLIDER, label: OPACITY_LABEL, range: OPACITY, value: opacity }) +
      '</div>'
  }

  function renderSettingsButton () {
    return `<button class="${SETTINGS_BUTTON}" data-control="penextras-settings" title="${SETTINGS_LABEL}" aria-label="${SETTINGS_LABEL}">` +
      `${SETTINGS_ICON_SVG}</button>`
  }

  // The saved mode: SudokuPad's pen tool holds its default until it first opens and reads the saved mode then, and with the pulldown hidden only the panel's button
  // changes it.
  function currentLineMode () {
    return normalizeLineMode(savedData.getData(LINE_MODE_KEY))
  }

  // The button is rewritten only when the mode it shows changed, so the page's mutation watcher does not loop on it.
  function syncLineModeButton (pulldown) {
    const lineMode = currentLineMode()
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${LINE_MODE_BUTTON}`))
    if (button && button.dataset.mode === lineMode) return
    button?.remove()
    pulldown.insertAdjacentHTML('afterend', renderLineModeButton(lineMode))
  }

  function syncPart (pulldown, selector, markup) {
    if (!document.querySelector(selector)) pulldown.insertAdjacentHTML('afterend', markup)
  }

  // Saved where SudokuPad saves it, so its hidden pulldown, when the pen tool is on, shows it too.
  function applyLineMode (lineMode) {
    ToolPen.tool.lineMode = lineMode
    savedData.setData(LINE_MODE_KEY, lineMode)
    const select = /** @type {HTMLSelectElement | null} */ (document.querySelector(`${LINE_MODE_PULLDOWN} select`))
    if (select) select.value = lineMode
    syncPenPanel()
  }

  function adoptShow () {
    document.querySelectorAll(`.${SLIDERS}`).forEach((el) => el.remove())
    syncPenPanel()
  }

  // A panel slider changes no cell, so nothing goes on the undo stack or in the replay.
  function saveSlider (input) {
    const name = input.id === THICKNESS_SLIDER ? 'thickness' : 'opacity'
    saveSettings({ ...inForce, [name]: Number(input.value) })
  }

  // The panel may be up for a moment without a line mode pulldown, since SudokuPad builds it in steps.
  const PANEL_CHECK_MS = 1000
  const PANEL_MISSES = 2
  const TAP_CLICK_MS = 1000
  let panelCheck = null

  // A panel with no pulldown, whose row the controls take, means SudokuPad renamed the element, so the row is not ours. One look is not enough: the panel is
  // checked again after PANEL_CHECK_MS, and the step is skipped only when the pen tool is still current and the pulldown is still missing on PANEL_MISSES looks in a row.
  const panelWithoutPulldown = () => Framework.app.tool === 'pen' && Boolean(document.querySelector(PEN_PANEL)) && !document.querySelector(LINE_MODE_PULLDOWN)
  function checkPanelRow (misses = 0) {
    if (panelCheck !== null || !document.querySelector(PEN_PANEL)) return
    panelCheck = setTimeout(() => {
      panelCheck = null
      if (!panelWithoutPulldown()) return
      if (misses + 1 >= PANEL_MISSES) steps.penPanel.skip('the pen tool panel has no .penlinemode')
      else checkPanelRow(misses + 1)
    }, PANEL_CHECK_MS)
  }

  // SudokuPad builds `.penlinemode` each time the pen tool is turned on and removes it when another tool is. The sliders, the tray and the three buttons are added beside it (it is hidden,
  // not removed, so SudokuPad's own handlers keep their element) and taken away with it. Safe to run any number of times.
  function syncPenPanel () {
    steps.penPanel.run(() => {
      const pulldown = document.querySelector(LINE_MODE_PULLDOWN)
      if (!pulldown) {
        checkPanelRow()
        return removePanelParts()
      }
      const markup = renderPanelSliders(inForce.thickness, inForce.opacity, inForce.show)
      const sliders = document.querySelector(`.${SLIDERS}`)
      if (!markup && sliders) sliders.remove()
      if (markup) syncPart(pulldown, `.${SLIDERS}`, markup)
      syncPart(pulldown, `.${TRAY_CLASS}`, `<div class="${TRAY_CLASS}"></div>`)
      // With the settings dialog off the button would do nothing, so it is left out, as Text Anywhere leaves its gear out; the settings step's `onSkip` runs this for one already in.
      if (steps.settings.off) document.querySelectorAll(`.${SETTINGS_BUTTON}`).forEach((el) => el.remove())
      else syncPart(pulldown, `.${SETTINGS_BUTTON}`, renderSettingsButton())
      syncLineModeButton(pulldown)
      syncPageButton(pulldown)
    }, removePanelParts)
  }

  function removePanelParts () {
    document.querySelectorAll(`.${SLIDERS}, .${LINE_MODE_BUTTON}, .${SETTINGS_BUTTON}, .${TRAY_CLASS}`).forEach((el) => el.remove())
    removePageButtons()
  }

  function installPenPanel () {
    document.addEventListener('input', (event) => {
      const target = /** @type {HTMLInputElement} */ (event.target)
      if (target.matches(`.${SLIDERS} input`)) saveSlider(target)
    })
    // A hidden Thickness slider leaves the keys unused, since a step with nothing to show it on would look like a bug. SudokuPad does not ask a tool for keys while a dialog
    // is open, and a step behind this script's own dialog would be undone by its Save, which writes the settings it opened with.
    // The + of Shift+= arrives with Shift already held, which has switched the tool to Corner until Shift is released; `prevTool` is the pen tool then.
    const penToolKeyed = (shifted) => Framework.app.tool === 'pen' || (shifted && Framework.app.tool === 'corner' && Framework.app.prevTool === 'pen')
    const thicknessKeysLive = (shifted) => penToolKeyed(shifted) && inForce.show.thickness && !document.querySelector('.dialog')
    const thicknessHold = sliderKeyHold((hold) => steps.penPanel.run(() => {
      // The key of a + may still be held with Shift, which has switched the tool to Corner.
      if (!thicknessKeysLive(true)) return thicknessHold.stop()
      const next = heldThicknessStep(hold.direction, Date.now() - hold.start, inForce.thickness)
      if (next !== inForce.thickness) saveSettings({ ...inForce, thickness: next })
    }))
    window.addEventListener('keydown', (event) => steps.penPanel.run(() => {
      if (!thicknessKeysLive(event.shiftKey)) return
      const next = thicknessKeyStep(event, inForce.thickness)
      if (next === null) return
      saveSettings({ ...inForce, thickness: next })
      thicknessHold.press(event.code, thicknessKeyDirection(event))
    }))
    window.addEventListener('keyup', (event) => steps.penPanel.run(() => thicknessHold.release(event.code)))
    window.addEventListener('blur', () => steps.penPanel.run(thicknessHold.stop))
    // SudokuPad cancels the touch events on its panel buttons, which keeps the browser from sending the click after a tap, so a tap acts at `touchstart`. The click a
    // browser may still send after that tap must not act a second time.
    let tappedAt = -Infinity
    /** @type {[string, () => unknown][]} */
    const actions = [[LINE_MODE_BUTTON, () => steps.penPanel.run(() => applyLineMode(nextLineMode(currentLineMode())))], [SETTINGS_BUTTON, openSettings]]
    // SudokuPad stops `mousedown` on the buttons it knew at startup, so a press on them never reaches its board; the panel's own buttons come later and need the same stop.
    document.addEventListener('mousedown', (event) => {
      if (/** @type {Element} */ (event.target).closest(controlButtons)) event.stopPropagation()
    })
    window.addEventListener('touchstart', (event) => {
      const action = actions.find(([name]) => /** @type {Element} */ (event.target).closest(`.${name}`))
      if (!action) return
      event.stopPropagation()
      tappedAt = Date.now()
      action[1]()
    }, true)
    document.addEventListener('click', (event) => {
      const action = actions.find(([name]) => /** @type {Element} */ (event.target).closest(`.${name}`))
      if (action && Date.now() - tappedAt > TAP_CLICK_MS) action[1]()
    })
    installSliderGuards(`.${SLIDERS}`)
  }

  // 10. Settings dialog
  const DIALOG_ID = `${CLASS_PREFIX}editor`

  const MARK_PICTURES = {
    x: ['16', '<path d="M3 3 L13 13 M13 3 L3 13"/>'],
    directions: ['30', '<path d="M3 11 L8 5 L13 11 M17 5 L22 11 L27 5"/>'],
    circle: ['16', '<circle cx="8" cy="8" r="5.2"/>'],
    dot: ['16', '<circle cx="8" cy="8" r="3.2" fill="currentColor"/>']
  }
  const markPicture = (key) => {
    const [width, shapes] = MARK_PICTURES[key]
    return `<svg width="${width}" height="16" viewBox="0 0 ${width} 16" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`
  }

  const NOTE = `${CLASS_PREFIX}note`
  const SECTION_TITLE = `${CLASS_PREFIX}section-title`
  const DIVIDER = `<div class="${CLASS_PREFIX}divider"></div>`
  const GRID_LINE_COLOR = '#ddd'
  const MARKS_LINE_COLOR = '#eee'
  const COLUMN_GAP_PX = 24
  const SLIDER_PX = 96
  const MARK_CELL_PX = 28
  const MARK_COLUMNS = ['x', 'circle', 'directions', 'dot']
  const MARK_ROWS = [
    ['Edge', [['x', 'Edge X Mark'], ['circle', 'Edge Circle'], ['directions', 'Edge Directions'], null]],
    ['Corner', [['cornerX', 'Corner X Mark'], ['cornerCircle', 'Corner Circle'], null, null]],
    ['Cell', [['cellCross', 'Cell Cross'], ['cellCircle', 'Cell Circle'], null, ['cellDot', 'Cell Dot']]]
  ]
  const ONE_COLUMN_BELOW_PX = 600
  const SLIDER_COLUMNS = `${CLASS_PREFIX}columns`
  const CELL = `${CLASS_PREFIX}cell`

  const missingNote = (missing, fromPreset) => missing.length ? `<div class="${NOTE}">${missingColorsText(missing, fromPreset)}</div>` : ''

  const sectionTitle = (text) => `<div class="${SECTION_TITLE}">${text}</div>`

  const EDITOR = `#${DIALOG_ID}`

  // Scoped by the editor's id, so SudokuPad's other dialogs are left alone; `:has` reaches the dialog and its buttons from the editor, so they are styled from the first frame.
  const OPTIONS = `.dialog:has(${EDITOR}) .dialog-options`
  const hiddenRowCss = (name) => `${EDITOR}:not(:has(input[data-box="${SETTINGS[name].dialog.under}"]:checked)) [data-row="${name}"] { visibility: hidden; }`
  const DIALOG_CSS = [
    // Sized to its content and centred in the window; the paragraph around the editor loses SudokuPad's bottom margin so the vertical line meets the footer's line.
    `.dialog:has(${EDITOR}) { width: fit-content !important; max-width: 96vw !important; }`,
    `.dialog p:has(> ${EDITOR}) { margin-bottom: 0 !important; }`,
    `${OPTIONS} { margin-top: 0 !important; }`,
    ...SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under).map(hiddenRowCss),
    `${EDITOR} .${NOTE} { margin: 6px 0; max-width: 20em; }`,
    // In the first column the note wraps to the column set by the marks table; it never sets it.
    `${EDITOR} .${CELL} .${NOTE} { width: 0; min-width: 100%; max-width: none; }`,
    // The first column is as wide as the marks table; the pen colors fill it and never set it.
    `${EDITOR} .${CLASS_PREFIX}layout { display: grid; grid-template-columns: max-content 1fr; margin-top: 8px; }`,
    // Every cell has its own top line, so the vertical line starts at the line under the title.
    `${EDITOR} .${CELL} { min-width: 0; padding: 10px ${COLUMN_GAP_PX}px 10px 0; border-top: 1px solid ${GRID_LINE_COLOR}; }`,
    `${EDITOR} .${CELL}:nth-child(2n) { border-left: 1px solid ${GRID_LINE_COLOR}; padding: 10px 0 10px ${COLUMN_GAP_PX}px; }`,
    `${EDITOR} .${SECTION_TITLE} { font-weight: 600; margin: 0 0 4px; }`,
    // It starts at the vertical line: the column gap and the line's own width back.
    `${EDITOR} .${CLASS_PREFIX}divider { border-top: 1px solid ${GRID_LINE_COLOR}; margin: 10px 0 10px calc(-1 * (${COLUMN_GAP_PX}px + 1px)); }`,
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    // Every slider row has one label column, so the five sliders start at the same x.
    `${EDITOR} .${SLIDER_COLUMNS} { display: grid; grid-template-columns: 8em ${SLIDER_PX}px 2em; column-gap: 8px; align-items: center; }`,
    `${EDITOR} .${CLASS_PREFIX}under { margin-left: ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}range { width: 100%; min-width: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table { display: grid; grid-template-columns: max-content repeat(${MARK_COLUMNS.length}, ${MARK_CELL_PX}px); margin: 2px 0 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > * { display: flex; align-items: center; justify-content: center; height: ${MARK_CELL_PX}px; box-sizing: border-box; margin: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(${MARK_COLUMNS.length + 1}n+1) { justify-content: flex-start; padding-right: 10px; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :not(:nth-child(${MARK_COLUMNS.length + 1}n+1)) { border-left: 1px solid ${MARKS_LINE_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}marks-table > :nth-child(n+${MARK_COLUMNS.length + 2}) { border-top: 1px solid ${MARKS_LINE_COLOR}; }`,
    // The mark's box is its whole cell, so its click area is too.
    `${EDITOR} .${CLASS_PREFIX}mark { padding: 0; }`,
    `${EDITOR} .${CLASS_PREFIX}mark input { margin: 0; }`,
    // The line wraps to the column set by the marks table; it never sets it.
    `${EDITOR} .${CELL} small { width: 0; min-width: 100%; }`,
    `${EDITOR} .${CLASS_PREFIX}mark-head { color: ${FIELD_INDENT_COLOR}; }`,
    `${EDITOR} .${CLASS_PREFIX}mark-head svg { stroke-width: 2.6; overflow: visible; }`,
    `@media (max-width: ${ONE_COLUMN_BELOW_PX}px) {
${EDITOR} .${CLASS_PREFIX}layout { grid-template-columns: minmax(0, 1fr); }
${EDITOR} .${CELL}:nth-child(n) { border-left: none; padding: 10px 0; }
${EDITOR} .${CLASS_PREFIX}divider { margin-left: 0; }
}`,
    colorBlockCss(CLASS_PREFIX, EDITOR)
  ].join('\n')

  // Its values are drafts that take effect on Save, so the panel's sliders and these agree when the dialog opens.
  /** @typedef {ColorSet & Record<string, any> & { presets: readonly string[], paletteNote?: string }} EditorState The dialog's draft: the color set and the settings by name. */
  /** @param {EditorState} state */
  function renderEditor (state) {
    const colorBlock = renderColorBlock({
      prefix: CLASS_PREFIX,
      label: 'Pen color preset',
      options: presetChoices(state.preset, state.presets, PRESET_LABELS),
      swatches: PEN_COLOR_KEYS.map((n) => ({ key: String(n), value: state.colors[n], label: `Pen color ${n}` }))
    })
    const markBox = (key, name) =>
      `<label title="${name}" class="${CLASS_PREFIX}mark">` +
      `<input type="checkbox" data-box="marks.${key}" aria-label="${name}" title="${name}"${state.marks[key] ? ' checked' : ''}></label>`
    const sliderRow = (key) => {
      const { range, dialog: { label, under } } = SETTINGS[key]
      const value = state[key]
      return `<div data-row="${key}" class="${SLIDER_COLUMNS}">` +
        `<label for="${CLASS_PREFIX}setting-${key}" ${under ? ` class="${CLASS_PREFIX}under"` : ''}>${label}</label>` +
        `<input type="range" data-setting="${key}" min="${range.min}" max="${range.max}" step="${range.step}" value="${value}" id="${CLASS_PREFIX}setting-${key}" class="${CLASS_PREFIX}range">` +
        `<output data-readout="${key}">${value}</output></div>`
    }
    const rowsUnder = (path) => SETTING_NAMES.filter((name) => SETTINGS[name].dialog.under === path).map(sliderRow).join('')
    const labelled = (path, checked, text, { under = false, title = '' } = {}) =>
      `<label${under ? ` class="${CLASS_PREFIX}under"` : ''}${title ? ` title="${title}"` : ''}>` +
      `<input type="checkbox" class="${SWITCH_CLASS}" data-box="${path}"${checked ? ' checked' : ''}>${text}</label>`
    const settingRows = (name) => {
      const { range, dialog: { labels, box } } = SETTINGS[name]
      if (range) return sliderRow(name) + (box ? labelled(`${box}.${name}`, state[box][name], 'Slider in panel', { under: true, title: SETTINGS[box].dialog.title }) : '')
      if (labels) return Object.entries(labels).map(([flagName, text]) => labelled(`${name}.${flagName}`, state[name][flagName], text) + rowsUnder(`${name}.${flagName}`)).join('')
      return labelled(name, state[name], SETTINGS[name].dialog.label) + rowsUnder(name)
    }
    const section = (title) => sectionTitle(title) + SETTING_NAMES.filter((name) => SETTINGS[name].dialog.section === title).map(settingRows).join('')
    const markRow = ([label, boxes]) => `<div>${label}</div>` + boxes.map((b) => b === null ? '<div></div>' : markBox(...b)).join('')
    const columnHead = (picture) => `<div class="${CLASS_PREFIX}mark-head">${markPicture(picture)}</div>`
    const marksTable = `<div class="${CLASS_PREFIX}marks-table">` +
      '<div></div>' + MARK_COLUMNS.map(columnHead).join('') + MARK_ROWS.map(markRow).join('') +
      '</div>'
    const cell = (markup) => `<div class="${CELL}">${markup}</div>`
    return `<div class="${CLASS_PREFIX}layout">` +
      cell(sectionTitle('Pen colors') + colorBlock + paletteNoteHtml(state.paletteNote, PRESETS_LEFT_OUT, NOTE) + missingNote(state.missing, state.fromPreset)) +
      cell(section('Line settings') + DIVIDER + section('Line styles')) +
      cell(sectionTitle('Marks to cycle') + '<small>What clicks step through.</small>' + marksTable) +
      cell(section('Other')) + '</div>'
  }

  function openDialog () {
    /** @type {ColorSet} */
    let set = active
    // Save writes the colors only once a preset is picked or a picker edited, so opening and saving never stands in for the install save.
    let colorsChosen = false
    let draft = { ...inForce }
    let box = null
    const { pages, note: paletteNote } = dialogPalette()
    const presets = paletteOptions(pages.length)
    const draw = () => {
      redrawKeepingFocus(box, () => { box.innerHTML = renderEditor({ ...set, presets, paletteNote, ...draft }) })
      setOffNote(box.closest('.dialog'), guard.off)
    }
    // Computed now, from the palette in force: the saved colors are a snapshot. False when the colors step is off or goes off reading the palette.
    const pickPreset = (id) => {
      const picked = id === SUDOKUPAD_PRESET ? SUDOKUPAD_COLOR_SET : steps.colors.run(() => presetColorSet(id, palettePages(), readCellColor), () => null)
      if (picked) {
        set = picked
        colorsChosen = true
      }
      draw()
      return Boolean(picked)
    }
    const restoreDefaults = () => {
      // The sliders and boxes, the mark boxes too, are drafts like the colors: Cancel leaves what is in force.
      draft = settingDefaults()
      if (!pickPreset(presets[0])) pickPreset(SUDOKUPAD_PRESET)
    }
    box = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      detailsPage: 'pen-tool-extras.html',
      bodyId: DIALOG_ID,
      // The largest, two-column dialog: centred in the window instead of over the board.
      centerOverBoard: false,
      off: guard.off,
      changed: () => colorsChosen || changedSettings(draft, inForce).length > 0,
      snapshot: snapshotSave,
      feature: steps.settings,
      save: () => {
        if (colorsChosen) saveColors(set)
        saveSettings(draft)
      },
      copyPaste: {
        // A copy with the saved settings off says so in the dialog's status line, rather than copy the defaults as if they were saved.
        copied: () => steps.saved.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        apply: (values) => {
          const pasted = SETTING_NAMES.filter((name) => SETTINGS[name].key in values)
          const next = { ...inForce, ...Object.fromEntries(pasted.map((name) => [name, values[SETTINGS[name].key]])) }
          saveSettings(next)
          // The draft takes the paste only once every write is done, so a paste the snapshot put back leaves the draft as the dialog shows it.
          const pastedSet = COLORS_KEY in values ? readPenColors(values[COLORS_KEY]) : null
          if (pastedSet) saveColors(pastedSet)
          draft = withPasted(SETTING_ROWS, draft, values)
          if (pastedSet) {
            set = pastedSet
            colorsChosen = false
          }
          draw()
        }
      },
      restore: () => restoreDefaults()
    })
    if (!box) return
    draw()
    // `change` fires when a color picker closes (the swatch the user sees is already the new color), and when a mark box or a slider box is ticked.
    box.addEventListener('input', steps.settings.bind((event) => {
      const el = event.target.closest('input[type="range"]')
      if (!el) return
      const value = Number(el.value)
      if (!SETTINGS[el.dataset.setting]) throw new Error(`pen-tool-extras: the dialog has no slider named ${el.dataset.setting}`)
      draft[el.dataset.setting] = value
      box.querySelector(`output[data-readout="${el.dataset.setting}"]`).textContent = String(value)
    }))
    box.addEventListener('change', steps.settings.bind((event) => {
      const choice = event.target.closest('select[data-role="color-choice"]')
      if (choice) {
        pickPreset(choice.value)
        return
      }
      const ticked = event.target.closest('input[type="checkbox"]')
      if (ticked) {
        draft = draftWithBox(draft, ticked.dataset.box || '', ticked.checked)
        return
      }
      const el = event.target.closest('input[data-role="swatch"]')
      if (!el) return
      // A pen picked by hand leaves the missing-color note; the others stay on it.
      set = editedColorSet(set, el.dataset.key, el.value)
      colorsChosen = true
      draw()
    }))
  }

  // SudokuPad builds its controls after Start Puzzle and can rebuild them, and builds the line mode pulldown each time the pen tool is turned on, so the panel syncs on every change to the page.
  function watchControls () {
    new window.MutationObserver(syncPenPanel).observe(document.body, { childList: true, subtree: true })
    syncPenPanel()
  }

  // 11. SudokuPad's pen tool, which this script is useless without: turned on at each start
  const PEN_SETTING = 'toolpen'
  const SETTINGS_TIMEOUT_MS = 10000

  async function turnPenToolOn () {
    if (steps.penTool.off) return
    try {
      // `Framework.getApp` resolves before SudokuPad reads its saved settings, and until then the pen tool reads as off.
      await whenReady(() => Framework.settingsInitialized, { timeoutMs: SETTINGS_TIMEOUT_MS, what: 'SudokuPad\'s settings' })
    } catch (error) {
      steps.penTool.skip(error)
      return
    }
    steps.penTool.run(() => {
      if (!Framework.getSetting(PEN_SETTING)) Framework.setSetting(PEN_SETTING, true)
    })
  }

  // 12. Startup: the test exports, the Framework guard and Framework.getApp()
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { clickedMarks, cornerMarks, marksAtPoint, holdsMark, DOT_FILL_CSS, VERSION, READERS, copiedSettings, pastedSettings, SETTINGS, draftWithBox, slider, flag, flags, settingDefaults, readSettings, changedSettings, saveRow, saveChangedSettings, effectsOf, readPenColors, presetColorSet, startupPenColors, PRESET_LABELS, parseColor, darkenColor, buildThicknessCss, buildOpacityCss, buildOutlineCss, buildFeedbackCss, renderOutlineFilter, OUTLINE_FILTER_ID, OUTLINE_WIDTH, ARROW_SPACING, enabledPages, stepEnabledPage, pageAfterSave, MARK_VALUES, MARKS_LAYER_ID, PEN_PAGES, LINE_VALUES, directionCharOf, arrowLineWayOf, ARROW_LINE, lineSegment, splitLineActs, holdsLineOfType, lineReplaceActs, linePoints, lineIdentityOf, segmentNear, connectedLine, eraseActs, LINE_HIT_RADIUS, hitRadiusAt, HIT_FLOOR_PX, CORNER_RADIUS_MAX, LINE_HIT_RADIUS_MAX, arrowLine, penPageOf, penNumber, penCharOn, digitKeyPen, thicknessKeyStep, heldThicknessStep, HELD_REPEAT_MS, HELD_RAMP_MS, HELD_SLIDER_MAX_STEPS, normalizePen, normalizeLineMode, LINE_MODES, buildPagesCss, pageSwatch, PAGE_BUTTON_ANGLE, renderPageIcon, renderPanelSliders, renderLineModeButton, renderSettingsButton, nextLineMode, PANEL_CSS, renderEditor, DIALOG_CSS, lackingInternals, FEATURES, markGrowthScale, DASH, normalizeMarkSettings, stepType, addedMark, arrowLineOf, isEdgeActs, penValuesOf, planActs, lineSegmentsOf, whenReady, crossPoint, crossTo, cornerAt, cornerStorage, shapePath, EDGE_CYCLE, CORNER_RADIUS, CORNER_VALUES, SUDOKUPAD_PEN_COLORS, THICKNESS, OPACITY, FULL_WIDTH_VALUES, HOLD_TO_EDIT_MS, arrowHeads, TRAY_CLASS }
  }
  if (typeof document === 'undefined') return

  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages). A Framework without `getApp`
  // holds every install step off, which the probe reports.
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })

  const start = async () => {
    const app = Framework.app
    // Read before the panel is built, which the first sync does with the pen tool already on.
    Object.assign(inForce, readSettings(savedData))
    // Read before any step runs, so only the startup check can have turned the colors step off.
    const hasColorTool = !steps.colors.off
    trackButton()
    // SudokuPad's own clickCell, read once before either wrap, so both wraps call SudokuPad's and not each other's whatever their order.
    const sudokupadClick = typeof ToolPen !== 'undefined' && ToolPen.tool ? ToolPen.tool.clickCell : undefined
    steps.penErase.run(() => installPenErase(app, ToolPen.tool, sudokupadClick))
    steps.lineReplace.run(() => installLineReplace(ToolPen.tool))
    steps.arrowLines.run(() => installArrowLines(app, ToolPen.tool))
    steps.marks.run(() => installMarks(app, ToolPen.tool, sudokupadClick))
    steps.pages.run(() => installPenPages(ToolPen.tool))
    steps.dragHint.run(() => installHintLayer(ToolPen.tool))
    steps.dragColor.run(() => installDragColor(app, ToolPen.tool, sudokupadClick))
    steps.colors.run(installPenPickers)
    steps.penPanel.run(installPenPanel)
    watchControls()
    effectsOf(SETTING_NAMES).forEach((effect) => effect())
    applyStyle()
    addSettingsEntry(dialogs, steps.settings, { name: 'pentoolextras', content: SCRIPT_NAME, open: openDialog })
    turnPenToolOn()
    const colorsAtStart = startupPenColors(savedData.getData(COLORS_KEY), hasColorTool)
    if (colorsAtStart.load) return adoptColors(colorsAtStart.load)
    // The install save, once. Off (no Framework.setData) there is nothing to save with.
    if (steps.colorSave.off) return
    if (colorsAtStart.save) return saveColors(colorsAtStart.save)
    let tool
    try {
      tool = await waitForColorTool()
    } catch (error) {
      steps.colorSave.skip(error)
      return
    }
    // A save made in the dialog while waiting outranks it.
    if (readPenColors(savedData.getData(COLORS_KEY))) return
    // Tried even with the colors step off since startup (edit mode failing to install): only a failure to read page 1 itself leaves nothing saved, reported as the step's.
    let derived = null
    try {
      derived = presetColorSet(PAGE_PRESETS[0], tool.palette.pages, readCellColor)
    } catch (error) {
      steps.colors.skip(error)
    }
    if (derived) saveColors(derived)
  }
  guard.start(start, { roots: () => ({ ToolPen: typeof ToolPen !== 'undefined' ? ToolPen : undefined }) })
})()
