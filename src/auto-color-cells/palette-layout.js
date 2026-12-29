import { PICKER_COLUMNS } from '../../lib/color-block.js'
import { isTransparent } from '../../lib/color-math.js'
import { colorTool, readCellColor, readPalettePages } from '../../lib/palette.js'
import { SCRIPT_ID } from './identity.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').LaidPage} LaidPage */

/** @param {unknown} value */
export function isVisibleColor (value) {
  const text = String(value)
  return text.trim() !== '' && !isTransparent(text)
}

// A page has one color per SudokuPad color button: index 0, then indices 1-9 in rows of three.
export const PAGE_COLUMNS = PICKER_COLUMNS
const PAGE_BUTTONS = 10

// A null slot keeps the empty space, so every other color stays on its index.
/**
 * @param {any[][]} pages
 * @param {number} currentPage
 * @param {(key: string) => string} colorOf
 */
export function layoutPages (pages, currentPage, colorOf) {
  return pages.map((keys, page) => {
    const slots = Array.from({ length: PAGE_BUTTONS }, (_, index) => {
      if (keys[index] === undefined) return null
      const key = String(keys[index])
      const value = String(colorOf(key)).trim()
      return isVisibleColor(value) ? { key, value } : null
    })
    return { page, current: page === currentPage, slots }
  })
}

// The dialog shows the note, as Text Anywhere's and Pen Tool Extras' dialogs do.
/** @param {(key: string) => string} colorOf */
export function readPalette (colorOf) {
  const { pages, note } = readPalettePages(SCRIPT_ID)
  return { pages: layoutPages(pages, colorTool()?.currentPage, colorOf), note }
}

/** @param {LaidPage[]} pages */
export function layoutColors (pages) {
  return pages.flatMap((p) => p.slots).filter(Boolean)
}

// The order the dialog draws a page in: indices 1 to 9, then 0 only when it holds a color.
/**
 * @template T
 * @param {T[]} slots
 */
export const zeroLast = ([zero, ...rest]) => (zero ? [...rest, zero] : rest)

/**
 * @param {LaidPage[]} pages
 * @param {string | null} key
 */
export function initialPage (pages, key) {
  /** @param {LaidPage} p */
  const holds = (p) => p.slots.some((slot) => slot && slot.key === key)
  const found = pages.find((p) => p.current && holds(p)) || pages.find(holds) || pages.find((p) => p.current)
  return found ? found.page : 0
}

/**
 * @param {Group[]} groups
 * @param {LaidPage[]} pages
 */
export function startingBrush (groups, pages) {
  if (groups.length > 0 && layoutColors(pages).some((c) => c.key === groups[0].key)) return groups[0].key
  const page = pages.find((p) => p.current) || pages[0]
  const first = page && zeroLast(page.slots).find(Boolean)
  return first ? first.key : null
}

// Read as a cell draws it, not off the palette's variable: the variable of a color page removed from the palette stays, while SudokuPad draws that page's keys black.
/** @param {string} key */
export function isVisibleOnCell (key) {
  const probe = document.createElement('span')
  probe.className = `color-${key}`
  document.body.appendChild(probe)
  try {
    return isVisibleColor(window.getComputedStyle(probe).fill)
  } finally {
    probe.remove()
  }
}

/** @param {string} key */
export function paletteKeyColor (key) {
  const resolved = readCellColor(key)
  return isVisibleColor(resolved) ? resolved : ''
}
