import { isPlainObject } from '../../lib/basics.js'

// SudokuPad's cell color tool takes any number of palette pages, but its stylesheet names only the thirty stock keys (docs/research/sudokupad-color-tool.md).
const STOCK_COLOR_KEYS = new Set('0123456789abcdefghijklmnopqrst')
const ADDED_PAGE_SIZE = 10
// SudokuPad lowercases a key as it paints a cell, and saved progress and replays split on `/`, `,` and `_`. Three pages' worth.
const ADDED_COLOR_KEYS = ['u', 'v', 'w'].flatMap((letter) => Array.from({ length: ADDED_PAGE_SIZE }, (_, n) => `${letter}${n}`))
const ADDED_PAGE_PRESETS = [
  ['rgb(255, 179, 186)', 'rgb(255, 223, 186)', 'rgb(255, 255, 186)', 'rgb(186, 255, 201)', 'rgb(186, 225, 255)', 'rgb(213, 186, 255)', 'rgb(255, 186, 240)', 'rgb(196, 164, 132)', 'rgb(176, 196, 196)'],
  ['rgb(128, 0, 0)', 'rgb(154, 99, 36)', 'rgb(128, 128, 0)', 'rgb(70, 153, 144)', 'rgb(0, 0, 117)', 'rgb(230, 25, 75)', 'rgb(60, 180, 75)', 'rgb(67, 99, 216)', 'rgb(245, 130, 49)'],
  ['rgb(170, 255, 195)', 'rgb(255, 216, 177)', 'rgb(220, 190, 255)', 'rgb(250, 190, 212)', 'rgb(255, 250, 200)', 'rgb(66, 212, 244)', 'rgb(191, 239, 69)', 'rgb(240, 50, 230)', 'rgb(169, 169, 169)']
]

/** @param {string} key */
const cssName = (key) => key.replace(/[^\w-]/g, (c) => `\\${c.codePointAt(0).toString(16)} `)

// The button rule names `.digit` so that it outranks SudokuPad's blank `button.digit:after`, whose stylesheet is linked after the scripts' styles.
/** @param {{ colors: Record<string, string> }} palette */
export const colorPageCss = (palette) => {
  const names = Object.keys(palette.colors).filter((key) => !STOCK_COLOR_KEYS.has(key)).map(cssName)
  // SudokuPad's PuzzleTools.puzzleToSvg (Screenshot, Puzzle History's pictures) copies only the color variables a `:root` rule names, with their computed values.
  // The added keys' variables are set inline on the root, which outranks this rule, so `initial` changes no color on the page.
  const root = names.length ? [`:root { ${names.map((name) => `--cell-color-${name}: initial;`).join(' ')} }`] : []
  return [...root, ...names.flatMap((name) => [
    `.tool-colour button.digit[data-value="${name}"]:after { background: var(--cell-color-${name}); }`,
    `.color-${name} { fill: var(--cell-color-${name}); }`
  ])].join('\n')
}

/** @param {string} key */
const canPaint = (key) => key === key.toLowerCase() && !/[/,_]/.test(key)

// Each key SudokuPad cannot paint with is renamed to a free added key, in the palette's own order, so the same palette always renames the same way. Null when there is
// nothing to rename, or the value is no palette object.
/** @param {any} palette SudokuPad's saved palette, read from storage: each part is checked below */
export function paintablePalette (palette) {
  if (!palette?.colors || !Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) return null
  const free = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key))
  const names = new Map(Object.keys(palette.colors).filter((key) => !canPaint(key)).slice(0, free.length).map((key, at) => [key, free[at]]))
  if (names.size === 0) return null
  /** @param {string} key */
  const named = (key) => names.get(key) ?? key
  return {
    ...palette,
    colors: Object.fromEntries(Object.entries(palette.colors).map(([key, color]) => [named(key), color])),
    pages: palette.pages.map((/** @type {string[]} */ page) => page.map(named))
  }
}

// A page the script made, or could have: every key is one it hands out. A page of the solver's own making is left to them.
/** @param {string[]} page */
const isAddedPage = (page) => page.length > 0 && page.every((key) => ADDED_COLOR_KEYS.includes(key))
/** @param {{ pages: string[][] }} palette */
export const addedPageCount = (palette) => palette.pages.filter(isAddedPage).length

/** @param {{ colors: Record<string, string>, pages: string[][] }} palette */
export function addColorPage (palette) {
  const keys = ADDED_COLOR_KEYS.filter((key) => !Object.hasOwn(palette.colors, key)).slice(0, ADDED_PAGE_SIZE)
  if (keys.length < ADDED_PAGE_SIZE) return null
  const preset = ADDED_PAGE_PRESETS[addedPageCount(palette) % ADDED_PAGE_PRESETS.length]
  const colors = ['transparent', ...preset]
  return {
    ...palette,
    colors: { ...palette.colors, ...Object.fromEntries(keys.map((key, at) => [key, colors[at]])) },
    pages: [...palette.pages, keys]
  }
}

// A key another page shows stays. `keys` names the added page to remove, as the player saw it; with none, the last added page.
// Null when there is no such page, as when another tab removed it first.
/**
 * @param {{ colors: Record<string, string>, pages: string[][] }} palette
 * @param {string[]} [keys]
 */
