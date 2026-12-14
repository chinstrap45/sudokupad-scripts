// ==UserScript==
// @name         SudokuPad Auto Rules Resizer
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.7.103
// @author       ChinStrap
// @description  Fits SudokuPad's rules to the screen in landscape: the rules pane uses the room the page has to spare before it shrinks the text, and you can resize it by hand.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-rules-resizer.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/auto-rules-resizer.user.js
// ==/UserScript==

// Credit: Auto Rules Resizer grew from Nell Gwyn's SudokuPad-ResizeRules 0.1.5. It takes from that script:
//   - the two drag corners and the way each grows the pane (top-right grows it right and up, bottom-left left and down);
//   - the cyan corner;
//   - the font + and - buttons;
//   - the smallest pane a drag allows, 15 x 7 rem.

(function boot () {
  'use strict'

  // GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
  const VERSION = '0.7.103'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'auto-rules-resizer'
  const SCRIPT_NAME = 'Auto Rules Resizer'
  // Every class starts with CLASS_PREFIX, and every id but the dialog's with ID; live tests and Dark Page name both.
  const CLASS_PREFIX = 'rules-resizer-'
  const ID = 'auto-rules-resizer'
  const FONT_BAR_ID = `${ID}-font`
  const EDGE_PX = 8
  const MIN_FONT_RATIO = 0.7
  const MAX_FONT_RATIO = 1.5
  const READABLE_CHARS = 90
  const REM_PX = 16
  const RULES_MIN = { width: 15 * REM_PX, height: 7 * REM_PX } // css px, where EDGE_PX is visual px
  const RESIZE_MS = 100
  const RULES_CORNERS = ['ur', 'dl']

  /** @typedef {{ width: number, height: number }} Size */
  /** @typedef {{ w: number, h: number, x: number, y: number }} Drag A drag of the pane's corner, in visual px. */
  /** @typedef {{ fontOffsetPx: number, box: Drag }} Sizing */
  /** @typedef {(el: Element) => CSSStyleDeclaration} GetStyle */

  // `fits` must be true up to some size and false past it.
  /**
   * @param {(size: number) => boolean} fits
   * @param {number} min
   * @param {number} max
   */
  function largestSize (fits, min, max) {
    let lo = min
    let hi = max
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (fits(mid)) lo = mid
      else hi = mid - 1
    }
    return lo
  }

  const isLimit = ({ floor }, px) => Number.isInteger(px) && px >= floor

  // A blank box is no limit; anything else that is not a whole number of px at or above the floor throws, so Save says so and stays open.
  /**
   * @param {string} text
   * @param {{ label: string, floor: number }} limit
   */
  function limitFromBox (text, limit) {
    if (text.trim() === '') return null
    const px = Number(text)
    if (!isLimit(limit, px)) throw new Error(`${limit.label} must be a whole number of pixels, ${limit.floor} or more`)
    return px
  }

  // The reader of a saved limit: a whole number of pixels, or null for none; a string or boolean is not one. One below its floor,
  // saved before the floor was raised, reads as the floor.
  const savedLimit = (floor) => (data) => (data === null ? null : Number.isInteger(data) ? Math.max(data, floor) : undefined)

  // The reader of a pasted limit is strict, as the dialog is: one below its floor is refused (undefined), not raised to it.
  const pastedLimit = (limit) => (data) => (data === null || isLimit(limit, data) ? data : undefined)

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
  // `floor` is the pane's drag floor: a limit below it would leave a pane the rules cannot be read in. Each limit is kept in the store's
  // envelope; no limit is no key, so a fresh install saves nothing.
  const LIMITS = [
    { name: 'maxWidth', key: 'AutoRulesResizer_maxWidth', floor: RULES_MIN.width, label: 'Max auto width', hint: `The widest the automatic fit makes the rules, ${RULES_MIN.width} px or more.`, inputId: `${ID}-max-width` },
    { name: 'maxHeight', key: 'AutoRulesResizer_maxHeight', floor: RULES_MIN.height, label: 'Max auto height', hint: `The tallest the automatic fit makes the rules, ${RULES_MIN.height} px or more.`, inputId: `${ID}-max-height` }
  ].map((limit) => ({ ...limit, fallback: null, read: savedLimit(limit.floor), envelope: { load: loadEnveloped, save: saveEnveloped } }))

  const noLimits = () => tableDefaults(LIMITS)

  /** @param {Store} store */
  const readLimits = (store) => readTable(LIMITS, store)

  /**
   * @param {Store} store
   * @param {Record<string, unknown>} limits
   */
  const saveLimits = (store, limits) => saveTable(store, LIMITS, limits)

  const READERS = pasteReaders(LIMITS.map((limit) => ({ ...limit, read: pastedLimit(limit) })))

  // null is no limit, so a paste can clear one.
  /** @param {Store} store */
  const copiedSettings = (store) => JSON.stringify(copiedTable(LIMITS, store))

  /** @param {{ rulesTop: number, containerBottom: number, viewportBottom: number, paddingBottom: number }} edges */
  function rulesRoom ({ rulesTop, containerBottom, viewportBottom, paddingBottom }) {
    return Math.max(0, Math.min(containerBottom, viewportBottom) - paddingBottom - rulesTop)
  }

  // The nearest ancestor that clips or scrolls its overflow, else the direct parent, so no selector chain of
  // SudokuPad's is hard-coded.
  /**
   * @param {HTMLElement} rules
   * @param {GetStyle} getStyle
   */
  function rulesContainer (rules, getStyle) {
    for (let el = rules.parentElement; el && el.tagName !== 'BODY'; el = el.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getStyle(el).overflowY)) return el
    }
    return rules.parentElement
  }

  // The widest the automatic fit may make the pane. `scale` is visual px per css px: SudokuPad scales the whole
  // controls column. Nothing sits right of the pane, so the space up to the window's edge is the pane's to take.
  /** @param {{ natural: number, rulesLeft: number, scale: number, viewportWidth: number, maxWidth?: number | null }} pane */
  function rulesWidth ({ natural, rulesLeft, scale, viewportWidth, maxWidth = null }) {
    if (!(scale > 0)) return natural
    const edge = Math.floor((viewportWidth - rulesLeft - EDGE_PX) / scale)
    return Math.max(natural, maxWidth === null ? edge : Math.min(edge, maxWidth))
  }

  /**
   * @param {(size: number) => boolean} fits
   * @param {number} ownPx
   */
  function autoFontPx (fits, ownPx) {
    const floor = ownPx * MIN_FONT_RATIO
    if (fits(ownPx)) {
      const px = largestSize(fits, Math.ceil(ownPx), Math.floor(ownPx * MAX_FONT_RATIO))
      return px > ownPx && fits(px) ? px : ownPx
    }
    const px = largestSize(fits, Math.ceil(floor), Math.floor(ownPx))
    return px < ownPx && fits(px) ? px : floor
  }

  /**
   * @param {number} autoPx
   * @param {number} fontOffsetPx
   * @param {number} ownPx
   */
  function offsetFontPx (autoPx, fontOffsetPx, ownPx) {
    return Math.min(ownPx * MAX_FONT_RATIO, Math.max(ownPx * MIN_FONT_RATIO, autoPx + fontOffsetPx))
  }

  // The floor and cap are products, which a font reached by adding a saved offset can miss by a rounding error.
  const FONT_END_SLACK_PX = 0.01

  /**
   * @param {number} fontPx
   * @param {number} ownPx
   */
  const fontEndsAt = (fontPx, ownPx) => ({ smaller: fontPx - ownPx * MIN_FONT_RATIO < FONT_END_SLACK_PX, larger: ownPx * MAX_FONT_RATIO - fontPx < FONT_END_SLACK_PX })

  // The pane's max-height is the room or a drag's, so a size fits when the rules take no more than the room.
  const fitsRoom = (rules, room) => rules.scrollHeight <= Math.min(room, rules.clientHeight)

  function fitRulesFont (rules, room, ownPx, fontOffsetPx) {
    const fits = (n) => {
      rules.style.fontSize = `${n}px`
      return fitsRoom(rules, room)
    }
    const autoPx = autoFontPx(fits, ownPx)
    const fontPx = offsetFontPx(autoPx, fontOffsetPx, ownPx)
    rules.style.fontSize = `${fontPx}px`
    return { fontPx, fontOffsetPx: fontPx - autoPx }
  }

  // The pane has all the height already; `fits(width, font)` is true from some width up. The order is width first, at
  // SudokuPad's font, then a smaller font at the widest width, then the scroll. Rules that fit at SudokuPad's font may
  // grow it, and the large A then widens for the bigger font. Rules that scroll even at 70% get only the `readable(font)` width,
  // because a wider pane would shorten the scroll and lengthen every line.
  /** @param {{ natural: number, widthLimit: number, ownPx: number, fontOffsetPx: number, fits: (width: number, fontPx: number) => boolean, readable?: (fontPx: number) => number }} pane */
  function autoPaneFit ({ natural, widthLimit: limit, ownPx, fontOffsetPx, fits, readable = () => Infinity }) {
    const narrowest = (from, fitsAt) => limit - largestSize((slack) => fitsAt(limit - slack), 0, limit - from)
    // `fontOffsetPx` comes back as the offset that took effect, so a press the floor or cap cancelled is not kept. At the floor or
    // cap that is a fraction of a px.
    const offset = (autoPx) => {
      const fontPx = offsetFontPx(autoPx, fontOffsetPx, ownPx)
      return { fontPx, fontOffsetPx: fontPx - autoPx }
    }
    if (!fits(limit, ownPx)) {
      const autoPx = autoFontPx((n) => fits(limit, n), ownPx)
      const font = offset(autoPx)
      return { width: fits(limit, autoPx) ? limit : Math.max(natural, Math.min(limit, readable(font.fontPx))), ...font }
    }
    let width = fits(natural, ownPx) ? natural : narrowest(natural, (w) => fits(w, ownPx))
    const font = offset(autoFontPx((n) => fits(width, n), ownPx))
    if (font.fontOffsetPx > 0 && !fits(width, font.fontPx)) width = narrowest(width, (w) => fits(w, font.fontPx))
    return { width, ...font }
  }

  // Automatic hyphens only in a pane narrower than this (css px, about 35 characters a line at SudokuPad's font): a long word there
  // would otherwise break at any letter or overflow, and a wide pane has room to wrap at spaces. Set here, with the width, so every fit
  // measures the text as it will be set.
  const NARROW_PANE_PX = 360
  function setPaneWidth (rules, width, natural) {
    rules.style.hyphens = width < NARROW_PANE_PX ? 'auto' : 'manual'
    if (width === natural) Object.assign(rules.style, { boxSizing: '', maxWidth: '', width: '' })
    else Object.assign(rules.style, { boxSizing: 'border-box', maxWidth: 'none', width: `${width}px` })
  }

  // A drag is {w, h, x, y} in visual px: extra width, extra height, and how far the controls column moved. The
  // top-right corner ("ur") grows the pane right and up, moving the controls up; the bottom-left ("dl") grows
  // it left and down, moving them left. The controls move by what the pane grew, not by the pointer, so a
  // stopped corner stays under it. Where the window and the board stop a drag is `clampDrag`'s, at each fit.
  const noRulesDrag = () => ({ w: 0, h: 0, x: 0, y: 0 })
  /**
   * @param {Drag} box
   * @param {string} corner
   * @param {number} dx
   * @param {number} dy
   * @param {Size} paneSize
   * @param {Size} minSize
   */
  function dragRulesBox (box, corner, dx, dy, paneSize, minSize) {
    if (!RULES_CORNERS.includes(corner)) throw new Error(`the rules pane has no corner "${corner}"`)
    const ur = corner === 'ur'
    // The floor stops a shrink; it never grows a pane that SudokuPad laid out smaller.
    const growW = Math.max(ur ? dx : -dx, Math.min(0, minSize.width - paneSize.width))
    const growH = Math.max(ur ? -dy : dy, Math.min(0, minSize.height - paneSize.height))
    return {
      w: box.w + growW,
      h: box.h + growH,
      x: ur ? box.x : box.x - growW,
      y: ur ? box.y - growH : box.y
    }
  }

  // The drag as far as the layout allows now, which can be less than when it was made (a smaller window, a
  // board that moved): the controls column stays inside the window and the pane clear of the board. `pane` is
  // the undragged pane's visual left and right at its fitted width, `column` the undragged controls column's
  // visual top and bottom.
  /**
   * @param {Drag} box
   * @param {{ pane: { left: number, right: number }, column: { top: number, bottom: number }, boardRight: number, viewport: Size }} layout
   */
  function clampDrag (box, { pane, column, boardRight, viewport }) {
    // A move right or down starts with a shrink of the same size, which keeps the column where it was; a later grow at the other corner breaks that pairing. `fitRulesPane` gives back what passes the window's edge on the right; the bottom is paid for here, below.
    const x = Math.max(box.x, boardRight - pane.left)
    const y = Math.max(box.y, -column.top)
    return {
      w: Math.min(box.w, Math.max(0, viewport.width - EDGE_PX - pane.right) - x),
      // Room below the column, less its downward move (`y`, from a shrink): negative when the column has no room for that move, and the pane gives that much up (#1189).
      h: Math.min(box.h, viewport.height - column.bottom - y),
      x,
      y
    }
  }

  /** @param {{ width: number, room: number, box: Drag, scale: number }} pane */
  function draggedPane ({ width, room, box, scale }) {
    return {
      width: box.w ? Math.max(Math.min(RULES_MIN.width, width), width + box.w / scale) : width,
      room: box.h ? Math.max(Math.min(RULES_MIN.height, room), room + box.h / scale) : room
    }
  }

  const SIZING_KEY_PREFIX = 'AutoRulesResizer_sizing_'
  const noSizing = () => ({ fontOffsetPx: 0, box: noRulesDrag() })
  const isDefaultSizing = ({ fontOffsetPx, box }) => fontOffsetPx === 0 && Object.values(box).every((n) => n === 0)

  // Saved as `{ nudgePx, box }`: `nudgePx` is the font offset's name from when the key was first written, kept so saved sizings still read.
  // The offset is any finite number, since one stopped at the floor or cap is a fraction of a px.
  function savedPuzzleSizing (data) {
    if (!isPlainObject(data) || !Number.isFinite(data.nudgePx) || !isPlainObject(data.box)) return undefined
    const { w, h, x, y } = data.box
    return [w, h, x, y].every(Number.isFinite) ? { fontOffsetPx: data.nudgePx, box: { w, h, x, y } } : undefined
  }

  const SIZING_INDEX_KEY = 'AutoRulesResizer_index'
  const SIZING_KIND = { prefix: SIZING_KEY_PREFIX, indexKey: SIZING_INDEX_KEY, read: savedPuzzleSizing }
  const UNREADABLE_COPY = /_unreadable\d*$/

  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  const loadSizing = (store, puzzle) => loadIndexed(store, SIZING_KIND, puzzle) ?? noSizing()

  /**
   * @param {Store} store
   * @param {string} puzzle
   */
  function openSizing (store, puzzle) {
    const sizing = loadSizing(store, puzzle)
    if (!isDefaultSizing(sizing)) writeSizing(store, puzzle, sizing)
    return sizing
  }

  // The first run with an index: every sizing saved before it is listed, in the order `storageKeys` (the page's localStorage keys, whatever profile prefix
  // SudokuPad puts on them) gave them, since nothing says which is oldest. Nothing is removed; the next save trims the list to the newest 50.
  /**
   * @param {Store} store
   * @param {string[]} storageKeys
   */
  function adoptSizings (store, storageKeys) {
    if (store.getData(SIZING_INDEX_KEY) !== null) return
    const puzzles = storageKeys
      .filter((key) => !UNREADABLE_COPY.test(key))
      .map((key) => (key.includes(SIZING_KEY_PREFIX) ? key.slice(key.indexOf(SIZING_KEY_PREFIX) + SIZING_KEY_PREFIX.length) : ''))
      .filter((puzzle) => puzzle !== '' && store.getData(SIZING_KEY_PREFIX + puzzle) !== null)
    if (puzzles.length > 0) store.setData(SIZING_INDEX_KEY, [...new Set(puzzles)])
  }

  function writeSizing (store, puzzle, sizing) {
    const { w, h, x, y } = sizing.box
    saveIndexed(store, SIZING_KIND, puzzle, { nudgePx: sizing.fontOffsetPx, box: { w, h, x, y } })
  }

  /**
   * @param {Store} store
   * @param {string} puzzle
   * @param {Sizing} sizing
   */
  const saveSizing = (store, puzzle, sizing) => (isDefaultSizing(sizing) ? forgetIndexed(store, SIZING_KIND, puzzle) : writeSizing(store, puzzle, sizing))

  // `part` is saved as the fit applied it, so a press the floor or cap cancelled, or a drag past the board, is not kept; a fit that bailed
  // (null) leaves the saved sizing as it was. `save` false fits without writing, for a change saved later (#1229).
  /**
   * @param {Store} store
   * @param {{ puzzle: string, wanted: Sizing, applied: Sizing }} now
   * @param {keyof Sizing} part
   * @param {(applied: any) => unknown} change
   * @param {() => Sizing | null} fit
   * @param {boolean} [save]
   */
  function stepSizing (store, now, part, change, fit, save = true) {
    const before = now.wanted
    now.wanted = { ...before, [part]: change(now.applied[part]) }
    const applied = fit()
    if (!applied) {
      now.wanted = before
      return
    }
    now.wanted = { ...now.wanted, [part]: applied[part] }
    if (save) saveSizing(store, now.puzzle, now.wanted)
  }

  // SudokuPad's own rule in App.resize.
  /** @param {{ width: number, height: number }} gameRect */
  const isLandscape = (gameRect) => gameRect.width > gameRect.height

  const FIT_STYLES = ['overflowWrap', 'width', 'maxWidth', 'boxSizing', 'fontSize', 'maxHeight', 'minHeight', 'overflowY', 'hyphens', 'paddingTop', 'paddingBottom', 'borderTop', 'borderBottom']

  // SudokuPad's top and bottom padding scroll with the text, so a scrolled line would pass under the font bar and the corners that sit
  // in them. A transparent border as wide holds still, and the text is clipped at it; the layout is the same, so it goes on after the fit.
  function holdPadding (rules, padding) {
    for (const side of ['Top', 'Bottom']) {
      if (!(padding[side] > 0)) continue
      rules.style[`border${side}`] = `${padding[side]}px solid transparent`
      rules.style[`padding${side}`] = '0px'
    }
  }

  /**
   * @param {HTMLElement} rules
   * @param {HTMLElement} controls
   */
  function clearFit (rules, controls) {
    for (const k of FIT_STYLES) rules.style[k] = ''
    controls.style.translate = ''
  }

  // Fits the pane to the room below it and the page's spare height, at SudokuPad's width, widening only as the rules need,
  // and returns the font offset and the drag it applied, and the ends the shown font is at. The spare height is what the controls column, as SudokuPad laid it out, has above it
  // down to `pageTop` and below it to the window's bottom: a taller pane lifts the column by what would run off the window.
  // Without `useSpare` (the refit is off, so SudokuPad would measure the taller pane) the pane keeps its room. `limits` cap the automatic fit, never a drag.
  // The rules' first line starts at least `topClear` visual px below the pane's top, and the last ends at least `bottomClear` above its bottom. Returns null when the
  // pane is not shown, with the fit taken off, or has no room yet, with the last fit put back.
  /**
   * @param {{ rules: HTMLElement, container: Element, controls: HTMLElement, getStyle: GetStyle, viewport: Size, pageTop: number, useSpare: boolean,
   *   boardRight: number, topClear: number, bottomClear: number, fontOffsetPx: number, box: Drag, limits?: Record<string, any>, readable?: (fontPx: number) => number }} pane
   */
  function fitRulesPane ({ rules, container, controls, getStyle, viewport, pageTop, useSpare, boardRight, topClear, bottomClear, fontOffsetPx, box, limits = noLimits(), readable }) {
    const before = FIT_STYLES.map((k) => rules.style[k])
    const movedBefore = controls.style.translate
    // Measure the pane as SudokuPad laid it out: the container wraps the pane, so a room read under the last
    // fit's larger font or wider box is that fit's own height, and every fit would grow the pane again.
    clearFit(rules, controls)
    rules.style.overflowWrap = 'anywhere' // measure a long unbroken word honestly
    const natural = rules.offsetWidth
    if (!(natural > 0)) { // SudokuPad hides the pane of a puzzle with no rules
      clearFit(rules, controls)
      return null
    }
    const home = rules.getBoundingClientRect()
    const column = controls.getBoundingClientRect()
    const scale = home.width / natural
    const ownPx = parseFloat(getStyle(rules).fontSize)
    // SudokuPad scales its padding with the column, and the font bar and the corners that sit in it are not scaled.
    // Whole css px: the padding becomes a border, whose width the browser rounds down.
    const padding = { Top: Math.max(parseFloat(getStyle(rules).paddingTop), Math.ceil(topClear / scale)), Bottom: Math.max(parseFloat(getStyle(rules).paddingBottom), Math.ceil(bottomClear / scale)) }
    const visualRoom = rulesRoom({
      rulesTop: home.top,
      containerBottom: container.getBoundingClientRect().bottom,
      viewportBottom: viewport.height,
      paddingBottom: parseFloat(getStyle(container).paddingBottom) || 0
    })
    if (!(visualRoom > 0)) { // before layout, or a collapsed container: keep the last fit until the next one
      FIT_STYLES.forEach((k, n) => { rules.style[k] = before[n] })
      controls.style.translate = movedBefore
      return null
    }
    // The container's own slack below the pane is part of the column already, so the spare height adds only what is left of it.
    const spare = useSpare ? Math.max(0, column.top - pageTop + viewport.height - column.bottom - Math.max(0, visualRoom - home.height)) : 0
    const room = (visualRoom + spare) / scale
    const autoRoom = limits.maxHeight === null ? room : Math.min(room, limits.maxHeight)
    // SudokuPad caps the pane at 14rem: the fit may use the whole room, never less than SudokuPad gives, and a
    // max auto height holds the pane itself.
    const paneMax = Math.max(room, parseFloat(getStyle(rules).maxHeight) || 0)
    // Before the search, which measures the text with them.
    rules.style.paddingTop = `${padding.Top}px`
    rules.style.paddingBottom = `${padding.Bottom}px`
    rules.style.maxHeight = `${limits.maxHeight === null ? paneMax : Math.min(paneMax, limits.maxHeight)}px`
    const fitsAt = (width, font) => {
      setPaneWidth(rules, width, natural)
      rules.style.fontSize = `${font}px`
      return fitsRoom(rules, autoRoom)
    }
    const { width, fontPx, fontOffsetPx: appliedOffset } = autoPaneFit({
      natural,
      widthLimit: rulesWidth({ natural, rulesLeft: home.left, scale, viewportWidth: viewport.width, maxWidth: limits.maxWidth }),
      ownPx,
      fontOffsetPx,
      fits: fitsAt,
      readable
    })
    fitsAt(width, fontPx) // the search left the pane at its last try, and the lift is measured on the chosen size
    // A pane taller than SudokuPad's runs the column off the window's bottom: it is lifted by that much, and a drag adds to the lift.
    const lift = Math.max(0, Math.ceil(controls.getBoundingClientRect().bottom - viewport.height))
    if (lift) controls.style.translate = `0px ${-lift}px`
    let applied = clampDrag(box, {
      pane: { left: home.left, right: home.left + width * scale },
      column: controls.getBoundingClientRect(),
      boardRight,
      viewport
    })
    if (applied.x > 0) {
      // A shrink moves the column right by as much, and a column wider than the shrunk pane (Auto Color Cells' button makes it so) then runs past the
      // window's edge: the shrink gives back what passes EDGE_PX from it, or where SudokuPad had the column's edge, if that was further out.
      setPaneWidth(rules, draggedPane({ width, room: autoRoom, box: applied, scale }).width, natural)
      controls.style.translate = `${applied.x}px ${-lift}px`
      const back = Math.min(applied.x, Math.max(0, Math.ceil(controls.getBoundingClientRect().right - Math.max(viewport.width - EDGE_PX, column.right))))
      applied = { ...applied, w: applied.w + back, x: applied.x - back }
      controls.style.translate = lift ? `0px ${-lift}px` : ''
      setPaneWidth(rules, width, natural) // the trial narrowed the pane; the drag's height is read on the fitted one
    }
    // A drag adds to the fitted pane's height: a drag that started from SudokuPad's own height would shrink a pane the fit had grown.
    const dragging = Boolean(applied.w || applied.h)
    const sideways = Boolean(applied.w && !applied.h)
    const startRoom = dragging ? rules.offsetHeight : autoRoom
    const sized = draggedPane({ width, room: startRoom, box: applied, scale })
    // The floor holds the pane taller than a stored shrink asks once a smaller font (the small A) has shortened the fitted pane the shrink is taken from; the column moves only by what the pane gave up, or it ends below the window's bottom (#1015).
    const held = Math.max(0, Math.round((sized.room - startRoom) * scale - applied.h))
    if (applied.h < 0 && held) applied = { ...applied, h: applied.h + held, y: applied.y - Math.min(held, Math.max(0, applied.y)) }
    if (dragging) rules.style.maxHeight = `${sized.room}px`
    if (applied.x || applied.y || lift) controls.style.translate = `${applied.x}px ${applied.y - lift}px`
    setPaneWidth(rules, sized.width, natural)
    // The shown font and the offset that gave it: a dragged pane's own, unless a sideways drag holds it to the fitted one.
    let shown = { fontPx, fontOffsetPx: appliedOffset }
    if (dragging) {
      const dragged = fitRulesFont(rules, sized.room, ownPx, fontOffsetPx)
      // The text may shrink to the held height, never grow into it.
      if (!sideways || dragged.fontPx <= fontPx) shown = dragged
    }
    rules.style.fontSize = `${shown.fontPx}px`
    if (sideways) {
      // A wider pane reflows to fewer lines; the height stays, with blank space below the text (Chris, 2026-11-08).
      rules.style.minHeight = `${startRoom}px`
      rules.style.minHeight = `${startRoom - (rules.offsetHeight - startRoom)}px`
    }
    // SudokuPad sets `overflow-y: scroll`, which draws an empty track beside rules that fit.
    if (rules.scrollHeight <= rules.clientHeight) rules.style.overflowY = 'auto'
    holdPadding(rules, padding)
    return { fontOffsetPx: shown.fontOffsetPx, box: applied, fontEnds: fontEndsAt(shown.fontPx, ownPx) }
  }

  /**
   * @param {() => unknown} fn
   * @param {number} ms
   * @param {(fn: () => void, ms: number) => unknown} [schedule]
   * @param {(timer: any) => void} [cancel]
   */
  function makeTrailing (fn, ms, schedule = setTimeout, cancel = clearTimeout) {
    let timer = null
    return () => {
      cancel(timer)
      timer = schedule(() => {
        timer = null
        fn()
      }, ms)
    }
  }

  // A hand dragging sideways drifts a few px up or down.
  const VERTICAL_DEAD_PX = 4

  // Move and release are heard on the window, so a fast drag that outruns the corner holds. `onEnd(committed)` runs once when the drag ends:
  // true for a release after a move, false for a release with no move, Escape or a lost pointer (#1229).
  /**
   * @param {HTMLElement} corner
   * @param {PageWindow} win
   * @param {(dx: number, dy: number) => void} onMove
   * @param {(on: boolean) => void} onActive
   * @param {(committed: boolean) => unknown} [onEnd]
   */
  function watchCornerDrag (corner, win, onMove, onActive, onEnd = () => {}) {
    corner.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      let x = e.clientX
      let y = e.clientY
      let inDeadZone = true
      let moved = false
      const finish = (committed) => {
        stop()
        win.removeEventListener('keydown', escape, CAPTURE)
        onActive(false)
        onEnd(committed)
      }
      const escape = (k) => {
        if (k.key !== 'Escape') return
        k.preventDefault()
        k.stopPropagation()
        finish(false)
      }
      const stop = trackPointer(win, {
        move: (m) => {
          const dx = m.clientX - x
          x = m.clientX
          if (Math.abs(m.clientY - e.clientY) >= VERTICAL_DEAD_PX) inDeadZone = false
          const dy = inDeadZone ? 0 : m.clientY - y
          if (!inDeadZone) y = m.clientY
          if (dx || dy) {
            moved = true
            onMove(dx, dy)
          }
        },
        end: (up) => finish(moved && up.type === 'pointerup')
      })
      win.addEventListener('keydown', escape, CAPTURE)
      onActive(true)
    })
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
  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    fit: {
      label: 'rules fit',
      needs: { 'Framework.getApp': 'function', 'Framework.app.puzzle': 'object' },
      onSkip () {
        const rules = rulesPane()
        const controls = controlsColumn()
        if (rules && controls) takeOffFit(rules, controls)
        showControls(false)
      }
    },
    refit: { label: 'rules refit', needs: { 'Framework.getApp': 'function', 'Framework.app.resize': 'function' } },
    sizing: {
      label: 'saved sizing',
      needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' }
    },
    savedMaxSize: { label: 'saved max size', needs: { 'Framework.getData': 'function' } },
    welcomeBar: welcomeBarFeature(SCRIPT_ID),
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
  const { fit: rulesFit, refit: rulesRefit, sizing: savedSizing, savedMaxSize, welcomeBar, settings: settingsEntry } = guard.features

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      READERS,
      VERSION,
      copiedSettings,
      pastedSettings,
      LIMITS,
      limitFromBox,
      readLimits,
      saveLimits,
      noLimits,
      autoPaneFit,
      largestSize,
      rulesRoom,
      rulesContainer,
      rulesWidth,
      autoFontPx,
      offsetFontPx,
      fitRulesPane,
      clearFit,
      dragRulesBox,
      clampDrag,
      draggedPane,
      loadSizing,
      saveSizing,
      stepSizing,
      noSizing,
      SIZING_KEY_PREFIX,
      SIZING_INDEX_KEY,
      openSizing,
      adoptSizings,
      noRulesDrag,
      isLandscape,
      makeTrailing,
      watchCornerDrag,
      lackingInternals,
      FEATURES,
      FONT_BAR_ID
    }
  }
  if (typeof document === 'undefined') return

  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })

  const CORNER_CLASS = `${CLASS_PREFIX}corner`
  const SHOWN_CLASS = `${CLASS_PREFIX}shown`
  const DRAG_CLASS = `${CLASS_PREFIX}dragging`
  // SudokuPad's rules pane pads its text by 16px, scaled with the controls column: the fit keeps the bottom at least this wide, so a corner this size sits in it, and the top wide enough for the font bar.
  const PANE_PADDING_PX = 16
  const FONT_BAR_GAP_PX = 1 // between the font bar and the rules' first line
  const CORNER_PX = PANE_PADDING_PX
  // WCAG 2.2 SC 2.5.8: a target is at least this many px each way. The A buttons are this tall and at least this wide. A corner's hit area reaches past it, outward from the pane and along
  // its side padding, so it covers neither the text nor the title ribbon above the pane.
  const TARGET_PX = 24
  const CORNER_CURSOR = { ur: 'ne-resize', dl: 'sw-resize' }
  const cornerId = (corner) => `${ID}-drag-${corner}`

  const COPY_ICON = '.rules-copy'
  // On the pane while it is fitted, so the fit measures the text as it will be set. A stylesheet rule, not inline, leaves a
  // reader's own text-spacing override the last word.
  const TEXT_CLASS = `${CLASS_PREFIX}text`

  // The corners and the font bar show while the pointer is over the pane, a corner or the bar, or a drag is under
  // way. They sit in the pane's padding, so the pointer never leaves the pane on its way to them.
  const SHOW_WHEN = `body.${SHOWN_CLASS}:is(.${DRAG_CLASS}, :has(.puzzle-rules:hover, .${CORNER_CLASS}:hover, #${FONT_BAR_ID}:hover))`

  // The A buttons are SudokuPad's own buttons in small: its light gray face, gray border, purple label and hover tint.
  // A grayed one is faded by opacity, which holds on Dark Page's button colors too.
  const STYLE = `
    #${FONT_BAR_ID} { position: fixed; z-index: 99999; display: none; visibility: hidden; gap: 4px; height: ${TARGET_PX}px; }
    #${FONT_BAR_ID} button { all: unset; box-sizing: border-box; height: 100%; min-width: ${TARGET_PX}px; padding: 0 4px; text-align: center;
      border: 1px solid #ccc; border-radius: 4px; cursor: pointer; background: #eee; color: ${SUDOKUPAD_PURPLE};
      font: 500 12px/${TARGET_PX - 2}px Roboto, Arial, sans-serif; }
    #${FONT_BAR_ID} button[data-step="1"] { font-size: 19px; }
    #${FONT_BAR_ID} button:hover:not([aria-disabled="true"]) { background: ${CONTROL_HOVER}; }
    #${FONT_BAR_ID} button[aria-disabled="true"] { opacity: .45; cursor: default; }
    .${CORNER_CLASS} { position: fixed; z-index: 99999; display: none; width: ${CORNER_PX}px; height: ${CORNER_PX}px;
      box-sizing: border-box; border-radius: 8px; background: rgba(85, 255, 255, .4); border: 1px dotted rgba(85, 255, 255, .8);
      touch-action: none; }
    .${CORNER_CLASS}::after { content: ''; position: absolute; width: ${TARGET_PX}px; height: ${TARGET_PX}px; }
    #${cornerId('ur')}::after { top: -1px; left: -1px; }
    #${cornerId('dl')}::after { bottom: -1px; right: -1px; }
    body.${SHOWN_CLASS} #${FONT_BAR_ID} { display: flex; }
    ${SHOW_WHEN} #${FONT_BAR_ID} { visibility: visible; }
    ${SHOW_WHEN} .${CORNER_CLASS} { display: block; }
    .puzzle-rules.${TEXT_CLASS} { line-height: 1.3; text-wrap: pretty; }
  `

  let limits = noLimits()

  let textWatch = null
  let watchedPane = null

  const getStyle = (el) => window.getComputedStyle(el)
  const rulesPane = () => /** @type {HTMLElement} */ (document.querySelector('.puzzle-rules'))
  const controlsColumn = () => document.getElementById('controls')
  // The sizing store reads null and drops a write once its feature is off, so a failing store leaves the fit running on the default.
  const sizingStore = guard.storeFor(savedSizing)

  // The current puzzle's sizing: `wanted` is the user's own, as saved, and `applied` what the last fit could apply of it in this window. A
  // fit changes only `applied`, so a narrower window or a roomier automatic size never rewrites what is saved.
  let sizing = { puzzle: null, wanted: noSizing(), applied: noSizing() }
  let adopted = false
  function currentSizing () {
    const puzzle = currentPuzzleKey()
    if (sizing.puzzle !== puzzle) {
      if (!adopted) {
        adopted = true
        adoptSizings(sizingStore, Object.keys(window.localStorage))
      }
      const wanted = openSizing(sizingStore, puzzle)
      sizing = { puzzle, wanted, applied: wanted }
    }
    return sizing
  }

  // The A buttons, a corner drag, a double click on a corner and Reset puzzle size are the only changes to a saved sizing. `change` takes the `part` the last fit applied
  // (`fontOffsetPx` or `box`), so a step starts from what is on the page.
  function changeSizing (part, change, save = true) {
    const now = currentSizing()
    stepSizing(sizingStore, now, part, change, fitPage, save)
  }

  /** @param {(wanted: any) => any} [restore] */
  function restoreSizing (restore = noSizing) {
    const now = currentSizing()
    now.wanted = restore(now.wanted)
    fitPage()
    saveSizing(sizingStore, now.puzzle, now.wanted)
  }

  const withoutBox = (wanted) => ({ ...wanted, box: noRulesDrag() })

  function installFontBar () {
    const bar = document.createElement('div')
    bar.id = FONT_BAR_ID
    for (const step of [-1, 1]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = 'A'
      button.setAttribute('data-step', String(step))
      button.title = step > 0 ? 'Larger rules font' : 'Smaller rules font'
      button.setAttribute('aria-label', button.title)
      // A grayed button is not `disabled`, which could let its press through to the board; the step is skipped here, or it would save over an offset a roomier window can apply.
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-disabled') !== 'true') rulesFit.run(() => changeSizing('fontOffsetPx', (px) => px + step))
      })
      bar.appendChild(button)
    }
    // SudokuPad stops `mousedown` on the buttons it knew at startup; this bar comes later and sits within a cell of the grid, so a press would reach its board.
    bar.addEventListener('mousedown', (event) => event.stopPropagation())
    document.body.appendChild(bar)
  }

  /** @param {{ smaller: boolean, larger: boolean }} ends */
  function grayFontButtons (ends) {
    for (const button of /** @type {HTMLCollectionOf<HTMLElement>} */ (document.getElementById(FONT_BAR_ID).children)) {
      button.setAttribute('aria-disabled', String(button.getAttribute('data-step') === '1' ? ends.larger : ends.smaller))
    }
  }

  function installCorner (corner) {
    const el = document.createElement('div')
    el.id = cornerId(corner)
    el.className = CORNER_CLASS
    el.style.cursor = CORNER_CURSOR[corner]
    // The box at the press, which Escape and a lost pointer put back. A drag fits on each move but saves once, on release (#1229).
    let pressed = null
    watchCornerDrag(el, window, (dx, dy) => dragRules(corner, dx, dy), (on) => {
      document.body.classList.toggle(DRAG_CLASS, on)
      if (on) rulesFit.run(() => { pressed = { now: currentSizing(), box: currentSizing().wanted.box } })
    }, (committed) => rulesFit.run(() => {
      const { now, box } = pressed
      if (committed) saveSizing(sizingStore, now.puzzle, now.wanted)
      else if (now.wanted.box !== box) {
        now.wanted = { ...now.wanted, box }
        fitPage()
      }
    }))
    el.addEventListener('dblclick', () => rulesFit.run(() => restoreSizing(withoutBox)))
    document.body.appendChild(el)
  }

  // Sizes are passed in: a corner hidden until hover measures 0 x 0.
  function place (el, left, top, width, height) {
    el.style.left = `${Math.max(0, Math.min(left, window.innerWidth - width))}px`
    el.style.top = `${Math.max(0, Math.min(top, window.innerHeight - height))}px`
  }

  // The font bar sits in the pane's top padding at its top-left corner, which a widening pane leaves where it is,
  // so it covers neither the title ribbon above the pane nor a line of the rules. It starts right of SudokuPad's
  // copy-rules icon, which hangs over that corner.
  function placeControls (rules) {
    const r = rules.getBoundingClientRect()
    const bar = document.getElementById(FONT_BAR_ID)
    const copyIcon = document.querySelector(COPY_ICON)
    place(bar, r.left + (copyIcon ? copyIcon.getBoundingClientRect().width : 0), r.top, bar.offsetWidth, bar.offsetHeight)
    place(document.getElementById(cornerId('ur')), r.right - CORNER_PX, r.top, CORNER_PX, CORNER_PX)
    place(document.getElementById(cornerId('dl')), r.left, r.bottom - CORNER_PX, CORNER_PX, CORNER_PX)
  }

  function showControls (on) {
    document.body.classList.toggle(SHOWN_CLASS, on)
  }

  // Other SudokuPad features write into the pane after it is shown, some without a layout pass (a support link, emoji images).
  // The observer follows the pane if SudokuPad replaces it. Not the attributes: the fit's own writes are styles.
  function watchText (rules) {
    if (!textWatch || rules === watchedPane) return
    textWatch.disconnect()
    textWatch.observe(rules, { childList: true, subtree: true, characterData: true })
    watchedPane = rules
  }

  function readingPlace (rules) {
    if (rules.scrollTop === 0) return null
    const r = rules.getBoundingClientRect()
    const style = getStyle(rules)
    const caret = document.caretPositionFromPoint?.(r.left + (parseFloat(style.paddingLeft) || 0) + 2, contentTop(rules) + 2)
    const at = caret && rules.contains(caret.offsetNode) ? { node: caret.offsetNode, offset: caret.offset } : null
    const line = at ? lineTop(at) : null
    return line === null ? null : { ...at, above: contentTop(rules) - line }
  }

  // Below the border the fit holds the top padding in.
  function contentTop (rules) {
    return rules.getBoundingClientRect().top + rules.clientTop + (parseFloat(getStyle(rules).paddingTop) || 0)
  }

  // The top of the line holding a position: the character after it in a text node, else the element at it, which is the
  // break of a blank line. Null where the position has no box.
  function lineTop ({ node, offset }) {
    let box
    if (node.nodeType === window.Node.TEXT_NODE) {
      const range = document.createRange()
      range.setStart(node, offset)
      range.setEnd(node, offset < node.length ? offset + 1 : offset)
      box = range.getBoundingClientRect()
    } else {
      const child = node.childNodes[offset]
      if (child?.nodeType !== window.Node.ELEMENT_NODE) return null
      box = child.getBoundingClientRect()
    }
    return box.height > 0 ? box.top : null
  }

  function keepReadingPlace (rules, place) {
    if (!place) return
    const line = lineTop(place)
    if (line === null) return
    rules.scrollTop += (line - (contentTop(rules) - place.above)) / paneScale(rules)
  }

  // Visual px per css px of the pane: SudokuPad scales the whole controls column.
  const paneScale = (rules) => (rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1)

  // The pane's width in css px that sets the rules' average character READABLE_CHARS wide at `fontPx`. The average is the
  // rules' own, measured as a canvas sets them, so it holds for any font and any text.
  function readableWidth (rules, fontPx) {
    const style = getStyle(rules)
    const context = document.createElement('canvas').getContext('2d')
    context.font = `${style.fontStyle} ${style.fontWeight} ${fontPx}px ${style.fontFamily}`
    const text = rules.textContent
    const average = text.length > 0 ? context.measureText(text).width / text.length : 0
    const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']
    return Math.ceil(READABLE_CHARS * average + sides.reduce((sum, k) => sum + (parseFloat(style[k]) || 0), 0))
  }

  function takeOffFit (rules, controls) {
    clearFit(rules, controls)
    rules.classList.remove(TEXT_CLASS)
  }

  // `given` is the reading place kept from before the fit came off: null is nothing to keep, and undefined reads the pane's current place.
  function fitPage (given) {
    let fitted = null
    rulesFit.run(() => {
      const rules = rulesPane()
      const controls = controlsColumn()
      if (!rules || !controls) return
      const game = document.querySelector('.game')
      if (!game || !isLandscape(game.getBoundingClientRect())) {
        takeOffFit(rules, controls)
        showControls(false)
        return
      }
      const board = document.getElementById('board')
      const now = currentSizing()
      const place = given === undefined ? readingPlace(rules) : given // before the text class and the fit change the layout
      rules.classList.add(TEXT_CLASS)
      const applied = fitRulesPane({
        rules,
        container: rulesContainer(rules, getStyle),
        controls,
        getStyle,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        pageTop: game.getBoundingClientRect().top,
        useSpare: !rulesRefit.off,
        boardRight: board ? board.getBoundingClientRect().right : 0,
        topClear: TARGET_PX + FONT_BAR_GAP_PX,
        bottomClear: CORNER_PX,
        fontOffsetPx: now.wanted.fontOffsetPx,
        box: now.wanted.box,
        limits,
        readable: (fontPx) => readableWidth(rules, fontPx)
      })
      if (applied) {
        fitted = now.applied = applied
        grayFontButtons(applied.fontEnds)
      }
      keepReadingPlace(rules, place)
      rulesRefit.run(() => watchText(rules))
      showControls(Boolean(applied))
      if (applied) placeControls(rules)
    })
    return fitted
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the limits at startup. They are written only from the dialog, so a write that
  // fails reaches its status line with the feature still on.
  const limitStore = guard.storeFor(savedMaxSize)
  const snapshotSave = () => snapshotStore(limitStore, tableKeys(LIMITS), () => {
    const was = limits
    return () => { limits = was }
  })

  function openDialog () {
    const row = ({ name, label, hint, floor, inputId }) => `<label for="${inputId}">${label}</label>` +
      `<input type="number" id="${inputId}" min="${floor}" step="1" placeholder="no limit" value="${limits[name] ?? ''}" style="width:7em">` +
      `<span>px</span>${refusalSlot(inputId, 'grid-column:2/-1;margin-top:-2px')}<small style="grid-column:1/-1;margin:-4px 0 6px">${hint}</small>`
    // A number box holding text that is no number reads '', which would pass for blank.
    const boxText = ({ inputId }) => {
      const box = /** @type {HTMLInputElement} */ (document.getElementById(inputId))
      return box.validity.badInput ? 'not a number' : box.value
    }
    // Both boxes are read before either is refused, so one Save shows everything there is to fix.
    const typedLimits = () => {
      const refusals = []
      const typed = Object.fromEntries(LIMITS.map((limit) => {
        const text = boxText(limit)
        try {
          return [limit.name, limitFromBox(text, limit)]
        } catch (error) {
          refusals.push({ fieldId: limit.inputId, message: errorText(error) })
          return [limit.name, null]
        }
      }))
      if (refusals.length > 0) throw refusedValues(refusals)
      return typed
    }
    const show = ({ inputId }, px) => {
      const box = /** @type {HTMLInputElement} */ (document.getElementById(inputId))
      box.value = px ?? ''
      clearRefusal(box)
    }
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      off: guard.off,
      bodyId: DIALOG_ID,
      changed: () => changedRows(LIMITS, typedLimits(), limits).length > 0,
      snapshot: snapshotSave,
      feature: settingsEntry,
      // Restore defaults edits the draft like the other scripts'; resetting this puzzle's size is its own button, and acts at once.
      restore: () => LIMITS.forEach((limit) => show(limit, limit.fallback)),
      extraButtons: [{ content: 'Reset puzzle size', role: 'reset-size', handler: () => resetPuzzleSize() }],
      save: () => {
        limits = typedLimits()
        saveLimits(limitStore, limits)
        fitPage()
      },
      copyPaste: {
        copied: () => savedMaxSize.runInDialog(() => copiedSettings(limitStore)),
        readers: READERS,
        apply: (values) => {
          limits = withPasted(LIMITS, limits, values)
          saveLimits(limitStore, limits)
          LIMITS.filter((limit) => limit.key in values).forEach((limit) => show(limit, limits[limit.name]))
          fitPage()
        }
      }
    })
    if (!body) return
    const dialog = body.closest('.dialog')
    const resetPuzzleSize = () => {
      rulesFit.run(restoreSizing)
      setDialogStatus(dialog, 'This puzzle\'s size was reset.')
    }
    body.innerHTML = '<div style="margin:6px 0;display:grid;grid-template-columns:auto auto 1fr;gap:6px 8px;align-items:center">' +
      LIMITS.map(row).join('') +
      '</div><small>Empty means no limit. A corner drag can go past both.</small>'
  }

  // The drag reads the puzzle's id, so it is the fit's.
  function dragRules (corner, dx, dy) {
    rulesFit.run(() => {
      const rules = rulesPane()
      if (!rules) return
      const paneSize = rules.getBoundingClientRect()
      const scale = paneScale(rules)
      const minSize = { width: RULES_MIN.width * scale, height: RULES_MIN.height * scale }
      changeSizing('box', (box) => dragRulesBox(box, corner, dx, dy, paneSize, minSize), false)
    })
  }

  const start = (app) => {
    limits = savedMaxSize.run(() => readLimits(Framework), noLimits)
    addSettingsEntry(dialogs, settingsEntry, { name: 'rulesresizer', content: SCRIPT_NAME, open: openDialog })
    offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog })
    writeStyle(`${ID}-style`, STYLE)
    installFontBar()
    for (const corner of RULES_CORNERS) installCorner(corner)
    // SudokuPad calls resize on every layout: a new puzzle, a resize, a turn of the device. It scales the controls column to fit the
    // page as it measures it, so it measures with the fit off, or the taller pane would shrink the whole column.
    rulesRefit.run(() => rulesRefit.wrap(app, 'resize', (stock, ...args) => {
      const rules = rulesPane()
      const controls = controlsColumn()
      const place = rules ? readingPlace(rules) : null
      if (rules && controls) takeOffFit(rules, controls)
      try {
        return stock(...args)
      } finally {
        fitPage(place)
      }
    }))
    const refitSoon = makeTrailing(fitPage, RESIZE_MS)
    window.addEventListener('resize', refitSoon)
    rulesRefit.run(() => { textWatch = new window.MutationObserver(refitSoon) })
    fitPage()
  }
  guard.start(start)
})()
