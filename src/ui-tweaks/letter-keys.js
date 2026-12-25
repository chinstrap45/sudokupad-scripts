import { typedIntoField } from '../../lib/basics.js'

const TOGGLE_KEY = '/'
const TAB_KEY = 'Tab'
// SudokuPad's own key for the saved letter mode.
export const LETTER_MODE_KEY = 'ToolLetter_letterMode'

// SudokuPad's toggle handler also stops Tab's default, so focus stays on the puzzle; keep that.
/** @param {Event} event */
export function ignoreKey (event) {
  event.preventDefault()
}

/** @typedef {{ key: string | Function, handler: (this: any, event: Event) => unknown }} KeyEntry one of a tool's key handlers (any: SudokuPad calls it with the tool as `this`) */

/**
 * @param {KeyEntry[] | unknown} handlers
 * @param {KeyEntry['handler']} inert
 */
export function withInertTab (handlers, inert) {
  if (!Array.isArray(handlers)) return null
  const toggle = handlers.find((entry) => entry.key === TOGGLE_KEY)
  if (!toggle) return null
  /** @param {KeyEntry} entry */
  const isTabToggle = (entry) => entry.key === TAB_KEY && entry.handler === toggle.handler
  if (!handlers.some(isTabToggle)) return null
  return handlers.map((entry) => (isTabToggle(entry) ? { ...entry, handler: inert } : entry))
}

// Every key still bound to the toggle then only turns letters off. SudokuPad hands the key to its tools from a page field too, where it is left to be typed.
/** @param {KeyEntry[]} handlers */
function withOffOnlyToggle (handlers) {
  const { handler: toggle } = handlers.find((entry) => entry.key === TOGGLE_KEY)
  /** @param {Event} event */
  function turnOff (event) {
    if (typedIntoField(event)) return
    if (this.letterMode) return toggle.call(this, event)
    event.preventDefault()
  }
  return handlers.map((entry) => (entry.handler === toggle ? { ...entry, handler: turnOff } : entry))
}

/**
 * @param {KeyEntry[]} handlers
 * @param {{ tab?: boolean, buttonOnly?: boolean }} options
 */
export function letterKeyHandlers (handlers, { tab, buttonOnly }) {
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
export function setLetterModeUnder (options, tool, stock, letterMode, tempSwitch) {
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
export const opensOnDigits = (mode, { tab, buttonOnly }) => (buttonOnly && Boolean(mode)) || (tab && mode === 'undefined')

// SudokuPad's keydown handler returns early on an auto-repeat, so the swapped Tab entry never sees a held Tab. A repeated Tab is stopped
// here instead, so a dialog keeps its normal Tab.
/**
 * @param {{ key: string, repeat?: boolean }} event
 * @param {{ toolOn: boolean, dialogOpen: boolean }} state
 */
export function isHeldTabToStop (event, { toolOn, dialogOpen }) {
  return event.key === TAB_KEY && event.repeat === true && toolOn && !dialogOpen
}
