import { escapeHtml } from './basics.js'
export const SWATCH_PX = 34
export const SWATCH_GAP_PX = 4
// The hold-to-edit pickers (lib/hold-to-edit.js) sit over the panel's buttons in the same three columns.
export const PICKER_COLUMNS = 3

// A preset in force that is not among `presets` (Custom, a page the palette no longer has) is shown first, selected and disabled: the pulldown says what is in force,
// and every preset stays pickable, since picking the option already shown fires no `change`.
/**
 * @param {string} preset
 * @param {readonly string[]} presets
 * @param {Record<string, string>} labels
 */
export function presetChoices (preset, presets, labels) {
  /**
   * @param {string} id
   * @param {boolean} disabled
   */
  const option = (id, disabled) => ({ value: id, label: labels[id], selected: id === preset, disabled })
  return [...(presets.includes(preset) ? [] : [option(preset, true)]), ...presets.map((id) => option(id, false))]
}

/**
 * @param {string} color
 * @param {number} opacity
 */
export const fillWithOpacity = (color, opacity) => opacity < 1 ? `color-mix(in srgb, ${color} ${opacity * 100}%, transparent)` : color

// Free mode (no `picked`) makes each swatch a color input; palette mode makes each a button, `picked` the pressed one, and a null swatch an empty cell. `beside` goes in the grid's row, after it.
// A `fillOpacity` under 1 draws the palette swatches that strong over what is behind them; the border and the pressed ring stay whole.
/** @param {{ prefix: string, label: string, options: { value: string, label: string, selected?: boolean, disabled?: boolean }[], swatches: ({ key: string | number, value: string, label: string } | null)[], picked?: string | number, beside?: string, fillOpacity?: number }} block */
export function renderColorBlock ({ prefix, label, options, swatches, picked, beside = '', fillOpacity = 1 }) {
  const palette = picked !== undefined
  /** @param {{ value: string, label: string, selected?: boolean, disabled?: boolean }} each */
  const option = ({ value, label: text, selected, disabled }) =>
    `<option value="${escapeHtml(value)}"${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}>${escapeHtml(text)}</option>`
  /** @param {{ label: string }} item */
  const named = (item) => `aria-label="${escapeHtml(item.label)}" title="${escapeHtml(item.label)}"`
  /** @param {{ key: string | number, value: string, label: string } | null} s */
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
export function colorBlockCss (prefix, scope) {
  /** @param {string} selector */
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
