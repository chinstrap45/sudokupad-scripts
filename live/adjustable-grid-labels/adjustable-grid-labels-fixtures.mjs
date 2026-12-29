// Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework */
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { collectWarnings, toTenth } from '../page.mjs'
import { puzzleData } from '../puzzles.mjs'
import { openWith } from '../session.mjs'
import { settle } from '../settle.mjs'
import { GRID_LABELS, GRID_LABELS_BUTTON, GRID_LABELS_DIALOG, GRID_LABELS_MENU, SUDOKUPAD_LABELS } from '../scripts.mjs'

export { DARK_PAGE_COLOR_VAR } from '../../lib/page-style-watch.js'
export const { GROUP_ID, NUMBERS_ID, FRAME_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, PICK_PREFIX, PICK_INDEX_KEY, RANGE_PREFIX, RANGE_INDEX_KEY, SETTING_KEYS, LOOK_KEY } = createRequire(import.meta.url)('../../src/adjustable-grid-labels/adjustable-grid-labels.js')
export { GRID_LABELS as LABELS, GRID_LABELS_BUTTON as BUTTON, GRID_LABELS_DIALOG as DIALOG, GRID_LABELS_MENU as MENU, SUDOKUPAD_LABELS }

/** @typedef {import('playwright').Page} Page */

export const PICK_LINE = '#adjustable-grid-labels-pick-line'

/** @type {(p: Page) => Promise<void>} */
export const openMenu = async (p) => {
  await p.locator(`${GRID_LABELS_BUTTON} [data-role="menu"]`).click()
  await p.locator(GRID_LABELS_MENU).waitFor({ state: 'visible' })
}

export const FILE = 'adjustable-grid-labels.user.js'

// A browser that held an Adjustable Grid Labels key before the quiet look keeps the old one: all four sides at 100%, bold, on Penpa's bands. A reload keeps what the test saved since.
/** @type {(p: Page) => Promise<unknown>} */
export const plantEarlierInstall = (p) => p.addInitScript((mark) => {
  if (window.localStorage.getItem('svencodes_' + mark) !== null) return
  window.localStorage.setItem('svencodes_AdjustableGridLabels_show', JSON.stringify({ v: 0, data: true }))
}, LOOK_KEY)

// Settings as a browser holds them, by the name after `AdjustableGridLabels_`, put back at every load.
/** @type {(p: Page, saved: Record<string, unknown>) => Promise<unknown>} */
export const plantSaved = (p, saved) => p.addInitScript((settings) => {
  for (const [name, data] of Object.entries(settings)) window.localStorage.setItem('svencodes_AdjustableGridLabels_' + name, JSON.stringify({ v: 0, data }))
}, saved)

/** @param {import('playwright').Browser} browser @param {{ seed?: (p: Page) => Promise<unknown>, contextOptions?: import('playwright').BrowserContextOptions }} [options] */
export async function open (browser, options = {}) {
  const opened = await openWith(browser, [FILE], options)
  await opened.p.locator(GRID_LABELS).first().waitFor({ state: 'attached' })
  await opened.p.locator(GRID_LABELS_BUTTON).waitFor({ state: 'visible' })
  return opened
}

/** @param {{ context?: import('playwright').BrowserContext, errors: string[] }} opened */
export async function closeClean ({ context, errors }) {
  try {
    assert.deepEqual(errors, [], 'no page error or skip line')
  } finally {
    await context?.close()
  }
}

// The console line each feature leaves when its own code throws.
export const PICK_SKIP = /^adjustable-grid-labels: pick skipped because SudokuPad changed:/
export const HIGHLIGHT_SKIP = /^adjustable-grid-labels: selection highlight skipped because SudokuPad changed:/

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

/** @type {(p: Page) => Promise<string[]>} */
export const savedKeys = (p) => p.evaluate((keys) => keys.filter((key) => Framework.getData(key) !== null), Object.values(SETTING_KEYS))

/** @type {(p: Page) => Promise<string>} */
export const fontSize = async (p) => toTenth(await p.locator(GRID_LABELS).first().evaluate((text) => window.getComputedStyle(text).fontSize))

const ringRegions = () => [1, 4, 7].flatMap((r0) => [1, 4, 7].map((c0) => [0, 1, 2].flatMap((dr) => [0, 1, 2].map((dc) => [r0 + dr, c0 + dc]))))
export const RING = puzzleData({ id: 'labels-ring', rows: 11, cols: 11, regions: ringRegions(), givens: [[1, 1, 5], [9, 9, 3]], metadata: { title: 'labels ring' } })
// A cage in the ring's top row: SudokuPad's own rule then puts label 1 on row 0, the columns staying on the sudoku's.
export const RING_CAGE = { ...RING, id: 'labels-ring-cage', metadata: { title: 'labels ring cage' }, cages: [{ cells: [[0, 3], [0, 4]], value: '7' }] }
export const PLAIN = puzzleData({ id: 'labels-plain', givens: [[0, 0, 1]], metadata: { title: 'labels plain' } })

/** @type {(from: number, to: number) => string[]} */
const NUMBERS = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i))
export { NUMBERS }

/** @type {(grid: { rows: number, cols: number, r1c1: number[] }) => { top: string[], bottom: string[], left: string[], right: string[], r1c1: string[] }} */
export const expectedLabels = ({ rows, cols, r1c1: [row, col] }) => {
  const across = NUMBERS(1 - col, cols - col)
  const down = NUMBERS(1 - row, rows - row)
  return { top: across, bottom: across, left: down, right: down, r1c1: [String(row), String(col)] }
}

/** @type {(labels: Labels) => Pick<Labels, 'top' | 'bottom' | 'left' | 'right' | 'r1c1'>} */
export const sidesOf = ({ top, bottom, left, right, r1c1 }) => ({ top, bottom, left, right, r1c1 })

// A side is read off where a label sits against the grid, not off anything the script names it.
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

/** @type {(p: Page) => Promise<{ rows: (string | number)[][], cols: (string | number)[][], display: string }>} */
export const sudokupadLabels = (p) => p.evaluate(async (selector) => {
  Framework.setSetting('labelrowscols', true)
  /** @type {Element} */
  const group = await new Promise((resolve) => {
    const look = () => document.querySelector(`${selector} text`) ? resolve(document.querySelector(selector)) : window.requestAnimationFrame(look)
    look()
  })
  const size = Framework.app.svgRenderer.constructor.CellSize
  // Read off the attributes: a box is empty while the group is hidden.
  const at = (cls, axis) => [...group.querySelectorAll(`text.${cls}`)].map((t) => [Math.floor(Number(t.getAttribute(axis)) / size), t.textContent])
  return { rows: at('rowlabel', 'y'), cols: at('collabel', 'x'), display: window.getComputedStyle(group).display }
}, SUDOKUPAD_LABELS)