export function removeColorPage (palette, keys) {
  const at = keys ? palette.pages.findLastIndex((page) => isAddedPage(page) && page.join() === keys.join()) : palette.pages.findLastIndex(isAddedPage)
  if (at < 0) return null
  const pages = palette.pages.filter((page, index) => index !== at)
  const shown = new Set(pages.flat())
  const colors = Object.fromEntries(Object.entries(palette.colors).filter(([key]) => shown.has(key) || !palette.pages[at].includes(key)))
  return { ...palette, colors, pages }
}

// Every added page gone, or null when there is none.
/** @param {{ colors: Record<string, string>, pages: string[][] }} palette */
export function withoutAddedPages (palette) {
  let next = null
  for (let less = removeColorPage(palette); less; less = removeColorPage(less)) next = less
  return next
}

// The keys of the page `removeColorPage` would remove.
/** @param {{ pages: string[][] }} palette */
export const lastAddedPage = (palette) => palette.pages.findLast(isAddedPage)

// The order of `colors`' keys does not count: removing a page and adding it again moves its keys to the end.
/**
 * @param {{ colors: Record<string, string>, pages: string[][] }} a
 * @param {{ colors: Record<string, string>, pages: string[][] }} b
 */
export const samePalette = (a, b) => JSON.stringify(a.pages) === JSON.stringify(b.pages) &&
  Object.keys(a.colors).length === Object.keys(b.colors).length &&
  Object.entries(a.colors).every(([key, color]) => b.colors[key] === color)

// Where SudokuPad saves its palette.
export const PALETTE_KEY = 'ToolColor_palette'
/**
 * The palette in `stored`, SudokuPad's saved value; null when none is saved, since SudokuPad saves its default only once a color changes, or it cannot be read as one.
 * @param {any} stored
 */
export const savedPalette = (stored) => paintablePalette(stored) ?? (stored?.colors && Array.isArray(stored.pages) && stored.pages.every(Array.isArray) ? stored : null)

// The added pages in Copy settings: each one's colors by key, in the page's order. A name in the copied text only: the pages themselves are kept in SudokuPad's palette.
export const COLOR_PAGES_KEY = 'UiTweaks_colorPages'
/** @typedef {Record<string, string>} CopiedPage */
// SudokuPad writes these into its stylesheet's variables, so only a plain color is taken.
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/a-z]+\))$/i
/** @param {any} data */
const isCopiedPage = (data) => isPlainObject(data) && Object.keys(data).length > 0 &&
  Object.entries(data).every(([key, color]) => ADDED_COLOR_KEYS.includes(key) && typeof color === 'string' && COLOR.test(color))
/** @param {any} data @returns {CopiedPage[] | undefined} */
export const readCopiedPages = (data) => (Array.isArray(data) && data.every(isCopiedPage) ? data : undefined)

/** @param {{ colors: Record<string, string>, pages: string[][] }} palette @returns {CopiedPage[]} */
export const copiedPages = (palette) => palette.pages.filter(isAddedPage).map((page) => Object.fromEntries(page.map((key) => [key, palette.colors[key]])))

// The pages of a copy the palette lacks. A page is the same page when its colors are, on whatever keys.
/**
 * @param {{ colors: Record<string, string>, pages: string[][] }} palette
 * @param {CopiedPage[]} pages
 */
function pagesNotIn (palette, pages) {
  /** @param {CopiedPage} page */
  const colorsOf = (page) => Object.values(page).join('|')
  const there = copiedPages(palette).map(colorsOf)
  return pages.filter((page) => {
    const at = there.indexOf(colorsOf(page))
    if (at >= 0) there.splice(at, 1)
    return at < 0
  })
}

// The palette with each page of a copy it lacks, one with no room left out. A page goes back on its own keys, which the painted cells hold; one whose keys are taken goes last, on free ones.
/**
 * @param {{ colors: Record<string, string>, pages: string[][] }} palette
 * @param {CopiedPage[]} pages
 */
export function withCopiedPages (palette, pages) {
  let next = palette
  /** @param {string} key */
  const isFree = (key) => !Object.hasOwn(next.colors, key)
  /** @param {CopiedPage} page */
  const ownKeysFree = (page) => Object.keys(page).every(isFree)
  const missing = pagesNotIn(palette, pages)
  for (const page of [...missing.filter(ownKeysFree), ...missing.filter((one) => !ownKeysFree(one))]) {
    const colors = Object.values(page)
    const keys = ownKeysFree(page) ? Object.keys(page) : ADDED_COLOR_KEYS.filter(isFree).slice(0, colors.length)
    if (keys.length < colors.length) continue
    next = { ...next, colors: { ...next.colors, ...Object.fromEntries(keys.map((key, at) => [key, colors[at]])) }, pages: [...next.pages, keys] }
  }
  return next
}

/**
 * What a Paste says after it about the pages it could not add, or nothing.
 * @param {{ colors: Record<string, string>, pages: string[][] } | undefined} palette the palette after the paste
 * @param {CopiedPage[]} [pages]
 */
export function leftOutNote (palette, pages = []) {
  const count = (palette ? pagesNotIn(palette, pages) : pages).length
  return count ? ` ${count} color page${count === 1 ? '' : 's'} could not be added.` : ''
}
