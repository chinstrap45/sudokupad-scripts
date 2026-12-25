// The rows of a settings dialog that holds switches, sliders and pulldowns, each named by its `data-option`, with the rules that lay them out.
// `prefix` is the script's class prefix, `editor` the dialog body's id selector.
import { SWITCH_CLASS } from './settings-dialog.js'

// A row whose name says it all has an empty hint, and no line under it.
/** @param {string} hint */
const small = (hint) => hint ? `<small>${hint}</small>` : ''

/**
 * @param {string} prefix
 * @param {{ id: string, label: string, hint: string }} option
 */
export const switchRow = (prefix, { id, label, hint }) =>
  `<label class="${prefix}option"><input type="checkbox" class="${SWITCH_CLASS}" data-option="${id}"><span>${label}${small(hint)}</span></label>`

// `star` adds the mark of the options that can slow a very large puzzle.
/**
 * @param {string} prefix
 * @param {{ name: string, label: string, hint: string, range: { min: number, max: number, step: number }, star?: boolean }} slider
 */
export const rangeRow = (prefix, { name, label, hint, range: { min, max, step }, star = false }) =>
  `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}${star ? ' *' : ''}</span><input type="range" class="${prefix}range" data-option="${name}" min="${min}" max="${max}" step="${step}"><output data-readout="${name}"></output></label>${small(hint)}</div>`

/**
 * @param {string} prefix
 * @param {string} name
 * @param {string} label
 * @param {string} hint
 * @param {string[][]} choices [value, label] pairs
 */
export const choiceRow = (prefix, name, label, hint, choices) =>
  `<div class="${prefix}option"><label class="${prefix}choice"><span>${label}</span><select data-option="${name}">${choices.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select><span></span></label>${small(hint)}</div>`

// The rules the three rows above need. The tracks give way in a window too narrow for a slider row.
/**
 * @param {string} editor
 * @param {string} prefix
 * @returns {string[]}
 */
export const rowRules = (editor, prefix) => [
  `${editor} .${prefix}option { margin: 6px 0; }`,
  `${editor} .${prefix}choice { display: grid; grid-template-columns: 10em 1fr 4em; align-items: center; gap: 12px; }`,
  `${editor} .${prefix}range { min-width: 0; }`,
  `${editor} .${prefix}choice select { min-width: 0; align-self: center; }`,
  `${editor} .${prefix}choice output { text-align: right; }`
]
