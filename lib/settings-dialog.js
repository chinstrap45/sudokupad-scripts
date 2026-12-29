import { readErrorLog, clearErrorLog, formatErrorLog, SUDOKUPAD_PURPLE } from './sudokupad.js'
import { writeStyle, DIALOG_PURPLE, MIN_TARGET_PX } from './basics.js'
import { RELEASE_EVENTS, dropUntilPressEnds } from './press-end.js'
import { claimPress } from './press-claim.js'
export const SETTINGS_SECTION = { name: 'chinstrapsscripts', label: "ChinStrap's Script Settings" }
const FALLBACK_GROUP = 'experimental'
export const TITLE_MUTED = '#777'
export const CONTROL_HOVER = '#f3e5f5'
export const DIALOG_RULE = '#e3dff0'
export const DIALOG_BUTTON_FACE = '#f1eff5'
export const DIALOG_BUTTON_INK = '#333'
export const DIALOG_BUTTON_BORDER = '#cfc9db'
export const DIALOG_SAVE_BORDER = '#5a3489'
export const DIALOG_SAVE_HOVER = '#4f2d78'
export const DIALOG_TOOLS_HOVER = '#f0edf5'
// 6.6:1 on the dialog's white, so an error reads apart from the muted gray of a plain message.
export const STATUS_ERROR_COLOR = '#b3261e'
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
export const FIELD_BORDER = '#b9b0c9'
const FIELD_FACE = `font-size: 1rem; color: ${DIALOG_BUTTON_INK}; border: 1px solid ${FIELD_BORDER}; border-radius: 6px;`
const SELECT_FACE = `font-size: 1rem; font-weight: 500; color: ${DIALOG_PURPLE}; border: 2px solid ${DIALOG_PURPLE}; border-radius: 6px;`
const CHECKBOX_PX = 18
const CHECKBOX_GAP_PX = 8
// SudokuPad draws its own toggle switch, 2.4rem wide, on `input.setting-toggle::after`; the dialog gives the input that room, which is 38 px at the usual 16 px root.
const SWITCH_PX = 38
// A field under another starts where a switch's label does.
export const FIELD_INDENT_PX = SWITCH_PX + CHECKBOX_GAP_PX
// SudokuPad defines this custom property for its switch's picture; with it missing a plain checkbox stays, which would be invisible with `appearance: none`.
const SWITCH_PICTURE_PROPERTY = '--icon-toggle'
export const SWITCH_CLASS = 'setting-toggle'
export const FIELD_INDENT_COLOR = '#444'
// An inset layer darkens whatever fill the control has.
export const PRESS_LAYER = 'box-shadow: inset 0 0 0 100vmax rgb(0 0 0 / .1)'
const STATUS_ATTRIBUTE = 'data-role="settings-status"'
const STATUS_SELECTOR = `[${STATUS_ATTRIBUTE}]`
const REFUSAL_ATTRIBUTE = 'data-role="refusal"'
/** @param {string} fieldId */
const refusalId = (fieldId) => `${fieldId}-refusal`

/**
 * @param {Element} dialog
 * @param {string} message
 * @param {{ error?: boolean }} [options]
 */
