import { MENU_ACTIVE_FILL, MENU_ACTIVE_INK, MENU_DIVIDER_HTML, MENU_FOOT_CSS, MENU_ROW_CSS } from '../../lib/arrow-menu.js'
import { fillWithOpacity, renderColorBlock } from '../../lib/color-block.js'
import { paletteNoteHtml } from '../../lib/palette.js'
import { escapeHtml } from '../../lib/basics.js'
import { CELL_COLOR_OPACITY, renderChips } from './chips.js'
import { CHIP_COLUMN_PX, CHIP_PX, CLASS_PREFIX } from './editor-css.js'
import { NUMPAD_DIGITS, cellChips, keyOfDigitMap } from './groups.js'
import { PAGE_COLUMNS, layoutColors, zeroLast } from './palette-layout.js'
import { MAX_NAME_LENGTH, MAX_PROFILES } from './profiles.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').Chip} Chip */
/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').ProfileState} ProfileState */
/** @typedef {import('./types.js').LaidPage} LaidPage */

/** @param {LaidPage} page */
const pageLabel = (page) => `Page ${page.page + 1}${page.current ? ' (current)' : ''}`

/**
 * @param {string} digit
 * @param {string | undefined} key
 * @param {Array<{ key: string, value: string }>} colors
 */
function renderDigitKey (digit, key, colors) {
  const color = colors.find((c) => c.key === key)
  const look = !key ? '' : color ? ` style="background:${fillWithOpacity(escapeHtml(color.value), CELL_COLOR_OPACITY)}"` : ` class="${CLASS_PREFIX}unset"`
  return `<button type="button" data-act="digit" data-digit="${digit}" data-key="${escapeHtml(key || '')}"${look}>${digit}</button>`
}

// The 0 key sits under 7, where SudokuPad's own pad puts 0.
/**
 * @param {Group[]} groups
 * @param {Array<{ key: string, value: string }>} colors
 */
function renderPad (groups, colors) {
  const keyOfDigit = keyOfDigitMap(groups)
  /** @param {string} d */
  const digitKey = (d) => renderDigitKey(d, keyOfDigit[d], colors)
  const pad = '<span data-empty="pad"></span>'
  const rows = Math.floor(NUMPAD_DIGITS.length / PAGE_COLUMNS)
  const zero = NUMPAD_DIGITS[NUMPAD_DIGITS.length - 1]
  const lines = Array.from({ length: rows }, (_, r) => NUMPAD_DIGITS.slice(r * PAGE_COLUMNS, (r + 1) * PAGE_COLUMNS).map(digitKey).join(''))
  lines.push(digitKey(zero) + pad.repeat(PAGE_COLUMNS - 1))
  return `<div data-role="paint">${lines.join('')}</div>`
}

// The page's index 0 color comes after 1 to 9, so it sits on a fourth row beside the 0 key.
/**
 * @param {Group[]} groups
 * @param {LaidPage[]} pages
 * @param {LaidPage} shown
 * @param {string | null} brush
 * @param {Array<{ key: string, value: string }>} colors
 */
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

/**
 * @param {string} text
 * @param {string} [extra]
 */
const heading = (text, extra = '') => `<div class="${CLASS_PREFIX}heading">${text}${extra}</div>`
const FULL_NOTE = `${MAX_PROFILES} profiles is the most. Delete one to add another.`
/**
 * @param {ProfileState} state
 * @param {(key: string) => string} colorOf
 * @param {number} selected
 */
