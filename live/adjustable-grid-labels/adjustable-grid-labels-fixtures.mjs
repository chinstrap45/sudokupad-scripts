// What the Adjustable Grid Labels suites share: opening and closing a page, a planted failure, the menu, the saved keys, the puzzles with an outer ring,
// and the labels read off the page by side.
// Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework */
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { collectWarnings } from '../page.mjs'
import { puzzleData } from '../puzzles.mjs'
import { openWith } from '../session.mjs'
import { settle } from '../settle.mjs'
import { GRID_LABELS, GRID_LABELS_BUTTON, GRID_LABELS_DIALOG, GRID_LABELS_MENU, SUDOKUPAD_LABELS } from '../scripts.mjs'

export { DARK_PAGE_COLOR_VAR } from '../../lib/page-style-watch.js'
export const { GROUP_ID, FRAME_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, PICK_PREFIX, RANGE_PREFIX, SETTING_KEYS, LOOK_KEY } = createRequire(import.meta.url)('../../src/adjustable-grid-labels/adjustable-grid-labels.js')
export { GRID_LABELS as LABELS, GRID_LABELS_BUTTON as BUTTON, GRID_LABELS_DIALOG as DIALOG, GRID_LABELS_MENU as MENU, SUDOKUPAD_LABELS }

/** @typedef {import('playwright').Page} Page */

export const PICK_LINE = '#adjustable-grid-labels-pick-line'

// The corner arrow opens the menu; a press on the button's body turns the labels on and off.
/** @type {(p: Page) => Promise<void>} */
export const openMenu = async (p) => {
  await p.locator(`${GRID_LABELS_BUTTON} [data-role="menu"]`).click()
  await p.locator(GRID_LABELS_MENU).waitFor({ state: 'visible' })
}

export const FILE = 'adjustable-grid-labels.user.js'

// A browser that already held an Adjustable Grid Labels key when this version first ran, so the script keeps the look it had before the quiet one (#1519):
// all four sides at 100%, bold, in the page's text color, on Penpa's bands. A suite about drawing, picking or the highlight opens on it. A reload keeps
// whatever the test saved since.
/** @type {(p: Page) => Promise<unknown>} */
export const plantEarlierInstall = (p) => p.addInitScript((mark) => {
  if (window.localStorage.getItem('svencodes_' + mark) !== null) return
  window.localStorage.setItem('svencodes_AdjustableGridLabels_show', JSON.stringify({ v: 0, data: true }))
}, LOOK_KEY)

// Opens SudokuPad with the script injected and returns `{ context, p, errors }` once its labels are drawn and its button shows.
/** @param {import('playwright').Browser} browser @param {{ seed?: (p: Page) => Promise<unknown> }} [options] */
export async function open (browser, options = {}) {
  const opened = await openWith(browser, [FILE], options)
  await opened.p.locator(GRID_LABELS).first().waitFor({ state: 'attached' })
  await opened.p.locator(GRID_LABELS_BUTTON).waitFor({ state: 'visible' })
  return opened
}

// What each test ends with: no page error or skip line, and the context closed either way.
/** @param {{ context?: import('playwright').BrowserContext, errors: string[] }} opened */
export async function closeClean ({ context, errors }) {
  try {
    assert.deepEqual(errors, [], 'no page error or skip line')
  } finally {
    await context?.close()
  }
}

// Opens SudokuPad with `code`, the script's text with a failure planted that makes it log `skip`. `oneSkip()` asserts one `skip` line among the script's warnings.
/** @param {import('playwright').Browser} browser @param {string} code @param {RegExp} skip @param {{ seed?: (p: Page) => Promise<unknown> }} [options] */
export async function withPlant (browser, code, skip, { seed } = {}) {
  const warned = []
  const opened = await openWith(browser, [{ code }], {
    expectedSkips: [skip],
    seed: async (page) => {
      collectWarnings(page, warned, /^adjustable-grid-labels: /)
      await seed?.(page)
    }
  })
  const oneSkip = async () => assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
  return { ...opened, oneSkip }
}

// The keys of the script's settings that hold a saved value.
/** @type {(p: Page) => Promise<string[]>} */
export const savedKeys = (p) => p.evaluate((keys) => keys.filter((key) => Framework.getData(key) !== null), Object.values(SETTING_KEYS))

// A computed px length to one decimal: Firefox holds it in steps of 1/64 px, so a 19.2px size reads 19.1875px there.
/** @type {(px: string) => string} */
export const toTenth = (px) => `${Math.round(parseFloat(px) * 10) / 10}px`

// The computed font size of the first label.
/** @type {(p: Page) => Promise<string>} */
export const fontSize = async (p) => toTenth(await p.locator(GRID_LABELS).first().evaluate((text) => window.getComputedStyle(text).fontSize))