export function setDialogStatus (dialog, message, { error = false } = {}) {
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

// A refused typed value is explained under its field, not up by the title. The script places the slot: only it knows its layout.
/**
 * @param {string} fieldId
 * @param {string} style
 */
export const refusalSlot = (fieldId, style) => `<div id="${refusalId(fieldId)}" ${REFUSAL_ATTRIBUTE} role="alert" style="${style}"></div>`

// What a dialog's `changed` or `save` throws to refuse typed values.
/** @param {{ fieldId: string, message: string }[]} refusals */
export const refusedValues = (refusals) => Object.assign(new Error(refusals.map(({ message }) => message).join('; ')), { refusals })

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
export function clearRefusal (field) {
  if (!field.hasAttribute('aria-invalid')) return
  field.ownerDocument.getElementById(refusalId(field.id)).textContent = ''
  field.removeAttribute('aria-invalid')
  field.removeAttribute('aria-describedby')
}

// Every undo runs even when one throws, and the first throw goes on.
/** @param {(() => void)[]} undos */
export const undoAll = (undos) => () => {
  /** @type {unknown[]} */
  const failures = []
  for (const undo of undos) {
    try {
      undo()
    } catch (error) {
      failures.push(error)
    }
  }
  if (failures.length > 0) throw failures[0]
}

// Every key is written back even when one throws, and only the first throw goes on; the rest are dropped. The stored values are
// held by reference, so a script's save must replace a value and never edit one in place.
/**
 * @param {Store} store
 * @param {readonly string[]} keys
 * @param {() => () => void} [holdMirror]
 */
export function snapshotStore (store, keys, holdMirror = () => () => {}) {
  const before = keys.map((key) => [key, store.getData(key)])
  const putMirrorBack = holdMirror()
  return () => {
    /** @type {unknown[]} */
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
export const errorText = (error) => error?.message ?? String(error)

/**
 * @param {() => () => void} snapshot
 * @param {() => void} write
 */
export function writeOrRestore (snapshot, write) {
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

// The first press of a double click takes the dialog away, so the second would land on the board, or on the dialog that opened in its place: it is dropped, its click included.
// Scripts whose window listeners run before this one stand down for the claim, which ends once the pointer moves away.
// A panel's settings button and a menu row open a dialog on their click and close none, so nothing is dropped there: the second press closes the new dialog through its overlay, as on SudokuPad's own.
/**
 * @param {PointerEvent} first
 * @param {PageWindow} win
 */
function dropSecondPress (first, win) {
  const releaseClaim = claimPress()
  /** @param {PointerEvent} event */
  const near = (event) => Math.hypot(event.clientX - first.clientX, event.clientY - first.clientY) < DOUBLE_PRESS_PX
  const stop = () => {
    clearTimeout(timer)
    releaseClaim()
    win.removeEventListener('pointermove', onMove, true)
    win.removeEventListener('pointerdown', onPress, true)
  }
  /** @param {PointerEvent} event */
  const onMove = (event) => { if (!near(event)) stop() }
  /** @param {PointerEvent} event */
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
// Its closeDialog also puts the board's `mousedown` listener back on the window while `press` is still on its way there; with the release dropped, the board would take that for a long
// press, which selects every cell with the digit under the pointer. SudokuPad's own buttons stop their press the same way.
// There is no `press` when a `?opensetting=` link runs a settings entry (`Timer.runOpensetting`): nothing is stopped or dropped then.
/**
 * @param {DialogFramework} framework
 * @param {PointerEvent} [press]
 * @param {PageWindow} [win]
 */
export function closeDialogKeepingGrid (framework, press, win = window) {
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
export function keepOverlayPressOffGrid (dialog, win = window) {
  const overlay = dialog.closest?.('.dialog-overlay')
  if (overlay) overlay.addEventListener('pointerdown', (/** @type {PointerEvent} */ event) => { if (event.target === overlay) dropReleaseAndSecondPress(event, win) })
}

// The SudokuPad internals this module calls, for a script to spread into the needs of the feature its settings entry and dialog run under.
// `Framework.getApp` is not among them, so a SudokuPad without it still gets the entry.
/** @type {FeatureDeclaration['needs']} */
export const SETTINGS_DIALOG_NEEDS = { 'Framework.addSetting': 'function', 'Framework.showDialog': 'function', 'Framework.closeDialog': 'function' }

// `onSkip` is the script's own step, run before the dialog closes.
/** @param {{ saves?: boolean, onSkip?: () => void }} [options] @returns {FeatureDeclaration} */
export const settingsFeature = ({ saves = false, onSkip = () => {} } = {}) => ({
  label: 'settings',
  needs: saves ? { ...SETTINGS_DIALOG_NEEDS, 'Framework.setData': 'function', 'Framework.removeData': 'function' } : SETTINGS_DIALOG_NEEDS,
  onSkip () {
    onSkip()
    Framework.closeDialog()
  }
})

// The scripts' own section of SudokuPad's settings, which the first script to start adds. SudokuPad finds a pressed group by its position on the page, and opening its
// settings appends groups it never draws (`hidden`, one with no name), so the section goes before those, or its collapsed state is saved under one of their names.
/** @param {DialogFramework} framework */
function settingsGroup (framework) {
  /** @param {{ name?: string }} group */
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
export function addSettingsEntry (framework, feature, { name, content, open }) {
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
// The status line goes right after the row, whose rules (`dialogTitleCss`) set it on a line of its own.
// `copyPaste` is false for a dialog that saves no setting.
/** @param {{ prefix: string, name: string, copyPaste?: boolean }} title */
export function renderDialogTitle ({ prefix, name, copyPaste = true }) {
  const tools = copyPaste ? `<span class="${prefix}tools">${titleButton('copy-settings', 'Copy', COPY_PASTE_PICTURES.copy)}${titleButton('paste-settings', 'Paste', COPY_PASTE_PICTURES.paste)}</span>` : ''
  return `<style>${dialogTitleCss(prefix)}</style>` +
    `<div class="${prefix}title-row"><span><b>${name}</b></span>` +
    `${tools}</div><div ${STATUS_ATTRIBUTE} role="status"></div>`
}

// SudokuPad styles a dialog's buttons by tag, so a button that is to look like bare text or a bare icon has each of these forced.
export const BARE_BUTTON = 'background: none !important; border: none !important; box-shadow: none !important; margin: 0 !important; width: auto !important; min-width: 0 !important; height: auto !important; cursor: pointer;'
const ERROR_LOG_ATTRIBUTE = 'data-role="error-log"'
const ERROR_LOG_SELECTOR = `[${ERROR_LOG_ATTRIBUTE}]`
export const HOMEPAGE_URL = 'https://chinstrap45.github.io/sudokupad-scripts/'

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

// `detailsPage` is a file of the site; with none, Help opens the homepage. `helpLabel` replaces the word "Help".
// The error log links start hidden: `showErrorLogLinks` brings them out once the dialog is up.
/** @param {{ prefix: string, name: string, version: string, detailsPage?: string, helpLabel?: string }} row */
export function renderBottomRow ({ prefix, name, version, detailsPage, helpLabel = 'Help' }) {
  const help = `<a href="${HOMEPAGE_URL}${detailsPage ?? ''}" target="_blank" rel="noopener">${helpLabel}${detailsPage ? `: the ${name} page` : ''}</a>`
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
/** @type {Record<string, string>} */
const COPY_OWNERS = {
  AdjustableGridLabels_: 'Adjustable Grid Labels',
  AutoRulesResizer_: 'Auto Rules Resizer',
  ColorByDigit_: 'Auto Color Cells',
  DarkPage_: 'Dark Page',
  LargePuzzleTools_: 'Large Puzzle Tools',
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
export function pastedSettings (text, readers, upgrade = (data) => data) {
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error(NOT_A_COPY, { cause: error })
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(NOT_A_COPY)
  data = upgrade(data)
  /** @type {Record<string, unknown>} */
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
export function pasteReport (applied, skipped, from) {
  if (from) return `Nothing to paste: that copy is from ${from}. Paste it there.`
  if (applied === 0 && skipped === 0) return 'Nothing to paste: the text holds none of this script\'s settings.'
  return `Pasted ${applied} setting${applied === 1 ? '' : 's'}${skipped ? `; skipped ${skipped} that did not check out` : ''}.`
}

/**
 * @param {HTMLElement} root
 * @param {CopyPaste & { snapshot: () => () => void, feature: Feature }} acts
 * @param {PageWindow} win
 */
export function wireActs (root, { copied, copiedMessage = 'Settings copied.', readers, upgrade, apply, report = (values, skipped, from) => pasteReport(Object.keys(values).length, skipped, from), snapshot, feature }, win) {
  /**
   * @param {string} message
   * @param {{ error?: boolean }} [options]
   */
  const say = (message, options) => setDialogStatus(root, message, options)
  /** @type {Record<string, { verb: string, run: () => Promise<void> }>} */
  const acts = {
    'copy-settings': {
      verb: 'copy',
      run: async () => {
        await win.navigator.clipboard.writeText(copied())
        say(copiedMessage)
      }
    },
    'paste-settings': {
      verb: 'paste',
      run: async () => {
        const { values, skipped, from } = pastedSettings(await win.navigator.clipboard.readText(), readers, upgrade)
        if (Object.keys(values).length > 0) feature.runInDialog(() => writeOrRestore(snapshot, () => apply(values)))
        say(report(values, skipped, from))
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
export function dialogTitleCss (prefix) {
  const tools = `.${prefix}tools`
  return [
    `.${prefix}title-row { display: flex; align-items: center; gap: 12px; }`,
    `.${prefix}title-row > span:first-child { flex: 1; }`,
    `${tools} { display: flex; align-items: center; gap: 4px; }`,
    `.${prefix}off-note { margin: 6px 0; font-size: .85rem; color: ${TITLE_MUTED}; }`,
    `.${prefix}off-note:empty { display: none; }`,
    `${tools} button { ${BARE_BUTTON} display: inline-flex !important; align-items: center; gap: 4px; padding: 4px 6px !important; font-size: .8rem !important; font-weight: 400 !important; line-height: 1 !important; color: ${TITLE_MUTED} !important; border-radius: 6px !important; }`,
    `${tools} button:hover { background: ${DIALOG_TOOLS_HOVER} !important; }`,
    `${tools} button:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE} !important; outline-offset: 0; }`,
    `${tools} svg { width: 18px; height: 18px; }`,
    `${tools} svg * { fill: none !important; }`,
    // With no intrinsic width a long message wraps and never widens the dialog. An empty line has no height and no margin.
    `.${prefix}title-row + ${STATUS_SELECTOR} { text-align: left; contain: inline-size; font-size: .8rem; color: ${TITLE_MUTED}; }`,
    `.${prefix}title-row + ${STATUS_SELECTOR}:not(:empty) { margin-top: 4px; }`,
    `.${prefix}title-row + ${STATUS_SELECTOR}[data-tone="error"] { color: ${STATUS_ERROR_COLOR}; font-weight: 600; }`
  ].join('\n')
}

// A `small` has a fixed line height, 1.125: Chromium's own 15 px at this size, so Firefox, whose default is 17 px, lays its lines out as Chromium does (#1909).
// A checkbox goes inside its label, which is its click area, and a `small` is the line that explains a label.
// SudokuPad styles a dialog's labels by tag, which the body's id outranks; the `:where` parts count for nothing, so a script's own class rule under the same id wins.
// With `switches`, a checkbox of SWITCH_CLASS is SudokuPad's own toggle switch, drawn on `input.setting-toggle::after`.
/**
 * @param {string} bodyId
 * @param {boolean} [switches]
 */
function dialogFieldsCss (bodyId, switches = false) {
  /** @param {string} selector */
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
    // No attribute in the `:has()`: one on the page, once a dialog has been open, makes a digit restyle some 200 more elements beside a `body:has()` rule (#2107). Every dialog's checkbox is its label's first child.
    `${at('label:where(:has(> input:first-child))')} { box-sizing: border-box; display: flex; align-items: flex-start; gap: ${CHECKBOX_GAP_PX}px; min-height: ${MIN_TARGET_PX}px; padding: 2px 0; cursor: pointer; }`,
    `${at('input:where([type=checkbox])')} { flex: none; width: ${CHECKBOX_PX}px; height: ${CHECKBOX_PX}px; margin: 1px 0 0; cursor: pointer; }`,
    `${at('input:where([type=range])')} { height: ${MIN_TARGET_PX}px; margin: 0; }`,
    `${at('input:where([type=color])')} { flex: none; width: 44px; height: 30px; margin: 0; padding: 0; cursor: pointer; }`,
    `${at('input:where([type=number])')} { box-sizing: border-box; margin: 0; padding: 4px 10px; ${FIELD_FACE} }`,
    `${at('select')} { box-sizing: border-box; flex: none; margin: 0; padding: 4px 28px 4px 10px; ${SELECT_FACE} appearance: none; background: #fff ${DROPDOWN_ARROW} no-repeat right 10px center; cursor: pointer; }`,
    // A click goes through it: under a row it can lie over the control's lowest pixel (#2083).
    `${at('small')} { display: block; line-height: 1.125; opacity: .65; pointer-events: none; }`,
    `${at('[aria-invalid="true"]')} { border-color: ${STATUS_ERROR_COLOR}; }`,
    `${at(`[${REFUSAL_ATTRIBUTE}]`)} { font-size: .8rem; font-weight: 600; color: ${STATUS_ERROR_COLOR}; }`,
    `${at(`[${REFUSAL_ATTRIBUTE}]:empty`)} { display: none; }`,
    ...switchRules
  ].join('\n')
}

// Scoped by the body's id, so SudokuPad's other dialogs are left alone.
/**
 * @param {string} bodyId
 * @param {boolean} [switches]
 */
export function dialogShellCss (bodyId, switches = false) {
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
export const CANCEL_LABEL = 'Cancel'
const RESTORE_LABEL = 'Restore defaults'

export const OFF_NOTE_ATTRIBUTE = 'data-role="off-note"'

// A script whose dialog can turn a feature off while it is open calls this again after the change.
/**
 * @param {Element} dialog
 * @param {readonly string[]} off
 */
export function setOffNote (dialog, off) {
  dialog.querySelector(`[${OFF_NOTE_ATTRIBUTE}]`).textContent = off.length > 0 ? `Off because SudokuPad changed: ${off.join(', ')}` : ''
}

// `draw` replaces the body's HTML; the focus goes back to the control that had it, found by its tag and data attributes, or to the dialog when a disabled successor refuses it.
// Without this the browser drops the focus onto the page behind.
/**
 * @param {HTMLElement} body
 * @param {() => void} draw
 * @param {Document} [doc]
 */
export function redrawKeepingFocus (body, draw, doc = document) {
  const focused = body.contains(doc.activeElement) ? doc.activeElement : null
  draw()
  if (!focused) return
  /** @param {{ tagName: string, dataset?: DOMStringMap }} el */
  const name = (el) => JSON.stringify([el.tagName, { ...el.dataset }])
  const successor = [...body.querySelectorAll(TAB_STOPS)].find((el) => !(/** @type {HTMLButtonElement} */ (el)).disabled && name(el) === name(focused))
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
  /** @param {KeyboardEvent & { target: Element }} event */
  const onKey = (event) => {
    if (!dialog.isConnected) return doc.removeEventListener('keydown', onKey)
    if (event.defaultPrevented) return
    // The browser clicks a button again on every repeat of a held Enter.
    if (event.key === 'Enter' && event.repeat && event.target.closest?.('button')) return event.preventDefault()
    if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return
    const stops = Array.from(/** @type {NodeListOf<HTMLButtonElement>} */ (dialog.querySelectorAll(TAB_STOPS))).filter((el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0)
    const focused = doc.activeElement
    const at = stops.indexOf(/** @type {HTMLButtonElement} */ (focused))
    // A control that is no stop of its own has its Tab from the browser.
    if (at < 0 && focused !== dialog && dialog.contains(focused)) return
    event.preventDefault()
    moveFocus(stops, at, event.shiftKey ? -1 : 1, doc)
  }
  doc.addEventListener('keydown', onKey)
}

// Every Tab is moved here and not by the browser. Firefox's own scroll to the focus leaves a control that partly shows where it is, `scroll-padding` or not, and when the keys come faster than it repaints it lands late, over a later control's.
/**
 * @param {HTMLButtonElement[]} stops
 * @param {number} at
 * @param {1 | -1} step
 * @param {Document} doc
 */
function moveFocus (stops, at, step, doc) {
  const from = at >= 0 || step > 0 ? at : stops.length
  for (let i = 1; i <= stops.length; i++) {
    const next = stops[(from + step * i + stops.length) % stops.length]
    next.focus({ preventScroll: true, focusVisible: true })
    // A hidden control takes no focus, so the one after it does.
    if (doc.activeElement !== next) continue
    // As a Tab of the browser's does, so typing replaces what a field holds.
    if (next.tagName === 'INPUT') /** @type {HTMLInputElement} */ (/** @type {unknown} */ (next)).select()
    // The row is stuck in view, and scrolling to one of its buttons would move the dialog under it for nothing.
    if (!next.closest('.dialog-options')) next.scrollIntoView({ block: 'nearest' })
    return
  }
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
export const hasSwitchPicture = (doc) => Boolean(doc.defaultView?.getComputedStyle(doc.documentElement).getPropertyValue(SWITCH_PICTURE_PROPERTY).trim())

// `buttons` are the footer's, in their order.
/**
 * @param {HTMLElement} dialog
 * @param {{ buttons: { role?: string, handler: (press?: any) => void }[], off: readonly string[], name: string, acts: Record<string, any> }} content
 * @param {{ doc: Document, win: PageWindow }} page
 */
export function wireDialog (dialog, { buttons, off, name, acts }, { doc, win }) {
  setOffNote(dialog, off)
  showErrorLogLinks(dialog, win)
  // A feature that a control's change or a button turned off is logged by the time the event gets here.
  for (const type of ['change', 'click']) dialog.addEventListener(type, () => showErrorLogLinks(dialog, win))
  keepOverlayPressOffGrid(dialog, win)
  // `acts` is the copy and paste calls, which a dialog with none leaves out, so wireActs is handed it unchecked.
  wireActs(dialog, /** @type {any} */ (acts), win)
  // No selector tells the buttons apart but their text, so each is marked with its role for the script's stylesheet.
  const row = dialog.querySelector('.dialog-options')
  if (row) {
    row.querySelectorAll('button').forEach((button, index) => {
      button.dataset.role = buttons[index].role
      actOnKeyClick(button, buttons[index].handler)
    })
  }
  keepFocusInDialog(dialog, name, doc)
}

// Which store a dialog uses: `save` and `copyPaste.copied` go through the store of the feature that reads the saved data at startup, so a feature turned off by a failed read
// also makes a Save or Paste throw, and data that failed to read is never saved over. `snapshot` holds that same store's keys. Escape needs no handler: SudokuPad's dialog closes on it.
// `copyPaste: false` is for a dialog whose choices Copy and Paste do not carry (Puzzle History's). A `copyPaste.snapshot` replaces the dialog's own for a paste (the Megapack's, which holds settings in two stores).
// Returns the body container, or null when SudokuPad showed no dialog (it ignores showDialog while another is open).
/**
 * @param {DialogFramework} framework
 * @param {SettingsDialog} dialog
 * @param {{ doc?: Document, win?: PageWindow }} [page]
 * @returns {HTMLElement | null}
 */
export function showSettingsDialog (framework, { prefix, name, version, detailsPage, helpLabel, bodyId, styleId, css, centerOverBoard = true, off, changed, save, snapshot, feature, copyPaste, restore, extraButtons = [], onClosed }, { doc = document, win = window } = {}) {
  if (typeof snapshot !== 'function') throw new Error(`${name}: a settings dialog needs a snapshot`)
  if (!Array.isArray(off)) throw new Error(`${name}: a settings dialog needs the guard's off list`)
  writeStyle(`settings-dialog-shell-${bodyId}`, dialogShellCss(bodyId, hasSwitchPicture(doc)), doc)
  if (css) writeStyle(styleId, css, doc)
  /** @param {PointerEvent} [press] */
  const close = (press) => closeDialogKeepingGrid(framework, press, win)
  // After a failed save the script's `changed()` may already read false, so a retry saves again whatever it says.
  let failed = false
  /** @param {PointerEvent} [press] */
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
  /** @param {{ refusals?: { fieldId: string, message: string }[], message?: string } | undefined} error */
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
      { tag: 'text', innerHTML: renderDialogTitle({ prefix, name, copyPaste: copyPaste !== false }) },
      { tag: 'text', innerHTML: `<div class="${prefix}off-note" ${OFF_NOTE_ATTRIBUTE}></div>` },
      { tag: 'text', innerHTML: `<div id="${bodyId}"></div>` },
      { tag: 'options', options: buttons.map(({ content, handler }) => ({ tag: 'button', content, handler })) },
      // Below the footer, so the script's own layout still runs down to the footer line.
      { tag: 'text', innerHTML: renderBottomRow({ prefix, name, version, detailsPage, helpLabel }) }
    ]
  })
  const body = doc.getElementById(bodyId)
  if (!body) return null
  const dialog = /** @type {HTMLElement} */ (body.closest('.dialog'))
  // A press on a button as well as a field's input, since some scripts' controls are buttons (a swatch, a digit key).
  /** @param {Event & { target: Element | null }} event */
  const clearOnEdit = (event) => { if (event.type !== 'click' || event.target?.closest?.('button')) clearError() }
  for (const type of ['input', 'click']) body.addEventListener(type, clearOnEdit)
  body.addEventListener('input', (event) => clearRefusal(/** @type {Element} */ (event.target)))
  if (onClosed) watchDialogClosed(body, onClosed, feature, { doc, win })
  wireDialog(dialog, { buttons, off, name, acts: { snapshot, ...copyPaste, feature } }, { doc, win })
  return body
}