export function renderProfiles (state, colorOf, selected) {
  const only = state.profiles.length <= 1
  const rows = state.profiles.map((profile, i) => {
    const chosen = i === selected
    const inUse = i === state.active
    return `<div class="${CLASS_PREFIX}profile" data-role="profile-row" data-act="select" data-index="${i}" role="radio" aria-checked="${chosen}" tabindex="${chosen ? 0 : -1}" aria-label="${escapeHtml(profile.name)}"${inUse ? ' aria-description="in use"' : ''}>` +
      `<span data-role="handle" data-index="${i}" title="Drag to reorder">&#8942;&#8942;</span>` +
      `<span class="${CLASS_PREFIX}chips">${renderChips(cellChips(profile.groups), colorOf, { size: CHIP_PX })}</span>` +
      (chosen ? `<input type="text" data-role="profile-name" maxlength="${MAX_NAME_LENGTH}" value="${escapeHtml(profile.name)}" aria-label="Profile name">` : `<span class="${CLASS_PREFIX}name" title="${escapeHtml(profile.name)}">${escapeHtml(profile.name)}</span>`) +
      (inUse ? `<span class="${CLASS_PREFIX}in-use">in use</span>` : '') +
      `<button type="button" class="${CLASS_PREFIX}text-button" data-act="delete" data-index="${i}" aria-label="Delete profile ${escapeHtml(profile.name)}"${only ? ' disabled' : ''}>&#215;</button></div>`
  }).join('')
  const full = state.profiles.length >= MAX_PROFILES
  /**
   * @param {string} way
   * @param {number} step
   * @param {boolean} atEnd
   */
  const move = (way, step, atEnd) => `<button type="button" class="${CLASS_PREFIX}text-button" data-act="move" data-step="${step}"${atEnd ? ' disabled' : ''}>Move ${way}</button>`
  return heading('Profiles') +
    `<div class="${CLASS_PREFIX}list" data-role="profile-list" role="radiogroup" aria-label="Profile to edit">${rows}</div>` +
    `<div class="${CLASS_PREFIX}list-buttons"><button type="button" class="${CLASS_PREFIX}text-button" data-act="new-profile"${full ? ` disabled title="${FULL_NOTE}"` : ''}>+ New profile</button>` +
    `<span>${move('up', -1, selected === 0)}${move('down', 1, selected === state.profiles.length - 1)}</span></div>` +
    (full ? `<div class="${CLASS_PREFIX}note" data-role="full-note">${FULL_NOTE}</div>` : '')
}

// Fits every preloaded name and an ordinary one of about 17 characters (the site's 'Entropic, no blue'); a longer name gets an ellipsis, so no name changes the menu's width.
const MENU_NAME_EM = 10
// The room a menu row's focus ring takes, which the rows' scroll area would otherwise cut off.
const MENU_RING_PX = 3
const MENU_ROWS_ROLE = 'menu-rows'
const MENU_ROWS = `[data-role="${MENU_ROWS_ROLE}"]`
/**
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 */
const chipColumn = (chips, colorOf) =>
  `<span data-role="chip-column" style="display:flex;flex:none;width:${CHIP_COLUMN_PX}px">${renderChips(chips, colorOf, { size: CHIP_PX })}</span>`
// The column also shrinks in a narrow window, so the row stays on screen.
/** @param {string} name */
const menuName = (name) => `<span data-role="name" title="${escapeHtml(name)}" style="flex:0 1 auto;width:${MENU_NAME_EM}em;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</span>`
/**
 * @param {ProfileState} state
 * @param {(key: string) => string} colorOf
 * @param {{ edit?: boolean }} [options] `edit: false` leaves out Edit profiles…, whose dialog is off.
 */
export function renderMenu (state, colorOf, { edit = true } = {}) {
  const rows = state.profiles.map((profile, i) => {
    const cells = chipColumn(cellChips(profile.groups), colorOf) + menuName(profile.name)
    const active = i === state.active
    return `<div data-role="menu-row" data-act="pick" data-target="cells" data-index="${i}" aria-checked="${active}" style="${MENU_ROW_CSS};cursor:pointer` +
      `${active ? `;background:${MENU_ACTIVE_FILL};color:${MENU_ACTIVE_INK};font-weight:600` : ''}" role="menuitemradio" tabindex="0">${cells}</div>`
  }).join('')
  // In a window too short for the menu only the profile rows scroll (`drawMenu` makes the menu a column), so Edit profiles… stays in view.
  const foot = `<div data-role="menu-foot">${MENU_DIVIDER_HTML}` +
    `<div role="menuitem" tabindex="0" data-act="edit" style="${MENU_FOOT_CSS}">&#9881; Edit profiles…</div></div>`
  return `<div data-role="${MENU_ROWS_ROLE}" style="min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:${MENU_RING_PX}px;margin:-${MENU_RING_PX}px">${rows}</div>` +
    (edit ? foot : '')
}

