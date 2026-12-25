import { hasChord } from '../../lib/basics.js'
import { TOOL_NAME } from './constants.js'

// SudokuPad gives the tools the keys Z X C V B N M by their place in getToolNames(). Leaving Text Anywhere out of the
// list while a keydown is dispatched gives it no key, and keeps every other tool's key where it is without it.
/**
 * @param {string[]} names
 * @param {{ type?: string, eventPhase?: number } | null | undefined} event
 */
export const toolNamesFor = (names, event) => event && event.type === 'keydown' && event.eventPhase !== 0
  ? names.filter((name) => name !== TOOL_NAME)
  : names

// SudokuPad marks .controls-main with this class while its Letter tool is on, and the number pad and keys then type letters.
export const LETTER_MODE_CLASS = 'input-letter'
const TEXT_KEY = 't'

// T makes Text Anywhere current, except where T is typed. An open note needs no test: only Text Anywhere opens one.
/**
 * @param {KeyboardEvent} event
 * @param {{ tool: string, letterMode: boolean, dialogOpen: boolean, inField: boolean }} state
 */
export const wantsTextTool = (event, { tool, letterMode, dialogOpen, inField }) =>
  typeof event.key === 'string' && event.key.toLowerCase() === TEXT_KEY && !hasChord(event) && !event.isComposing &&
  tool !== TOOL_NAME && !letterMode && !dialogOpen && !inField
