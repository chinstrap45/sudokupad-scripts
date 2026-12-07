// ==UserScript==
// @name         SudokuPad Color by Digit
// @namespace    https://github.com/caneff/sudokupad-scripts
// @version      0.27.76
// @author       ChinStrap
// @description  Colors cells, or the digits and marks in them, by digit, with colors you give to groups of digits, and keeps the colors in step as you solve.
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/color-by-digit.html
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @match        https://sudokupad.app/*
// @match        https://*.sudokupad.app/*
// @match        https://crackingthecryptic.com/*
// @match        https://*.crackingthecryptic.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/color-by-digit.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/color-by-digit.user.js
// ==/UserScript==

(function () {
  'use strict'

  // GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
  const VERSION = '0.27.76'
  // guardId in script-registry.js reads this line as written.
  const SCRIPT_ID = 'color-by-digit'
  const SCRIPT_NAME = 'Color by Digit'
  // The groups saved before profiles existed. Read when no profiles are saved; never written or removed.
  const LEGACY_GROUPS_KEY = 'ColorByDigit_groups'
  // The profiles: { profiles: [{ name, groups }], active: index, digitActive?: index }.
  // `digitActive` is saved only while digits are not synced with cells, so a state saved before it reads as synced.
  // Profiles saved before the Digit tick may hold `useDigitColors: false`, the Digit pulldown's None: read when no mode is saved, to choose the starting
  // mode and to put the digit profile back on Same as cell, and in a pasted text without the ticks.
  const PROFILES_KEY = 'ColorByDigit_profiles'
  const MAX_PROFILES = 20
  const MAX_NAME_LENGTH = 24
  const CUSTOM_NAME = 'Custom'
  const MODE_KEY = 'ColorByDigit_ticks'
  // The mode word saved before the ticks, and auto mode's on/off saved before that: read only to choose the starting mode when no mode is saved.
  const MODE_WORD_KEY = 'ColorByDigit_mode'
  const AUTO_KEY = 'ColorByDigit_auto'
  const DEFAULT_MODE = { on: false, cell: true, digit: false }
  const MODE_FROM_WORD = { cell: { on: true, cell: true, digit: false }, digit: { on: true, cell: false, digit: true }, both: { on: true, cell: true, digit: true }, off: { on: false, cell: true, digit: false } }
  const MODE_NAMES = { cell: 'Cell', digit: 'Digit', both: 'Both', off: 'Off' }
  // Each key is set once its preloads have been offered to an install that already had profiles, so deleting one keeps it deleted.
  const ADDED_PRELOADS = [
    { key: 'ColorByDigit_addedPreloads', names: ['Entropic', 'Modular'] },
    { key: 'ColorByDigit_addedEachDigit', names: ['Each digit'] }
  ]
  const NUMPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
  const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

  const PRELOADS = {
    'Low/5/High': [
      { key: '6', digits: ['0', '1', '2', '3', '4'] },
      { key: '5', digits: ['5'] },
      { key: 'q', digits: ['6', '7', '8', '9'] }
    ],
    'Odd/Even': [
      { key: '1', digits: ['1', '3', '5', '7', '9'] },
      { key: '2', digits: ['0', '2', '4', '6', '8'] }
    ],
    Entropic: [
      { key: '7', digits: ['0', '1', '2', '3'] },
      { key: '4', digits: ['4', '5', '6'] },
      { key: '9', digits: ['7', '8', '9'] }
    ],
    Modular: [
      { key: '6', digits: ['1', '4', '7'] },
      { key: '5', digits: ['2', '5', '8'] },
      { key: '8', digits: ['0', '3', '6', '9'] }
    ],
    // Nine colors whose darker shades are all distinct and none black or gray, so an entered digit never looks like a
    // given: 5 to 9 on their own keys of SudokuPad's first palette page, and 1 to 4 (whose first-page keys are gray,
    // black and a green near 8's yellow) on purple, pink and brown from page 2 and green from page 3.
    'Each digit': [['1', 'j'], ['2', 'e'], ['3', 'h'], ['4', 'm'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9']].map(([d, key]) => ({ key, digits: [d] }))
  }

  /**
   * @typedef {{ key: string, digits: string[] }} Group
   * @typedef {{ on: boolean, cell: boolean, digit: boolean }} Mode
   * @typedef {{ name: string, groups: Group[] }} Profile
   * @typedef {{ profiles: Profile[], active: number, digitActive?: number }} ProfileState
   * @typedef {{ fogged?: boolean, given: string, value: string, colours: string[], centre: Array<string | number> }} PlanCell
   * @typedef {{ action: string, key: string, indices: number[] }} ColorOp
   * @typedef {{ digit: string, cellKey?: string, digitProfileKey?: string }} Chip
   * @typedef {{ key: string, value: string }} Slot
   * @typedef {{ page: number, current: boolean, slots: Array<Slot | null> }} LaidPage
   * @typedef {{ mode: Mode, pages: LaidPage[], paintKey: string | null | undefined, state: ProfileState, selected: number, keptName: string, brush: string | null, page: number }} Draft
   */

  const cloneGroups = (groups) => groups.map((g) => ({ key: g.key, digits: [...g.digits] }))

  function sharedKey (marks, keyOfDigit) {
    const keys = new Set(marks.map((m) => keyOfDigit[String(m)]))
    return keys.size === 1 ? [...keys][0] : undefined
  }

  const keyOfDigitMap = (groups) => {
    const keyOfDigit = Object.create(null)
    groups.forEach((g) => g.digits.filter((d) => DIGITS.includes(d)).forEach((d) => { keyOfDigit[d] = g.key }))
    return keyOfDigit
  }

  const placedDigit = (cell) => cell.given || cell.value

  function pureKey (cell, keyOfDigit) {
    const placed = placedDigit(cell)
    return placed === '' ? sharedKey(cell.centre, keyOfDigit) : keyOfDigit[placed]
  }

  const everyIndex = (cells) => cells.map((_, i) => i)

  // A cell with no digit and no centre marks is left alone, so a group color painted on it by hand stays. A fogged given is not left alone: a color put on it before the fog was honored comes off.
  /** @param {PlanCell[]} cells */
  const enteredIndices = (cells) => cells.flatMap((cell, index) => (!cell.fogged && placedDigit(cell) === '' && cell.centre.length === 0 ? [] : [index]))

  /** @param {Group[]} groups */
  const groupKeys = (groups) => [...new Set(groups.map((g) => g.key))]

  const colorsCells = (mode) => mode.on && mode.cell
  const colorsDigits = (mode) => mode.on && mode.digit
  /** @param {Mode} mode */
  const modeWord = (mode) => (!mode.on ? 'off' : mode.cell && mode.digit ? 'both' : mode.cell ? 'cell' : 'digit')
  const sameMode = (a, b) => a.on === b.on && a.cell === b.cell && a.digit === b.digit
  /** @param {Mode} mode */
  const pressedMode = (mode) => ({ ...mode, on: !mode.on })
  // Unticking the last ticked box is refused, so an on mode always colors something.
  /**
   * @param {Mode} mode
   * @param {'cell' | 'digit'} box
   * @param {boolean} ticked
   */
  function tickedMode (mode, box, ticked) {
    const next = { ...mode, [box]: ticked }
    return next.cell || next.digit ? next : mode
  }
  const savedMode = (data) => {
    if (!isPlainObject(data) || ![data.on, data.cell, data.digit].every((b) => typeof b === 'boolean') || !(data.cell || data.digit)) return undefined
    return { on: data.on, cell: data.cell, digit: data.digit }
  }
  const modeFromAuto = (auto) => (typeof auto === 'boolean' ? (auto ? 'cell' : 'off') : undefined)
  // The old mode word, else auto mode's on/off. With neither, an install with saved profiles or groups stays on with Cell, and one without takes the default. Digit colors saved off (the Digit pulldown's None) showed Digit as Off and Both as Cell,
  // so they untick Digit and tick Cell in its place, and the board looks as it did.
  /**
   * @param {any} saved
   * @param {any} savedWord
   * @param {any} savedAuto
   * @param {{ usedDigitColors?: boolean, hasProfilesOrGroups?: boolean }} [options]
   */
  function startingMode (saved, savedWord, savedAuto, { usedDigitColors = true, hasProfilesOrGroups = false } = {}) {
    const mode = savedMode(saved)
    if (mode) return mode
    const word = (typeof savedWord === 'string' && Object.hasOwn(MODE_FROM_WORD, savedWord) ? savedWord : modeFromAuto(savedAuto)) ?? (hasProfilesOrGroups ? 'cell' : undefined)
    if (word === undefined) return { ...DEFAULT_MODE }
    if (usedDigitColors) return { ...MODE_FROM_WORD[word] }
    return { ...MODE_FROM_WORD[{ digit: 'off', both: 'cell' }[word] ?? word] }
  }

  // SudokuPad's action names: `value` (digit), `candidates` (centre mark), `pencilmarks` (corner mark).
  /** @param {any} action */
  function isEntryAction (action) {
    if (!action) return false
    if (action.type === 'value' || action.type === 'candidates') return true
    return action.type === 'clear' && action.arg !== 'colour' && action.arg !== 'pen'
  }

  /** @param {PlanCell} cell */
  const entrySignature = (cell) => JSON.stringify([cell.value, [...cell.centre].sort()])

  /**
   * @param {unknown[]} before
   * @param {unknown[]} after
   */
  const changedIndices = (before, after) => before.flatMap((sig, i) => (sig === after[i] ? [] : [i]))

  // A replay entry SudokuPad counts as selection, an unpause among them: not a move.
  const isSelectionEntry = (entry) => /^(sl|ds|hl|up)(?![a-z])/.test(entry)

  // The coloring of a replaced profile that an Undo brought back, as the colors it put on each given: it took a group color off a given and left every
  // clear given of one digit colored alike, as a profile does and a color given by hand does not. Empty for any other Undo.
  /**
   * @param {PlanCell[]} before
   * @param {PlanCell[]} after
   * @param {Group[]} groups
   * @returns {Array<{ index: number, keys: string[] }>}
   */
  function restoredColoring (before, after, groups) {
    const keys = groupKeys(groups)
    const givens = after.flatMap((cell, index) => (cell.given === '' || cell.fogged ? [] : [{ index, digit: cell.given, was: before[index].colours, now: cell.colours }]))
    if (!givens.some(({ was, now }) => was.some((key) => keys.includes(key) && !now.includes(key)))) return []
    const looks = new Map()
    const alike = givens.every(({ digit, now }) => {
      const look = [...now].sort().join()
      if (!looks.has(digit)) looks.set(digit, look)
      return looks.get(digit) === look
    })
    if (!alike) return []
    return givens.flatMap(({ index, was, now }) => {
      const putOn = now.filter((key) => !was.includes(key))
      return putOn.length > 0 ? [{ index, keys: putOn }] : []
    })
  }

  // Whether the givens that take a group color all lack it in `after` and not in `before`: an Undo took their coloring back.
  /**
   * @param {PlanCell[]} before
   * @param {PlanCell[]} after
   * @param {Group[]} groups
   */
  function strippedGivens (before, after, groups) {
    const keyOfDigit = keyOfDigitMap(groups)
    const wanted = after.flatMap((cell, index) => (cell.given !== '' && keyOfDigit[cell.given] !== undefined ? [{ index, key: keyOfDigit[cell.given] }] : []))
    const colored = (cells) => wanted.filter(({ index, key }) => cells[index].colours.includes(key)).length
    return colored(before) > 0 && colored(after) === 0
  }

  // `managedKeys` is wider than the groups' keys when a Save drops an old group whose color must come off too, and `alsoAt` names more colors to manage on one cell.
  /**
   * @param {PlanCell[]} cells
   * @param {Group[]} groups
   * @param {number[]} indices
   * @param {string[]} [managedKeys]
   * @param {(index: number) => string[]} [alsoAt]
   */
  function planCellColors (cells, groups, indices, managedKeys = groupKeys(groups), alsoAt = () => []) {
    const keyOfDigit = keyOfDigitMap(groups)
    const removals = new Map()
    const additions = new Map()
    const push = (map, key, index) => map.set(key, [...(map.get(key) || []), index])
    indices.forEach((index) => {
      const cell = cells[index]
      const want = pureKey(cell, keyOfDigit)
      const held = cell.colours
      new Set([...managedKeys, ...alsoAt(index)].filter((key) => key !== want && held.includes(key))).forEach((key) => push(removals, key, index))
      if (want !== undefined && !held.includes(want)) push(additions, want, index)
    })
    return [
      ...[...removals].map(([key, list]) => ({ action: 'remove', key, indices: list })),
      ...[...additions].map(([key, list]) => ({ action: 'add', key, indices: list }))
    ]
  }

  /**
   * @param {PlanCell[]} cells
   * @param {string[]} keys
   * @param {(index: number) => string[]} [alsoAt]
   */
  const planClear = (cells, keys, alsoAt) => planCellColors(cells, [], everyIndex(cells), keys, alsoAt)

  // The SudokuPad actions that carry out `ops` on `cells`, each run on the cells at `indices`. A color toggle with
  // Multi-color off clears a cell that holds another color first (SudokuPad's Cell.toggleColour), so a cell that loses
  // a color is cleared of every color and has the colors it keeps put back: the same actions leave the same cell under
  // either setting, so undo and redo, which run them again, do too. Removals come first, as the plan has them.
  /**
   * @param {Array<Pick<PlanCell, 'colours'>>} cells
   * @param {ColorOp[]} ops
   */
  function colorSteps (cells, ops) {
    const removed = new Map()
    ops.filter((op) => op.action === 'remove').forEach(({ key, indices }) => indices.forEach((i) => removed.set(i, [...(removed.get(i) || []), key])))
    const cleared = [...removed.keys()]
    const putBack = new Map()
    cleared.forEach((i) => cells[i].colours.filter((key) => !removed.get(i).includes(key)).forEach((key) => putBack.set(key, [...(putBack.get(key) || []), i])))
    return [
      ...(cleared.length > 0 ? [{ type: 'clear', arg: 'colour', indices: cleared }] : []),
      ...[...putBack].map(([key, indices]) => ({ type: 'colour', arg: key, indices })),
      ...ops.filter((op) => op.action === 'add').map(({ key, indices }) => ({ type: 'colour', arg: key, indices }))
    ]
  }

  // Read as SudokuPad's SolverTool.getCellOptions does: none when the cell hides them, as a given does.
  /** @param {any} cell */
  function readCentreMarks (cell) {
    return cell.propVisible('centre') ? cell.propGet('centre') : []
  }

  const isFogged = (cell) => cell.hideclue === true

  // A given the fog hides is not a digit the solver can see, so it has none here and takes no color.
  /** @param {any} cell */
  function toPlanCell (cell) {
    const fogged = isFogged(cell)
    return { fogged, given: fogged ? '' : String(cell.given || ''), value: String(cell.value || ''), colours: cell.colours || [], centre: readCentreMarks(cell) }
  }

  // Groups order 0 after 9, but a group's own digits list 0 first, as the preloads save them.
  const digitRank = (digit) => (digit === '0' ? 10 : Number(digit))
  const lowestRank = (group) => Math.min(...group.digits.map(digitRank))

  /** @param {Group[]} groups */
  function canonicalGroups (groups) {
    const digitsOfKey = new Map()
    groups.forEach((g) => digitsOfKey.set(g.key, [...(digitsOfKey.get(g.key) || []), ...g.digits]))
    return [...digitsOfKey]
      .map(([key, digits]) => ({ key, digits: [...new Set(digits)].sort() }))
      .filter((g) => g.digits.length > 0)
      .sort((a, b) => lowestRank(a) - lowestRank(b))
  }

  /**
   * @param {Group[]} groups
   * @param {string} digit
   * @param {string | null} key
   */
  function setDigitGroup (groups, digit, key) {
    const rest = groups.map((g) => ({ key: g.key, digits: g.digits.filter((d) => d !== digit) }))
    if (key === null) return canonicalGroups(rest)
    return canonicalGroups(rest.some((g) => g.key === key) ? rest.map((g) => (g.key === key ? { key, digits: [...g.digits, digit] } : g)) : [...rest, { key, digits: [digit] }])
  }

  /**
   * @param {Group[]} groups
   * @param {string} digit
   * @param {string} brush
   */
  const strokeKey = (groups, digit, brush) => (keyOfDigitMap(groups)[digit] === brush ? null : brush)

  /**
   * @param {Group[]} groups
   * @param {string} digit
   * @param {string} brush
   */
  const paintDigit = (groups, digit, brush) => setDigitGroup(groups, digit, strokeKey(groups, digit, brush))

  /**
   * @param {string} key
   * @param {number} index
   * @param {number} count
   */
  function rowAfterKey (key, index, count) {
    if (ACTIVATE_KEYS.includes(key)) return index
    if (ARROW_STEP[key]) return wrapIndex(index, ARROW_STEP[key], count)
    return null
  }

  const GRID_STEP = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
  /**
   * @param {string} key
   * @param {number} index
   * @param {ArrayLike<unknown>} usable
   * @param {number} columns
   */
  function gridTarget (key, index, usable, columns) {
    const step = GRID_STEP[key]
    if (!step) return null
    const rows = Math.ceil(usable.length / columns)
    let column = index % columns + step[0]
    let row = Math.floor(index / columns) + step[1]
    while (column >= 0 && column < columns && row >= 0 && row < rows) {
      const next = row * columns + column
      if (usable[next]) return next
      column += step[0]
      row += step[1]
    }
    return null
  }

  /** @param {any} data */
  function normalizeGroups (data) {
    if (!Array.isArray(data)) return null
    const out = []
    const seen = new Set()
    for (const g of data) {
      if (!g || typeof g.key !== 'string' || !Array.isArray(g.digits)) return null
      const digits = [...new Set(g.digits.filter((d) => DIGITS.includes(d) && !seen.has(d)))].sort()
      digits.forEach((d) => seen.add(d))
      out.push({ key: g.key, digits })
    }
    return canonicalGroups(out)
  }

  const cleanName = (name) => String(name).trim().slice(0, MAX_NAME_LENGTH)

  function normalizeProfile (data) {
    if (!data || typeof data.name !== 'string' || data.name.trim() === '') return null
    const groups = normalizeGroups(data.groups)
    return groups && { name: cleanName(data.name), groups }
  }

  // The one reader of the profiles, saved or pasted: a state that would lose a profile, or holds more than MAX_PROFILES, is refused whole,
  // so nothing saved over it drops a profile unseen. An active or digit pick that is no profile falls back.
  function savedProfiles (data) {
    if (!data || !Array.isArray(data.profiles) || data.profiles.length === 0 || data.profiles.length > MAX_PROFILES) return undefined
    const profiles = data.profiles.map(normalizeProfile)
    if (profiles.includes(null)) return undefined
    const isIndex = (index) => Number.isInteger(index) && index >= 0 && index < profiles.length
    return makeState(profiles, isIndex(data.active) ? data.active : 0, isIndex(data.digitActive) ? data.digitActive : undefined)
  }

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

  // Slots fill in order, so the first empty one ends the list.
  /**
   * @param {Pick<Store, 'getData'>} store
   * @param {string} key
   */
  function unreadableSlots (store, key) {
    const slots = []
    while (store.getData(slotName(key, slots.length + 1)) !== null) slots.push(slotName(key, slots.length + 1))
    return slots
  }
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
  const MODE_ROW = { name: 'mode', key: MODE_KEY, fallback: DEFAULT_MODE, read: savedMode }
  const PRELOAD_ROWS = ADDED_PRELOADS.map(({ key }) => ({ name: key, key, fallback: false, read: savedBoolean }))
  const SETTING_ROWS = [MODE_ROW, ...PRELOAD_ROWS]
  // The profiles are no row: their fallback comes from the groups saved before them, and they are saved in the store's envelope, with their own read.
  const READERS = { [PROFILES_KEY]: savedProfiles, ...pasteReaders(SETTING_ROWS) }
  const usedDigitColors = (profiles) => !(isPlainObject(profiles) && profiles.useDigitColors === false)
  // Settings copied before the ticks carry the mode word, or before that auto mode's on/off, in their place. A word that is no mode is kept for the reader to refuse.
  // Digit colors copied off (the Digit pulldown's None) take the digit profile back to Same as cell, as the upgrade of saved settings does, and
  // without a mode word they upgrade `current`, the mode in force.
  /**
   * @param {any} data
   * @param {Mode} [current]
   */
  function withUpgradedMode (data, current = DEFAULT_MODE) {
    const used = usedDigitColors(data[PROFILES_KEY])
    const hasWord = Object.hasOwn(data, MODE_WORD_KEY) || Object.hasOwn(data, AUTO_KEY)
    if (Object.hasOwn(data, MODE_KEY) || (!hasWord && used)) return data
    const word = Object.hasOwn(data, MODE_WORD_KEY) ? data[MODE_WORD_KEY] : hasWord ? modeFromAuto(data[AUTO_KEY]) : modeWord(current)
    const upgraded = { ...data, [MODE_KEY]: typeof word === 'string' && Object.hasOwn(MODE_FROM_WORD, word) ? startingMode(null, word, null, { usedDigitColors: used }) : word }
    if (!used) upgraded[PROFILES_KEY] = { ...data[PROFILES_KEY], digitActive: undefined }
    return upgraded
  }
  const storedProfilesData = (store) => {
    const raw = store.getData(PROFILES_KEY)
    return isEnvelope(raw) ? raw.data : raw
  }
  const savesOldMode = (store) => store.getData(MODE_WORD_KEY) != null || store.getData(AUTO_KEY) != null || !usedDigitColors(storedProfilesData(store))
  /** @param {Pick<Store, 'getData'>} store */
  const hasSavedProfilesOrGroups = (store) => store.getData(PROFILES_KEY) != null || store.getData(LEGACY_GROUPS_KEY) != null
  /** @param {Pick<Store, 'getData'>} store */
  const storedMode = (store) => startingMode(store.getData(MODE_KEY), store.getData(MODE_WORD_KEY), store.getData(AUTO_KEY), { usedDigitColors: usedDigitColors(storedProfilesData(store)), hasProfilesOrGroups: hasSavedProfilesOrGroups(store) })
  const withLegacyMode = (store) => /** @type {Store} */ ({ getData: (key) => (key === MODE_KEY ? storedMode(store) : store.getData(key)) })
  // An added-preload mark is copied only when set: an unset one copied as false would let a paste remove the target's mark, and addPreloadsOnce would add back preload
  // profiles the user deleted.
  /** @param {Store} store */
  const copiedSettings = (store) => {
    const copied = copiedTable(SETTING_ROWS, withLegacyMode(store))
    for (const { key } of PRELOAD_ROWS) if (copied[key] !== true) delete copied[key]
    return JSON.stringify({ [PROFILES_KEY]: stateFromStored(store), ...copied })
  }

  const sameGroups = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  const cloneProfile = (profile) => ({ name: profile.name, groups: cloneGroups(profile.groups) })

  /**
   * @param {Profile[]} profiles
   * @param {number} active
   * @param {number | undefined} digitActive
   * @returns {ProfileState}
   */
  function makeState (profiles, active, digitActive) {
    const state = { profiles, active }
    if (digitActive !== undefined) state.digitActive = digitActive
    return state
  }

  // Low/5/High as it shipped before its colors changed, so a pre-profile install saved with it still reads as that preload.
  const LEGACY_LOW_5_HIGH = [
    { key: '1', digits: ['0', '1', '2', '3', '4'] },
    { key: '5', digits: ['5'] },
    { key: '9', digits: ['6', '7', '8', '9'] }
  ]

  /** @param {ProfileState} state */
  const isSynced = (state) => state.digitActive === undefined
  // `changes` names the fields that change (profiles, active, digitActive); the rest carry over, profiles as copies when `changes` has none.
  // A `digitActive` of undefined is a change: it syncs the digit pick to the cell profile.
  function editState (state, changes) {
    const next = { active: state.active, digitActive: state.digitActive, ...changes }
    next.profiles ??= state.profiles.map(cloneProfile)
    return makeState(next.profiles, next.active, next.digitActive)
  }

  const preloadProfiles = () => Object.keys(PRELOADS).map((name) => ({ name, groups: cloneGroups(PRELOADS[name]) }))
  const preloadedState = () => makeState(preloadProfiles(), 0, undefined)

  /** @param {Store} store */
  const stateFromStored = (store) => loadEnveloped(store, { key: PROFILES_KEY, read: savedProfiles }).value ?? stateFromLegacy(store.getData(LEGACY_GROUPS_KEY))

  function stateFromLegacy (legacyGroups) {
    const preloads = preloadProfiles()
    const legacy = normalizeGroups(legacyGroups)
    if (!legacy) return preloadedState()
    const equal = sameGroups(LEGACY_LOW_5_HIGH, legacy) ? 0 : preloads.findIndex((profile) => sameGroups(profile.groups, legacy))
    if (equal >= 0) return { profiles: preloads, active: equal }
    return { profiles: [{ name: CUSTOM_NAME, groups: legacy }, ...preloads], active: 0 }
  }

  /**
   * @param {ProfileState} state
   * @param {string[]} names
   */
  function withAddedPreloads (state, names) {
    const profiles = state.profiles.map(cloneProfile)
    for (const name of names) {
      const groups = PRELOADS[name]
      if (profiles.length < MAX_PROFILES && !profiles.some((p) => sameGroups(p.groups, groups))) profiles.push({ name, groups: cloneGroups(groups) })
    }
    return editState(state, { profiles })
  }

  /** @param {ProfileState} state */
  const activeGroups = (state) => state.profiles[state.active].groups
  /** @param {ProfileState} state */
  const digitGroups = (state) => state.profiles[isSynced(state) ? state.active : state.digitActive].groups

  const NEW_PROFILE_SUFFIX = ' copy'

  /**
   * @param {ProfileState} state
   * @param {number} index
   */
  function copyProfile (state, index) {
    const source = state.profiles[index]
    if (!source || state.profiles.length >= MAX_PROFILES) return state
    const copy = { name: cleanName(source.name + NEW_PROFILE_SUFFIX), groups: cloneGroups(source.groups) }
    return editState(state, { profiles: [...state.profiles.map(cloneProfile), copy] })
  }

  /**
   * @param {ProfileState} state
   * @param {number} index
   * @param {string} name
   */
  function renameProfile (state, index, name) {
    const trimmed = cleanName(name)
    if (!state.profiles[index] || trimmed === '') return state
    return editState(state, { profiles: state.profiles.map((p, i) => (i === index ? { name: trimmed, groups: cloneGroups(p.groups) } : cloneProfile(p))) })
  }

  /**
   * @param {number} index
   * @param {number} deleted
   * @param {number} count
   */
  const indexAfterDelete = (index, deleted, count) => (deleted < index ? index - 1 : Math.min(index, count - 2))

  /**
   * @param {number} index
   * @param {number} from
   * @param {number} to
   */
  function indexAfterMove (index, from, to) {
    if (index === from) return to
    if (from < index && index <= to) return index - 1
    if (to <= index && index < from) return index + 1
    return index
  }

  /**
   * @param {ProfileState} state
   * @param {number} index
   */
  function deleteProfile (state, index) {
    if (state.profiles.length <= 1 || !state.profiles[index]) return state
    const profiles = state.profiles.filter((_, i) => i !== index).map(cloneProfile)
    const active = indexAfterDelete(state.active, index, state.profiles.length)
    const digitActive = isSynced(state) || index === state.digitActive ? undefined : indexAfterDelete(state.digitActive, index, state.profiles.length)
    return editState(state, { profiles, active, digitActive })
  }

  /**
   * @param {ProfileState} state
   * @param {number} from
   * @param {number} to
   */
  function moveProfile (state, from, to) {
    if (from === to) return state
    const order = state.profiles.map((_, i) => i)
    order.splice(to, 0, ...order.splice(from, 1))
    return editState(state, { profiles: order.map((i) => cloneProfile(state.profiles[i])), active: order.indexOf(state.active), digitActive: isSynced(state) ? undefined : order.indexOf(state.digitActive) })
  }

  /**
   * @param {ProfileState} state
   * @param {number} index
   */
  function setActive (state, index) {
    return state.profiles[index] ? editState(state, { active: index }) : state
  }

  /**
   * @param {ProfileState} state
   * @param {number} index
   */
  function setDigitActive (state, index) {
    return state.profiles[index] ? editState(state, { digitActive: index }) : state
  }

  /** @param {ProfileState} state */
  const syncToCell = (state) => editState(state, { digitActive: undefined })

  /** @param {ProfileState} state */
  const digitChoice = (state) => (isSynced(state) ? 'same' : String(state.digitActive))

  /**
   * @param {ProfileState} state
   * @param {string} choice
   */
  const chooseDigit = (state, choice) => (choice === 'same' ? syncToCell(state) : setDigitActive(state, Number(choice)))

  /**
   * @param {ProfileState} state
   * @param {number} index
   * @param {Group[]} groups
   */
  function setProfileGroups (state, index, groups) {
    return editState(state, { profiles: state.profiles.map((p, i) => (i === index ? { name: p.name, groups: cloneGroups(groups) } : cloneProfile(p))) })
  }

  // Profiles have no id, so a step finds its profile by name; `groups` is given only where the step changed them.
  const cellProfile = (state, withGroups) => ({ name: state.profiles[state.active].name, ...(withGroups && { groups: activeGroups(state) }) })

  // The profile a step names makes the active one, and takes its groups back when the step holds them. One no profile bears the name of leaves the state as it is, since a Save may have deleted or renamed it.
  /**
   * @param {ProfileState} state
   * @param {{ name: string, groups?: Group[] }} step
   */
  function withCellProfile (state, { name, groups }) {
    const named = state.profiles.map((p, i) => i).filter((i) => state.profiles[i].name === name)
    if (named.length === 0) return state
    const index = (groups && named.find((i) => sameGroups(state.profiles[i].groups, groups))) ?? named[0]
    const active = setActive(state, index)
    return groups ? setProfileGroups(active, index, groups) : active
  }

  /**
   * @param {number[]} mids
   * @param {number} from
   * @param {number} y
   */
  const dropIndex = (mids, from, y) => mids.filter((mid, i) => i !== from && mid < y).length
  // How far row `i` moves aside while row `from` is dragged to place `to`: the rows between them shift one `step` toward the gap the dragged row leaves.
  /**
   * @param {number} from
   * @param {number} to
   * @param {number} step
   * @param {number} i
   */
  const asideOf = (from, to, step, i) => (from < to && i > from && i <= to ? -step : from > to && i < from && i >= to ? step : 0)

  // The chips stop at three groups, the most any preload but Each digit has.
  const CHIP_MAX_GROUPS = 3

  function shownDigit (digits) {
    const sorted = [...digits].sort()
    const nonZero = sorted.filter((d) => d !== '0')
    if (nonZero.length === 0) return sorted[0] || ''
    if (nonZero.every((d) => d < '5')) return nonZero[0]
    if (nonZero.every((d) => d > '5')) return nonZero[nonZero.length - 1]
    return nonZero[Math.ceil(nonZero.length / 2) - 1]
  }

  const shownGroups = (groups, max) => groups.slice(0, max).map((g) => ({ key: g.key, digit: shownDigit(g.digits) }))

  // The chips a profile pair draws in `mode`: each a digit with the cell group and the digit group it falls in (undefined when a profile does not cover it).
  // Both takes the set of digits that reaches the most groups of the two profiles; see docs/color-by-digit.md, The Cell and Digit pulldowns.
  /**
   * @param {string} mode
   * @param {Group[]} cellGroups
   * @param {Group[]} digitGroups
   */
  function shownChips (mode, cellGroups, digitGroups) {
    const cellKeyOf = keyOfDigitMap(cellGroups)
    const digitProfileKeyOf = keyOfDigitMap(digitGroups)
    const chipOf = (digit) => ({ digit, cellKey: cellKeyOf[digit], digitProfileKey: digitProfileKeyOf[digit] })
    const strip = shownGroups(cellGroups, CHIP_MAX_GROUPS).map((g) => g.digit)
    if (mode !== 'both') return shownGroups(mode === 'digit' ? digitGroups : cellGroups, CHIP_MAX_GROUPS).map((g) => chipOf(g.digit))
    const count = Math.min(Math.max(cellGroups.length, digitGroups.length), CHIP_MAX_GROUPS)
    const zeroAlone = [...cellGroups, ...digitGroups].some((g) => g.digits.length === 1 && g.digits[0] === '0')
    const covered = DIGITS.filter((d) => (d in cellKeyOf || d in digitProfileKeyOf) && (d !== '0' || zeroAlone))
    const reached = (set, keyOf) => new Set(set.map((d) => keyOf[d]).filter((k) => k !== undefined)).size
    // One number: the groups reached outrank the digits shared with the Cell strip, which at most three digits share.
    const rankOf = (set) => (reached(set, cellKeyOf) + reached(set, digitProfileKeyOf)) * 10 + set.filter((d) => strip.includes(d)).length
    let best = null
    let bestRank = -1
    // Sets are visited in ascending order, so a set replaces the best only on a strictly higher rank and the lowest of a tie stays.
    const visit = (set, from) => {
      if (set.length === count) {
        if (rankOf(set) > bestRank) { best = [...set]; bestRank = rankOf(set) }
        return
      }
      for (let i = from; i < covered.length; i++) visit([...set, covered[i]], i + 1)
    }
    visit([], 0)
    // A synced profile keeps the Cell strip's own order, so Both shows the Cell strip.
    return (best && !sameGroups(cellGroups, digitGroups) ? best : strip).map(chipOf)
  }

  // The two calls that feed the button and the profile list, named once so their arguments cannot drift.
  const buttonChips = (mode, state) => shownChips(mode, activeGroups(state), digitGroups(state))
  const cellChips = (groups) => shownChips('cell', groups, groups)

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

  // An entered digit's text element carries no digit attribute, so the script adds this one.
  const DIGIT_ATTR = 'data-color-by-digit'
  // In Both, on the digits and marks of a cell holding a cell-profile color: that group's place in the profile (a palette key may hold a quote),
  // the first in profile order on a cell painted by hand with two.
  const ON_ATTR = 'data-color-by-digit-on'
  // WCAG's ratio for small text.
  const BOARD_CONTRAST = 4.5
  const VALUE_SELECTOR = '#cell-values .cell-value'
  // Corner marks are `text`; centre marks are `tspan` inside one `text`.
  const MARK_SELECTORS = ['#cell-pencilmarks .cell-pencilmark', '#cell-candidates tspan']

  /** @param {unknown} text */
  function digitOfText (text) {
    const t = String(text ?? '').trim()
    return DIGITS.includes(t) ? t : null
  }

  // SudokuPad draws a cell color at `CELL_COLOR_OPACITY` over its white board.
  const overWhite = (rgb, opacity) => rgb.map((c) => opacity * c + (1 - opacity) * 255)

  // `shade` darkened in its own hue until it reads on a cell of the color `under`. Under a color too dark for black to read, it is lightened
  // instead: one of black and white always reaches the ratio. `chipInk` instead mixes toward black in RGB at a chip's lower 3:1: it also moves
  // SudokuPad's own blue on a chip, which the board leaves alone, so only this one has to keep a shade's hue.
  /**
   * @param {string} shade
   * @param {Rgb} under
   */
  function shadeOnCell (shade, under) {
    const board = overWhite(under, CELL_COLOR_OPACITY).map(Math.round)
    return shadeToContrast(parseColor(shade), board, BOARD_CONTRAST, true)
  }

  // The `#svgrenderer` prefix outranks SudokuPad's red rule for a conflicting mark. Marks carry their digit in
  // `data-val`; givens sit in `#cell-givens`, which no rule names. `cellGroups` is the cell profile's groups while
  // the cells are colored too, else none.
  /**
   * @param {Group[]} groups
   * @param {(key: string) => string} colorOf
   * @param {Group[]} [cellGroups]
   */
  function buildDigitCss (groups, colorOf, cellGroups = []) {
    const keyOfDigit = keyOfDigitMap(groups)
    const cellColors = cellGroups.map((g) => parseColor(colorOf(g.key)))
    return DIGITS.flatMap((digit) => {
      const rgb = keyOfDigit[digit] === undefined ? null : parseColor(colorOf(keyOfDigit[digit]))
      if (!rgb) return []
      const shade = darkenColor(rgb)
      const rules = (on, fill) => [`#cell-values [${DIGIT_ATTR}="${digit}"]${on} { fill: ${fill} }`, ...MARK_SELECTORS.map((selector) => `#svgrenderer ${selector}[data-val="${digit}"]${on} { fill: ${fill} }`)]
      return [...rules('', shade), ...cellColors.flatMap((under, i) => under ? rules(`[${ON_ATTR}="${i}"]`, shadeOnCell(shade, under)) : [])]
    }).join('\n')
  }

  const CIRCLES_ID = 'color-by-digit-circles'
  // Pale enough that every shade stays readable on it.
  const CIRCLE_FILL = '#ff6b6b'
  const CIRCLE_OPACITY = 0.4
  const CIRCLE_RADIUS_PER_WIDTH = 0.8
  // SudokuPad adds this class to the page while it shows conflicting marks in red.
  const CHECK_MARKS_CLASS = '.setting-checkpencilmarks'

  // No pointer events, so a click on a circle reaches the board.
  const CIRCLE_CSS = [
    `#${CIRCLES_ID} { display: none; pointer-events: none }`,
    `${CHECK_MARKS_CLASS} #${CIRCLES_ID} { display: inline }`,
    `#${CIRCLES_ID} circle { fill: ${CIRCLE_FILL}; fill-opacity: ${CIRCLE_OPACITY} }`
  ].join('\n')

  /** @param {{ x: number, y: number, width: number }} mark */
  function circleFor (mark) {
    return { cx: mark.x, cy: mark.y, r: mark.width * CIRCLE_RADIUS_PER_WIDTH }
  }

  // The canvas reports `left` positive going left; the character's origin is on the baseline at
  // `extent.x`, its em box starts at `extent.y`.
  /**
   * @param {{ x: number, y: number }} extent
   * @param {{ left: number, right: number, ascent: number, descent: number, fontAscent?: number }} measure
   */
  function inkMiddle (extent, measure) {
    // inkReader gives the four ink measures whole; the font's own ascent is this script's alone.
    if (!Number.isFinite(measure.fontAscent)) throw new Error("color-by-digit: the browser gave no fontAscent measure for a mark's digit")
    const baseline = extent.y + measure.fontAscent
    return {
      x: extent.x + (measure.right - measure.left) / 2,
      y: baseline + (measure.descent - measure.ascent) / 2
    }
  }

  /**
   * @param {PlanCell[]} cells
   * @param {Group[]} oldGroups
   * @param {Group[]} newGroups
   * @param {(index: number) => string[]} [alsoAt]
   */
  function planSwitch (cells, oldGroups, newGroups, alsoAt) {
    return planCellColors(cells, newGroups, everyIndex(cells), [...new Set([...groupKeys(oldGroups), ...groupKeys(newGroups)])], alsoAt)
  }

  /** @param {unknown} value */
  function isVisibleColor (value) {
    const text = String(value)
    return text.trim() !== '' && !isTransparent(text)
  }

  const UNREADABLE_FILL = '#ccc'
  // SudokuPad draws a cell color this strong on the board and on its own color buttons (tool-color.css, --cell-color-opacity).
  const CELL_COLOR_OPACITY = 0.6

  // The icon is drawn in 100 by 100 units. A run of three cells reaches a little past its sides, into the button's margin,
  // and stays above the arrow box in the lower right.
  const ICON_CELL = 38
  function iconRun (mode, chips, colorOf) {
    return renderChips(chips, colorOf, { size: ICON_CELL, style: mode, x: 50 - (chips.length || CHIP_MAX_GROUPS) * ICON_CELL / 2, y: 50 - ICON_CELL / 2 })
  }

  // SudokuPad's own app buttons put their icon in <div class="icon">.
  /**
   * @param {string} mode
   * @param {Chip[]} chips
   * @param {(key: string) => string} colorOf
   */
  const iconHtml = (mode, chips, colorOf) =>
    '<div class="icon" style="position:relative"><svg viewBox="0 0 100 100" overflow="visible" xmlns="http://www.w3.org/2000/svg">' +
    iconRun(mode, chips, colorOf) + '</svg>' + buttonSwitchHtml(mode !== 'off') + arrowBoxHtml('Color by Digit profiles', 'Profiles') + '</div>'

  /** @param {string} mode */
  const buttonLabel = (mode) => `Color by Digit: ${MODE_NAMES[mode]}`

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
  const BOTTOM_ROW_STYLE_ID = 'color-by-digit-row'

  /**
   * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
   * @param {Pick<SudokuPadApp, 'refreshControls'>} app
   * @param {string} mode
   * @param {Chip[]} chips
   * @param {(key: string) => string} colorOf
   */
  const installButton = (framework, app, mode, chips, colorOf) =>
    installBottomRowButton(framework, app, { name: 'colorbydigit', title: buttonLabel(mode), content: iconHtml(mode, chips, colorOf) })

  // A page has one color per SudokuPad color button: index 0, then indices 1-9 in rows of three.
  const PAGE_COLUMNS = PICKER_COLUMNS
  const PAGE_BUTTONS = 10

  // A null slot keeps the empty space, so every other color stays on its index.
  /**
   * @param {any[][]} pages
   * @param {number} currentPage
   * @param {(key: string) => string} paletteKeyColor
   */
  function layoutPages (pages, currentPage, paletteKeyColor) {
    return pages.map((keys, page) => {
      const slots = Array.from({ length: PAGE_BUTTONS }, (_, index) => {
        if (keys[index] === undefined) return null
        const key = String(keys[index])
        const value = String(paletteKeyColor(key)).trim()
        return isVisibleColor(value) ? { key, value } : null
      })
      return { page, current: page === currentPage, slots }
    })
  }

  // The dialog shows the note, as Text Anywhere's and Pen Tool Extras' dialogs do.
  /** @param {(key: string) => string} paletteKeyColor */
  function readPalette (paletteKeyColor) {
    const { pages, note } = readPalettePages(SCRIPT_ID)
    return { pages: layoutPages(pages, colorTool()?.currentPage, paletteKeyColor), note }
  }

  /** @param {LaidPage[]} pages */
  function layoutColors (pages) {
    return pages.flatMap((p) => p.slots).filter(Boolean)
  }

  // The order the dialog draws a page in: indices 1 to 9, then 0 only when it holds a color.
  /** @param {any[]} slots */
  const zeroLast = ([zero, ...rest]) => (zero ? [...rest, zero] : rest)

  // A digit key is a swatch's size, so each row of the pad lines up with a row of swatches.
  const KEY_SIZE = `${SWATCH_PX}px`
  const CLASS_PREFIX = 'cbd-'
  // SudokuPad's own color for an entered digit, which a painted digit key shows on its group's color.
  const ENTERED_DIGIT_BLUE = 'rgb(29, 106, 229)'

  const pageLabel = (page) => `Page ${page.page + 1}${page.current ? ' (current)' : ''}`

  /**
   * @param {LaidPage[]} pages
   * @param {string | null} key
   */
  function initialPage (pages, key) {
    const holds = (p) => p.slots.some((slot) => slot && slot.key === key)
    const found = pages.find((p) => p.current && holds(p)) || pages.find(holds) || pages.find((p) => p.current)
    return found ? found.page : 0
  }

  /**
   * @param {Group[]} groups
   * @param {LaidPage[]} pages
   */
  function startingBrush (groups, pages) {
    if (groups.length > 0 && layoutColors(pages).some((c) => c.key === groups[0].key)) return groups[0].key
    const page = pages.find((p) => p.current) || pages[0]
    const first = page && zeroLast(page.slots).find(Boolean)
    return first ? first.key : null
  }

  function showingProfile (draft, state, selected) {
    const groups = state.profiles[selected].groups
    const brush = startingBrush(groups, draft.pages)
    return { ...draft, state, selected, keptName: state.profiles[selected].name, brush, page: initialPage(draft.pages, brush) }
  }
  // The settings dialog's draft: the profiles (`state`) and mode Save would apply, the selected profile, its name when it was selected
  // (an emptied name field keeps it), the brush, the color page shown, and the current stroke's paint key (undefined before its first
  // digit, null for a stroke that clears).
  /**
   * @param {ProfileState} state
   * @param {Mode} mode
   * @param {LaidPage[]} pages
   */
  const openingDraft = (state, mode, pages) => showingProfile({ mode, pages, paintKey: undefined }, state, state.active)

  // An edit that changes nothing may still return a new object, so edit()'s changed answer is exact only for the events whose callers read it.
  /**
   * @param {Draft} draft
   * @param {{ type: string, [field: string]: any }} event
   */
  function reduceDraft (draft, event) {
    const { state, selected, brush } = draft
    const groups = state.profiles[selected].groups
    const withGroups = (next) => (sameGroups(next, groups) ? draft : { ...draft, state: setProfileGroups(state, selected, next) })
    const showing = (next, nextSelected) => (next === state ? draft : showingProfile(draft, next, nextSelected))
    switch (event.type) {
      case 'select': return showingProfile(draft, state, event.index)
      case 'rename': return { ...draft, state: renameProfile(state, selected, event.name.trim() === '' ? draft.keptName : event.name) }
      case 'brush': return { ...draft, brush: event.key }
      case 'page': return { ...draft, page: event.page }
      case 'clear': return withGroups([])
      case 'restore': {
        const preloaded = preloadedState()
        const withMode = sameMode(draft.mode, DEFAULT_MODE) ? draft : { ...draft, mode: DEFAULT_MODE }
        return JSON.stringify(state) === JSON.stringify(preloaded) ? withMode : showingProfile(withMode, preloaded, 0)
      }
      case 'press': return draft.paintKey === undefined ? draft : { ...draft, paintKey: undefined }
      case 'paint': {
        if (brush === null) return draft
        const paintKey = draft.paintKey === undefined ? strokeKey(groups, event.digit, brush) : draft.paintKey
        const painted = withGroups(setDigitGroup(groups, event.digit, paintKey))
        return paintKey === draft.paintKey ? painted : { ...painted, paintKey }
      }
      case 'key-paint': return brush === null ? draft : withGroups(paintDigit(groups, event.digit, brush))
      case 'choose':
        if (event.role === 'cell-profile') return { ...draft, state: setActive(state, Number(event.value)) }
        if (event.role === 'digit-profile') return { ...draft, state: chooseDigit(state, event.value) }
        throw new Error(`reduceDraft: no pulldown ${event.role}`)
      case 'tick': return { ...draft, mode: tickedMode(draft.mode, event.box, event.ticked) }
      case 'new-profile': {
        const next = copyProfile(state, selected)
        return showing(next, next.profiles.length - 1)
      }
      case 'delete': return showing(deleteProfile(state, event.index), indexAfterDelete(selected, event.index, state.profiles.length))
      case 'move': return event.from === event.to ? draft : showing(moveProfile(state, event.from, event.to), indexAfterMove(selected, event.from, event.to))
      case 'paste': {
        const next = event.state ?? state
        const pasted = { ...draft, mode: event.mode ?? draft.mode }
        return event.state ? showingProfile(pasted, next, next.active) : pasted
      }
    }
    throw new Error(`reduceDraft: no edit ${event.type}`)
  }

  function renderDigitKey (digit, key, colors) {
    const color = colors.find((c) => c.key === key)
    const look = !key ? '' : color ? ` style="background:${fillWithOpacity(escapeHtml(color.value), CELL_COLOR_OPACITY)}"` : ` class="${CLASS_PREFIX}unset"`
    return `<button type="button" data-act="digit" data-digit="${digit}" data-key="${escapeHtml(key || '')}"${look}>${digit}</button>`
  }

  // The 0 key sits under 7, where SudokuPad's own pad puts 0.
  function renderPad (groups, colors) {
    const keyOfDigit = keyOfDigitMap(groups)
    const digitKey = (d) => renderDigitKey(d, keyOfDigit[d], colors)
    const pad = '<span data-empty="pad"></span>'
    const rows = Math.floor(NUMPAD_DIGITS.length / PAGE_COLUMNS)
    const zero = NUMPAD_DIGITS[NUMPAD_DIGITS.length - 1]
    const lines = Array.from({ length: rows }, (_, r) => NUMPAD_DIGITS.slice(r * PAGE_COLUMNS, (r + 1) * PAGE_COLUMNS).map(digitKey).join(''))
    lines.push(digitKey(zero) + pad.repeat(PAGE_COLUMNS - 1))
    return `<div data-role="paint">${lines.join('')}</div>`
  }

  // The shown page's swatches in the shared color block, its index 0 color after 1 to 9, so it sits on a fourth row
  // beside the 0 key, which the pad puts under 7.
  function renderPaint (groups, pages, shown, brush, colors) {
    return renderColorBlock({
      prefix: CLASS_PREFIX,
      label: 'Cell color page',
      options: pages.map((p) => ({ value: String(p.page), label: pageLabel(p), selected: p === shown })),
      swatches: zeroLast(shown.slots).map((slot) => slot && { ...slot, label: slot.key }),
      picked: brush,
      fillOpacity: CELL_COLOR_OPACITY,
      beside: renderPad(groups, colors)
    })
  }

  // A group color that cannot be read keeps SudokuPad's own digit color, as the board does.
  const shadeOf = (color) => { const rgb = parseColor(color); return rgb ? darkenColor(rgb) : ENTERED_DIGIT_BLUE }
  const DIM_LINE = '#aaa'
  // `tints`: the chip is filled with its cell group's color. `ink` takes the digit group's color.
  const CHIP_LOOKS = {
    cell: { tints: true, ink: () => ENTERED_DIGIT_BLUE, line: '#000' },
    digit: { tints: false, ink: shadeOf, line: '#000' },
    both: { tints: true, ink: shadeOf, line: '#000' },
    off: { tints: false, ink: () => '#888', line: DIM_LINE }
  }
  const RUN_CELL = 10
  const CHIP_INK_CONTRAST = 3

  // A chip's digit, darkened until it reads at 3:1 on the chip's color, which sits on white; on a chip too dark for that it is lightened instead.
  // The board's own blue and shades fall just short on orange.
  function chipInk (ink, fill, opacity) {
    const under = parseColor(fill)
    const rgb = parseColor(ink)
    if (!under || !rgb) return ink
    const shown = overWhite(under, opacity)
    const ratio = (text) => contrastRatio(shown, text)
    const toward = (target) => {
      let moved = rgb
      while (ratio(moved) < CHIP_INK_CONTRAST && moved.some((c) => c !== target)) moved = moved.map((c) => Math.round(c + (target - c) * 0.05))
      return moved
    }
    if (ratio(rgb) >= CHIP_INK_CONTRAST) return ink
    const darker = toward(0)
    const moved = ratio(darker) >= CHIP_INK_CONTRAST ? darker : toward(255)
    return `rgb(${moved.join(', ')})`
  }
  // The shade the board shows in Both, on a cell of `cellColor` or on a white one (`undefined`). Null where the board shows no shade of ours,
  // or on a cell color that cannot be read.
  /**
   * @param {string} digitColor
   * @param {string | undefined} cellColor
   */
  function bothShade (digitColor, cellColor) {
    const rgb = parseColor(digitColor)
    if (!rgb) return null
    if (cellColor === undefined) return darkenColor(rgb)
    const under = parseColor(cellColor)
    return under ? shadeOnCell(darkenColor(rgb), under) : null
  }
  const STROKE = 'stroke-width="1" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"'

  function chipRun (count, size, x, y, inner, outline) {
    const width = count * RUN_CELL
    const place = x === undefined ? '' : ` x="${x}" y="${y}"`
    return `<svg data-role="chips" width="${count * size}" height="${size}"${place} viewBox="0 0 ${width} ${RUN_CELL}" overflow="visible" aria-hidden="true">` +
      `${inner}<rect x="0" y="0" width="${width}" height="${RUN_CELL}" fill="none" ${outline} ${STROKE}/></svg>`
  }

  const verticalLine = (i, attrs) => `<line x1="${i * RUN_CELL}" y1="0" x2="${i * RUN_CELL}" y2="${RUN_CELL}" ${attrs} ${STROKE}/>`

  // A profile with no groups shows three blank cells, dashed like a color on no page, so the run does not read as broken.
  function renderBlankChips (size, x, y) {
    const dash = `stroke="${DIM_LINE}" stroke-dasharray="2 2"`
    const cells = Array.from({ length: CHIP_MAX_GROUPS }, (_, i) => `<rect data-role="blank-chip" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>`).join('')
    const dividers = Array.from({ length: CHIP_MAX_GROUPS - 1 }, (_, i) => verticalLine(i + 1, dash)).join('')
    return chipRun(CHIP_MAX_GROUPS, size, x, y, cells + dividers, dash)
  }

  // A run of joined cells, one per chip: fills first, then single dividers and one outline over them, so no line is doubled.
  // `size` is one cell's width, in pixels or in the units of an enclosing SVG, which `x` and `y` place it in.
  /**
   * @param {any[]} chips
   * @param {(digit: any) => any} colorOf
   * @param {{ size: number, style?: string, x?: number, y?: number }} run
   */
  function renderChips (chips, colorOf, { size, style = 'cell', x, y }) {
    if (chips.length === 0) return renderBlankChips(size, x, y)
    const { tints, ink: inkOn, line } = CHIP_LOOKS[style]
    const cells = chips.map(({ digit, cellKey, digitProfileKey }, i) => {
      const key = style === 'digit' ? digitProfileKey : cellKey
      // A digit in no cell group is left uncolored on the board, so its chip is white, not the gray of an unreadable color.
      const tinted = tints && cellKey !== undefined
      const fill = tinted ? colorOf(cellKey) || UNREADABLE_FILL : '#fff'
      const tint = tinted ? ` fill-opacity="${CELL_COLOR_OPACITY}"` : ''
      const digitColor = digitProfileKey === undefined ? '' : colorOf(digitProfileKey)
      const onBoard = style === 'both' ? bothShade(digitColor, tinted ? colorOf(cellKey) : undefined) : null
      const ink = onBoard ?? chipInk(inkOn(digitColor), fill, tinted ? CELL_COLOR_OPACITY : 1)
      // A tinted chip sits on white, so its digit reads against the same color on a dark button.
      const base = tint ? `<rect data-role="chip-base" x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="#fff"/>` : ''
      return `<g data-role="chip" data-key="${escapeHtml(key ?? '')}">${base}<rect x="${i * RUN_CELL}" y="0" width="${RUN_CELL}" height="${RUN_CELL}" fill="${escapeHtml(fill)}"${tint}/>` +
        `<text x="${i * RUN_CELL + RUN_CELL / 2}" y="${RUN_CELL * 0.74}" font-family="sans-serif" font-weight="800" font-size="${RUN_CELL * 0.68}" text-anchor="middle" fill="${escapeHtml(ink)}">${escapeHtml(digit)}</text></g>`
    }).join('')
    const stroke = `stroke="${line}"`
    const dividers = chips.slice(1).map((_, i) => verticalLine(i + 1, stroke)).join('')
    return chipRun(chips.length, size, x, y, cells + dividers, stroke)
  }

  // Two columns need this much room each; the dialog's 640 px gives them two.
  const COLUMN_MIN = 270
  // Wide enough for the longest of Mode, Cell and Digit, so the mode's checkboxes and the two pulldowns start at one edge.
  const PULLDOWN_LABEL_WIDTH = 64
  const DIALOG_WIDTH = 640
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
  const heading = (text, extra = '') => `<div class="${CLASS_PREFIX}heading">${text}${extra}</div>`
  const DIALOG_ID = 'color-by-digit-editor'
  const MENU = '#color-by-digit-menu'
  const STYLE_ID = 'color-by-digit-style'
  const DIALOG_STYLE_ID = STYLE_ID

  // One chip's size in pixels, in the dialog's profile list and the profile menu, and the width of a column of three:
  // a pixel more, for the outline's stroke, which straddles the run's edge.
  const CHIP_PX = 16
  const CHIP_COLUMN_PX = CHIP_MAX_GROUPS * CHIP_PX + 1
  const ACTIVE_RING = '#b79be0'
  const NAME_PAD = 6
  const ROW_PX = 30
  const ROW_GAP_PX = 2
  // The dialog's list is as tall as this many rows and scrolls past them, so the dialog does not grow with the profiles.
  const LIST_ROWS = 6
  // The room a row's focus ring takes around it, which a list that scrolls would otherwise cut off.
  const RING_PX = 4
  const FULL_NOTE = `${MAX_PROFILES} profiles is the most. Delete one to add another.`
  /**
   * @param {ProfileState} state
   * @param {(key: string) => string} colorOf
   * @param {number} selected
   */
  function renderProfiles (state, colorOf, selected) {
    const only = state.profiles.length <= 1
    const rows = state.profiles.map((profile, i) => {
      const chosen = i === selected
      return `<div class="${CLASS_PREFIX}profile" data-role="profile-row" data-act="select" data-index="${i}" role="radio" aria-checked="${chosen}" tabindex="${chosen ? 0 : -1}" aria-label="${escapeHtml(profile.name)}">` +
        `<span data-role="handle" data-index="${i}" title="Drag to reorder">&#8942;&#8942;</span>` +
        `<span class="${CLASS_PREFIX}chips">${renderChips(cellChips(profile.groups), colorOf, { size: CHIP_PX })}</span>` +
        (chosen ? `<input type="text" data-role="profile-name" maxlength="${MAX_NAME_LENGTH}" value="${escapeHtml(profile.name)}" aria-label="Profile name">` : `<span class="${CLASS_PREFIX}name" title="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</span>`) +
        `<button type="button" class="${CLASS_PREFIX}text-button" data-act="delete" data-index="${i}" aria-label="Delete profile ${escapeHtml(profile.name)}"${only ? ' disabled' : ''}>&#215;</button></div>`
    }).join('')
    const full = state.profiles.length >= MAX_PROFILES
    const move = (way, step, atEnd) => `<button type="button" class="${CLASS_PREFIX}text-button" data-act="move" data-step="${step}"${atEnd ? ' disabled' : ''}>Move ${way}</button>`
    return heading('Profiles') +
      `<div class="${CLASS_PREFIX}list" data-role="profile-list" role="radiogroup" aria-label="Profile to edit">${rows}</div>` +
      `<div class="${CLASS_PREFIX}list-buttons"><button type="button" class="${CLASS_PREFIX}text-button" data-act="new-profile"${full ? ` disabled title="${FULL_NOTE}"` : ''}>+ New profile</button>` +
      `<span>${move('up', -1, selected === 0)}${move('down', 1, selected === state.profiles.length - 1)}</span></div>` +
      (full ? `<div class="${CLASS_PREFIX}note" data-role="full-note">${FULL_NOTE}</div>` : '')
  }

  const MENU_DOT_COLUMN = 44
  // The name column's width: it fits every preloaded name and an ordinary name of about 17 characters (the site's 'Entropic, no blue'),
  // and a longer name is cut with an ellipsis, so no name changes the menu's width.
  const MENU_NAME_EM = 10
  const DOT_RING = '#cfc7da'
  // The room a menu row's focus ring takes around it, which the rows' scroll area would otherwise cut off.
  const MENU_RING_PX = 3
  const MENU_ROWS_ROLE = 'menu-rows'
  const MENU_ROWS = `[data-role="${MENU_ROWS_ROLE}"]`
  const chipColumn = (chips, colorOf, style) =>
    `<span data-role="chip-column" style="display:flex;flex:none;width:${CHIP_COLUMN_PX}px">${renderChips(chips, colorOf, { size: CHIP_PX, style })}</span>`
  // The column also shrinks in a narrow window, so the dots stay on screen.
  const menuName = (name) => `<span data-role="name" title="${escapeHtml(name)}" style="flex:0 1 auto;width:${MENU_NAME_EM}em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span>`
  const dotColumn = (role, html, align, attributes = '') => `<span data-role="${role}" style="flex:none;width:${MENU_DOT_COLUMN}px;${align}"${attributes}>${html}</span>`
  const MODE_BOXES = { on: 'On', cell: 'Cell', digit: 'Digit' }
  const TARGET_BOXES = { cells: 'cell', digits: 'digit' }

  function menuDot (target, index, picked, name) {
    const on = index === picked
    const picks = ` data-act="pick" data-target="${target}" data-index="${index}" aria-checked="${on}" role="menuitemradio" tabindex="0" aria-label="${MODE_BOXES[TARGET_BOXES[target]]}: ${escapeHtml(name)}"`
    return dotColumn('dot-column', `<span style="box-sizing:border-box;width:16px;height:16px;border-radius:50%;border:2px solid ${on ? SUDOKUPAD_PURPLE : DOT_RING}${on ? `;background:radial-gradient(${SUDOKUPAD_PURPLE} 45%, transparent 50%)` : ''}"></span>`,
      'display:flex;justify-content:center;align-self:stretch;align-items:center;cursor:pointer', picks)
  }

  // The mode's Cell or Digit tick: the click on it is the menu's, which ticks or refuses and draws the menu again, so the box itself never toggles.
  function menuTick (box, mode, stack) {
    const ticked = Boolean(mode[box])
    return `<label data-act="tick" data-box="${box}" role="menuitemcheckbox" tabindex="0" aria-checked="${ticked}" style="display:inline-flex;align-items:center;gap:${stack ? 3 : 6}px;` +
      `${stack ? 'flex-direction:column;' : ''}cursor:pointer;margin:0"><input type="checkbox" tabindex="-1"${ticked ? ' checked' : ''} style="width:14px;height:14px;margin:0;cursor:pointer;accent-color:${SUDOKUPAD_PURPLE}">` +
      `<span>${MODE_BOXES[box]}</span></label>`
  }

  /**
   * @param {ProfileState} state
   * @param {(key: string) => string} colorOf
   * @param {Mode} mode
   * @param {{ edit?: boolean }} [options] `edit: false` leaves out Edit profiles…, whose dialog is off.
   */
  function renderMenu (state, colorOf, mode, { edit = true } = {}) {
    const split = !isSynced(state)
    const word = modeWord(mode)
    // Off and Cell draw the rows in the Cell look.
    const look = word === 'both' || word === 'digit' ? word : 'cell'
    const head = split
      ? `<div data-role="tick-row" style="${MENU_ROW_CSS};height:auto;padding-bottom:4px"><span style="flex:1"></span>` +
        Object.values(TARGET_BOXES).map((box) => dotColumn('column-head', menuTick(box, mode, true), `display:flex;justify-content:center;font:600 11px/1 sans-serif;color:${MENU_MUTED}`)).join('') + '</div>'
      : `<div data-role="tick-row" style="${MENU_ROW_CSS};gap:16px;font:600 12px/1 sans-serif;color:${MENU_MUTED}">` +
        Object.values(TARGET_BOXES).map((box) => menuTick(box, mode, false)).join('') + '</div>'
    const rows = state.profiles.map((profile, i) => {
      // In Both a row shows the board with its profile on the cells, in Digit with its profile on the digits.
      const chips = chipColumn(shownChips(look, profile.groups, look === 'both' && split ? digitGroups(state) : profile.groups), colorOf, look)
      const cells = chips + menuName(profile.name)
      const picked = { cells: state.active, digits: state.digitActive }
      if (split) return `<div data-role="menu-row" style="${MENU_ROW_CSS}">${cells}${Object.keys(TARGET_BOXES).map((target) => menuDot(target, i, picked[target], profile.name)).join('')}</div>`
      const active = i === state.active
      return `<div data-role="menu-row" data-act="pick" data-target="cells" data-index="${i}" aria-checked="${active}" style="${MENU_ROW_CSS};cursor:pointer` +
        `${active ? `;background:${MENU_ACTIVE_FILL};color:${MENU_ACTIVE_INK};font-weight:600` : ''}" role="menuitemradio" tabindex="0">${cells}</div>`
    }).join('')
    // In a window too short for the menu the profile rows alone scroll (`drawMenu` makes the menu a column that they give way in),
    // so the ticks above them and Edit profiles… below stay in view.
    const foot = `<div data-role="menu-foot">${MENU_DIVIDER_HTML}` +
      `<div role="menuitem" tabindex="0" data-act="edit" style="${MENU_FOOT_CSS}">&#9881; Edit profiles…</div></div>`
    return `${head}<div data-role="${MENU_ROWS_ROLE}" style="min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:${MENU_RING_PX}px;margin:-${MENU_RING_PX}px">${rows}</div>` +
      (edit ? foot : '')
  }

  // A redraw of the open menu (a tick, a pick of a dot) keeps its rows scrolled where they were. A scrollbar that takes width narrows the rows,
  // so the ticks' row gives up the same, and the column heads stay over their dots.
  /** @param {HTMLElement} element */
  function drawMenu (element, html) {
    const scrolled = element.querySelector(MENU_ROWS)?.scrollTop ?? 0
    Object.assign(element.style, { display: 'flex', flexDirection: 'column' })
    element.innerHTML = html
    const rows = /** @type {HTMLElement} */ (element.querySelector(MENU_ROWS))
    rows.scrollTop = scrolled
    const scrollbar = rows.offsetWidth - rows.clientWidth
    if (scrollbar > 0) /** @type {HTMLElement} */ (element.querySelector('[data-role="tick-row"]')).style.marginRight = `${scrollbar}px`
  }

  const optionHtml = (value, label, selected, index) =>
    `<option value="${value}"${index === undefined ? '' : ` data-index="${index}"`}${selected ? ' selected' : ''}>${escapeHtml(label)}</option>`

  /**
   * @param {ProfileState} state
   * @param {Mode} mode
   */
  function renderPulldowns (state, mode) {
    const digit = digitChoice(state)
    const named = (picked) => state.profiles.map((p, i) => optionHtml(i, p.name, picked === String(i), i)).join('')
    const pulldown = (role, label, options) => `<label class="${CLASS_PREFIX}pulldown"><span>${label}</span><select class="${CLASS_PREFIX}color-choice" data-role="${role}">${options}</select></label>`
    return `<div class="${CLASS_PREFIX}pulldowns">` +
      `<div class="${CLASS_PREFIX}pulldown" role="group" aria-label="Mode"><span>Mode</span><span class="${CLASS_PREFIX}ticks">` +
      Object.entries(MODE_BOXES).map(([box, word]) => `<label><input type="checkbox" data-role="mode-tick" data-box="${box}"${mode[box] ? ' checked' : ''}>${word}</label>`).join('') + '</span></div>' +
      '<small>Cell colors the cells, Digit the digits in them.</small>' +
      pulldown('cell-profile', 'Cell', named(String(state.active))) +
      pulldown('digit-profile', 'Digit', optionHtml('same', 'Same as cell', digit === 'same') + named(digit)) +
      '</div>'
  }

  const RESTORE_ASK = 'Restore the preloaded profiles? Your own profiles and edits are removed, and the On, Cell and Digit ticks reset, when you Save.'
  const renderRestoreConfirm = () => `<div class="${CLASS_PREFIX}note ${CLASS_PREFIX}confirm" role="alertdialog" aria-label="Restore defaults" data-role="restore-confirm">` +
    `<div>${RESTORE_ASK}</div><div class="${CLASS_PREFIX}confirm-buttons"><button type="button" class="${CLASS_PREFIX}button" data-act="restore-keep">Keep my profiles</button>` +
    `<button type="button" class="${CLASS_PREFIX}button" data-act="restore-go">Restore defaults</button></div></div>`

  // Matched as text, not by a selector, since a custom palette's key may hold a quote.
  /**
   * @param {ParentNode} root
   * @param {string | null} key
   */
  const swatchWithKey = (root, key) => /** @type {HTMLButtonElement[]} */ ([...root.querySelectorAll('button[data-role="swatch"]')]).find((swatch) => swatch.dataset.key === key)

  /** @param {{ groups: Group[], pages: LaidPage[], page: number, brush: string | null, paletteNote?: string, pulldownsHtml?: string, profilesHtml?: string, unreadableSlots?: string[], confirmHtml?: string }} view */
  function renderEditor ({ groups, pages, page, brush, paletteNote = '', pulldownsHtml = '', profilesHtml = '', unreadableSlots = [], confirmHtml = '' }) {
    const colors = layoutColors(pages)
    const shown = pages[page] || pages[0]
    const clear = `<button type="button" class="${CLASS_PREFIX}button" data-act="clear">Clear all</button>`
    const noColors = paletteNoteHtml(paletteNote, 'digits cannot be painted', `${CLASS_PREFIX}note`) || `<div class="${CLASS_PREFIX}note">No palette colors found: digits cannot be painted.</div>`
    const paint = colors.length === 0
      ? noColors + renderPad(groups, colors)
      : renderPaint(groups, pages, shown, brush, colors)
    const kept = unreadableSlots.length ? `<div class="${CLASS_PREFIX}note" data-role="unreadable">Profiles saved earlier could not be read; they are kept under ${unreadableSlots.join(' and ')}.</div>` : ''
    return `${kept}${confirmHtml}${pulldownsHtml}` +
      `<div class="${CLASS_PREFIX}columns ${CLASS_PREFIX}divider"><div class="${CLASS_PREFIX}column">${profilesHtml}</div>` +
      `<div class="${CLASS_PREFIX}column">${heading('Digits', clear)}${paint}</div></div>`
  }

  // The editor's id in a dialog rule's selector outranks SudokuPad's own rules for the dialog's selects, buttons and labels, so their sizes need no !important.
  const EDITOR = `#${DIALOG_ID}`
  const DIALOG = `.dialog:has(${EDITOR})`
  const MENU_FADE_MS = 100
  const ROW_SLIDE_MS = 80
  const MOTION_CSS = [
    `${MENU}.${CLASS_PREFIX}closing { pointer-events: none; }`,
    '@media (prefers-reduced-motion: no-preference) {',
    // Material's standard-accelerate easing, the one for something leaving.
    `  ${MENU}.${CLASS_PREFIX}closing { opacity: 0; transition: opacity ${MENU_FADE_MS}ms cubic-bezier(0.3, 0, 1, 1); }`,
    `  ${EDITOR} .${CLASS_PREFIX}profile { transition: transform ${ROW_SLIDE_MS}ms ease-out; }`,
    '}'
  ].join('\n')

  const STYLE_CSS = [
    [`${EDITOR} .${CLASS_PREFIX}heading`, 'display: flex; align-items: center; justify-content: space-between; font-weight: 600; margin: 0 0 6px; height: 34px'],
    [DIALOG, `width: ${DIALOG_WIDTH}px; max-width: calc(100vw - 16px); box-sizing: border-box`],
    [`${EDITOR} .${CLASS_PREFIX}divider`, `border-top: 1px solid ${DIALOG_RULE}; margin: 12px 0 0; padding-top: 10px`],
    [`${EDITOR} .${CLASS_PREFIX}note`, 'margin: 6px 0'],
    [`${EDITOR} .${CLASS_PREFIX}confirm`, `background: ${MENU_ACTIVE_FILL}; border: 1px solid ${ACTIVE_RING}; border-radius: 8px; padding: 8px 10px; margin: 0 0 10px`],
    [`${EDITOR} .${CLASS_PREFIX}confirm-buttons`, 'display: flex; gap: 8px; margin-top: 8px'],
    [`${EDITOR} .${CLASS_PREFIX}pulldowns`, 'display: grid; gap: 8px; margin: 0 0 10px'],
    [`${EDITOR} .${CLASS_PREFIX}pulldown`, `display: grid; grid-template-columns: ${PULLDOWN_LABEL_WIDTH}px minmax(0, 1fr); align-items: center; gap: 12px; min-width: 0; margin: 0; padding: 0; font-weight: 600; text-align: left`],
    [`${EDITOR} .${CLASS_PREFIX}ticks`, 'display: flex; flex-wrap: wrap; gap: 4px 18px; font-weight: 400'],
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
  // Each feature with the SudokuPad internals it cannot work without. A path's first part is a root of `guard.probe`: `Framework`, or `app`, which is
  // what `Framework.getApp` resolves to. Not declared, because a check at startup cannot tell them from "not there yet": the cells of a puzzle not loaded
  // (`app.puzzle.cells` is an empty array until then), and the methods on each cell, which the cell coloring's own `run` covers.
  /** @type {Record<string, FeatureDeclaration>} */
  const FEATURES = {
    // Without these the script starts from its preloads and keeps nothing: the mode steps in memory until the page reloads, and the editor is off too.
    saved: { label: 'saved settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
    cells: {
      label: 'cell coloring',
      needs: {
        'Framework.getApp': 'function',
        'app.act': 'function',
        'app.select': 'function',
        'app.deselect': 'function',
        'app.on': 'function',
        'app.puzzle.cells': 'array',
        'app.puzzle.selectedCells': 'array',
        'app.puzzle.undoStack': 'array',
        'app.puzzle.redoStack': 'array',
        'app.puzzle.replayStack': 'array',
        'app.puzzle.saveProgress': 'function',
        'app.puzzle.addEventListener': 'function',
        'app.puzzle.removeEventListener': 'function'
      }
    },
    // Without these the coloring of an unplayed puzzle is an ordinary undo step, saved with the progress.
    opening: {
      label: 'opening coloring outside undo',
      needs: {
        'Framework.getApp': 'function',
        'app.puzzle.undoStack': 'array',
        'app.puzzle.redoStack': 'array',
        'app.puzzle.replayStack': 'array',
        'app.puzzle.stateStack': 'array',
        'app.puzzle.createState': 'function',
        'app.puzzle.logReplayAct': 'function',
        'app.puzzle.replayPlay': 'function',
        'app.puzzle.on': 'function'
      }
    },
    button: {
      label: 'mode button',
      needs: { 'Framework.getApp': 'function', 'Framework.addControlButton': 'function', 'app.refreshControls': 'function' },
      onSkip () {
        closeMenu()
        const button = document.querySelector(BUTTON)
        button?.remove()
      }
    },
    editor: {
      label: 'settings',
      needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', ...SETTINGS_DIALOG_NEEDS },
      onSkip () {
        Framework.closeDialog()
      }
    },
    // Only the dialog's palette: with the color tool gone the dialog still opens, says there are no palette colors, and paints no digits.
    palette: { label: 'palette', needs: { 'Framework.app.tools.colour': 'object' } },
    // The page's own markup is read and styled, and in Both each cell's colors and elements, which no startup check can name; a throw from a changed page still turns it off.
    digits: {
      label: 'digit colors',
      needs: {},
      onSkip () {
        const style = document.getElementById(DIGIT_STYLE_ID)
        style?.remove()
        const circles = document.getElementById(CIRCLES_ID)
        circles?.remove()
        for (const attribute of [DIGIT_ATTR, ON_ATTR]) document.querySelectorAll(`[${attribute}]`).forEach((el) => el.removeAttribute(attribute))
      }
    },
    // The mode button's icon, the digit shades and the cell colors wait for the puzzle's progress, which resets the board, to load.
    // Without it they are drawn at once, before the puzzle's own palette is in force.
    loading: {
      label: 'colors after loading',
      needs: { 'Framework.getApp': 'function', 'app.puzzle.cells': 'array', 'app.puzzle.addEventListener': 'function', 'app.puzzle.removeEventListener': 'function' }
    }
  }
  const BUTTON = '#control-colorbydigit'
  const ARROW = `${BUTTON} [data-role="menu"]`
  const PRESSED_CLASS = `${CLASS_PREFIX}pressed`
  const DRAGGING_CLASS = `${CLASS_PREFIX}dragging`
  // A slot that is no button is an empty cell of the layout.
  const PAINT_GRIDS = `[data-role="paint"], .${CLASS_PREFIX}swatches`
  const PROFILE_LIST = '[data-role="profile-list"]'
  const EDGE_SCROLL_ZONE_PX = 10
  const EDGE_SCROLL_PX = 6
  // How far a list of `rect` scrolls in one frame of a drag whose pointer is at `y`.
  const edgeScroll = (y, rect) => {
    if (y < rect.top + EDGE_SCROLL_ZONE_PX) return -EDGE_SCROLL_PX
    return y > rect.bottom - EDGE_SCROLL_ZONE_PX ? EDGE_SCROLL_PX : 0
  }
  const FOCUSABLE_SLOT = 'button'
  // The pressed look is a class, set on pointerdown: the button's `mousedown` is cancelled, and an engine may then drop `:active`.
  const BUTTON_CSS = [
    `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
    arrowMenuCss(ARROW, MENU)
  ].join('\n')
  const BUTTON_STYLE_ID = 'color-by-digit-button'
  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
  const { saved: storage, cells: coloring, opening, button: modeButton, editor, palette: paletteStep, digits: digitColors, loading } = guard.features
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { VERSION, restoredColoring, strippedGivens, isSelectionEntry, createModeHistory, withCellProfile, openingDraft, reduceDraft, READERS, withUpgradedMode, buttonLabel, parseColor, darkenColor, shadeOnCell, buildDigitCss, digitOfText, circleFor, inkMiddle, CIRCLE_CSS, DIGIT_ATTR, copiedSettings, pastedSettings, installButton, lackingInternals, FEATURES, iconHtml, pressedMode, tickedMode, modeWord, startingMode, storedMode, planClear, colorSteps, planCellColors, planSwitch, groupKeys, isEntryAction, entrySignature, changedIndices, readCentreMarks, toPlanCell, enteredIndices, setDigitGroup, strokeKey, paintDigit, canonicalGroups, startingBrush, rowAfterKey, gridTarget, normalizeGroups, stateFromStored, withAddedPreloads, copyProfile, renameProfile, deleteProfile, moveProfile, indexAfterDelete, indexAfterMove, setActive, setProfileGroups, activeGroups, digitGroups, isSynced, syncToCell, setDigitActive, digitChoice, chooseDigit, dropIndex, asideOf, isVisibleColor, layoutPages, layoutColors, palettePages, readPalette, PAGE_COLUMNS, initialPage, renderEditor, unreadableSlots, swatchWithKey, renderPulldowns, renderProfiles, renderMenu, renderChips, shownChips, STYLE_CSS, PRELOADS, MAX_PROFILES, MAX_NAME_LENGTH }
  }
  // The match also covers other crackingthecryptic.com pages, which have no Framework.
  if (typeof Framework === 'undefined') return

  // The saved data is read and written only here: with no getData or setData nothing is read, so the preloads and the starting mode show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(editor)

  // Saved profiles with no usable saved mode read as on, so a save of the profiles first saves the mode in force where none is usable.
  function saveState (state) {
    if (savedMode(savedData.getData(MODE_KEY)) === undefined) savedData.setData(MODE_KEY, mode)
    saveEnveloped(savedData, PROFILES_KEY, state)
  }
  const loadState = () => stateFromStored(savedData)

  function addPreloadsOnce () {
    for (const { key, names } of ADDED_PRELOADS) {
      if (savedData.getData(key) === true) continue
      const state = loadState()
      const added = withAddedPreloads(state, names)
      if (added.profiles.length !== state.profiles.length) saveState(added)
      savedData.setData(key, true)
    }
  }
  const loadGroups = () => activeGroups(loadState())

  function paletteKeyColor (key) {
    const resolved = readCellColor(key)
    return isVisibleColor(resolved) ? resolved : ''
  }

  const allCells = (app) => [].concat(app.puzzle.cells).flat(Infinity)

  // SudokuPad undoes everything between groupstart and groupend in one step.
  function inOneUndoStep (app, fn) {
    app.act({ type: 'groupstart' })
    try {
      return fn()
    } finally {
      app.act({ type: 'groupend' })
    }
  }

  // SudokuPad's color tool toggles: it adds the key where every selected cell lacks it and removes it
  // where every cell holds it; colorSteps only ever adds a key to cells that all lack it.
  function runColorOps (app, cells, ops) {
    const savedSelection = [...app.puzzle.selectedCells]
    try {
      colorSteps(cells, ops).forEach(({ type, arg, indices }) => {
        app.deselect()
        app.select(indices.map((i) => cells[i]))
        app.act({ type, arg })
      })
    } finally {
      app.deselect()
      if (savedSelection.length > 0) app.select(savedSelection)
    }
  }

  // Planned a second time after the first ops: with Multi-color off a cell holds one color, so putting back a
  // cell's other colors can take off the group color planned as already there, which must go back on.
  function recolor (app, makeOps) {
    coloring.run(() => {
      const first = allCells(app)
      const ops = makeOps(first.map(toPlanCell))
      if (ops.length === 0) return
      const run = () => {
        runColorOps(app, first, ops)
        const second = allCells(app)
        runColorOps(app, second, makeOps(second.map(toPlanCell)))
      }
      if (app.puzzle.inGroup) run()
      else inOneUndoStep(app, run)
    })
  }

  const colorEnteredCells = (app) => recolor(app, (plans) => planCellColors(plans, loadGroups(), enteredIndices(plans)))

  // The mode and cell profile steps that left an undo step, each `at` the undo stack's length after it, so Undo and Redo can move them along.
  // A step holds the cell profile before and after it (`profiles`: `{ from, to }`, each a `cellProfile`).
  function createModeHistory () {
    const done = []
    let undone = []
    let beforeRestart = null
    return {
      record (at, from, to, profiles) {
        done.push({ at, from, to, profiles })
        undone = []
      },
      // The mode and the cell profile before the earliest step an Undo down to `stackLength` took back.
      // `now` is the cell profile in force: a pick that left no undo step since the latest step taken back is the one a Redo of that step puts back.
      // A step's own profile, groups and all, stays when `now` bears its name, so a Redo of a Save still puts the saved groups back.
      undo (stackLength, now) {
        const first = done.findIndex((step) => step.at > stackLength)
        if (first < 0) return undefined
        const taken = done.splice(first).reverse()
        if (now && now.name !== taken[0].profiles.to.name) taken[0].profiles = { ...taken[0].profiles, to: now }
        undone.push(...taken)
        const earliest = taken[taken.length - 1]
        return { mode: earliest.from, profile: earliest.profiles.from }
      },
      redo (stackLength) {
        const put = []
        while (undone.length > 0 && undone[undone.length - 1].at <= stackLength) put.push(undone.pop())
        if (put.length === 0) return undefined
        done.push(...put)
        const latest = put[put.length - 1]
        return { mode: latest.to, profile: latest.profiles.to }
      },
      forgetRedo () { undone = [] },
      // A step this history never recorded (the load's coloring, or one from before a reload) that an Undo took back: a Redo that brings the stack to `at` puts it back.
      tookBack (at, from, to, profiles) { undone.push({ at, from, to, profiles }) },
      // A Restart empties the undo stack, but SudokuPad's next Undo on the empty stack brings back the board from before it, stack included.
      restart () {
        if (done.length > 0 || undone.length > 0) beforeRestart = { done: [...done], undone }
        done.length = 0
        undone = []
      },
      restoreBeforeRestart () {
        if (!beforeRestart) return
        done.splice(0, done.length, ...beforeRestart.done)
        undone = beforeRestart.undone
        beforeRestart = null
      }
    }
  }

  let mode = MODE_FROM_WORD.off

  // The colors a restored coloring has put on each given, by cell index. Turning coloring off or changing the cell profile takes them off that given
  // with the groups' own, and off no other cell.
  const restoredOn = new Map()
  const restoredAt = (index) => [...(restoredOn.get(index) ?? [])]

  // SudokuPad's events ignore `{ once: true }` (docs/research/sudokupad-custom-tool.md), so a one-shot handler removes itself, under `feature`'s guard as SudokuPad calls it.
  function onProgressLoadedOnce (app, feature, fn) {
    const cancel = () => app.puzzle.removeEventListener('progressloaded', handler)
    const handler = feature.bind((...args) => {
      cancel()
      return fn(...args)
    })
    app.puzzle.addEventListener('progressloaded', handler)
    return cancel
  }

  // Loading progress resets the board, so a pass before it would be wiped.
  // With the wait off there is nothing to wait for, so `fn` runs at once. Returns what cancels the wait.
  function whenProgressLoaded (app, fn) {
    const runNow = () => { fn(); return () => {} }
    if (loading.run(() => allCells(app).length > 0, () => true)) return runNow()
    return loading.run(() => onProgressLoadedOnce(app, loading, fn), runNow)
  }

  const DIGIT_STYLE_ID = 'color-by-digit-digits'
  const SVG_NS = 'http://www.w3.org/2000/svg'

  function stampEnteredDigits () {
    document.querySelectorAll(VALUE_SELECTOR).forEach((el) => {
      const digit = digitOfText(el.textContent)
      if (digit === null) el.removeAttribute(DIGIT_ATTR)
      else if (el.getAttribute(DIGIT_ATTR) !== digit) el.setAttribute(DIGIT_ATTR, digit)
    })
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

  // The ink is centred, not the advance box or the `dominant-baseline: middle` point, which sit off
  // the digit's shape. A corner mark carries a CSS translate its attributes omit, so the point goes
  // through the `text`'s CTM; `space` holds a translation and a scale only.
  function markMiddle (mark, space) {
    const text = mark.localName === 'tspan' ? mark.parentNode : mark
    const extent = mark.getExtentOfChar(0)
    const ink = inkMiddle(extent, inkReader(mark)(mark.textContent))
    const toSpace = space.getCTM().inverse().multiply(text.getCTM())
    const point = new window.DOMPoint(ink.x, ink.y).matrixTransform(toSpace)
    return { x: point.x, y: point.y, width: extent.width * toSpace.a }
  }

  // Just before the corner marks: behind every mark, above the cells' colors.
  function circlesGroup () {
    /** @type {Element | null} */
    let group = document.getElementById(CIRCLES_ID)
    const anchor = document.getElementById('cell-pencilmarks')
    if (!anchor) return null
    if (!group || group.nextSibling !== anchor) {
      group?.remove()
      group = document.createElementNS(SVG_NS, 'g')
      group.id = CIRCLES_ID
      anchor.parentNode.insertBefore(group, anchor)
    }
    return group
  }

  // Each conflicting mark keeps its own circle, so a change touches only the circles that came or went.
  const circleOf = new WeakMap()

  function setAttributes (element, values) {
    Object.entries(values).forEach(([name, value]) => {
      if (element.getAttribute(name) !== String(value)) element.setAttribute(name, value)
    })
  }

  function syncCircles () {
    const group = circlesGroup()
    if (!group) return
    const conflicts = colorsDigits(mode) ? document.querySelectorAll(MARK_SELECTORS.map((s) => `${s}.conflict`).join(',')) : []
    const wanted = new Set()
    conflicts.forEach((mark) => {
      let circle = circleOf.get(mark)
      if (!circle || circle.parentNode !== group) {
        circle = document.createElementNS(SVG_NS, 'circle')
        circleOf.set(mark, circle)
        group.appendChild(circle)
      }
      setAttributes(circle, circleFor(markMiddle(mark, group)))
      wanted.add(circle)
    })
    ;[...group.children].filter((circle) => !wanted.has(circle)).forEach((circle) => circle.remove())
  }

  /** The elements of `cell`'s entered digit, corner marks and centre marks, which sit among its `childElems` or, as `tspan`s, inside one. */
  const digitElements = (cell) => Object.values(cell.childElems)
    .flatMap((element) => [element, ...element.querySelectorAll('tspan')])
    .filter((element) => element.matches([VALUE_SELECTOR, ...MARK_SELECTORS].join(',')))

  function stampCellColors () {
    if (!colorsCells(mode)) return
    const groups = loadGroups()
    allCells(Framework.app).forEach((cell) => {
      const on = groups.findIndex((g) => (cell.colours || []).includes(g.key))
      digitElements(cell).forEach((el) => {
        if (on < 0) el.removeAttribute(ON_ATTR)
        else if (el.getAttribute(ON_ATTR) !== String(on)) el.setAttribute(ON_ATTR, String(on))
      })
    })
  }

  function syncDigits () {
    stampEnteredDigits()
    stampCellColors()
    syncCircles()
  }

  // A mark's `class` change is how it enters or leaves `conflict`. Stamping `DIGIT_ATTR` and adding
  // circles must trigger nothing.
  function isBoardChange (record) {
    if (record.target.closest && record.target.closest(`#${CIRCLES_ID}`)) return false
    return record.type !== 'attributes' || MARK_SELECTORS.some((s) => record.target.matches(s))
  }

  // The whole page: SudokuPad swaps the board's elements when a puzzle loads.
  function syncDigitsOnBoardChange () {
    let queued = false
    new window.MutationObserver((records) => {
      if (queued || !colorsDigits(mode) || !records.some(isBoardChange)) return
      queued = true
      window.requestAnimationFrame(() => { queued = false; digitColors.run(syncDigits) })
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] })
  }

  // Digit colors are a stylesheet, not SudokuPad state, so they are never an undo step.
  function showDigitColors () {
    const state = loadState()
    writeStyle(DIGIT_STYLE_ID, colorsDigits(mode) ? `${buildDigitCss(digitGroups(state), paletteKeyColor, colorsCells(mode) ? activeGroups(state) : [])}\n${CIRCLE_CSS}` : '')
    syncDigits()
  }

  // The button runs what the ticks ask for, on or off, so it is off only when each of those is; the menu can tick the other.
  const buttonOffNote = () => guard.offNote([...(mode.cell ? [coloring] : []), ...(mode.digit ? [digitColors] : [])])

  // SudokuPad gives the button the title it was added with and no aria-label.
  function labelButton () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(BUTTON))
    if (!button) return
    const offNote = buttonOffNote()
    showButtonSwitch(button, offNote === null && mode.on)
    nameToolButton(button, buttonLabel(modeWord(mode)), offNote)
  }

  // The palette can change after the button was drawn, so the icon and the digit shades are drawn from it again.
  function redraw () {
    modeButton.run(() => {
      const icon = document.querySelector(`${BUTTON} .icon`)
      const state = loadState()
      const word = modeWord(mode)
      if (icon) icon.outerHTML = iconHtml(word, buttonChips(word, state), paletteKeyColor)
      labelButton()
    })
    digitColors.run(showDigitColors)
  }

  function showMode (next) {
    // The default mode is written, not removed as saveRow would: with the key gone, storedMode reads the mode word or auto mode's on/off saved before it.
    savedData.setData(MODE_KEY, next)
    showModeOnPage(next)
  }

  function showModeOnPage (next) {
    mode = next
    redraw()
    // An open menu shows the mode in force: after a tick, and after an Undo or Redo that moved the mode.
    buttonMenu?.redraw()
  }

  const modeHistory = createModeHistory()

  // A step that changes no cell profile still holds the one in force, by name only: the board an Undo brings back is colored by it, even after a pick that left no undo step,
  // and its groups stay as saved, since a Save in Off or Digit mode leaves no undo step to take them back.
  function recordingModeStep (app, from, to, step, profiles) {
    const inForce = cellProfile(loadState())
    profiles ??= { from: inForce, to: inForce }
    coloring.run(() => {
      const before = app.puzzle.undoStack.length
      step()
      const after = app.puzzle.undoStack.length
      if (after > before) modeHistory.record(after, from, to, profiles)
    })
  }

  function setMode (app, next, keys = groupKeys(loadGroups()), profiles) {
    const was = mode
    showMode(next)
    recordingModeStep(app, was, next, () => {
      if (colorsCells(next) && !colorsCells(was)) colorEnteredCells(app)
      if (!colorsCells(next) && colorsCells(was)) recolor(app, (plans) => planClear(plans, keys, restoredAt))
    }, profiles)
  }

  // Undo and Redo move the mode and the cell profile with the board: a step that colored or cleared cells is an undo step, so taking it back or putting it again changes them too.
  function followUndo (app, type) {
    const stackLength = app.puzzle.undoStack.length
    const target = type === 'undo' ? modeHistory.undo(stackLength, cellProfile(loadState())) : modeHistory.redo(stackLength)
    if (target === undefined) return
    if (target.profile) saveState(withCellProfile(loadState(), target.profile))
    showMode(target.mode)
  }

  // The mode that leaves the cells as `from` with its coloring taken back: Off with the same ticks, or on with Digit alone.
  const coloringNoCells = (from) => (from.digit ? MODE_FROM_WORD.digit : pressedMode(from))

  // The restart's own coloring is an undo step too.
  function colorAfterRestart (app) {
    if (colorsCells(mode)) recordingModeStep(app, coloringNoCells(mode), mode, () => colorEnteredCells(app))
  }

  // An Undo can take back a coloring the mode history does not hold: the load's, or the opening's or a press's after a reload. The button
  // must not read Cell or Both over bare givens, so coloring goes off, and the Redo of that step, which leaves the stack longer than the Undo did, puts it back.
  // The player picked no mode, so the saved one stays for the next puzzle.
  function followStrippedGivens (app, before) {
    const after = allCells(app).map(toPlanCell)
    const groups = loadGroups()
    const restored = restoredColoring(before, after, groups)
    restored.forEach(({ index, keys }) => restoredOn.set(index, new Set([...restoredAt(index), ...keys])))
    if (restored.length > 0 || !colorsCells(mode) || !strippedGivens(before, after, groups)) return
    const inForce = cellProfile(loadState())
    const was = mode
    modeHistory.tookBack(app.puzzle.undoStack.length + 1, coloringNoCells(was), was, { from: inForce, to: inForce })
    showModeOnPage(coloringNoCells(was))
  }

  // Coloring an unplayed puzzle is no move of the player's. Its colors become the board SudokuPad's Undo rebuilds from (a saved state at
  // an empty undo stack), and its replay entries are held off the replay, so nothing is saved and the puzzle still opens with Start Puzzle.
  // The first move puts them back in front of itself, so the saved progress and a replay hold the coloring the later actions build on.
  function createOpening (app) {
    let held = null
    const putBack = () => {
      if (!held) return
      app.puzzle.replayStack.unshift(...held)
      held = null
    }
    opening.run(() => {
      const { puzzle } = app
      opening.wrap(puzzle, 'logReplayAct', function (stock, act, elapsed) {
        if (!isSelectionEntry(String(act))) putBack()
        return stock(act, elapsed)
      })
      // A replay or saved progress clears the board before it plays, which SudokuPad does only for a replay that holds something.
      opening.wrap(puzzle, 'replayPlay', function (stock, ...args) {
        putBack()
        return stock(...args)
      })
      // Another puzzle in the same tab has nothing of this one's.
      puzzle.on('loaded', opening.bind(() => {
        if (!held) return
        held = null
        puzzle.stateStack.length = 0
      }))
    })
    return function colorOpening () {
      const unplayed = opening.run(() => app.puzzle.replayStack.every(isSelectionEntry) && app.puzzle.redoStack.length === 0, () => false)
      if (!unplayed) return colorEnteredCells(app)
      colorEnteredCells(app)
      // SudokuPad saves a moment after an action (`throttleFunc`, utilities.js v0.616.0), so the save the coloring asked for reads the replay with it held off.
      opening.run(() => {
        const { puzzle } = app
        puzzle.undoStack.length = 0
        puzzle.stateStack.length = 0
        puzzle.stateStack.push(puzzle.createState())
        held = puzzle.replayStack.splice(0)
      })
    }
  }

  // The replay entries that are not inside a `gs`..`ge` group: what SudokuPad puts back after a Restart besides its coloring, a Keep Time Restart's `wait` among them.
  function outsideGroups (entries) {
    let inside = false
    return entries.filter((entry) => {
      const act = entry.split('/')[0]
      if (act === 'gs') inside = true
      const keep = !inside && act !== 'ge'
      if (act === 'ge') inside = false
      return keep
    })
  }

  // The board an Undo loads from before a Restart ends in the Restart's clears. Its coloring joins their undo step, so taking that step back changes no mode,
  // and joins it on the replay too, so a reload takes the same two Undos to an empty board. SudokuPad then puts the Restart's own coloring back on the replay
  // and saves (`Puzzle.execUndo`, script.js v0.616.0); the caller takes that off before the save, since the live stack does not hold it. Returns the replay's length without it.
  function colorLoadedBoard (app) {
    if (!colorsCells(mode)) return null
    return coloring.run(() => {
      const { undoStack, replayStack } = app.puzzle
      const undoEnd = undoStack.pop()
      const replayEnd = replayStack.pop()
      app.puzzle.inGroup = true
      try {
        colorEnteredCells(app)
      } finally {
        app.puzzle.inGroup = false
        undoStack.push(undoEnd)
        if (replayEnd !== undefined) replayStack.push(replayEnd)
      }
      return replayStack.length
    }, () => null)
  }

  // A change SudokuPad would drop is not wrapped in a group: an empty group still empties the redo
  // stack and leaves a dead undo step.
  function mayChange (action, cell) {
    if (action.type === 'value') return cell.propVisible('normal')
    if (action.type === 'candidates') return cell.propVisible('centre')
    const plan = toPlanCell(cell)
    return plan.value !== '' || plan.centre.length > 0
  }

  // A change SudokuPad already runs inside its own group (a paste) has its color changes added to that
  // group; opening a second would end it early. Replays and loading progress bypass app.act; Undo and Redo go through it.
  function installCellColoring (app) {
    coloring.run(() => {
      const restartUndo = trackRestartUndo(app, coloring.bind)
      // The replay length to cut the Restart's coloring back to at the next forced save, which `Puzzle.execUndo` makes in the same turn as its push; a later turn finds it cleared.
      let cutReplayAtSave = null
      coloring.wrap(app.puzzle, 'saveProgress', function (stock, force) {
        if (force && cutReplayAtSave !== null) {
          const putBack = this.replayStack.splice(cutReplayAtSave)
          this.replayStack.push(...outsideGroups(putBack))
          cutReplayAtSave = null
        }
        return stock(force)
      })
      const coloredEntry = (stock, action) => {
        if (!colorsCells(mode) || !isEntryAction(action)) return stock(action)
        const touched = [...app.puzzle.selectedCells]
        if (!touched.some((cell) => mayChange(action, cell))) return stock(action)
        const all = allCells(app)
        const indices = touched.map((cell) => all.indexOf(cell))
        const before = touched.map((cell) => entrySignature(toPlanCell(cell)))
        const foggedBefore = all.map(isFogged)
        const enter = () => {
          const result = stock(action)
          const entryChanged = changedIndices(before, touched.map((cell) => entrySignature(toPlanCell(cell)))).map((i) => indices[i])
          const fogChanged = changedIndices(foggedBefore, allCells(app).map(isFogged))
          const changed = [...new Set([...entryChanged, ...fogChanged])]
          recolor(app, (plans) => planCellColors(plans, loadGroups(), changed))
          return result
        }
        return app.puzzle.inGroup ? enter() : inOneUndoStep(app, enter)
      }
      coloring.wrap(app, 'act', function (stock, action) {
        if (action?.type === 'undo' || action?.type === 'redo') {
          // The stack the Restart left holds its coloring, so the Undo that finds only that is shown an empty stack, on which SudokuPad loads the board.
          const loadsBeforeRestart = action.type === 'undo' && restartUndo.loadsBoard()
          if (loadsBeforeRestart) {
            // The board it loads ends in the Restart's clears, and arrives after `act` returns.
            onProgressLoadedOnce(app, coloring, () => {
              cutReplayAtSave = colorLoadedBoard(app)
              setTimeout(() => { cutReplayAtSave = null })
            })
            coloring.run(() => { app.puzzle.undoStack.length = 0 })
          }
          // A copy of each cell's colors: SudokuPad's array is the one the Undo changes.
          const before = action.type === 'undo' && !loadsBeforeRestart ? allCells(app).map(toPlanCell).map((cell) => ({ ...cell, colours: [...cell.colours] })) : null
          const result = stock(action)
          if (loadsBeforeRestart) modeHistory.restoreBeforeRestart()
          else followUndo(app, action.type)
          if (before) followStrippedGivens(app, before)
          return result
        }
        // A new action empties SudokuPad's redo stack, and the mode steps that could have been redone go with it.
        const hadRedo = app.puzzle.redoStack.length > 0
        const result = coloredEntry(stock, action)
        if (hadRedo && app.puzzle.redoStack.length === 0) modeHistory.forgetRedo()
        return result
      })
      app.on('restarted', () => {
        modeHistory.restart()
        colorAfterRestart(app)
      })
    })
  }

  // The menu after a pick, fading out: no longer the open menu, so a click on the arrow or the button opens a new one.
  let leavingMenu = null
  let menuTimer = null
  // The button and its menu (lib/arrow-menu.js), built once the mode's actions are at hand.
  let buttonMenu = null

  const dropLeavingMenu = () => {
    clearTimeout(menuTimer)
    menuTimer = null
    leavingMenu?.remove()
    leavingMenu = null
  }
  const closeMenu = () => {
    dropLeavingMenu()
    buttonMenu?.close()
  }

  const MENU_BLINK_MS = 60
  function fadeMenu (pickedRow) {
    if (!buttonMenu?.isOpen() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return closeMenu()
    dropLeavingMenu()
    leavingMenu = buttonMenu.release()
    const leaving = leavingMenu
    pickedRow.style.background = MENU_ACTIVE_FILL
    menuTimer = setTimeout(() => {
      leaving.classList.add(`${CLASS_PREFIX}closing`)
      menuTimer = setTimeout(dropLeavingMenu, MENU_FADE_MS)
    }, MENU_BLINK_MS)
  }

  function tickBox (app, box) {
    const next = tickedMode(mode, box, !mode[box])
    if (sameMode(next, mode)) buttonMenu?.redraw()
    else setMode(app, next)
  }

  // A digit pick changes only the digit stylesheet: it touches no cell and is never an undo step.
  function switchProfile (app, index, target, pickedRow) {
    const state = loadState()
    fadeMenu(pickedRow)
    const digits = target === 'digits'
    if (index === (digits ? state.digitActive : state.active)) return
    const next = digits ? setDigitActive(state, index) : setActive(state, index)
    saveState(next)
    if (!digits && colorsCells(mode)) {
      recordingModeStep(app, mode, mode, () => recolor(app, (plans) => planSwitch(plans, activeGroups(state), activeGroups(next), restoredAt)), { from: cellProfile(state), to: cellProfile(next) })
    }
    redraw()
  }

  function listenForButton (app, openEditor) {
    buttonMenu = arrowMenu({
      feature: modeButton,
      button: BUTTON,
      arrow: ARROW,
      menu: MENU,
      pressedClass: PRESSED_CLASS,
      press: () => { if (buttonOffNote() === null) setMode(app, pressedMode(mode)) },
      beforeOpen () {
        dropLeavingMenu()
        redraw()
        writeStyle(STYLE_ID, STYLE_CSS)
      },
      draw: (element) => drawMenu(element, renderMenu(loadState(), paletteKeyColor, mode, { edit: !editor.off })),
      act (row) {
        if (row.dataset.act === 'edit') {
          closeMenu()
          openEditor()
        } else if (row.dataset.act === 'tick') {
          tickBox(app, row.dataset.box)
        } else {
          switchProfile(app, Number(row.dataset.index), row.dataset.target, row.closest('[data-role="menu-row"]'))
        }
      }
    })
    buttonMenu.listen()
  }

  function saveDialog (app, oldState, draft, next) {
    saveState(draft)
    const oldGroups = activeGroups(oldState)
    const groups = activeGroups(draft)
    const profiles = { from: cellProfile(oldState, true), to: cellProfile(draft, true) }
    if (colorsCells(next) && !sameGroups(oldGroups, groups)) {
      recordingModeStep(app, mode, next, () => recolor(app, (plans) => planSwitch(plans, oldGroups, groups, restoredAt)), profiles)
    }
    setMode(app, next, groupKeys([...oldGroups, ...groups]), profiles)
  }

  // Cells a failed Save already colored or cleared stay as they are, an undo step of their own.
  const snapshotSave = () => snapshotStore(savedData, [PROFILES_KEY, ...tableKeys(SETTING_ROWS)], () => {
    const was = mode
    return () => {
      mode = was
      redraw()
    }
  })

  function openDialog (app) {
    let savedState = loadState()
    const keptSlots = unreadableSlots(savedData, PROFILES_KEY)
    const palette = paletteStep.run(() => readPalette(paletteKeyColor), () => ({ pages: [], note: '' }))
    let draft = openingDraft(savedState, mode, palette.pages)
    const box = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      detailsPage: 'color-by-digit.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: STYLE_CSS,
      changed: () => !sameMode(draft.mode, mode) || JSON.stringify(draft.state) !== JSON.stringify(savedState),
      snapshot: snapshotSave,
      feature: editor,
      save: () => saveDialog(app, savedState, draft.state, draft.mode),
      copyPaste: {
        // A copy with the saved settings off says so, rather than copy the defaults as if they were saved.
        copied: () => storage.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        upgrade: (data) => withUpgradedMode(data, mode),
        apply: (values) => {
          saveTable(savedData, PRELOAD_ROWS.filter((row) => row.key in values), values)
          saveDialog(app, savedState, values[PROFILES_KEY] ?? savedState, values[MODE_KEY] ?? mode)
          savedState = loadState()
          edit({ type: 'paste', ...(PROFILES_KEY in values ? { state: savedState } : {}), ...(MODE_KEY in values ? { mode: values[MODE_KEY] } : {}) })
          drawAtSelected()
        }
      },
      restore: () => restoreDefaults()
    })
    if (!box) return
    // The draft takes the preloaded profiles, and Save or Cancel decides. Profiles of the user's own are lost on Save, so a draft that holds any asks first.
    let confirming = false
    const restoreDefaults = () => {
      if (JSON.stringify(draft.state.profiles) !== JSON.stringify(preloadedState().profiles)) {
        confirming = true
        draw()
        ;/** @type {HTMLElement} */ (box.querySelector('[data-act="restore-keep"]')).focus()
        return
      }
      edit({ type: 'restore' })
      drawAtSelected()
    }
    const setStop = (grid, stop) => grid.querySelectorAll('button').forEach((button) => { button.tabIndex = button === stop ? 0 : -1 })
    const draw = () => {
      const { state, mode: draftMode, selected, pages, page, brush } = draft
      const scrolled = box.querySelector(PROFILE_LIST)?.scrollTop ?? 0
      box.innerHTML = renderEditor({ groups: state.profiles[selected].groups, pages, page, brush, paletteNote: palette.note, pulldownsHtml: renderPulldowns(state, draftMode), profilesHtml: renderProfiles(state, paletteKeyColor, selected), unreadableSlots: keptSlots, confirmHtml: confirming ? renderRestoreConfirm() : '' })
      box.querySelector(PROFILE_LIST).scrollTop = scrolled
      box.querySelectorAll(PAINT_GRIDS).forEach((grid) => setStop(grid, grid.querySelector('[aria-pressed="true"]') || grid.querySelector('button')))
    }
    // Scrolls the profile list alone, as far as it takes to show a row whole: `scrollIntoView` would move the dialog and the page with it.
    const revealRow = (index) => {
      const list = box.querySelector(PROFILE_LIST)
      const outer = list.getBoundingClientRect()
      const row = box.querySelectorAll('[data-role="profile-row"]')[index].getBoundingClientRect()
      list.scrollTop += Math.min(0, row.top - outer.top - RING_PX) + Math.max(0, row.bottom - outer.bottom + RING_PX)
    }
    // A draw that may have moved the selection: its row is shown.
    const drawAtSelected = () => {
      draw()
      revealRow(draft.selected)
    }
    box.addEventListener('focusin', editor.bind((event) => {
      const grid = event.target.closest(PAINT_GRIDS)
      if (grid && event.target.matches('button')) setStop(grid, event.target)
    }))
    const edit = (event) => {
      const before = draft
      draft = reduceDraft(draft, event)
      return draft !== before
    }
    const paint = (digit) => {
      const groups = draft.state.profiles[draft.selected].groups
      edit({ type: 'paint', digit })
      if (draft.state.profiles[draft.selected].groups !== groups) draw()
    }
    drawAtSelected()
    // Typing renames the draft, its row and the pulldowns' options in place, so the name field keeps the focus.
    box.addEventListener('input', editor.bind((event) => {
      if (!event.target.matches('[data-role="profile-name"]')) return
      edit({ type: 'rename', name: event.target.value })
      const { state, selected } = draft
      const name = state.profiles[selected].name
      box.querySelector(`[data-role="profile-row"][data-index="${selected}"]`).setAttribute('aria-label', name)
      box.querySelectorAll(`.${CLASS_PREFIX}pulldown option[data-index="${selected}"]`).forEach((option) => { option.textContent = name })
    }))
    const settleName = (nameBox) => { nameBox.value = draft.state.profiles[draft.selected].name }
    box.addEventListener('keydown', editor.bind((event) => {
      if (event.key !== 'Enter' || !event.target.matches('[data-role="profile-name"]')) return
      event.preventDefault()
      event.stopPropagation()
      settleName(event.target)
    }))
    box.addEventListener('change', editor.bind((event) => {
      if (event.target.matches('[data-role="profile-name"]')) { settleName(event.target); return }
      // A refused untick puts the tick back; nothing else on the page shows the draft mode.
      if (event.target.matches('[data-role="mode-tick"]')) {
        edit({ type: 'tick', box: event.target.dataset.box, ticked: event.target.checked })
        event.target.checked = draft.mode[event.target.dataset.box]
        return
      }
      const pulldown = event.target.closest('select[data-role]')
      if (!pulldown) return
      const role = pulldown.dataset.role
      edit(role === 'color-choice' ? { type: 'page', page: Number(pulldown.value) } : { type: 'choose', role, value: pulldown.value })
      draw()
      ;/** @type {HTMLElement} */ (box.querySelector(`select[data-role="${role}"]`)).focus()
    }))
    // A press on a digit paints it, and a drag paints each digit the pointer then passes over; the first digit decides paint or clear.
    // A press in a gap (not on a control) paints from the first digit the drag reaches, so a slightly early press selects no text and drags no page.
    box.addEventListener('pointerdown', editor.bind((event) => {
      const target = event.target
      if (target.closest('select, input, [data-role="handle"]') || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
      event.preventDefault()
      if (target.hasPointerCapture && target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
      const pressed = target.closest('[data-act="digit"]')
      if (!pressed && target.closest('[data-act], [data-role="swatch"]')) return
      edit({ type: 'press' })
      if (pressed) paint(pressed.dataset.digit)
      const stop = trackPointer(document, {
        move: editor.bind((e) => {
          if (e.buttons === 0) { stop(); return }
          const under = document.elementFromPoint(e.clientX, e.clientY)
          const digit = under && box.contains(under) && under.closest('[data-act="digit"]')
          if (digit) paint(/** @type {HTMLElement} */ (digit).dataset.digit)
        })
      })
    }))
    box.addEventListener('pointerdown', editor.bind((event) => {
      const handle = event.target.closest('[data-role="handle"]')
      if (!handle || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
      event.preventDefault()
      const from = Number(handle.dataset.index)
      const list = /** @type {HTMLElement} */ (box.querySelector(PROFILE_LIST))
      const rows = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('[data-role="profile-row"]')])
      // The rows' middles as they stood at the press, with the list scrolled as it was then.
      const mids = rows.map((row) => { const r = row.getBoundingClientRect(); return r.top + r.height / 2 })
      const startScroll = list.scrollTop
      let to = from
      let pointerY = event.clientY
      let frame = null
      const step = rows.length > 1 ? mids[1] - mids[0] : 0
      Object.assign(rows[from].style, { opacity: '0.5', transition: 'none', position: 'relative', zIndex: '1' })
      box.classList.add(DRAGGING_CLASS)
      handle.setPointerCapture(event.pointerId)
      const follow = editor.bind(() => {
        const moved = pointerY - event.clientY + list.scrollTop - startScroll
        to = dropIndex(mids, from, event.clientY + moved)
        // The dragged row stays between the first place and the last: past them it would stretch the list's scroll area, which would then scroll on without end.
        const held = Math.min(Math.max(moved, mids[0] - mids[from]), mids[mids.length - 1] - mids[from])
        rows.forEach((row, i) => {
          const shift = i === from ? held : asideOf(from, to, step, i)
          row.style.transform = shift ? `translateY(${shift}px)` : ''
        })
      })
      // The list scrolls under a pointer held at or past its top or bottom, so a row can be dragged to a place that is out of view.
      const scrollAtEdge = editor.bind(() => {
        if (!list.isConnected) return
        list.scrollTop += edgeScroll(pointerY, list.getBoundingClientRect())
        frame = window.requestAnimationFrame(scrollAtEdge)
      })
      // The edge scroll and the wheel both move the rows under a still pointer.
      list.addEventListener('scroll', follow)
      trackPointer(handle, {
        move: editor.bind((e) => {
          pointerY = e.clientY
          follow()
          frame ??= window.requestAnimationFrame(scrollAtEdge)
        }),
        end: editor.bind((e) => {
          window.cancelAnimationFrame(frame)
          box.classList.remove(DRAGGING_CLASS)
          const dropped = e.type === 'pointerup'
          if (dropped) edit({ type: 'move', from, to })
          draw()
          revealRow(dropped ? to : from)
        })
      })
    }))
    const selectRow = (index, refocus) => {
      edit({ type: 'select', index })
      drawAtSelected()
      if (refocus) /** @type {HTMLElement} */ (box.querySelector(`[data-act="select"][data-index="${index}"]`)).focus()
    }
    const focusDigitKey = (digit) => /** @type {HTMLElement | null} */ (box.querySelector(`[data-act="digit"][data-digit="${digit}"]`))?.focus()
    box.addEventListener('keydown', editor.bind((event) => {
      const grid = event.target.closest(PAINT_GRIDS)
      if (!grid || hasChord(event)) return
      const slots = [...grid.children]
      const index = slots.indexOf(event.target)
      const to = index < 0 ? null : gridTarget(event.key, index, slots.map((slot) => slot.matches(FOCUSABLE_SLOT)), PAGE_COLUMNS)
      if (to !== null) {
        event.preventDefault()
        event.stopPropagation()
        slots[to].focus()
      } else if (/^[0-9]$/.test(event.key)) {
        event.preventDefault()
        event.stopPropagation()
        // A held key repeats, and each repeat would toggle the paint again.
        if (event.repeat) return
        edit({ type: 'key-paint', digit: event.key })
        draw()
        focusDigitKey(event.key)
      }
    }))
    box.addEventListener('keydown', editor.bind((event) => {
      if (!event.target.matches('[data-act="select"]')) return
      const target = rowAfterKey(event.key, Number(event.target.dataset.index), draft.state.profiles.length)
      if (target === null) return
      event.preventDefault()
      event.stopPropagation()
      selectRow(target, true)
    }))
    box.addEventListener('click', editor.bind((event) => {
      const row = event.target.closest('[data-act="select"]')
      if (row && !event.target.closest('[data-role="handle"], [data-role="profile-name"], button')) {
        event.preventDefault()
        event.stopPropagation()
        selectRow(Number(row.dataset.index), false)
        return
      }
      const swatch = event.target.closest('button[data-role="swatch"]')
      if (swatch) {
        event.preventDefault()
        event.stopPropagation()
        edit({ type: 'brush', key: swatch.dataset.key })
        draw()
        // The redraw replaced the swatch; a keyboard user keeps the focus on its successor.
        if (event.detail === 0) swatchWithKey(box, draft.brush)?.focus()
        return
      }
      const el = event.target.closest('button[data-act]')
      if (!el) return
      event.preventDefault()
      event.stopPropagation()
      const act = el.dataset.act
      if (act === 'restore-keep' || act === 'restore-go') {
        confirming = false
        if (act === 'restore-go') {
          edit({ type: 'restore' })
          drawAtSelected()
        } else draw()
        ;/** @type {HTMLElement} */ (box.closest('.dialog').querySelector('[data-role="restore"]')).focus()
        return
      }
      if (act === 'new-profile') {
        if (!edit({ type: 'new-profile' })) return
        drawAtSelected()
        const nameBox = /** @type {HTMLInputElement} */ (box.querySelector('[data-role="profile-name"]'))
        nameBox.focus()
        nameBox.select()
        return
      }
      if (act === 'delete') {
        if (!edit({ type: 'delete', index: Number(el.dataset.index) })) return
      } else if (act === 'move') {
        edit({ type: 'move', from: draft.selected, to: draft.selected + Number(el.dataset.step) })
      } else if (act === 'clear') {
        edit({ type: 'clear' })
      } else if (act === 'digit' && event.detail === 0) {
        // A mouse or touch press has already painted on pointerdown; only a keyboard click, which has no pointer, lands here.
        edit({ type: 'key-paint', digit: el.dataset.digit })
      }
      if (act === 'move') drawAtSelected()
      else draw()
      // The redraw replaced the button; a keyboard user keeps the focus on its successor.
      if (event.detail !== 0) return
      if (act === 'digit') focusDigitKey(el.dataset.digit)
      // A profile moved to the end of the list disables its button, so the other one takes the focus.
      if (act === 'move') /** @type {HTMLElement} */ (box.querySelector(`[data-act="move"][data-step="${el.dataset.step}"]:enabled`) ?? box.querySelector('[data-act="move"]:enabled')).focus()
    }))
  }

  const start = (app) => {
    const openEditor = () => editor.run(() => {
      Framework.closeDialog()
      setTimeout(() => editor.run(() => openDialog(app)), 0)
    })
    // The features are independent: one that fails to install costs the others nothing.
    addSettingsEntry(dialogs, editor, { name: 'colorbydigit', content: SCRIPT_NAME, open: () => openDialog(app) })
    // The mode word and digit colors saved before the ticks are read this once and never written again: the mode they give goes under its own key,
    // and digit colors saved off take the digit profile back to Same as cell, as the Digit pulldown's None showed it. Before the preloads,
    // whose save would drop the digit colors' flag unread. An install with nothing old saved stores no mode at load: a change of mode, or a save of the profiles, stores it.
    mode = storedMode(savedData)
    if (savedMode(savedData.getData(MODE_KEY)) === undefined && savesOldMode(savedData)) {
      savedData.setData(MODE_KEY, mode)
      if (!usedDigitColors(storedProfilesData(savedData))) saveState(syncToCell(loadState()))
    }
    addPreloadsOnce()
    const state = loadState()
    writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS)
    writeStyle(BUTTON_STYLE_ID, BUTTON_CSS)
    modeButton.run(() => {
      installButton(Framework, app, modeWord(mode), buttonChips(modeWord(mode), state), paletteKeyColor)
      labelButton()
      guard.onOff(modeButton, labelButton)
    })
    installCellColoring(app)
    const colorOpening = createOpening(app)
    modeButton.run(() => listenForButton(app, openEditor))
    digitColors.run(syncDigitsOnBoardChange)
    whenProgressLoaded(app, redraw)
    // A Restart colors the board itself, so a startup pass still waiting would color the board an Undo loads in a group of its own.
    if (colorsCells(mode)) {
      const cancelStartupPass = whenProgressLoaded(app, colorOpening)
      coloring.run(() => app.on('restarted', coloring.bind(cancelStartupPass)))
    }
  }
  guard.start(start)
})()