// An 11x11 whose regions cover only the inner 9x9, a ring of cells around a sudoku.
const ringRegions = () => [1, 4, 7].flatMap((r0) => [1, 4, 7].map((c0) => [0, 1, 2].flatMap((dr) => [0, 1, 2].map((dc) => [r0 + dr, c0 + dc]))))
export const RING = puzzleData({ id: 'labels-ring', rows: 11, cols: 11, regions: ringRegions(), givens: [[1, 1, 5], [9, 9, 3]], metadata: { title: 'labels ring' } })
// The same with a cage in the ring's top row: SudokuPad's own rule then puts label 1 on row 0, the columns staying on the sudoku's.
export const RING_CAGE = { ...RING, id: 'labels-ring-cage', metadata: { title: 'labels ring cage' }, cages: [{ cells: [[0, 3], [0, 4]], value: '7' }] }
export const PLAIN = puzzleData({ id: 'labels-plain', givens: [[0, 0, 1]], metadata: { title: 'labels plain' } })

/** @type {(from: number, to: number) => string[]} */
const NUMBERS = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))
export { NUMBERS }

// The labels a grid of `rows` by `cols` should have on each side with label 1 on row `row` and column `col`, and the r1c1 attributes, as `sidesOf` gives them.
/** @type {(grid: { rows: number, cols: number, r1c1: number[] }) => { top: string[], bottom: string[], left: string[], right: string[], r1c1: string[] }} */
export const expectedLabels = ({ rows, cols, r1c1: [row, col] }) => {
  const across = NUMBERS(1 - col, cols - col)
  const down = NUMBERS(1 - row, rows - row)
  return { top: across, bottom: across, left: down, right: down, r1c1: [String(row), String(col)] }
}

// Each side's labels and the r1c1 attributes, out of what `readLabels` read.
/** @type {(labels: Labels) => Pick<Labels, 'top' | 'bottom' | 'left' | 'right' | 'r1c1'>} */
export const sidesOf = ({ top, bottom, left, right, r1c1 }) => ({ top, bottom, left, right, r1c1 })

// The script's labels by side, each side's texts in grid order, with whether each one shows inside the board's box and outside the grid, and the group's
// r1c1 attributes. A side is read off where a label sits against the grid, not off anything the script names it.
/** @typedef {{ top: string[], bottom: string[], left: string[], right: string[], r1c1: string[], shown: boolean, rows: number, cols: number }} Labels */
/** @type {(p: Page) => Promise<Labels>} */
export const readLabels = (p) => /** @type {Promise<Labels>} */ (p.evaluate(([selector, groupId, rowAttr, colAttr]) => {
  const svg = Framework.app.svgRenderer.getElem()
  const size = Framework.app.svgRenderer.constructor.CellSize
  const { rows, cols } = Framework.app.puzzle
  const box = svg.getBoundingClientRect()
  const corner = (x, y) => new window.DOMPoint(x, y).matrixTransform(svg.getScreenCTM())
  const [topLeft, bottomRight] = [corner(0, 0), corner(cols * size, rows * size)]
  const grid = { left: topLeft.x, top: topLeft.y, right: bottomRight.x, bottom: bottomRight.y }
  const sides = { top: [], bottom: [], left: [], right: [] }
  let shown = true
  for (const text of document.querySelectorAll(selector)) {
    const x = Number(text.getAttribute('x'))
    const y = Number(text.getAttribute('y'))
    const side = y < 0 ? 'top' : y > rows * size ? 'bottom' : x < 0 ? 'left' : x > cols * size ? 'right' : 'inside'
    const index = side === 'top' || side === 'bottom' ? Math.floor(x / size) : Math.floor(y / size)
    ;(sides[side] = sides[side] || []).push([index, text.textContent])
    // On screen: inside the board's box, which clips the board, and wholly outside the grid on its own side.
    const r = text.getBoundingClientRect()
    if (!(r.width > 0 && r.left >= box.left && r.right <= box.right && r.top >= box.top - 3 && r.bottom <= box.bottom + 3)) shown = false
    const beyond = { top: r.bottom <= grid.top, bottom: r.top >= grid.bottom, left: r.right <= grid.left, right: r.left >= grid.right }[side]
    if (!beyond) shown = false
  }
  const group = document.getElementById(groupId)
  return {
    ...Object.fromEntries(Object.entries(sides).map(([side, list]) => [side, list.sort((a, b) => a[0] - b[0]).map(([, text]) => text)])),
    shown,
    r1c1: group && [group.getAttribute(rowAttr), group.getAttribute(colAttr)],
    rows,
    cols
  }
}, [GRID_LABELS, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR]))

// SudokuPad's own labels, turned on by its setting: each row and column it labels, by its index in the grid, and its text.
/** @type {(p: Page) => Promise<{ rows: (string | number)[][], cols: (string | number)[][], display: string }>} */
export const sudokupadLabels = (p) => p.evaluate(async (selector) => {
  Framework.setSetting('labelrowscols', true)
  /** @type {Element} */
  const group = await new Promise((resolve) => {
    const look = () => document.querySelector(`${selector} text`) ? resolve(document.querySelector(selector)) : window.requestAnimationFrame(look)
    look()
  })
  const size = Framework.app.svgRenderer.constructor.CellSize
  // Read off the attributes, since a box is empty while the group is hidden: a row label's y and a column label's x fall inside its row or column.
  const at = (cls, axis) => [...group.querySelectorAll(`text.${cls}`)].map((t) => [Math.floor(Number(t.getAttribute(axis)) / size), t.textContent])
  return { rows: at('rowlabel', 'y'), cols: at('collabel', 'x'), display: window.getComputedStyle(group).display }
}, SUDOKUPAD_LABELS)