// A redraw of the open menu (an Undo or Redo moved the mode or the profile) keeps its rows' scroll.
/**
 * @param {HTMLElement} element
 * @param {string} html
 */
export function drawMenu (element, html) {
  const scrolled = element.querySelector(MENU_ROWS)?.scrollTop ?? 0
  Object.assign(element.style, { display: 'flex', flexDirection: 'column' })
  element.innerHTML = html
  const rows = /** @type {HTMLElement} */ (element.querySelector(MENU_ROWS))
  rows.scrollTop = scrolled
}

/**
 * @param {string | number} value
 * @param {string} label
 * @param {boolean} selected
 * @param {number} [index]
 */
const optionHtml = (value, label, selected, index) =>
  `<option value="${value}"${index === undefined ? '' : ` data-index="${index}"`}${selected ? ' selected' : ''}>${escapeHtml(label)}</option>`

/** @param {ProfileState} state */
export function renderPulldowns (state) {
  const profiles = state.profiles.map((p, i) => optionHtml(i, p.name, i === state.active, i)).join('')
  return `<div class="${CLASS_PREFIX}pulldowns">` +
    `<label class="${CLASS_PREFIX}pulldown"><span>Profile</span><select class="${CLASS_PREFIX}color-choice" data-role="cell-profile">${profiles}</select></label>` +
    '</div>'
}

const RESTORE_ASK = 'Restore the preloaded profiles? Your own profiles and edits are removed when you Save.'
export const renderRestoreConfirm = () => `<div class="${CLASS_PREFIX}note ${CLASS_PREFIX}confirm" role="alertdialog" aria-label="Restore defaults" data-role="restore-confirm">` +
  `<div>${RESTORE_ASK}</div><div class="${CLASS_PREFIX}confirm-buttons"><button type="button" class="${CLASS_PREFIX}button" data-act="restore-keep">Keep my profiles</button>` +
  `<button type="button" class="${CLASS_PREFIX}button" data-act="restore-go">Restore defaults</button></div></div>`

// Matched as text, not by a selector, since a custom palette's key may hold a quote.
/**
 * @param {ParentNode} root
 * @param {string | null} key
 */
export const swatchWithKey = (root, key) => /** @type {HTMLButtonElement[]} */ ([...root.querySelectorAll('button[data-role="swatch"]')]).find((swatch) => swatch.dataset.key === key)

/** @param {{ groups: Group[], pages: LaidPage[], page: number, brush: string | null, paletteNote?: string, pulldownsHtml?: string, profilesHtml?: string, unreadableSlots?: string[], confirmHtml?: string }} view */
export function renderEditor ({ groups, pages, page, brush, paletteNote = '', pulldownsHtml = '', profilesHtml = '', unreadableSlots: unreadable = [], confirmHtml = '' }) {
  const colors = layoutColors(pages)
  const shown = pages[page] || pages[0]
  const clear = `<button type="button" class="${CLASS_PREFIX}button" data-act="clear">Clear all</button>`
  const noColors = paletteNoteHtml(paletteNote, 'digits cannot be painted', `${CLASS_PREFIX}note`) || `<div class="${CLASS_PREFIX}note">No palette colors found: digits cannot be painted.</div>`
  const paint = colors.length === 0
    ? noColors + renderPad(groups, colors)
    : renderPaint(groups, pages, shown, brush, colors)
  const kept = unreadable.length ? `<div class="${CLASS_PREFIX}note" data-role="unreadable">Profiles saved earlier could not be read; they are kept under ${unreadable.join(' and ')}.</div>` : ''
  return `${kept}${confirmHtml}${pulldownsHtml}` +
    `<div class="${CLASS_PREFIX}columns ${CLASS_PREFIX}divider"><div class="${CLASS_PREFIX}column">${profilesHtml}</div>` +
    `<div class="${CLASS_PREFIX}column">${heading('Colors', clear)}${paint}</div></div>`
}
