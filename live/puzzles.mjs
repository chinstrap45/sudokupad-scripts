// Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework, loadFPuzzle, PuzzleLoader */
import { LOAD_MS } from './cache.mjs'
import { startPuzzle, START } from './page.mjs'
import { texts } from './board.mjs'
import { installAtIdle, SCRIPT_FILES, scriptSource } from './session.mjs'
import { animationsDone } from './settings.mjs'
import { seedColorByDigitOn, SCRIPTS } from './scripts.mjs'

/** @typedef {import('playwright').Page} Page */

const SUDOKUPAD = 'https://sudokupad.app/'

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

// Registers every script to run at DOMContentLoaded on every load of `p`, as Tampermonkey runs them at document-idle.
// Tag Manager's script is answered with an empty one: the harness aborts it, and SudokuPad loads it again on a second
// puzzle in a tab (it has saved progress by then) and leaves the abort an uncaught `Event` rejection that no script caused.
// The two pictures of the solved dialog are answered with an empty one too: the recording never loaded the dialog, and a request it lacks fails the run.
// Answers SudokuPad's Tag Manager request with an empty script. SudokuPad loads it again on a second puzzle in a tab, and the harness's abort of it
// leaves an uncaught `Event` rejection no script caused.
/** @param {Page} p */
export const answerTagManager = (p) => p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))

// `patch(file, code)` returns the text to inject for a script; the files on disk are never touched. `first` names a script to run ahead of the rest,
// as a userscript manager runs the one installed first.
/**
 * @param {Page} p
 * @param {(file: string, code: string) => string} [patch]
 * @param {{ first?: string }} [options]
 */
export async function installAll (p, patch = (file, code) => code, { first } = {}) {
  await answerTagManager(p)
  await p.route(/\/images\/(?:sven)?toby-icon\.png/, (route) => route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }))
  const files = first ? [first, ...SCRIPT_FILES.filter((file) => file !== first)] : SCRIPT_FILES
  await seedColorByDigitOn(p)
  await installAtIdle(p, files.map((file) => ({ code: patch(file, scriptSource(file)) })))
}

/** @param {Page} p */
export async function startWithTools (p) {
  await startPuzzle(p)
  await enableTools(p)
}

// Turns on the pen and replay tools, which a page load leaves off, and waits for every script's control.
/** @param {Page} p */
async function enableTools (p) {
  await p.evaluate(() => { Framework.setSetting('toolpen', true); Framework.setSetting('toolreplay', true) })
  await p.locator('#control-pen').waitFor({ state: 'visible' })
  await p.locator('#control-replay').waitFor({ state: 'visible' })
  for (const script of SCRIPTS.filter((s) => s.button)) await p.locator(script.button).waitFor({ state: 'visible' })
}

// A generated 9x9 with one solution and 30 givens (the grid of `live/puzzle-url.txt`); no one's puzzle.
export const CLASSIC_SOLUTION = '531894726624173958978526341459362187287419635163785294745931862896257413312648579'
export const CLASSIC_GRID = '530090000600173000078000040400060007200409005100080004040000860000257003000040079'
export const CLASSIC_GIVENS = [...CLASSIC_GRID].flatMap((d, i) => d === '0' ? [] : [[Math.floor(i / 9), i % 9, Number(d)]])

// A puzzle's data; `givens` are `[row, col, value]` and `extra` (overlays, foglight) is merged in.
// An inline `scl` puzzle has no id of its own and SudokuPad then saves its progress under `progress_undefined`, shared by every such
// puzzle, so each built puzzle carries its own `id`.
/**
 * @param {{ id?: string, rows?: number, cols?: number, boxRows?: number, boxCols?: number, givens?: number[][], metadata?: Record<string, unknown>, [extra: string]: unknown }} [options]
 * @returns {{ id: string, size: number, metadata: Record<string, unknown>, cells: { value?: number }[][], regions: number[][][], [extra: string]: unknown }}
 */
export function puzzleData ({ id = 'live-attack', rows = 9, cols = 9, boxRows = 3, boxCols = 3, givens = [], metadata = { title: 'live attack' }, ...extra } = {}) {
  const cells = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({})))
  for (const [r, c, value] of givens) cells[r][c] = { value }
  const regions = []
  for (let r0 = 0; r0 < rows; r0 += boxRows) {
    for (let c0 = 0; c0 < cols; c0 += boxCols) {
      const region = []
      for (let r = r0; r < Math.min(rows, r0 + boxRows); r++) for (let c = c0; c < Math.min(cols, c0 + boxCols); c++) region.push([r, c])
      regions.push(region)
    }
  }
  return { id, size: Math.max(rows, cols), metadata, cells, regions, ...extra }
}

