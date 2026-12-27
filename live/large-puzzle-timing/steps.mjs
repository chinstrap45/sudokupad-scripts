// The timed steps: real mouse and key input, each waited for until two frames after the page got it.
/* global Framework */
import { sleep } from './chrome.mjs'

/** @typedef {import('./chrome.mjs').Tab} Tab */
/** @typedef {{ x: number, y: number, size: number }} Point */

const SELECTS = 12
const DRAG_MOVES = 18
const ENTRIES = 10
const NOTCHES = 10
const PANS = 20
const NOTCH = 100
// After a step, so its late work is not counted in the next one.
const REST_MS = 60
const CTRL = 2

// Empty cells with nothing over them, spread over the board; run in the page. What lies over a cell is asked only of the cells tried: asking it of all 5,000 froze the page for 2.4 s.
/** @param {number} count */
export function emptyCells (count) {
  const board = document.querySelector('#board').getBoundingClientRect()
  const covered = (x, y) => document.elementFromPoint(x, y)?.closest('.dialog, .controls, #controls, button, #large-puzzle-tools-minimap') !== null
  const margin = 60
  const points = Framework.app.puzzle.cells.filter((cell) => cell.elem && !cell.given && cell.value === undefined).map((cell) => {
    const { x, y, width, height } = cell.elem.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2, size: width }
  }).filter(({ x, y }) => x > Math.max(margin, board.x) && x < Math.min(window.innerWidth - margin, board.right) && y > margin && y < window.innerHeight - margin)
  const tried = new Set()
  const found = []
  // Steps of the golden ratio: neighbours in the list are far apart on the board.
  for (let i = 0; i < 2 * points.length && found.length < count; i++) {
    const point = points[Math.floor((i * 0.618034 % 1) * points.length)]
    if (tried.has(point)) continue
    tried.add(point)
    if (!covered(point.x, point.y)) found.push(point)
  }
  return found
}

/** @param {Tab} tab @param {string} type the event the page gets @param {() => Promise<unknown>} act */
async function waitOf (tab, type, act) {
  await tab.run((name) => { window.__wait = window.__next(name); window.__wait.catch(() => {}) }, type)
  await act()
  const wait = await tab.run(() => window.__wait)
  await sleep(REST_MS)
  return Math.round(wait * 10) / 10
}

/** @param {Tab} tab @param {string} type @param {number} count @param {(i: number) => Promise<unknown>} act */
async function waitsOf (tab, type, count, act) {
  const waits = []
  for (let i = 0; i < count; i++) waits.push(await waitOf(tab, type, () => act(i)))
  return waits
}

/** @param {Tab} tab @param {'normal' | 'centre'} tool */
const changeTool = (tab, tool) => tab.run((name) => { Framework.app.changeTool(name) }, tool)

/** @param {Tab} tab @param {Point} from @param {{ w: number, h: number }} view */
async function dragWaits (tab, from, { w, h }) {
  const across = from.x > w * 0.6 ? -from.size : from.size
  const down = from.y > h * 0.6 ? -from.size : from.size
  await tab.mouse('mouseMoved', from.x, from.y)
  await tab.press(from.x, from.y)
  try {
    return await waitsOf(tab, 'mousemove', DRAG_MOVES, (i) =>
      tab.mouse('mouseMoved', from.x + (i % 6 + 1) * across, from.y + Math.floor(i / 6) * down, { button: 'left', buttons: 1 }))
  } finally { await tab.release(from.x, from.y) }
}

// What each cell holds, so a step can show that it changed the board: a key SudokuPad ignored would read as a fast one.
/** @param {Tab} tab @returns {Promise<string[]>} */
const contents = (tab) => tab.run(() => Framework.app.puzzle.cells.map(({ value, candidates, pencilmarks }) => [value, candidates, pencilmarks].join('|')))

/** @param {Tab} tab @param {string} step @param {number} cells how many must change, at least @param {() => Promise<number[]>} time */
async function changing (tab, step, cells, time) {
  const before = await contents(tab)
  const waits = await time()
  const after = await contents(tab)
  const changed = after.filter((held, i) => held !== before[i]).length
  if (changed < cells) throw new Error(`${step}: ${changed} cells changed, not ${cells}, so its times say nothing`)
  return waits
}

/** @param {Tab} tab @param {Point[]} points @param {string} digit */
async function entryWaits (tab, points, digit) {
  const waits = []
  for (const { x, y } of points) {
    await tab.click(x, y)
    await sleep(150)
    waits.push(await waitOf(tab, 'keydown', () => tab.key(digit, `Digit${digit}`, digit.charCodeAt(0))))
  }
  return waits
}

/** @typedef {(name: string, time: () => Promise<number[]>) => Promise<void>} Step times one step and keeps its waits */

/** @param {Tab} tab @param {'whole' | 'zoomed'} view @param {{ w: number, h: number }} size @param {Step} step */
async function timeEdits (tab, view, size, step) {
  const points = await tab.run(emptyCells, 2 * ENTRIES)
  if (points.length < 2 * ENTRIES) throw new Error(`only ${points.length} empty cells in sight, ${view}`)
  await changeTool(tab, 'normal')
  await step(`${view} select`, () => waitsOf(tab, 'mousedown', SELECTS, (i) => tab.click(points[i].x, points[i].y)))
  await step(`${view} drag`, () => dragWaits(tab, points[3], size))
  await changeTool(tab, 'centre')
  await step(`${view} mark`, () => changing(tab, `${view} mark`, ENTRIES, () => entryWaits(tab, points.slice(0, ENTRIES), '8')))
  await changeTool(tab, 'normal')
  await step(`${view} digit`, () => changing(tab, `${view} digit`, ENTRIES, () => entryWaits(tab, points.slice(ENTRIES), '7')))
  // An undo may take back a selection, so not each one changes a cell.
  await step(`${view} undo`, () => changing(tab, `${view} undo`, 1, () => waitsOf(tab, 'keydown', ENTRIES, () => tab.key('z', 'KeyZ', 90, CTRL))))
}

// On an open puzzle: every step with the whole board in the window, then zoomed in. `waits` is filled in step by step, so a failure keeps the steps before it.
/** @param {Tab} tab @param {Record<string, number[]>} waits @param {(name: string) => void} onStep told each step as it starts */
export async function timeSteps (tab, waits, onStep) {
  /** @type {Step} */
  const step = async (name, time) => {
    onStep(name)
    waits[name] = await time()
  }
  const size = await tab.run(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const x = Math.round(size.w * 0.4)
  const y = Math.round(size.h * 0.5)
  const zoom = (/** @type {number} */ deltaY) => waitsOf(tab, 'wheel', NOTCHES, () => tab.mouse('mouseWheel', x, y, { deltaX: 0, deltaY }))
  await timeEdits(tab, 'whole', size, step)
  await tab.mouse('mouseMoved', x, y)
  await step('zoom in', () => zoom(-NOTCH))
  await tab.press(x, y, 'right')
  try {
    await step('pan', () => waitsOf(tab, 'mousemove', PANS, (i) => tab.mouse('mouseMoved', x + (i % 2 ? 1 : -1) * (i + 1) * 12, y + (i + 1) * 8, { button: 'right', buttons: 2 })))
  } finally { await tab.release(x, y, 'right') }
  await timeEdits(tab, 'zoomed', size, step)
  await tab.mouse('mouseMoved', x, y)
  await step('zoom out', () => zoom(NOTCH))
}
