// ==UserScript==
// @name         SudokuPad Adjustable Grid Labels
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.8.54
// @author       ChinStrap
// @description  Row and column numbers on the top and left of the grid, or on all four sides. Pick which cell is row 1, column 1, so a puzzle with an outer ring reads right.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/adjustable-grid-labels.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/adjustable-grid-labels.user.js
// ==/UserScript==

(function boot () {
  'use strict'

  // GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
  const VERSION = '0.8.54'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'adjustable-grid-labels'
  const SCRIPT_NAME = 'Adjustable Grid Labels'
  const CLASS_PREFIX = 'adjustable-grid-labels-'
  const STYLE_ID = `${CLASS_PREFIX}style`
  // The label group and its two r1c1 attributes are read by the stream rig (caneff/twitch-rules-scroller#1563): fixed in
  // docs/adjustable-grid-labels.md, and changed only with a note there.
  const GROUP_ID = 'adjustable-grid-labels'
  const R1C1_ROW_ATTR = 'data-r1c1-row'
  const R1C1_COL_ATTR = 'data-r1c1-col'
  // SudokuPad's own Show Row/Col Labels group (docs/research/sudokupad-row-col-labels.md).
  const SUDOKUPAD_LABELS_ID = 'labels-rowcol'
  // The board SVG's layers that hold the solver's own marks, not the puzzle's drawing: a pen stroke or a digit never moves the labels.
  const SOLVER_LAYER_IDS = ['cell-highlights', 'cell-errors', 'cell-pen', 'cell-pencilmarks', 'cell-candidates', 'cell-values']
  const SVG_NS = 'http://www.w3.org/2000/svg'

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
  // <lib:button-switch>
  // Generated from lib/button-switch.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // The on/off switch at the top left of a bottom-row button, in the shape of SudokuPad's own settings toggle: filled with the knob right when on, outlined
  // with the knob left when off. Drawn inside the button's `<div class="icon">` in the button's own `color`, and an on switch's knob is a hole the button's
  // face shows through, so it follows a dark page by itself. `aria-hidden`: the button's own name says the state.
  /** @param {boolean} on */
  function buttonSwitchHtml (on) {
    const picture = on
      ? '<path fill="currentColor" fill-rule="evenodd" d="M5.5 0h9a5.5 5.5 0 0 1 0 11h-9a5.5 5.5 0 0 1 0-11ZM14.5 2a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"/>'
      : '<rect x=".75" y=".75" width="18.5" height="9.5" rx="4.75" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="5.5" r="3" fill="currentColor"/>'
    return `<span data-role="switch" data-on="${on}" aria-hidden="true" style="pointer-events:none;position:absolute;left:-4px;top:-5px;line-height:0">` +
      `<svg viewBox="0 0 20 11" style="display:block;width:20px;height:11px">${picture}</svg></span>`
  }

  // Redraws the switch a button already holds. A grayed button (its feature off, lib/off-button.js) is given `on` false, whatever is saved.
  /**
   * @param {Element} button
   * @param {boolean} on
   */
  function showButtonSwitch (button, on) {
    const drawn = button.querySelector('[data-role="switch"]')
    if (drawn) drawn.outerHTML = buttonSwitchHtml(on)
  }
  /* eslint-enable no-unused-vars */
  // </lib:button-switch>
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
  // <lib:arrow-menu>
  // Generated from lib/arrow-menu.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  /* global SUDOKUPAD_PURPLE, claimPress, dropUntilPressEnds, PRESS_END_EVENTS, trackPointer, PRIMARY_BUTTON, SECONDARY_BUTTON, MIN_TARGET_PX, wrapIndex */ // eslint-disable-line no-redeclare
  const ARROW_BOX_PX = 14

  // The corner arrow of a bottom-row button that opens a menu, drawn inside the button's `<div class="icon">`, in SudokuPad's purple.
  /**
   * @param {string} label
   * @param {string} title
   */
  function arrowBoxHtml (label, title) {
    return '<span data-role="menu" role="button" tabindex="0" aria-haspopup="menu" aria-label="' + label + '" title="' + title + '" ' +
      'style="pointer-events:auto;position:absolute;right:-4px;bottom:-4px;box-sizing:border-box;width:' + ARROW_BOX_PX + 'px;height:' + ARROW_BOX_PX + 'px;' +
      `border:1.5px solid ${SUDOKUPAD_PURPLE};border-radius:3px;background:#fff;color:${SUDOKUPAD_PURPLE};font:700 7px/11px sans-serif;text-align:center">&#9660;</span>`
  }

  // SudokuPad's `button:focus { outline: none }` hides the browser's ring,
  // so the arrow and the menu's items draw one; the arrow's has a white edge, to show on Dark Page's dark button.
  /**
   * @param {string} arrow
   * @param {string} menu
   */
  const arrowMenuCss = (arrow, menu) => [
    `${arrow}::after { content: ''; position: absolute; inset: -${(MIN_TARGET_PX - ARROW_BOX_PX) / 2}px; }`,
    `${arrow}:focus-visible, ${menu} [data-act]:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 1px; }`,
    `${arrow}:focus-visible { box-shadow: 0 0 0 5px #fff; }`
  ].join('\n')

  // A bottom-row button with a corner arrow (`arrowBoxHtml`) that opens a menu above it. The button proper does the script's own thing on a short press;
  // a hold or a right click on it, or a press on the arrow, opens the menu. The script gives the selectors and what to draw and do; the behaviors are not options.

  // The list rows both scripts' menus are drawn in; the foot is the last row, which opens a dialog, under the divider.
  const MENU_ROW_CSS = 'display:flex;align-items:center;gap:8px;height:26px;padding:0 8px 0 6px;border-radius:6px'
  const MENU_MUTED = '#8a8496'
  const MENU_ACTIVE_FILL = '#f1ebfb'
  const MENU_ACTIVE_INK = '#5b2a9a'
  const MENU_HOVER_FILL = '#f6f3f9'
  const MENU_DIVIDER_HTML = '<div style="height:1px;background:#ece8f2;margin:4px"></div>'
  const MENU_FOOT_CSS = 'padding:4px 6px;border-radius:6px;cursor:pointer;font-size:13px;color:#5d5868'
  const MENU_BOX_CSS = 'position:fixed;z-index:10000;width:max-content;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);overflow-y:auto;box-sizing:border-box;padding:6px;' +
    'border-radius:10px;background:#fff;color:#1d1b26;box-shadow:0 10px 30px rgba(30,20,60,.28),0 0 0 1px rgba(0,0,0,.08);font:14px/1.2 sans-serif;text-align:left;user-select:none'
  // A menu should open fast, so the hold is shorter than a hold to edit.
  const MENU_HOLD_MS = 500
  const MENU_HOLD_SLOP_PX = 10
  const MENU_EDGE_PX = 4
  const MENU_GAP_PX = 12
  const MENU_OVERHANG_PX = 8
  // What a user does inside the menu: a resize that comes in the task of one of these events is the menu's own refit, not the window's.
  const MENU_ACTION_EVENTS = ['click', 'input', 'change', 'keydown']
  // A field a press must reach unprevented (a slider's drag, a color picker). A checkbox is no field: its press is prevented with the rest of the menu's, so it takes no focus.
  const MENU_FIELD = 'input:not([type=checkbox])'
  const ARROW_STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
  const ACTIVATE_KEYS = ['Enter', ' ']

  // `feature` is the script's guard feature for the button (`bind` and `run`): a handler that throws turns it off. `button`, `arrow` and `menu` are selectors, `menu` an id selector (`#name`).
  // `press` is what a short press on the button proper does; `draw(element)` fills the menu and `act(item)` follows a click on one of its `[data-act]` items;
  // `beforeOpen` runs before each open. Each `[data-act]` item is focusable, a `<button>` or an element with `tabindex="0"`.
  /** @param {{ feature: Feature, button: string, arrow: string, menu: string, pressedClass: string, press: () => void, draw: (menu: HTMLElement) => void, act: (item: any) => void, beforeOpen?: () => void }} options */
  function arrowMenu ({ feature, button, arrow, menu: menuSelector, pressedClass, press, draw, act, beforeOpen = () => {} }) {
    let menu = null
    // The open menu claims the press that would only close it (lib/press-claim.js).
    let releaseClaim = null
    // A press is on an input in the menu: a refit under a drag moves the button and with it the menu, which would move the slider under the pointer.
    let held = false
    let ownAction = false

    const within = (event, selector) => event.target.closest && event.target.closest(selector)
    const onArrow = (event) => within(event, arrow)
    const onButtonProper = (event) => within(event, button) && !onArrow(event)

    const items = () => [...menu.querySelectorAll('[data-act]')]
    // Only the keyboard puts the focus on an item: a press on one is prevented.
    const focusedItem = () => (menu ? items().indexOf(document.activeElement) : -1)
    // A press on a field does take the focus, so `:focus-visible` tells whether the keyboard reached it.
    const focusedByKeyboard = () => focusedItem() >= 0 || Boolean(menu?.contains(document.activeElement) && document.activeElement.matches(':focus-visible'))

    // The menu leaves the open state and is handed back still on the page, for a script that fades it out. The button takes the focus back, not the arrow, which a script's redraw replaces.
    function release () {
      const leaving = menu
      const fromKeyboard = focusedByKeyboard()
      releaseClaim?.()
      releaseClaim = null
      menu = null
      held = false
      if (fromKeyboard) /** @type {HTMLElement | null} */ (document.querySelector(button))?.focus()
      return leaving
    }

    const close = () => release()?.remove()

    function place () {
      const element = document.querySelector(button)
      if (!menu || !element) return
      const rect = element.getBoundingClientRect()
      const left = Math.min(Math.max(rect.right - menu.offsetWidth + MENU_OVERHANG_PX, MENU_EDGE_PX), window.innerWidth - menu.offsetWidth - MENU_EDGE_PX)
      menu.style.left = `${Math.max(left, 0)}px`
      menu.style.top = `${Math.max(rect.top - menu.offsetHeight - MENU_GAP_PX, MENU_EDGE_PX)}px`
    }

    function open () {
      close()
      beforeOpen()
      if (!document.querySelector(button)) return
      menu = document.createElement('div')
      menu.id = menuSelector.slice(1)
      menu.setAttribute('role', 'menu')
      menu.style.cssText = MENU_BOX_CSS
      document.body.appendChild(menu)
      draw(menu)
      releaseClaim = claimPress()
      menu.addEventListener('pointerdown', feature.bind((event) => { held = Boolean(event.target.closest(MENU_FIELD)) }))
      // SudokuPad prevents the default of a press that reaches the page, which stops a slider's drag.
      for (const type of ['mousedown', 'pointerdown']) menu.addEventListener(type, feature.bind((event) => event.stopPropagation()))
      place()
    }

    // A menu opened from the keyboard takes the focus; one opened with a pointer leaves the keyboard with the puzzle.
    const focusFirst = () => { if (menu) items()[0]?.focus() }

    // The arrow keys move between the items. A native button's Enter and Space are the browser's click, but not their repeats: a key held since it opened the menu would click the first item.
    function onItemKey (event) {
      const item = within(event, '[data-act]')
      if (!item) return
      if (ARROW_STEP[event.key]) {
        event.preventDefault()
        const usable = items().filter((each) => !each.disabled)
        usable[wrapIndex(usable.indexOf(item), ARROW_STEP[event.key], usable.length)].focus()
      } else if (ACTIVATE_KEYS.includes(event.key) && (event.repeat || !item.matches('button'))) {
        event.preventDefault()
        if (!event.repeat) act(item)
      }
    }

    // SudokuPad reads `event.target.dataset.control` on a control press, which the arrow lacks, and on a touch cancels the touchstart so no click follows: the arrow
    // takes the touch itself. SudokuPad runs a button's handler on press, which would step the button under a right click or a hold, so a press on the button proper
    // never reaches it. A mouse press on the button or arrow must not focus the button, so the keyboard stays with the puzzle.
    function listen () {
      const toggle = (event) => {
        event.preventDefault()
        event.stopPropagation()
        if (menu) close()
        else open()
      }
      document.addEventListener('mousedown', feature.bind((event) => {
        if (onButtonProper(event)) event.stopPropagation()
        if (onArrow(event) || onButtonProper(event) || (within(event, menuSelector) && !within(event, MENU_FIELD))) event.preventDefault()
      }), true)
      document.addEventListener('click', feature.bind((event) => {
        if (onArrow(event)) return toggle(event)
        const item = within(event, `${menuSelector} [data-act]`)
        if (!item) return
        event.preventDefault()
        event.stopPropagation()
        act(item)
      }), true)
      document.addEventListener('touchstart', feature.bind((event) => {
        if (onArrow(event)) toggle(event)
        else if (onButtonProper(event)) { event.preventDefault(); event.stopPropagation() }
      }), { capture: true, passive: false })
      document.addEventListener('contextmenu', feature.bind((event) => {
        if (!within(event, button)) return
        event.preventDefault()
        if (menu) return
        // The Menu key and Shift+F10 come to the focused button as a contextmenu event with no right button.
        const fromKeyboard = event.button !== SECONDARY_BUTTON && document.querySelector(button).contains(document.activeElement)
        open()
        if (fromKeyboard) focusFirst()
      }), true)
      let hold = null
      const endHold = () => {
        clearTimeout(hold)
        hold = null
      }
      const setPressed = (on) => document.querySelector(button)?.classList.toggle(pressedClass, on)
      document.addEventListener('pointerdown', feature.bind((event) => {
        if (menu && !within(event, menuSelector) && !onArrow(event)) {
          event.preventDefault()
          event.stopImmediatePropagation()
          // A press outside the menu only closes it, so the click it ends with is dropped as well.
          if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(['click'], document)
          close()
          return
        }
        endHold()
        if (!onButtonProper(event) || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
        const { clientX, clientY } = event
        const moved = (e) => Math.hypot(e.clientX - clientX, e.clientY - clientY) > MENU_HOLD_SLOP_PX
        setPressed(true)
        hold = setTimeout(() => {
          hold = null
          feature.run(open)
        }, MENU_HOLD_MS)
        trackPointer(document, {
          move: (e) => { if (moved(e)) { endHold(); setPressed(false) } },
          end: (e) => {
            setPressed(false)
            feature.run(() => { if (hold !== null && e.type === 'pointerup') press() })
            endHold()
          }
        })
      }), true)
      // SudokuPad takes the arrow keys for the grid and prevents them, which would stop a slider's step: a key in the menu goes no further than the menu.
      window.addEventListener('keydown', feature.bind((event) => {
        if (ACTIVATE_KEYS.includes(event.key) && onArrow(event)) {
          if (event.repeat) return
          toggle(event)
          focusFirst()
          return
        }
        if (!menu) return
        if (event.key !== 'Escape') {
          if (!menu.contains(event.target)) return
          event.stopPropagation()
          onItemKey(event)
          return
        }
        event.preventDefault()
        event.stopImmediatePropagation()
        close()
      }), true)
      // A refit the menu's own action asks for (a row, a slider step) only places the menu again, once the press ends if one is held; the window's resize closes it.
      MENU_ACTION_EVENTS.forEach((type) => window.addEventListener(type, feature.bind((event) => {
        if (!menu?.contains(event.target)) return
        ownAction = true
        setTimeout(() => { ownAction = false }, 0)
      }), true))
      window.addEventListener('resize', feature.bind(() => {
        if (!menu) return
        if (!ownAction) close()
        else if (!held) place()
      }))
      PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, feature.bind(() => {
        if (!held) return
        held = false
        place()
      }), true))
      // The window loses focus to a color input's own picker, which is not leaving the menu.
      window.addEventListener('blur', feature.bind(() => {
        if (!menu) return
        const focused = /** @type {HTMLInputElement | null} */ (document.activeElement)
        if (focused?.type !== 'color' || !menu.contains(focused)) close()
      }))
    }

    return {
      listen,
      close,
      release,
      isOpen: () => menu !== null,
      // The redraw replaces the items, so a focused one hands the focus to its successor.
      redraw () {
        if (!menu) return
        const focused = focusedItem()
        draw(menu)
        if (focused >= 0) items()[focused]?.focus()
      }
    }
  }
  /* eslint-enable no-unused-vars */
  // </lib:arrow-menu>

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

  /** @typedef {{ rows: number, cols: number }} Grid */
  /** @typedef {{ row: number, col: number }} Cell */
  /** @typedef {{ x: number, y: number, width: number, height: number }} Rect */
  /** @typedef {Rect & { side: string }} Band */
  /** @typedef {{ rows: string[], cols: string[] }} Labels `sideLabels`' output. */
  /** @typedef {(text: string) => { left: number, right: number, ascent: number, descent: number }} InkOf */
  /** @typedef {{ top?: number, bottom?: number, left?: number, right?: number }} Reach */
  /** @typedef {{ row1: number, col1: number, row2: number, col2: number }} LabelledRange */

  /**
   * @param {number} index
   * @param {number} first
   */
  const labelOf = (index, first) => index - first + 1

  const isCell = (pair) => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isInteger)

  // SudokuPad's `getMinMaxRC()` gives `[[minRow, minCol], [maxRow, maxCol]]`, and its own labels put 1 on the min row and column.
  /** @param {any} range */
  function r1c1OfRange (range) {
    if (!Array.isArray(range) || range.length !== 2 || !range.every(isCell)) throw new Error(`SudokuPad's label range is not two cells: ${JSON.stringify(range)}`)
    const [[row, col]] = range
    return { row, col }
  }

  function letterName (number) {
    let rest = number
    let name = ''
    while (rest >= 0) {
      name = String.fromCharCode(65 + (rest % 26)) + name
      rest = Math.floor(rest / 26) - 1
    }
    return name
  }

  // One axis's labels over its whole length. With `letters`, a ring deeper than label 0 (a -1 or lower) makes every label before 1, 0 included, a letter; a lone 0 stays 0 (#1345).
  function axisLabels (count, first, letters) {
    const lowest = labelOf(0, first)
    return Array.from({ length: count }, (_, index) => {
      const label = labelOf(index, first)
      return letters && lowest < 0 && label < 1 ? letterName(label - lowest) : String(label)
    })
  }

  // A row or column with no label is '' (#1346). `range` is `{ row1, col1, row2, col2 }`, the labelled cells' corners, or none for every row and column. The letters are decided over the
  // whole grid, so a range that cuts off the -1 row still shows the 0 row as B.
  /**
   * @param {{ rows: number, cols: number }} grid
   * @param {any} r1c1
   * @param {{ letters?: any, range?: any }} [labelling]
   */
  function sideLabels ({ rows, cols }, r1c1, { letters = false, range = null } = {}) {
    const within = (labels, from, to) => labels.map((label, index) => (!range || (index >= from && index <= to) ? label : ''))
    return {
      rows: within(axisLabels(rows, r1c1.row, letters), range?.row1, range?.row2),
      cols: within(axisLabels(cols, r1c1.col, letters), range?.col1, range?.col2)
    }
  }

  const SIDES = ['top', 'bottom', 'left', 'right']

  // Each side's labels sit centred on a band `band` thick outside the grid, as Penpa's sit in its board's gutter: 30px against a 19px label
  // (penpa-edit docs/ui/desk.css), so a band is that many times the label's font size.
  const BAND_PER_FONT = 30 / 19

  const reachOf = (reach, side) => Math.max(0, reach[side] || 0)

  // Every label of `labels` (`sideLabels`' output) and its place in board units, a cell being `cellSize`, on each side of `bands` (`bandRects`' output, so only
  // the sides that are on). The bottom repeats the top and the right the left. `inkOf(text)` is the label's ink from the start of its baseline, as a canvas
  // measures it: `left` and `right` across, `ascent` and `descent` up and down, so each label is drawn from its start (`x`) on its baseline (`y`) with its ink
  // centred across its band and on its row or column.
  /**
   * @param {Labels} labels
   * @param {number} cellSize
   * @param {Band[]} bands
   * @param {InkOf} inkOf
   */
  function labelPlacements (labels, cellSize, bands, inkOf) {
    const centre = (index) => (index + 0.5) * cellSize
    const across = (text, middle) => { const ink = inkOf(text); return middle - (ink.right - ink.left) / 2 }
    const down = (text, middle) => { const ink = inkOf(text); return middle + (ink.ascent - ink.descent) / 2 }
    return bands.flatMap(({ side, x, y, width, height }) => {
      const flat = side === 'top' || side === 'bottom'
      return (flat ? labels.cols : labels.rows).flatMap((text, index) => (text === ''
        ? []
        : [{ side, text, x: across(text, flat ? centre(index) : x + width / 2), y: down(text, flat ? y + height / 2 : centre(index)) }]))
    })
  }

  // The band of each side that is on, as a rectangle in board units: `band` thick, from `reach` past the grid's edge outward. `reach` is how far each side stands
  // out from the grid (`pairedReach` reads it off the puzzle's drawing), so a band and its labels sit clear of the drawing; a reach of 0 or less, or no `reach`,
  // moves nothing.
  // A band runs on past the grid's end into the corner it shares with a neighbouring side that is on, out to that side's outer edge, so the two join as one piece;
  // a corner beside a side that is off is left alone.
  /**
   * @param {Grid} grid
   * @param {number} cellSize
   * @param {Record<string, boolean>} sides
   * @param {number} band
   * @param {Reach} [reach]
   */
  function bandRects ({ rows, cols }, cellSize, sides, band, reach = {}) {
    const [width, height] = [cols * cellSize, rows * cellSize]
    const from = (side) => reachOf(reach, side)
    // `0 - n` below and in `frameHole`, not `-n`: a reach of 0 must read as 0 and not -0.
    const into = (side) => (sides[side] ? from(side) + band : 0)
    const [left, right, top, bottom] = [into('left'), into('right'), into('top'), into('bottom')]
    const rects = {
      top: { x: 0 - left, y: -from('top') - band, width: left + width + right, height: band },
      bottom: { x: 0 - left, y: height + from('bottom'), width: left + width + right, height: band },
      left: { x: -from('left') - band, y: 0 - top, width: band, height: top + height + bottom },
      right: { x: width + from('right'), y: 0 - top, width: band, height: top + height + bottom }
    }
    return SIDES.filter((side) => sides[side]).map((side) => ({ side, ...rects[side] }))
  }

  // SudokuPad's last fit of the board may predate the labels in their moved-out place, and its box then clips them. `before` is the label group's extent at the
  // last change (none at the first draw), `extent` its extent now and `view` the board's viewBox, each `{ x, y, width, height }`. A change is fitted when the
  // labels reach past the view, or when they now take less room than before and the box holds more than they need. A redraw of the same labels measures them a
  // fraction of a unit differently (a text box is not exact), which is not a change.
  /**
   * @param {Rect | null | undefined} before
   * @param {Rect} extent
   * @param {Rect} view
   */
  function fitDecision (before, extent, view) {
    if (before && Object.keys(extent).every((key) => Math.abs(extent[key] - before[key]) < 1)) return { changed: false, refit: false }
    const pastEdge = (inner, outer) => inner.x < outer.x || inner.y < outer.y || inner.x + inner.width > outer.x + outer.width || inner.y + inner.height > outer.y + outer.height
    const shrunk = Boolean(before) && (extent.x > before.x || extent.y > before.y || extent.x + extent.width < before.x + before.width || extent.y + extent.height < before.y + before.height)
    return { changed: true, refit: extent.width > 0 && (pastEdge(extent, view) || shrunk) }
  }

  // With a side off, the bands run the board's whole box on their length, so no white is left past the grid's end. SudokuPad fits the box to what the SVG draws,
  // in steps (docs/research/adjustable-grid-labels/box-and-bands.md), so a rect to the box's edge would be fitted out again each time. A line's stroke is not
  // in what it fits to, nor is what the SVG itself clips: each such band also has a line across its thickness at its far end, stroked wider than the
  // board, painted by a gradient that is clear up to a unit before the end (inside the band's own rect) and the band's color from the end on, so the box clips the rest. The corner where two bands join is left as it is.
  // `paint` is the gradient's vector. All four sides on need none.
  const RUN_SLACK = 64
  /** @param {Band[]} bands */
  function bandRuns (bands) {
    if (bands.length === SIDES.length) return []
    const width = 2 * (Math.max(...bands.map((rect) => Math.max(rect.width, rect.height))) + RUN_SLACK)
    return bands.map(({ side, x, y, width: w, height: h }) => (
      side === 'top' || side === 'bottom'
        ? { side, x1: x + w, y1: y, x2: x + w, y2: y + h, width, paint: { x1: x + w - 1, y1: 0, x2: x + w, y2: 0 } }
        : { side, x1: x, y1: y + h, x2: x + w, y2: y + h, width, paint: { x1: 0, y1: y + h - 1, x2: 0, y2: y + h } }
    ))
  }

  // Dark Page's frame is the board's box in Dark Page's page color, with a rect of the box's own light color where the board stays light: the grid out to
  // `reach`, on every side whether or not it is on. SudokuPad fits the board to everything the SVG draws, so the frame is the box's background and not a shape
  // reaching past the board; the rect is the hole in it, in board units.
  const BOARD_SELECTOR = '#svgrenderer'
  const FRAME_ID = `${GROUP_ID}-frame`
  /**
   * @param {Grid} grid
   * @param {number} cellSize
   * @param {Reach} [reach]
   */
  function frameHole ({ rows, cols }, cellSize, reach = {}) {
    const from = (side) => reachOf(reach, side)
    return { x: 0 - from('left'), y: 0 - from('top'), width: from('left') + cols * cellSize + from('right'), height: from('top') + rows * cellSize + from('bottom') }
  }

  // Whether row or column `index` has a label in `labels` (`sideLabels`' output): one cut off by the labelled range is '', and one not drawn yet is missing.
  const hasLabel = (labels, side, index) => Boolean(labels[side][index])

  /**
   * @param {Cell[]} cells
   * @param {number} cellSize
   * @param {Band[]} bands
   * @param {Labels} labels
   */
  function selectionBands (cells, cellSize, bands, labels) {
    const labelled = (side) => (index) => hasLabel(labels, side, index)
    const rows = [...new Set(cells.map((cell) => cell.row))].filter(labelled('rows'))
    const cols = [...new Set(cells.map((cell) => cell.col))].filter(labelled('cols'))
    return bands.flatMap(({ side, x, y, width, height }) => side === 'top' || side === 'bottom'
      ? cols.map((col) => ({ side, x: col * cellSize, y, width: cellSize, height }))
      : rows.map((row) => ({ side, x, y: row * cellSize, width, height: cellSize })))
  }

  // The name of `cells` ({ row, col } as SudokuPad has them) by the labels as drawn (`sideLabels`' output, #1335), in the form the corner shows. A label that is not one character (10, 0, -1)
  // puts commas between a run's labels, so `r1c9,10` is not read as column 910. A cell with no label (outside the labelled range, #1346) is left out of the name.
  /**
   * @param {Cell[]} cells
   * @param {Labels} labels
   */
  function cellsName (cells, labels) {
    const named = cells.filter((cell) => hasLabel(labels, 'rows', cell.row) && hasLabel(labels, 'cols', cell.col))
    const along = (key, side) => [...new Set(named.map((cell) => cell[key]))].sort((a, b) => a - b).map((index) => labels[side][index])
    const [rows, cols] = [along('row', 'rows'), along('col', 'cols')]
    const join = (names) => names.join(names.every((label) => label.length === 1) ? '' : ',')
    if (named.length === 0) return ''
    if (rows.length === 1 || cols.length === 1) return `r${join(rows)}c${join(cols)}`
    return `${named.length} cells`
  }

  // The square where the top and left bands meet (#1335): the left band's width by the top band's height, where they cross, so with the puzzle drawing past the
  // grid it is the bands' own corner and not the drawing's area. Null when either side is off. `bands` is `bandRects`' output.
  /** @param {Band[]} bands */
  function cornerBox (bands) {
    const top = bands.find((band) => band.side === 'top')
    const left = bands.find((band) => band.side === 'left')
    return top && left ? { x: left.x, y: top.y, width: left.width, height: top.height } : null
  }

  const CORNER_NAME_PER_LABEL = 0.62
  const CORNER_NAME_FILL = 0.9
  /**
   * @param {string} text
   * @param {Rect} box
   * @param {number} fontSize
   * @param {InkOf} inkOf
   */
  function cornerName (text, box, fontSize, inkOf) {
    if (text === '') return null
    const ink = inkOf(text)
    const [wide, high] = [ink.left + ink.right, ink.ascent + ink.descent]
    const fit = Math.min(...[[wide, box.width], [high, box.height]].filter(([need]) => need > 0).map(([need, room]) => fontSize * CORNER_NAME_FILL * room / need))
    const size = Math.min(fontSize * CORNER_NAME_PER_LABEL, fit)
    const scale = size / fontSize
    return {
      text,
      size,
      x: box.x + box.width / 2 - (ink.right - ink.left) * scale / 2,
      y: box.y + box.height / 2 + (ink.ascent - ink.descent) * scale / 2
    }
  }

  /** @param {Cell} cell */
  const cellMiddle = ({ row, col }) => ({ r: row + 0.5, c: col + 0.5 })
  // Where a pen click that marked `cell` with `value` was put, on a grid `cols` wide: an edge mark's edge or a corner mark's corner, SudokuPad's own or Pen Tool
  // Extras' (lib/pen-marks.js). Null for any other mark, whose cell is the one pressed.
  /**
   * @param {Cell} cell
   * @param {string} value
   * @param {number} cols
   */
  function penSpot ({ row, col }, value, cols) {
    const point = penMarkPoint(value, row, col, cols)
    return point && { r: point[0], c: point[1] }
  }

  // The cells of a `rows` by `cols` grid that touch a spot in cell units: a cell's middle is that cell, an edge the cells either side of it, a corner the
  // cells around it, and a spot on the grid's border only the cells inside it.
  /**
   * @param {{ r: number, c: number }} spot
   * @param {Grid} grid
   */
  function cellsTouching ({ r, c }, { rows, cols }) {
    const touching = (at, count) => {
      const whole = Math.round(at)
      return (Math.abs(at - whole) < 1e-6 ? [whole - 1, whole] : [Math.floor(at)]).filter((index) => index >= 0 && index < count)
    }
    return touching(r, rows).flatMap((row) => touching(c, cols).map((col) => ({ row, col })))
  }

  // Opposite sides take the larger of their two reaches, so a drawing past three sides does not look lopsided (Chris, 2026-12-03).
  /**
   * @param {Rect[]} boxes
   * @param {Grid} grid
   * @param {number} cellSize
   */
  function pairedReach (boxes, { rows, cols }, cellSize) {
    const drawn = boxes.filter((box) => box.width > 0 || box.height > 0)
    if (drawn.length === 0) return { top: 0, bottom: 0, left: 0, right: 0 }
    const past = (at, size, length) => Math.max(-Math.min(...drawn.map((box) => box[at])), Math.max(...drawn.map((box) => box[at] + box[size])) - length)
    const upDown = past('y', 'height', rows * cellSize)
    const across = past('x', 'width', cols * cellSize)
    return { top: upDown, bottom: upDown, left: across, right: across }
  }

  // Each setting is global and kept in the store's envelope under its own key, which is also its name in Copy settings.
  const KEY_PREFIX = 'AdjustableGridLabels_'
  // The pick and the labelled range, each per puzzle. A pick is the picked cell's own row and column in the grid, not a shift from SudokuPad's rule, so it stays right whatever the rule says; a range is
  // its two corner cells' rows and columns. A puzzle with none has no saved row. Each index keeps the newest 50 puzzles' rows (lib/puzzle-index.js).
  const PICK_PREFIX = `${KEY_PREFIX}pick_`
  const PICK_INDEX_KEY = `${KEY_PREFIX}pickIndex`
  const RANGE_PREFIX = `${KEY_PREFIX}range_`
  const RANGE_INDEX_KEY = `${KEY_PREFIX}rangeIndex`
  const isGridIndex = (n) => Number.isInteger(n) && n >= 0
  /** @param {any} data */
  const savedPick = (data) => (isPlainObject(data) && Object.keys(data).length === 2 && isGridIndex(data.row) && isGridIndex(data.col) ? { row: data.row, col: data.col } : undefined)
  const RANGE_KEYS = ['row1', 'col1', 'row2', 'col2']
  /** @param {any} data */
  const savedLabelledRange = (data) => (isPlainObject(data) && Object.keys(data).length === 4 && RANGE_KEYS.every((key) => isGridIndex(data[key])) && data.row1 <= data.row2 && data.col1 <= data.col2
    ? Object.fromEntries(RANGE_KEYS.map((key) => [key, data[key]]))
    : undefined)
  const PICK_KIND = { prefix: PICK_PREFIX, indexKey: PICK_INDEX_KEY, read: savedPick }
  const LABELLED_KIND = { prefix: RANGE_PREFIX, indexKey: RANGE_INDEX_KEY, read: savedLabelledRange }
  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  const loadPick = (store, puzzle) => loadIndexed(store, PICK_KIND, puzzle)
  /**
   * @param {Store} store
   * @param {string} puzzle
   * @param {Cell} pick
   */
  const savePick = (store, puzzle, pick) => saveIndexed(store, PICK_KIND, puzzle, pick)
  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  const forgetPick = (store, puzzle) => forgetIndexed(store, PICK_KIND, puzzle)
  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  const loadLabelledRange = (store, puzzle) => loadIndexed(store, LABELLED_KIND, puzzle)
  /**
   * @param {Store} store
   * @param {string} puzzle
   * @param {LabelledRange} range
   */
  const saveLabelledRange = (store, puzzle, range) => saveIndexed(store, LABELLED_KIND, puzzle, range)
  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  const forgetLabelledRange = (store, puzzle) => forgetIndexed(store, LABELLED_KIND, puzzle)

  /**
   * @param {any} range
   * @param {Cell | null | undefined} pick
   * @param {Grid} grid
   */
  const r1c1For = (range, pick, { rows, cols }) => (pick && pick.row < rows && pick.col < cols ? { row: pick.row, col: pick.col } : r1c1OfRange(range))

  /**
   * @param {LabelledRange | null | undefined} range
   * @param {Grid} grid
   */
  const labelledRangeIn = (range, { rows, cols }) => (range && range.row2 < rows && range.col2 < cols ? range : null)

  /**
   * @param {Cell} one
   * @param {Cell} other
   * @returns {LabelledRange}
   */
  const rangeOfCells = (one, other) => ({ row1: Math.min(one.row, other.row), col1: Math.min(one.col, other.col), row2: Math.max(one.row, other.row), col2: Math.max(one.col, other.col) })

  // What the menu's numbering rows say. r1c1 is named by its place in the whole grid, since the numbers on the board count from it; the labelled cells
  // are named by those numbers. Each is changed when it differs from what an unpicked puzzle has.
  /**
   * @param {Grid} grid
   * @param {any} minMax
   * @param {{ picked?: Cell | null, range?: LabelledRange | null, letters?: boolean }} [saved]
   */
  function numberingOf (grid, minMax, { picked, range, letters = false } = {}) {
    const rule = r1c1OfRange(minMax)
    const cell = r1c1For(minMax, picked, grid)
    const inGrid = labelledRangeIn(range, grid)
    const rangeChanged = Boolean(inGrid) && !(inGrid.row1 === 0 && inGrid.col1 === 0 && inGrid.row2 === grid.rows - 1 && inGrid.col2 === grid.cols - 1)
    const { rows, cols } = sideLabels(grid, cell, { letters })
    return {
      r1c1: cell.row === 0 && cell.col === 0 ? 'top left' : `r${cell.row + 1}c${cell.col + 1}`,
      r1c1Changed: cell.row !== rule.row || cell.col !== rule.col,
      range: rangeChanged ? `r${rows[inGrid.row1]}c${cols[inGrid.col1]} – r${rows[inGrid.row2]}c${cols[inGrid.col2]}` : 'all',
      rangeChanged
    }
  }

  /**
   * @param {{ x: number, y: number }} point
   * @param {Grid} grid
   * @param {number} cellSize
   */
  function cellAtPoint ({ x, y }, { rows, cols }, cellSize) {
    const row = Math.floor(y / cellSize)
    const col = Math.floor(x / cellSize)
    return row >= 0 && row < rows && col >= 0 && col < cols ? { row, col } : null
  }

  // The font size is a percent of Penpa's coordinate size: 19px on its default 38px cell (penpa-edit docs/ui/desk.css, `.ui-grid-coordinate`), half a cell,
  // which is 32 units on SudokuPad's cell of 64 and so `2rem`, the board SVG's user unit being its CSS pixel.
  const PENPA_LABEL_REM = 2
  const SIZE_RANGE = { min: 20, max: 120, step: 5 }
  const DEFAULT_SIZE = 60
  // The slider once ran 50 to 200 by 10, so only a multiple of 10 up to 200 was ever saved above the new maximum; such a size loads as the maximum.
  // Any other value above it is no size this script saved, and is set aside as unreadable like every other bad value (ADR 0008).
  const OLD_MAX_SIZE = 200
  const savedOldSize = (data) => Number.isInteger(data) && data > SIZE_RANGE.max && data <= OLD_MAX_SIZE && data % 10 === 0
  const savedInRange = (data) => Number.isInteger(data) && data >= SIZE_RANGE.min && data <= SIZE_RANGE.max && (data - SIZE_RANGE.min) % SIZE_RANGE.step === 0
  const savedSize = (data) => (savedOldSize(data) ? SIZE_RANGE.max : savedInRange(data) ? data : undefined)
  // The empty string is a color not chosen, which follows the page that Dark Page changes: for the numbers the page's text color, for the highlight its band's tint,
  // which is the highlight's default and so saved as no key.
  const savedColor = (data) => (data === '' ? '' : savedHex(data))
  // The numbers' default (#1519) is a third thing a color can be, gray on a light page and white on Dark Page's frame; the empty string is the page's text color,
  // the default before it, which an install from then keeps.
  const QUIET_COLOR = 'quiet'
  const QUIET_GRAY = '#8a8a8a'
  /** @param {unknown} data */
  const savedLabelColor = (data) => (data === QUIET_COLOR ? QUIET_COLOR : savedColor(data))
  // The hex a color setting names, or undefined for one that names none: the default, or the page's text color.
  const chosenHex = (color) => savedHex(color)
  const ENVELOPE = { load: loadEnveloped, save: saveEnveloped }
  const SIDE_CHOICES = [2, 4]
  const savedSides = (data) => (SIDE_CHOICES.includes(data) ? data : undefined)
  /** @param {number} count */
  const sidesOn = (count) => ({ top: true, left: true, bottom: count === 4, right: count === 4 })
  const SIDES_KEY = `${KEY_PREFIX}sides`
  const FRAME_CHOICES = ['dark', 'light']
  const savedFrame = (data) => (FRAME_CHOICES.includes(data) ? data : undefined)
  // A light band's default is the page's own white, so there is no band to see (#1519).
  const BAND_BLENDED = '#ffffff'
  const SETTING_ROWS = [
    { name: 'show', key: `${KEY_PREFIX}show`, read: savedBoolean, fallback: true },
    { name: 'sides', key: SIDES_KEY, read: savedSides, fallback: 2 },
    { name: 'size', key: `${KEY_PREFIX}fontSize`, read: savedSize, fallback: DEFAULT_SIZE },
    { name: 'color', key: `${KEY_PREFIX}color`, read: savedLabelColor, fallback: QUIET_COLOR },
    { name: 'bold', key: `${KEY_PREFIX}bold`, read: savedBoolean, fallback: false },
    // The selection highlight's key is the one Highlight on hover saved under, so a solver's saved choice carries over.
    { name: 'highlight', key: `${KEY_PREFIX}highlight`, read: savedBoolean, fallback: true },
    { name: 'nameSelected', key: `${KEY_PREFIX}nameSelected`, read: savedBoolean, fallback: false },
    { name: 'letters', key: `${KEY_PREFIX}letters`, read: savedBoolean, fallback: false },
    { name: 'frame', key: `${KEY_PREFIX}frame`, read: savedFrame, fallback: 'dark' },
    { name: 'band', key: `${KEY_PREFIX}bandColor`, read: savedHex, fallback: BAND_BLENDED },
    { name: 'highlightColor', key: `${KEY_PREFIX}highlightColor`, read: savedColor, fallback: '' }
  ].map((row) => ({ ...row, envelope: ENVELOPE }))
  const OPTION_NAMES = { bold: 'Bold', highlight: 'Highlight selected rows and columns', nameSelected: 'Name selected cells in the top-left corner', letters: 'Letters for the labels before 1' }
  const DEFAULT_SETTINGS = tableDefaults(SETTING_ROWS)
  /** @param {Store} store */
  const readSettings = (store) => readTable(SETTING_ROWS, store)
  /**
   * @param {Store} store
   * @param {Record<string, unknown>} settings
   */
  const saveSettings = (store, settings) => saveTable(store, SETTING_ROWS, settings)
  const READERS = pasteReaders(SETTING_ROWS)

  // Before the choice, each side had a key of its own. A copy that holds any of them is read once: all four on (a side missing is on), or none, is 4 sides, and
  // anything else is 2. The old keys go, and a choice already there stands.
  const OLD_SIDE_KEYS = SIDES.map((side) => KEY_PREFIX + side)
  const sidesFromOld = (isOn) => (SIDES.every(isOn) ? 4 : 2)
  /** @param {Store} store */
  function migrateSides (store) {
    if (!OLD_SIDE_KEYS.some((key) => store.getData(key) != null)) return
    if (store.getData(SIDES_KEY) == null) {
      const on = Object.fromEntries(SIDES.map((side) => [side, loadEnveloped(store, { key: KEY_PREFIX + side, read: savedBoolean }).value ?? true]))
      saveRow(store, SETTING_ROWS.find((row) => row.key === SIDES_KEY), sidesFromOld((side) => on[side]))
    }
    OLD_SIDE_KEYS.forEach((key) => store.removeData(key))
  }

  // A new install's look is quiet (#1519), and an install from before it keeps the one it had: on the first run of that version, a browser that holds any
  // earlier key of the script has the earlier defaults (Penpa's look, on all four sides) written for each of them it never saved. The mark says the run is done.
  const LOOK_KEY = `${KEY_PREFIX}quietDefaults`
  const EARLIER_LOOK = { sides: 4, size: 100, color: '', bold: true, band: '#e4e1d8' }
  const EARLIER_KEYS = [...tableKeys(SETTING_ROWS).flatMap((key) => [key, `${key}_unreadable`]), ...OLD_SIDE_KEYS, PICK_INDEX_KEY, RANGE_INDEX_KEY]
  // A row with no saved value, or one that cannot be read, which the earlier version showed as its own default: its copy is set aside first (ADR 0008), and a
  // value whose copy the browser refused stays where it is.
  /**
   * @param {Store} store
   * @param {SettingsRow} row
   */
  function neverChosen (store, row) {
    const { value, unreadable, slot } = loadEnveloped(store, row)
    return value === undefined && (unreadable === undefined || slot !== undefined)
  }
  /** @param {Store} store */
  function upgradeSaved (store) {
    const holds = (key) => store.getData(key) != null
    // Asked before `migrateSides`, which removes the old side keys; once the mark is there, nothing is an earlier install.
    const earlier = !holds(LOOK_KEY) && EARLIER_KEYS.some(holds)
    // `migrateSides` saves the old side keys' choice itself, as no key when it is the default.
    const hadOldSides = OLD_SIDE_KEYS.some(holds)
    migrateSides(store)
    if (earlier) {
      const rows = SETTING_ROWS.filter((row) => row.name in EARLIER_LOOK && !(hadOldSides && row.name === 'sides'))
      rows.filter((row) => neverChosen(store, row)).forEach((row) => saveRow(store, row, EARLIER_LOOK[row.name]))
      // A write or a copy the browser refused leaves a row with nothing to read, and the mark off, so the next load tries it again.
      if (!rows.every((row) => loadEnveloped(store, row).value !== undefined)) return
    }
    saveEnveloped(store, LOOK_KEY, true)
  }

  // The same rule for pasted text, whose old keys hold plain values.
  /** @param {Record<string, any>} data */
  function upgradedSides (data) {
    if (!OLD_SIDE_KEYS.some((key) => key in data)) return data
    const rest = Object.fromEntries(Object.entries(data).filter(([key]) => !OLD_SIDE_KEYS.includes(key)))
    if (SIDES_KEY in rest) return rest
    // A value that is neither true nor false is handed on as the choice, which the reader refuses, so the paste skips and counts it.
    const malformed = OLD_SIDE_KEYS.find((key) => key in data && typeof data[key] !== 'boolean')
    return { ...rest, [SIDES_KEY]: malformed ? data[malformed] ?? null : sidesFromOld((side) => data[KEY_PREFIX + side] !== false) }
  }
  /** @param {Store} store */
  const copiedSettings = (store) => JSON.stringify(copiedTable(SETTING_ROWS, store))

  // SVG text fills black unless told, so `currentColor` makes the labels the board's text color, which is what SudokuPad's labels
  // compute to, when that is the color chosen. One rule hides SudokuPad's labels while these show; its setting is never changed.
  // Penpa's gutter behind its coordinates (penpa-edit docs/ui/desk.css, `.ui-coordinates-on` and `.ui-dark`): `#e4e1d8` on a normal page, and on its dark desk numbers `#f3f4f6`
  // (the desk itself is Dark Page's page color here, see `buildCss`). A chosen color sets the numbers on either.
  const RUN_CLASS = `${CLASS_PREFIX}run`
  // Dark Page's name for its page color on the body (dark-page.user.js; test/cross-script-names.test.js checks it against Dark Page's CSS).
  const DARK_PAGE_COLOR_VAR = '--dark-page-color'
  // On the dark frame (Dark Page on, frame setting Dark) the band and the frame take Dark Page's page color, so the dark area runs into the page whatever dark color the solver chose.
  const PAGE_COLOR = `var(${DARK_PAGE_COLOR_VAR})`
  const NUMBERS_ON_DARK = '#f3f4f6'
  /**
   * @param {Record<string, any>} settings
   * @param {boolean} darkPageOn
   */
  const darkFrame = ({ frame }, darkPageOn) => darkPageOn && frame === 'dark'
  // Dark Page's body text is light, so a Light frame under it needs a dark color of its own, Dark Page's own.
  const NUMBERS_ON_LIGHT_FRAME = '#222222'
  /**
   * @param {Record<string, any>} settings
   * @param {boolean} darkPageOn
   */
  const fixedNumbers = (settings, darkPageOn) => (darkFrame(settings, darkPageOn) ? NUMBERS_ON_DARK : settings.color === QUIET_COLOR ? QUIET_GRAY : darkPageOn ? NUMBERS_ON_LIGHT_FRAME : null)
  // The highlight's tint on a light band and on the dark frame.
  const SELECTION_TINT = { ink: [17, 24, 39], alpha: 0.08 }
  const SELECTION_TINT_DARK_PAGE = { ink: [255, 255, 255], alpha: 0.15 }
  const tintFill = ({ ink, alpha }) => `rgba(${ink.join(', ')}, ${alpha})`
  const SELECTION_FILL = tintFill(SELECTION_TINT)
  const SELECTION_FILL_DARK_PAGE = tintFill(SELECTION_TINT_DARK_PAGE)
  /**
   * @param {Record<string, any>} settings
   * @param {boolean} darkPageOn
   */
  const highlightFill = (settings, darkPageOn) => settings.highlightColor || (darkFrame(settings, darkPageOn) ? SELECTION_FILL_DARK_PAGE : SELECTION_FILL)
  // The highlight as it looks on the band, one opaque color, which the dialog's swatch shows: a chosen color, else the tint over the band's color, or over
  // `pageColor`, Dark Page's, on the dark frame.
  /**
   * @param {Record<string, any>} settings
   * @param {boolean} darkPageOn
   * @param {string} [pageColor]
   */
  function shownHighlight (settings, darkPageOn, pageColor = '') {
    if (settings.highlightColor) return settings.highlightColor
    const onDarkFrame = darkFrame(settings, darkPageOn)
    const under = parseColor(onDarkFrame ? pageColor : settings.band)
    const { ink, alpha } = onDarkFrame ? SELECTION_TINT_DARK_PAGE : SELECTION_TINT
    return toHex(under.map((channel, i) => channel + (ink[i] - channel) * alpha))
  }
  // The numbers take no stroke, whatever SudokuPad's own rule gives board text: its Outlines on digits setting strokes every `#svgrenderer text` white (`--text-stroke-width: 2px`), docs/research/sudokupad-text-stroke.md.
  /**
   * @param {Record<string, any>} settings
   * @param {boolean} [darkPageOn]
   */
  const buildCss = (settings, darkPageOn = false) => {
    const { size, color, bold, band } = settings
    const onDarkFrame = darkFrame(settings, darkPageOn)
    return [
      `#${GROUP_ID} text { font-size: ${rem(PENPA_LABEL_REM * size / 100)}rem; font-weight: ${bold ? 'bold' : 'normal'}; font-variant-numeric: tabular-nums; fill: ${chosenHex(color) || fixedNumbers(settings, darkPageOn) || 'currentColor'}; stroke: none !important; stroke-width: 0 !important; paint-order: normal !important; }`,
      `#${GROUP_ID} rect { fill: ${onDarkFrame ? PAGE_COLOR : band}; }`,
      `#${GROUP_ID} stop { stop-color: ${onDarkFrame ? PAGE_COLOR : band}; }`,
      // The box's own rule in Dark Page's CSS is `body:has(#svgrenderer) #svgrenderer`; this one is more specific, whichever script's style comes last.
      // The box sits at a fraction of a pixel (SudokuPad scales its board), and the hole's light fill showed through the box's last, partly covered pixel column and row, the right and the bottom: a page-colored shadow round the box covers it.
      ...(onDarkFrame ? [`#${FRAME_ID} { fill: var(--body-bg); pointer-events: none; }`, `html body:has(#${GROUP_ID}) ${BOARD_SELECTOR} { background-color: ${PAGE_COLOR} !important; box-shadow: 0 0 0 2px ${PAGE_COLOR}; }`] : []),
      `#${SUDOKUPAD_LABELS_ID} { display: none !important; }`
    ].join('\n')
  }

  const removeLabels = () => {
    document.getElementById(GROUP_ID)?.remove()
    document.getElementById(FRAME_ID)?.remove()
    document.getElementById(STYLE_ID)?.remove()
    // The next draw measures against a board fitted without labels.
    drawnExtent = undefined
  }

  const BUTTON_NAME = 'adjustablegridlabels'
  const BUTTON = `#control-${BUTTON_NAME}`
  const MENU_ID = `${CLASS_PREFIX}menu`
  const MENU = `#${MENU_ID}`
  const ARROW = `${BUTTON} [data-role="menu"]`
  const MENU_SIZE_ID = `${CLASS_PREFIX}menu-size`
  const MENU_COLOR_ID = `${CLASS_PREFIX}menu-color`

  const ROW_CLASS = `${CLASS_PREFIX}row`
  const sizeRow = (id, name) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${name}</label>` +
    `<input type="range" id="${id}" data-setting="size" min="${SIZE_RANGE.min}" max="${SIZE_RANGE.max}" step="${SIZE_RANGE.step}"><output data-readout="size"></output></div>`
  // The slider is the pen panel's (lib/slider-row.js), its wedge track on the input's own id; its value is a placeholder, since the menu is drawn from the saved settings after it is built.
  // The dialog's Default color button is the one way to unset the color (a color input has no empty value), so the menu's swatch says where it is.
  const MENU_SLIDER_ROW = `${CLASS_PREFIX}menu-slider`
  const menuLookRows = (more) => `<label class="${ROW_CLASS}"><input type="color" id="${MENU_COLOR_ID}" data-setting="color" aria-label="Number color" title="Number color${more ? '. The default color is set in Settings.' : ''}"><span>Number color</span></label>` +
    `<div class="${ROW_CLASS}"><span>Size</span>${sliderRowMarkup(MENU_SLIDER_ROW, true, { id: MENU_SIZE_ID, label: 'Size', range: SIZE_RANGE, value: DEFAULT_SIZE }).replace('<input ', '<input data-setting="size" ')}<output data-readout="size"></output></div>`
  const colorRow = (id, name, label, button, hint = '') => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">${label}</label>` +
    `<input type="color" id="${id}" data-setting="${name}"><output data-readout="${name}"></output><button type="button" data-act="default-${name}">${button}</button></div>${hint && `<small>${hint}</small>`}`
  const FRAME_NAMES = { dark: 'Dark', light: 'Light' }
  const frameRow = (id) => `<div class="${ROW_CLASS}"><label class="${CLASS_PREFIX}row-name" for="${id}">Frame under Dark Page</label>` +
    `<select id="${id}" data-setting="frame">${FRAME_CHOICES.map((choice) => `<option value="${choice}">${FRAME_NAMES[choice]}</option>`).join('')}</select></div>` +
    '<small>Dark puts white numbers on the page\'s dark color. Light keeps the look of a normal page.</small>'

  // A numbering row starts pick mode; its reset is a second item beside it, and an empty box keeps the values in one column while there is none.
  const numberingRow = ({ act, name, value, resetAct, resetName, changed, off }) =>
    `<div class="${CLASS_PREFIX}line"><button type="button" data-act="${act}"${off}><span>${name}</span><span class="${CLASS_PREFIX}value">${value}</span></button>` +
    (changed ? `<button type="button" class="${CLASS_PREFIX}reset" data-act="${resetAct}" aria-label="${resetName}" title="${resetName}"${off}>↺</button>` : `<span class="${CLASS_PREFIX}reset"></span>`) + '</div>'

  // The numbering rows move the labels, so they are off while the labels are, or the pick is.
  /**
   * @param {Record<string, any>} settings
   * @param {{ pickOff?: boolean, more?: boolean, numbering?: Partial<ReturnType<typeof numberingOf>> }} [menu]
   */
  function renderMenu ({ show, sides }, { pickOff = false, more = true, numbering = {} } = {}) {
    const title = (text) => `<div class="${CLASS_PREFIX}menu-title">${text}</div>`
    const radio = (count) => `<button type="button" role="menuitemradio" data-act="sides" data-sides="${count}" aria-checked="${sides === count}">${count} sides</button>`
    const off = show && !pickOff ? '' : ' disabled'
    const { r1c1 = '', r1c1Changed = false, range = '', rangeChanged = false } = numbering
    return title('Sides') + SIDE_CHOICES.map(radio).join('') +
      title('Look') + menuLookRows(more) +
      title('Numbering') +
      numberingRow({ act: 'pick', name: 'Choose r1c1…', value: r1c1, resetAct: 'reset', resetName: 'Reset r1c1', changed: r1c1Changed, off }) +
      numberingRow({ act: 'pick-range', name: 'Choose labelled cells…', value: range, resetAct: 'reset-range', resetName: 'Reset labelled cells', changed: rangeChanged, off }) +
      (more ? `${MENU_DIVIDER_HTML}<button type="button" class="${CLASS_PREFIX}more" data-act="more">⚙ Settings…</button>` : '')
  }

  const buttonLabel = (show) => `${SCRIPT_NAME}: ${show ? 'on' : 'off'}`

  // The icon's numbers are white; on a dark page the band is light purple, so showButtonState sets this variable to Dark Page's button face (`BUTTON_BG` in dark-page.user.js; test/cross-script-names.test.js keeps them equal) instead.
  const ICON_INK_VAR = '--agl-icon-ink'
  const ICON_INK = '#fff'
  const ICON_INK_ON_DARK = '#2a2a2a'
  // The cells are fainter than the band so the band leads; the arrow box sits in the lower right.
  // The switch starts off; showButtonState draws the real state as the button goes in.
  const iconHtml = () => {
    const band = '<path data-id="band" d="M11 8H53a3 3 0 0 1 3 3V23H23V53a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3Z"/>'
    const cells = [0, 1].map((r) => [0, 1].map((c) => `<rect data-id="cell" x="${26 + c * 15}" y="${26 + r * 15}" width="15" height="15"/>`).join('')).join('')
    const across = [0, 1].map((i) => `<text x="${33.5 + i * 15}" y="20">${i + 1}</text>`).join('')
    const down = [0, 1].map((i) => `<text x="15.5" y="${37.5 + i * 15}">${i + 1}</text>`).join('')
    return '<div class="icon" style="position:relative"><svg viewBox="0 0 64 64" overflow="visible" xmlns="http://www.w3.org/2000/svg">' +
      `<g fill="currentColor">${band}</g><g fill="none" stroke="currentColor" stroke-width="2" opacity=".55">${cells}</g>` +
      `<g style="fill:var(${ICON_INK_VAR},${ICON_INK});font:900 12px sans-serif" text-anchor="middle">${across}${down}</g></svg>` +
      buttonSwitchHtml(false) +
      arrowBoxHtml(`${SCRIPT_NAME} menu`, 'Sides and row 1, column 1') + '</div>'
  }

  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    saved: { label: 'saved settings', needs: { 'Framework.getData': 'function' } },
    labels: {
      label: 'labels',
      needs: {
        'Framework.app.svgRenderer.getElem': 'function',
        'Framework.app.svgRenderer.constructor.CellSize': 'number',
        'app.puzzle.getMinMaxRC': 'function',
        'app.puzzle.on': 'function'
      },
      onSkip: () => { removeLabels(); stopSelection() }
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
    },
    // The menu's numbering rows and their resets, pick mode and the saved picks and ranges: a failure in any of them costs them only, and the labels go on from SudokuPad's rule and every row and column.
    pick: {
      label: 'pick',
      needs: {
        'Framework.getData': 'function',
        'Framework.setData': 'function',
        'Framework.removeData': 'function',
        'Framework.app.svgRenderer.getElem': 'function',
        'Framework.app.svgRenderer.constructor.CellSize': 'number',
        'app.puzzle.on': 'function'
      },
      onSkip: () => endPick?.()
    },
    // The bottom-row button and its menu: a failure in either costs the button only, and the labels go on.
    button: {
      label: 'button',
      needs: {
        'Framework.addControlButton': 'function',
        'Framework.setData': 'function',
        'Framework.removeData': 'function',
        'app.refreshControls': 'function'
      },
      onSkip: () => {
        buttonMenu.close()
        document.querySelector(BUTTON)?.remove()
      }
    },
    // The band behind the selected cells' row and column labels: a failure in it costs the highlight and the corner name only, and the labels go on.
    highlight: {
      label: 'selection highlight',
      needs: {
        'Framework.app.svgRenderer.getElem': 'function',
        'Framework.app.svgRenderer.constructor.CellSize': 'number',
        'app.puzzle.on': 'function',
        'app.puzzle.off': 'function',
        'app.puzzle.selectedCells': 'array',
        'app.on': 'function',
        'app.off': 'function'
      },
      onSkip: () => stopSelection()
    }
  }
  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
  const { saved, labels, settings: settingsEntry, pick, button, highlight } = guard.features

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  // The shared dialog's footer buttons (lib/settings-dialog.js), whose rules the Color row's button takes, so a restyle of the footer reaches them.
  const FOOTER_BUTTON = `.dialog:has(#${DIALOG_ID}) .dialog-options button`
  const ROW_BUTTON = `#${DIALOG_ID} .${ROW_CLASS} button`
  // Every footer button rule but the Save button's own, moved onto the row's buttons.
  const ROW_BUTTON_RULES = dialogShellCss(DIALOG_ID).split('\n')
    .filter((rule) => rule.startsWith(FOOTER_BUTTON) && !rule.startsWith(`${FOOTER_BUTTON}[`))
    .map((rule) => ROW_BUTTON + rule.slice(FOOTER_BUTTON.length))
  const DIALOG_CSS = [
    // Close rows: the labels behind the dialog follow the draft, and a taller dialog would cover them.
    `#${DIALOG_ID} .${CLASS_PREFIX}option { margin: 2px 0; }`,
    `#${DIALOG_ID} .${ROW_CLASS} { display: flex; align-items: center; gap: 18px; margin: 2px 0; }`,
    `#${DIALOG_ID} .${ROW_CLASS} + small { margin: -2px 0 4px; }`,
    // One width for the rows' names, so the slider and the color input start in one column.
    `#${DIALOG_ID} .${CLASS_PREFIX}row-name { flex: none; width: 11em; }`,
    `#${DIALOG_ID} .${ROW_CLASS} input[type=range] { flex: none; width: 180px; }`,
    ...ROW_BUTTON_RULES,
    `${ROW_BUTTON} { padding: 0 18px !important; height: 30px !important; line-height: 28px !important; }`,
    `${ROW_BUTTON}:disabled { opacity: .45; cursor: default; background: ${DIALOG_BUTTON_FACE} !important; box-shadow: none !important; }`
  ].join('\n')

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { highlightFill, shownHighlight, upgradeSaved, EARLIER_LOOK, LOOK_KEY, fixedNumbers, VERSION, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, DARK_PAGE_COLOR_VAR, labelOf, r1c1OfRange, sideLabels, labelPlacements, fitDecision, bandRects, bandRuns, frameHole, FRAME_ID, selectionBands, cellsName, cornerBox, cornerName, OPTION_NAMES, penSpot, cellMiddle, cellsTouching, sidesOn, migrateSides, upgradedSides, pairedReach, lackingInternals, FEATURES, DEFAULT_SETTINGS, SIZE_RANGE, readSettings, saveSettings, buildCss, renderMenu, numberingOf, iconHtml, ICON_INK_ON_DARK, copiedSettings, pastedSettings, READERS, r1c1For, savedPick, cellAtPoint, rangeOfCells, loadPick, savePick, forgetPick, savedLabelledRange, labelledRangeIn, loadLabelledRange, saveLabelledRange, forgetLabelledRange, PICK_PREFIX, PICK_INDEX_KEY, RANGE_PREFIX, RANGE_INDEX_KEY, SETTING_KEYS: tableKeys(SETTING_ROWS), ROW_BUTTON_RULES }
  }
  if (typeof document === 'undefined') return

  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })

  // `settings` is what the board shows, which a slider's step or a dialog's draft may run ahead of; `savedSettings` is what is saved.
  let settings = DEFAULT_SETTINGS
  let savedSettings = DEFAULT_SETTINGS
  /** @type {SudokuPadApp} */
  let app
  // The label bands as last drawn, which the selection highlight takes its depth from.
  let labelBands = []
  // The labels as last drawn (`sideLabels`' output), which the corner name and the selection highlight read, so they follow the letters and the range.
  let drawnLabels = { rows: [], cols: [] }

  // Dark Page's page color, or an empty string while Dark Page is not on the page.
  const darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim()

  // A page color that takes light text, by Dark Page's own test, is a dark page. No variable, or one that is not a color, is no Dark Page.
  function darkPage () {
    const color = darkPageColor()
    return color !== '' && parseColor(color) !== null && textColorFor(color) === LIGHT_TEXT
  }

  // SudokuPad's `clearAllLayers` on a puzzle load empties the group but leaves it in place; it is made again if anything removed it.
  function labelGroup (svg) {
    /** @type {Element | null} */
    let group = document.getElementById(GROUP_ID)
    if (!group || group.parentNode !== svg) {
      group?.remove()
      group = document.createElementNS(SVG_NS, 'g')
      group.id = GROUP_ID
      svg.appendChild(group)
    }
    return group
  }

  // <lib:ink>
  // Generated from lib/ink.js; edit that file and run node sync-lib.js.
  /* eslint-disable no-unused-vars */
  // `left` is positive going left of the start of the text's baseline; `ascent` and `descent` are above and below it.
  const INK_KEYS = ['left', 'right', 'ascent', 'descent']

  // Reads the ink of any text in `element`'s computed font (SudokuPad sizes its fonts in the board's units, which a canvas takes as pixels). `weight` replaces the element's own.
  // A browser that lacks one of INK_KEYS gives `undefined`, which would draw nothing and say nothing, so it throws instead. `fontAscent`, the font's own, is not checked: a caller that
  // reads it checks it, so a browser without it loses only that caller.
  /**
   * @param {Element} element
   * @param {string | number} [weight]
   */
  function inkReader (element, weight) {
    const style = window.getComputedStyle(element)
    const context = document.createElement('canvas').getContext('2d')
    context.font = `${style.fontStyle} ${weight ?? style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    return (text) => {
      const metrics = context.measureText(text)
      const ink = { left: metrics.actualBoundingBoxLeft, right: metrics.actualBoundingBoxRight, ascent: metrics.actualBoundingBoxAscent, descent: metrics.actualBoundingBoxDescent, fontAscent: metrics.fontBoundingBoxAscent }
      for (const key of INK_KEYS) {
        if (!Number.isFinite(ink[key])) throw new Error(`the browser gave no ${key} measure for the ink of "${text}"`)
      }
      return ink
    }
  }
  /* eslint-enable no-unused-vars */
  // </lib:ink>

  // What the puzzle draws in the board SVG, as boxes in board units: not the solver's marks, the script's group or SudokuPad's own (hidden) row and column labels. A
  // board with no screen matrix (not rendered) reads as nothing drawn.
  function drawnBoxes (svg) {
    const toBoard = svg.getScreenCTM()?.inverse()
    if (!toBoard) return []
    const skipped = [GROUP_ID, FRAME_ID, SUDOKUPAD_LABELS_ID, ...SOLVER_LAYER_IDS]
    return [...svg.children].filter((child) => !skipped.includes(child.id) && typeof child.getBBox === 'function').flatMap((child) => {
      const { x, y, width, height } = child.getBBox()
      const matrix = toBoard.multiply(child.getScreenCTM())
      const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => new window.DOMPoint(cx, cy).matrixTransform(matrix))
      const xs = corners.map((c) => c.x)
      const ys = corners.map((c) => c.y)
      return [{ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }]
    })
  }

  // SudokuPad's Screenshot copies the whole board SVG (`PuzzleTools.puzzleToSvg`), so what the script draws in it would be in every screenshot
  // (docs/research/sudokupad-screenshot-tool.md). The copy's root has no id, so a rule scoped to `svg:not(#svgrenderer)` hides the labels and the Dark Page frame
  // there and nowhere else; the style travels inside the group, which the copy keeps whole.
  const SCREENSHOT_CSS = `svg:not(${BOARD_SELECTOR}) #${GROUP_ID}, svg:not(${BOARD_SELECTOR}) #${FRAME_ID} { display: none; }`
  function screenshotRule () {
    const style = document.createElementNS(SVG_NS, 'style')
    style.textContent = SCREENSHOT_CSS
    return style
  }

  function drawFrame (svg, hole) {
    document.getElementById(FRAME_ID)?.remove()
    if (!darkFrame(settings, darkPage())) return
    const frame = document.createElementNS(SVG_NS, 'rect')
    frame.id = FRAME_ID
    for (const [name, value] of Object.entries(hole)) frame.setAttribute(name, value)
    svg.prepend(frame)
  }

  function draw () {
    if (!settings.show) return
    const { rows, cols } = app.puzzle
    if (!Number.isInteger(rows) || !Number.isInteger(cols)) throw new Error(`SudokuPad's puzzle has no grid size: ${rows} by ${cols}`)
    const renderer = Framework.app.svgRenderer
    const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()))
    const r1c1 = r1c1For(app.puzzle.getMinMaxRC(), picked, { rows, cols })
    // In pick mode the numbers count from the cell under the pointer; the attributes below keep what is picked.
    const counted = picking?.renumbers && picking.hover ? picking.hover : r1c1
    const labelling = { letters: settings.letters, range: labelledRangeIn(pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey())), { rows, cols }) }
    drawnLabels = sideLabels({ rows, cols }, counted, labelling)
    const svg = renderer.getElem()
    const group = labelGroup(svg)
    const reach = pairedReach(drawnBoxes(svg), { rows, cols }, renderer.constructor.CellSize)
    // A label in the group takes the group's font rule, which is what the ink is measured in.
    const probe = document.createElementNS(SVG_NS, 'text')
    group.replaceChildren(probe)
    const inkOf = inkReader(probe)
    const cellSize = renderer.constructor.CellSize
    const band = BAND_PER_FONT * Number.parseFloat(window.getComputedStyle(probe).fontSize)
    const sides = sidesOn(settings.sides)
    labelBands = bandRects({ rows, cols }, cellSize, sides, band, reach)
    const bands = labelBands.map(({ side, ...box }) => {
      const rect = document.createElementNS(SVG_NS, 'rect')
      Object.entries(box).forEach(([name, value]) => rect.setAttribute(name, value))
      return rect
    })
    const runs = bandRuns(labelBands).map(({ side, width, paint, ...ends }) => {
      const id = `${RUN_CLASS}-${side}`
      const gradient = document.createElementNS(SVG_NS, 'linearGradient')
      gradient.id = id
      gradient.setAttribute('gradientUnits', 'userSpaceOnUse')
      Object.entries(paint).forEach(([name, value]) => gradient.setAttribute(name, /** @type {any} */ (value)))
      gradient.append(...[0, 1].map((offset) => {
        const stop = document.createElementNS(SVG_NS, 'stop')
        stop.setAttribute('offset', String(offset))
        stop.setAttribute('stop-opacity', String(offset))
        return stop
      }))
      const run = document.createElementNS(SVG_NS, 'line')
      run.style.stroke = `url(#${id})`
      Object.entries(ends).forEach(([name, value]) => run.setAttribute(name, /** @type {any} */ (value)))
      run.style.strokeWidth = /** @type {any} */ (width)
      return { gradient, run }
    })
    // In `defs`, which no box counts; with all four sides on there are no runs and no `defs`.
    const defs = runs.length > 0 ? [document.createElementNS(SVG_NS, 'defs')] : []
    defs.forEach((element) => element.append(...runs.map(({ gradient }) => gradient)))
    group.replaceChildren(screenshotRule(), ...defs, ...runs.map(({ run }) => run), ...bands, ...labelPlacements(drawnLabels, cellSize, labelBands, inkOf).map(({ text, x, y }) => {
      const label = document.createElementNS(SVG_NS, 'text')
      label.setAttribute('x', /** @type {any} */ (x))
      label.setAttribute('y', y)
      // Styles, since SudokuPad's own CSS for the board's text outranks a `text-anchor` attribute.
      label.style.textAnchor = 'start'
      label.style.dominantBaseline = 'alphabetic'
      label.textContent = text
      return label
    }))
    drawFrame(svg, frameHole({ rows, cols }, cellSize, reach))
    group.setAttribute(R1C1_ROW_ATTR, r1c1.row)
    group.setAttribute(R1C1_COL_ATTR, r1c1.col)
    fitIfReaching(svg, group)
    // After the fit, which reads the group's extent: the selection highlight is inside the group too.
    highlight.run(paintSelection)
    pick.run(paintPick)
  }

  // The selection highlight and the corner name (#1335) both mark `highlightedCells`. The highlight: the bands behind the labels of every row and column that holds a selected cell, in the labels' own group above the label band and
  // below the numbers. It follows SudokuPad's own selection events, as its Show Seen Cells does: an `act` that selects, deselects, undoes or redoes. A restart
  // deselects through an act before its reset, and a redraw of the labels (a setting, a refit, a new puzzle) paints it again.
  // With nothing selected, as under the pen, whose every mark ends in a deselect, the bands mark the last press instead (Chris, 2026-11-29, #1326): the cell
  // pressed, or, when the pen snapped the press to an edge or a corner, every cell that touches it. Nothing follows the pointer.
  const BAND_CLASS = `${CLASS_PREFIX}band`
  const SELECTION_ACTS = ['select', 'deselect', 'undo', 'redo']
  // The only tool here that marks with no selection; its marks select and deselect inside their own group.
  const PEN_TOOL = 'pen'
  let following = false
  let pressed = null

  function highlightedCells () {
    const { selectedCells } = app.puzzle
    if (selectedCells.length > 0) return selectedCells
    return pressed ? cellsTouching(pressed, app.puzzle) : []
  }

  // The selected cells' name, in the corner where the top and left bands meet (#1335): one bold `text` after the numbers, in their color, sized to fit the corner.
  const NAME_CLASS = `${CLASS_PREFIX}name`
  function paintName (group, cells, label) {
    const box = cornerBox(labelBands)
    if (!box) return
    const fontSize = Number.parseFloat(window.getComputedStyle(label).fontSize)
    const placed = cornerName(cellsName(cells, drawnLabels), box, fontSize, inkReader(label, 'bold'))
    if (!placed) return
    const name = document.createElementNS(SVG_NS, 'text')
    name.setAttribute('class', NAME_CLASS)
    name.setAttribute('x', String(placed.x))
    name.setAttribute('y', /** @type {any} */ (placed.y))
    name.style.textAnchor = 'start'
    name.style.dominantBaseline = 'alphabetic'
    name.style.fontSize = `${placed.size}px`
    name.style.fontWeight = 'bold'
    name.style.pointerEvents = 'none'
    name.textContent = placed.text
    group.append(name)
  }

  function paintSelection () {
    const group = document.getElementById(GROUP_ID)
    if (!group) return
    group.querySelectorAll(`.${BAND_CLASS}, .${NAME_CLASS}`).forEach((painted) => painted.remove())
    const firstNumber = group.querySelector('text')
    if (!following || !firstNumber) return
    const cells = highlightedCells()
    if (settings.highlight) {
      const fill = highlightFill(settings, darkPage())
      firstNumber.before(...selectionBands(cells, Framework.app.svgRenderer.constructor.CellSize, labelBands, drawnLabels).map(({ x, y, width, height }) => {
        const band = document.createElementNS(SVG_NS, 'rect')
        band.setAttribute('class', BAND_CLASS)
        for (const [name, value] of Object.entries({ x, y, width, height })) band.setAttribute(name, /** @type {any} */ (value))
        band.style.fill = fill
        band.style.pointerEvents = 'none'
        return band
      }))
    }
    if (settings.nameSelected) paintName(group, cells, firstNumber)
  }

  // The tool a press was made under: SudokuPad's own, not one a held Ctrl, Shift or Alt puts on for the moment (`prevTool` holds the own one then).
  const ownTool = () => app.prevTool ?? app.tool
  let pressTool = null

  // A pen mark is where the pen put the press: a drag's line starts at the spot it snapped the press to (`currentPath[0]`, still set while the drag's acts
  // are sent), and a click's edge or corner mark is that edge or corner; any other mark keeps the cell pressed. A selection replaces the last press: a select
  // outside a pen mark's own act group under any tool, and a deselect too under a tool that selects.
  function onAct (_, action) {
    const pen = ownTool() === PEN_TOOL
    if (pen && action?.type === 'pen') {
      const start = app.tools?.[PEN_TOOL]?.currentPath?.[0]
      const [cell] = app.puzzle.selectedCells
      const spot = start ? { r: start.r, c: start.c } : cell && penSpot(cell, action.arg, app.puzzle.cols)
      if (spot) pressed = spot
      paintSelection()
    } else if (SELECTION_ACTS.includes(action?.type)) {
      if ((action.type === 'select' && app.puzzle.inGroup !== true) || !pen) pressed = null
      paintSelection()
    }
  }
  // A press on the board marks the cell under it until the pen says more, and one on the board outside every cell clears the mark. The press is only read,
  // and one a layer has claimed (pick mode, another script's edit mode: lib/press-claim.js) never reaches the puzzle, so it marks nothing.
  function onPress (event) {
    if (pressIsClaimed() || !Framework.app.svgRenderer.getElem().contains(event.target)) return
    const cell = cellUnder(event)
    pressed = cell ? cellMiddle(cell) : null
    pressTool = ownTool()
    paintSelection()
  }
  function forgetPress () {
    pressed = null
    paintSelection()
  }
  // A change of tool drops the press; a tool a held key puts on for the moment, and the way back from it, do not.
  function onToolChange () {
    if (app.prevTool !== undefined || ownTool() === pressTool) return
    forgetPress()
  }
  const onSelectionAct = highlight.bind(onAct, () => stopSelection())
  const onBoardPress = highlight.bind(onPress, () => stopSelection())
  const onToolEnter = highlight.bind(onToolChange, () => stopSelection())
  const onPuzzleLoaded = highlight.bind(forgetPress, () => stopSelection())
  const PRESS_OPTIONS = { capture: true, passive: true }
  function startSelection () {
    if (!following) {
      app.puzzle.on('act', onSelectionAct)
      app.puzzle.on('progressloaded', onPuzzleLoaded)
      app.on('tool-handleToolEnter', onToolEnter)
      window.addEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = true
    }
    paintSelection()
  }
  function stopSelection () {
    if (following) {
      app.puzzle.off('act', onSelectionAct)
      app.puzzle.off('progressloaded', onPuzzleLoaded)
      app.off('tool-handleToolEnter', onToolEnter)
      window.removeEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = false
    }
    pressed = null
    paintSelection()
  }

  let drawnExtent
  // A fit triggers no redraw, and a draw that changes nothing asks for none.
  function fitIfReaching (svg, group) {
    const box = group.getBBox()
    const extent = { x: rem(box.x), y: rem(box.y), width: rem(box.width), height: rem(box.height) }
    const { changed, refit } = fitDecision(drawnExtent, extent, svg.viewBox.baseVal)
    if (changed) drawnExtent = extent
    if (refit) refitBoard()
  }

  function paintLabels () {
    // Labels that were drawn and no longer are leave the board fitted around them: a draw refits for its own change, hiding draws nothing.
    const wasDrawn = Boolean(document.getElementById(GROUP_ID))
    labels.run(() => {
      if (!settings.show) return removeLabels()
      writeStyle(STYLE_ID, buildCss(settings, darkPage()))
      // A puzzle not loaded yet has no `currentPuzzle`; its `progressloaded` draws.
      if (app.puzzle.currentPuzzle) draw()
    })
    if (wasDrawn && !settings.show) refitBoard()
  }

  // The labels as `next` would have them, nothing saved: each step of a drag, and a dialog's draft. Painting `savedSettings` again undoes it.
  function previewSettings (next) {
    settings = next
    paintLabels()
    syncSelection()
  }

  const syncSelection = () => highlight.run(() => (settings.show && (settings.highlight || settings.nameSelected) && !labels.off ? startSelection() : stopSelection()))

  function applySettings (next) {
    settings = next
    savedSettings = next
    paintLabels()
    syncSelection()
    button.run(() => { showButtonState(); buttonMenu.redraw() })
  }

  // SudokuPad fits the board to what it draws only on its own resize (docs/research/sudokupad-row-col-labels.md), so a change
  // to the labels' extent asks for one.
  const refitBoard = () => window.dispatchEvent(new window.Event('resize'))

  // Pick mode: the next primary press on a cell makes that cell r1c1, and any other press only ends it. The cell under the pointer is filled meanwhile. The press is taken in the capture phase on the window,
  // stopped and default-prevented, so SudokuPad and the scripts see no press, and the shared marker (lib/press-claim.js) holds Pen Tool Extras' own window
  // listeners back whichever script was installed first, as edit mode does in the scripts with a panel.
  const PICK_CLASS = `${CLASS_PREFIX}picking`
  const PICK_LINE_ID = `${CLASS_PREFIX}pick-line`
  const PICK_STYLE_ID = `${CLASS_PREFIX}pick-style`
  const SHADE_CLASS = `${CLASS_PREFIX}shade`
  const INK = '#1d1b26'
  const CANCEL_NOTE = 'Esc or a click elsewhere cancels.'
  const PICKS = {
    pick: { renumbers: true, asks: [`Click the cell that is row 1, column 1. ${CANCEL_NOTE}`], save: ([cell]) => savePick(pickStore, currentPuzzleKey(), cell) },
    'pick-range': {
      asks: [`Click the first labelled cell. ${CANCEL_NOTE}`, `Click the last labelled cell. ${CANCEL_NOTE}`],
      save: ([one, other]) => saveLabelledRange(pickStore, currentPuzzleKey(), rangeOfCells(one, other))
    }
  }
  const PICK_CSS = [
    `html.${PICK_CLASS} ${BOARD_SELECTOR}, html.${PICK_CLASS} ${BOARD_SELECTOR} * { cursor: crosshair !important; }`,
    `#${PICK_LINE_ID} { ${NOTICE_BAR_CSS} background: #fff3bf; color: ${INK}; position: fixed; top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 100vw; box-sizing: border-box; z-index: 10000; pointer-events: none; padding: 6px 14px; }`,
    // The group's id outranks the bands' fill, a rule on every rect in it.
    `#${GROUP_ID} .${SHADE_CLASS} { fill: ${SUDOKUPAD_PURPLE}; fill-opacity: .3; stroke: ${SUDOKUPAD_PURPLE}; stroke-width: 3px; pointer-events: none; }`
  ].join('\n')
  function cellUnder (event) {
    const svg = Framework.app.svgRenderer.getElem()
    const at = new window.DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse())
    return cellAtPoint(at, app.puzzle, Framework.app.svgRenderer.constructor.CellSize)
  }

  let endPick = null
  // Null outside pick mode.
  /** @type {{ renumbers?: boolean, cells: Cell[], hover: Cell | null, line: HTMLElement } | null} */
  let picking = null

  // The line sits centred on top of the labels, held inside the window's left and top edges.
  function placeLine () {
    const labelBox = document.getElementById(GROUP_ID)?.getBoundingClientRect()
    if (!picking || !labelBox) return
    const { line } = picking
    line.style.left = `${Math.max(line.offsetWidth / 2, labelBox.left + labelBox.width / 2)}px`
    line.style.top = `${Math.max(0, labelBox.top - line.offsetHeight)}px`
  }

  // The fill of the cell under the pointer, or of the rectangle from the first cell pressed to it, in the labels' group, which a draw empties.
  function paintPick () {
    const group = document.getElementById(GROUP_ID)
    if (!picking || !group) return
    group.querySelector(`.${SHADE_CLASS}`)?.remove()
    const { cells: [first], hover } = picking
    const from = first ?? hover
    if (from) {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const { row1, col1, row2, col2 } = rangeOfCells(from, hover ?? from)
      const rect = document.createElementNS(SVG_NS, 'rect')
      rect.setAttribute('class', SHADE_CLASS)
      for (const [name, value] of Object.entries({ x: col1 * size, y: row1 * size, width: (col2 - col1 + 1) * size, height: (row2 - row1 + 1) * size })) rect.setAttribute(name, String(value))
      group.append(rect)
    }
  }

  function startPick (act) {
    if (endPick) return
    const { asks, renumbers, save } = PICKS[act]
    /** @type {Cell[]} */
    const cells = []
    const releaseClaim = claimPress()
    document.documentElement.classList.add(PICK_CLASS)
    writeStyle(PICK_STYLE_ID, PICK_CSS)
    const line = document.createElement('div')
    line.id = PICK_LINE_ID
    line.textContent = asks[0]
    document.body.appendChild(line)
    picking = { renumbers, cells, hover: null, line }
    // Each frame: SudokuPad fits the board some time after a resize, and can move it without resizing it, which no observer reports.
    let frame = 0
    const follow = pick.bind(() => {
      placeLine()
      frame = window.requestAnimationFrame(follow)
    }, () => finish())
    const finish = () => {
      if (!picking) return
      picking = null
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('keydown', onKey, true)
      document.documentElement.classList.remove(PICK_CLASS)
      document.getElementById(PICK_STYLE_ID)?.remove()
      line.remove()
      releaseClaim()
      endPick = null
      // Takes the fill off and puts the numbers back on what is picked.
      labels.run(draw)
    }
    const onMove = pick.bind((event) => {
      const cell = cellUnder(event)
      if (!picking || (cell?.row === picking.hover?.row && cell?.col === picking.hover?.col)) return
      picking.hover = cell
      if (picking.renumbers) labels.run(draw)
      else paintPick()
    }, () => finish())
    const onPress = pick.bind((event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      // The press is dropped and pick mode over even when the pick fails; a press that is no cell ends it with nothing saved.
      let over = true
      try {
        const cell = event.button === PRIMARY_BUTTON ? cellUnder(event) : null
        if (!cell) return
        cells.push(cell)
        over = cells.length === asks.length
        if (over) save(cells)
        else line.textContent = asks[cells.length]
      } finally {
        // After the save, so the one draw that ends pick mode has it.
        if (over) finish()
        // A prevented `pointerdown` stops the press's `mousedown` and `mouseup` but not its `click`, which Pen Tool Extras' panel buttons act on.
        dropUntilPressEnds(['click'])
      }
    }, () => { finish() })
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      finish()
    }
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerdown', onPress, true)
    window.addEventListener('keydown', onKey, true)
    endPick = finish
    follow()
  }

  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const SIZE_ID = `${CLASS_PREFIX}size`
  const COLOR_ID = `${CLASS_PREFIX}color`
  const FRAME_SELECT_ID = `${CLASS_PREFIX}frame-select`
  const BAND_COLOR_ID = `${CLASS_PREFIX}band-color`
  const HIGHLIGHT_COLOR_ID = `${CLASS_PREFIX}highlight-color`
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the settings at startup (lib/settings-dialog.js).
  const savedStore = guard.storeFor(saved)
  const pickStore = guard.storeFor(pick)
  const snapshotSave = () => snapshotStore(savedStore, tableKeys(SETTING_ROWS), () => {
    const was = savedSettings
    return () => applySettings(was)
  })

  const checkbox = (name, text, hint = '') => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-setting="${name}"><span>${text}${hint && `<small>${hint}</small>`}</span></label>`
  // The frame is a choice about Dark Page's look, so its row is there only while Dark Page is: with any page color, not only a dark one, since the saved choice
  // applies as soon as a dark one is picked.
  const dialogBody = (hasDarkPage) => sizeRow(SIZE_ID, 'Font size') + colorRow(COLOR_ID, 'color', 'Color', 'Default color') + checkbox('bold', OPTION_NAMES.bold) + (hasDarkPage ? frameRow(FRAME_SELECT_ID) : '') +
    colorRow(BAND_COLOR_ID, 'band', 'Band color', 'Default color') + checkbox('highlight', OPTION_NAMES.highlight) + colorRow(HIGHLIGHT_COLOR_ID, 'highlightColor', 'Highlight color', 'Default color', 'Band tint is a faint shade over the strip the numbers are on, the band.') +
    checkbox('nameSelected', OPTION_NAMES.nameSelected) + checkbox('letters', OPTION_NAMES.letters, 'Rows and columns before 1 read A, B instead of -1, 0. A lone 0 stays 0.')

  function saveAndApply (next) {
    saveSettings(savedStore, next)
    applySettings(next)
  }

  function openDialog () {
    const draft = { ...savedSettings }
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      detailsPage: 'adjustable-grid-labels.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changedRows(SETTING_ROWS, draft, savedSettings).length > 0,
      onClosed: () => { if (settings !== savedSettings) previewSettings(savedSettings) },
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => saveAndApply({ ...draft }),
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(savedStore)),
        readers: READERS,
        upgrade: upgradedSides,
        apply: (values) => {
          const pasted = withPasted(SETTING_ROWS, savedSettings, values)
          saveAndApply(pasted)
          SETTING_ROWS.filter((row) => row.key in values).forEach((row) => {
            draft[row.name] = pasted[row.name]
            drawDraft[row.name]?.()
          })
          previewDraft()
        }
      },
      restore: () => {
        SETTING_ROWS.forEach((row) => {
          draft[row.name] = DEFAULT_SETTINGS[row.name]
          drawDraft[row.name]?.()
        })
        previewDraft()
      }
    })
    if (!body) return
    body.innerHTML = dialogBody(darkPageColor() !== '')
    const previewDraft = () => previewSettings({ ...draft })
    const drawDraft = {
      size: () => drawControl(body, 'size', draft),
      color: () => drawControl(body, 'color', draft),
      // The unset highlight's swatch is its tint over the band.
      band: () => { drawControl(body, 'band', draft); drawDraft.highlightColor() },
      highlightColor: () => drawControl(body, 'highlightColor', draft),
      // The frame sets what the unset color and the unset highlight color show.
      frame: () => {
        const choice = /** @type {HTMLSelectElement | null} */ (body.querySelector('[data-setting="frame"]'))
        if (choice) choice.value = draft.frame
        drawDraft.color()
        drawDraft.highlightColor()
      },
      bold: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="bold"]')); box.checked = draft.bold },
      highlight: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="highlight"]')); box.checked = draft.highlight },
      nameSelected: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="nameSelected"]')); box.checked = draft.nameSelected },
      letters: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="letters"]')); box.checked = draft.letters }
    }
    SETTING_ROWS.forEach((row) => drawDraft[row.name]?.())
    body.addEventListener('click', settingsEntry.bind((event) => {
      const name = event.target.closest('[data-act^="default-"]')?.dataset.act.slice('default-'.length)
      if (!name) return
      draft[name] = DEFAULT_SETTINGS[name]
      drawDraft[name]()
      previewDraft()
    }))
    // `input` fires while the slider moves.
    body.addEventListener('input', settingsEntry.bind((event) => {
      const name = event.target.dataset.setting
      if (!name) return
      draft[name] = controlValue(event.target)
      drawDraft[name]?.()
      previewDraft()
    }))
  }

  // What a control shows for `values`; the menu's Color has no readout and no Default button. A color's input shows the color the board has, which one with no
  // hex of its own takes from the default or the page (the numbers) or mixes with the band under it (the highlight).
  const COLOR_SHOWN = {
    color: (values) => ({ value: chosenHex(values.color) || unchosenColor(values), readout: chosenHex(values.color) || (values.color === QUIET_COLOR ? 'default' : 'page text color'), unset: values.color === DEFAULT_SETTINGS.color }),
    band: (values) => ({ value: values.band, readout: values.band, unset: values.band === DEFAULT_SETTINGS.band }),
    highlightColor: (values) => ({ value: shownHighlight(values, darkPage(), darkPageColor()), readout: values.highlightColor || 'band tint', unset: !values.highlightColor })
  }
  function drawControl (root, name, values) {
    const field = root.querySelector(`[data-setting="${name}"]`)
    const readout = root.querySelector(`[data-readout="${name}"]`)
    if (name === 'size') {
      field.value = String(values.size)
      readout.textContent = `${values.size}%`
    } else {
      const shown = COLOR_SHOWN[name](values)
      field.value = shown.value
      if (readout) readout.textContent = shown.readout
      const unset = root.querySelector(`[data-act="default-${name}"]`)
      if (unset) unset.disabled = shown.unset
    }
  }
  const controlValue = (target) => (target.dataset.setting === 'size' ? Number(target.value) : target.type === 'checkbox' ? target.checked : target.value)

  // The numbers' color while no hex is chosen, as the labels compute it: the default's own, else the page's text color.
  // A body color that does not parse reads as black, the browser's own default.
  const unchosenColor = (values) => {
    const fixed = fixedNumbers(values, darkPage())
    if (fixed) return fixed
    const rgb = parseColor(window.getComputedStyle(document.body).color)
    return rgb ? toHex(rgb) : '#000000'
  }

  function resetSaved (forget) {
    pick.run(() => forget(pickStore, currentPuzzleKey()))
    labels.run(() => { if (app.puzzle.currentPuzzle) draw() })
  }

  const PRESSED_CLASS = `${CLASS_PREFIX}pressed`
  const BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`
  const BOTTOM_ROW_STYLE_ID = `${CLASS_PREFIX}row`
  const BUTTON_CSS = [
    `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
    arrowMenuCss(ARROW, MENU),
    `${MENU} { min-width: 240px; }`,
    `${MENU} .${CLASS_PREFIX}menu-title { padding: 8px 8px 4px 6px; font: 600 12px/1 sans-serif; color: ${MENU_MUTED}; }`,
    `${MENU} .${CLASS_PREFIX}menu-title:first-child { padding-top: 2px; }`,
    `${MENU} button { ${MENU_ROW_CSS}; box-sizing: border-box; width: 100%; min-width: 0; margin: 0; border: none; background: none; box-shadow: none; color: inherit; font: inherit; justify-content: flex-start; text-align: left; white-space: nowrap; cursor: pointer; }`,
    `${MENU} button:not(:disabled):hover, ${MENU} .${CLASS_PREFIX}line:has(button:not(:disabled):hover) { background: ${MENU_HOVER_FILL}; }`,
    `${MENU} button:disabled { opacity: .45; cursor: default; }`,
    `${MENU} [role="menuitemradio"]::before { content: ''; flex: none; box-sizing: border-box; width: 12px; height: 12px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 50%; }`,
    `${MENU} [role="menuitemradio"][aria-checked="true"] { background: ${MENU_ACTIVE_FILL}; color: ${MENU_ACTIVE_INK}; font-weight: 600; }`,
    `${MENU} [role="menuitemradio"][aria-checked="true"]::before { background: radial-gradient(${SUDOKUPAD_PURPLE} 40%, #fff 45%); }`,
    // The line takes the tint under the pointer, so a row and its reset read as one row.
    `${MENU} .${CLASS_PREFIX}line { display: flex; border-radius: 6px; }`,
    `${MENU} .${CLASS_PREFIX}line button:hover { background: none; }`,
    `${MENU} .${CLASS_PREFIX}line button:first-child { flex: 1; width: auto; padding-right: 0; }`,
    `${MENU} .${CLASS_PREFIX}value { margin-left: auto; padding-left: 8px; font-size: 13px; color: ${MENU_MUTED}; }`,
    `${MENU} .${CLASS_PREFIX}line .${CLASS_PREFIX}reset { flex: none; width: ${MIN_TARGET_PX}px; padding: 0; justify-content: center; color: ${SUDOKUPAD_PURPLE}; }`,
    `${MENU} .${ROW_CLASS} { ${MENU_ROW_CSS}; height: 30px; margin: 0; font: inherit; color: inherit; }`,
    `${MENU} label.${ROW_CLASS} { cursor: pointer; }`,
    ...sliderCss({ sliderRow: MENU_SLIDER_ROW, wedgeSlider: MENU_SIZE_ID }),
    `${MENU} .${MENU_SLIDER_ROW} { flex: 1; min-width: 110px; }`,
    `${MENU} .${ROW_CLASS} output { flex: none; min-width: 2.8em; font-size: 12px; color: ${MENU_MUTED}; white-space: nowrap; }`,
    `${MENU} .${ROW_CLASS} input[type=color] { flex: none; width: 18px; height: 18px; margin: 0; padding: 0; cursor: pointer; }`,
    `${MENU} button.${CLASS_PREFIX}more { ${MENU_FOOT_CSS}; height: auto; }`
  ].join('\n')

  const buttonOffNote = () => guard.offNote([labels])

  const showButtonState = () => {
    const element = /** @type {HTMLElement | null} */ (document.querySelector(BUTTON))
    if (!element) return
    const offNote = buttonOffNote()
    showButtonSwitch(element, offNote === null && Boolean(settings.show))
    if (offNote === null) element.setAttribute('aria-pressed', String(settings.show))
    else element.removeAttribute('aria-pressed')
    nameToolButton(element, buttonLabel(settings.show), offNote)
    element.style.setProperty(ICON_INK_VAR, darkPage() ? ICON_INK_ON_DARK : ICON_INK)
  }

  // Read as the labels read it (`draw`), so a row says what the board shows: a failure in a saved value costs the pick, one in SudokuPad's rule the labels.
  const menuNumbering = () => labels.run(() => {
    // A puzzle not loaded yet has no rule to name.
    if (!app.puzzle.currentPuzzle) return
    const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()))
    const range = pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey()))
    return numberingOf(app.puzzle, app.puzzle.getMinMaxRC(), { picked, range, letters: savedSettings.letters })
  })

  const menuMarkup = () => renderMenu(savedSettings, { numbering: menuNumbering(), pickOff: pick.off || labels.off, more: !settingsEntry.off })

  // The Look controls are drawn from the saved values. A key step on the slider saves, and the redraw keeps its focus for the next step.
  function drawMenu (menu) {
    const focused = menu.querySelector(':focus')?.dataset.setting
    menu.innerHTML = menuMarkup()
    for (const name of ['size', 'color']) drawControl(menu, name, savedSettings)
    if (focused) menu.querySelector(`[data-setting="${focused}"]`)?.focus()
  }

  const changeSettings = (changes) => saveAndApply({ ...savedSettings, ...changes })

  const RESETS = { reset: { forget: forgetPick, row: 'pick' }, 'reset-range': { forget: forgetLabelledRange, row: 'pick-range' } }

  // The reset goes with the value it resets, so the keyboard's focus moves to its row.
  function resetFromMenu (item, { forget, row }) {
    const focused = document.activeElement === item
    resetSaved(forget)
    buttonMenu.redraw()
    if (focused) /** @type {HTMLElement | null} */ (document.querySelector(`${MENU} [data-act="${row}"]`))?.focus()
  }

  function menuAct (item) {
    const { act, sides } = item.dataset
    if (act === 'sides') changeSettings({ sides: Number(sides) })
    else if (RESETS[act]) resetFromMenu(item, RESETS[act])
    else if (act === 'pick' || act === 'pick-range') {
      buttonMenu.close()
      pick.run(() => startPick(act))
    } else {
      buttonMenu.close()
      settingsEntry.run(openDialog)
    }
  }

  const buttonMenu = arrowMenu({
    feature: button,
    button: BUTTON,
    arrow: ARROW,
    menu: MENU,
    pressedClass: PRESSED_CLASS,
    press: () => { if (buttonOffNote() === null) changeSettings({ show: !savedSettings.show }) },
    draw: drawMenu,
    act: menuAct
  })

  // The Look controls: each step shows at once (`input`) and one `change` saves it, on a drag's release or a key step.
  function listenForMenuControls () {
    const nameOf = (event) => event.target.closest?.(MENU) && event.target.dataset.setting
    document.addEventListener('input', button.bind((event) => {
      const name = nameOf(event)
      if (!name) return
      previewSettings({ ...settings, [name]: controlValue(event.target) })
      drawControl(document.querySelector(MENU), name, settings)
    }))
    document.addEventListener('change', button.bind((event) => {
      const name = nameOf(event)
      if (name) changeSettings({ [name]: controlValue(event.target) })
    }))
  }

  function installButton () {
    writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS)
    writeStyle(BUTTON_STYLE_ID, BUTTON_CSS)
    installSliderGuards(`.${MENU_SLIDER_ROW}`)
    installBottomRowButton(Framework, app, { name: BUTTON_NAME, title: buttonLabel(settings.show), content: iconHtml() })
    showButtonState()
  }

  const start = (startedApp) => {
    app = startedApp
    const read = saved.run(() => {
      // The upgrade writes; a SudokuPad that cannot still has its saved settings read.
      if (typeof Framework.setData === 'function' && typeof Framework.removeData === 'function') upgradeSaved(savedStore)
      return readSettings(savedStore)
    }, () => DEFAULT_SETTINGS)
    labels.run(() => {
      // Every puzzle load, a change in the tab included, ends with `progressloaded`, after SudokuPad's `clearAllLayers` has emptied the
      // group (docs/research/sudokupad-row-col-labels.md), with saved progress or none.
      app.puzzle.on('progressloaded', labels.bind(draw))
    })
    // A puzzle opened keeps its pick and its range among the newest 50.
    pick.run(() => app.puzzle.on('progressloaded', pick.bind(() => {
      const picked = loadPick(pickStore, currentPuzzleKey())
      if (picked) savePick(pickStore, currentPuzzleKey(), picked)
      const range = loadLabelledRange(pickStore, currentPuzzleKey())
      if (range) saveLabelledRange(pickStore, currentPuzzleKey(), range)
    })))
    applySettings(read)
    // Dark Page can turn on, off or change its color while the page is open, and its style is in the head or, when it ran before there was one, on <html>.
    labels.run(() => {
      let wasDark = darkPage()
      new window.MutationObserver(labels.bind(() => {
        const dark = darkPage()
        if (dark === wasDark) return
        wasDark = dark
        paintLabels()
      })).observe(document.documentElement, { childList: true, subtree: true, characterData: true })
    })
    addSettingsEntry(dialogs, settingsEntry, { name: 'adjustablegridlabels', content: SCRIPT_NAME, open: openDialog })
    button.run(() => {
      installButton(); buttonMenu.listen(); listenForMenuControls()
      guard.onOff(button, () => { showButtonState(); buttonMenu.redraw() })
      // The icon's ink follows Dark Page too, whether or not the labels feature runs.
      let inkWasDark = darkPage()
      new window.MutationObserver(button.bind(() => {
        const dark = darkPage()
        if (dark === inkWasDark) return
        inkWasDark = dark
        showButtonState()
      })).observe(document.documentElement, { childList: true, subtree: true, characterData: true })
    })
  }
  guard.start(start)
})()