// The id SudokuPad opens `data` under: `scl` and the page's own compression, read from the loaded page.
/** @param {Page} p @param {unknown} data @returns {Promise<string>} */
export async function puzzleIdFor (p, data) {
  return p.evaluate((json) => 'scl' + loadFPuzzle.compressPuzzle(json), JSON.stringify(data))
}

/** @param {Page} p @param {string} id */
export async function openPuzzleId (p, id) {
  await p.goto(SUDOKUPAD + id, { waitUntil: 'load', timeout: LOAD_MS })
  await startWithTools(p)
}

// Loads a puzzle in the tab again through the page's own loader, in place and with no reload, as the puzzle with `id` (none: under its own), and waits for the page's puzzleId to be that id.
// `source` is the page's first path, which a load in place changes, so a second call on one page passes it; the default is the current one.
// Tag Manager is answered first (`answerTagManager`), since SudokuPad loads it again on a second puzzle in a tab once it has saved progress.
/** @param {Page} p @param {string} [id] @param {{ source?: string }} [options] */
export async function loadInPlace (p, id, { source = new URL(p.url()).pathname.slice(1) } = {}) {
  await answerTagManager(p)
  const loaded = await p.evaluate(async ([key, as]) => {
    const { parsePuzzleData, fetchPuzzle } = PuzzleLoader
    const data = await parsePuzzleData(await fetchPuzzle(key))
    if (as !== undefined) {
      data.id = as
      Framework.app.puzzle.puzzleId = as
    }
    await Framework.app.loadCTCPuzzle(data)
    return data.id
  }, [source, id])
  await p.waitForFunction((as) => Framework.app.puzzle.puzzleId === as, loaded)
}

/** @param {Page} p */
export const boardOf = async (p) => ({
  ...await p.evaluate(() => {
    const cells = Framework.app.puzzle.cells
    const at = (c) => `${c.row},${c.col}`
    return {
      id: window.location.pathname,
      entered: cells.filter((c) => !c.given && c.propGet('normal')).map((c) => `${at(c)}:${c.propGet('normal')}`),
      corner: cells.filter((c) => c.propGet('corner').length).map((c) => `${at(c)}:${c.propGet('corner').join('')}`),
      centre: cells.filter((c) => c.propGet('centre').length).map((c) => `${at(c)}:${c.propGet('centre').join('')}`),
      colours: cells.filter((c) => (c.colours || []).length).map((c) => `${at(c)}:${c.colours.join('')}`),
      pen: cells.flatMap((c) => c.pen.map((v) => `${at(c)}:${v}`)).sort()
    }
  }),
  notes: await texts(p)
})

// Where the attacks put a note, in cells from the grid's top left, and a drag that starts on the overlay beside the dialog over the board.
export const NOTE_POINT = [8.2, 2.25]
export const OVERLAY_DRAG = [[4.5, 0.6], [4.5, 1.5]]

/** @type {(p: Page, text: string | RegExp) => import('playwright').Locator} */
export const dialogWith = (p, text) => p.locator('.dialog', { hasText: text })

// SudokuPad's pause dialog: opened by the timer button, closed by its Stay Paused or Resume button.
export const PAUSED = 'Game paused'
/** @param {Page} p */
export async function pauseGame (p) {
  await p.click('.timer-control')
  await dialogWith(p, PAUSED).waitFor({ state: 'visible' })
  await dialogAtRest(p)
}
/** @param {Page} p @param {string | RegExp} button */
export async function closePauseDialog (p, button) {
  await dialogWith(p, PAUSED).locator('button', { hasText: button }).click()
  await p.locator('.dialog').waitFor({ state: 'detached' })
}

/** @param {Page} p */
export async function resumeAfterHistory (p) {
  const state = await p.waitForFunction(([source, flags]) => {
    if (typeof Framework === 'undefined' || !Framework.app?.puzzle?.cells?.length) return false
    const start = [...document.querySelectorAll('button')].find((b) => new RegExp(source, flags).test(b.textContent) && b.offsetParent)
    return start ? 'start' : (/** @type {HTMLElement | null} */ (document.querySelector('#control-undo'))?.offsetParent ? 'ready' : false)
  }, [START.source, START.flags], { timeout: LOAD_MS })
  if (await state.jsonValue() === 'start') await startPuzzle(p)
  await enableTools(p)
}

// Waits for the open dialog to stop sliding in: a point read or a click before it ends lands off.
/** @type {(p: Page) => Promise<void>} */
export const dialogAtRest = async (p) => {
  await p.locator('.dialog').waitFor({ state: 'visible' })
  await animationsDone(p.locator('.dialog'))
}
