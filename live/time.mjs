// `node live/time.mjs`: times five user-visible steps on a live SudokuPad page and prints `{ "<metric>": <seconds> }` as JSON on stdout (#1156).
// The shipped-runtime lens of the performance audit runs it against `perf-baseline.json`. Each step is timed from the user's action to its result showing,
// the median of RUNS runs (`TIME_RUNS=<k>` sets it), each run on a page of its own with the six document-idle scripts injected as Tampermonkey does.
// A measurement tool, not a check: no live check imports it, `live/**/*.live.mjs` skips it, and `npm test` never runs it. The nightly watch runs it
// (`.github/workflows/watch.yml`), never the PR seam. live/README.md § The timing script has the metrics and the baseline.
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { TEXTS, cellCentre, clickCell, emptyCell, finishNote, mouseDrag, pickTool } from './board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, startPuzzle } from './page.mjs'
import { penDrawnCount } from './pen.mjs'
import { scriptSource, installAtIdle } from './session.mjs'
import { COLOR_BY_DIGIT_BUTTON, SCRIPTS } from './scripts.mjs'
import * as textAnywhere from './text-anywhere/text-anywhere-fixtures.mjs'

export const METRICS = [
  'startup',
  'pen-line-empty-board',
  'pen-line-full-board',
  'note-move-200-notes',
  'undo-full-board',
  'color-by-digit-digit'
]

export const RUNS = 5
const NOTE_COUNT = 200
// How long a step gets to show its result: far past any real time, so a hung page ends the run.
const RESULT_MS = 30000
const IDLE = /^\/\/ @run-at\s+document-idle$/m

// The scripts a manager injects at document-idle: every SudokuPad script but Dark Page, which runs at document-start.
export const idleScripts = () => SCRIPTS.filter((script) => IDLE.test(scriptSource(script.file)))

export const rounded = (ms) => Math.round(ms) / 1000

export function median (list) {
  if (list.length === 0) throw new Error('no runs to take a median of')
  const sorted = list.slice().sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

// Runs `act`, then waits for `done` (a function the page runs, with `arg`) to hold, polled every animation frame; the time is the action's to the result's.
async function timed (p, act, done, arg) {
  const started = performance.now()
  await act()
  await p.waitForFunction(done, arg, { polling: 'raf', timeout: RESULT_MS })
  return performance.now() - started
}

const penCount = (p) => p.evaluate(() => Framework.app.puzzle.cells.reduce((n, c) => n + c.pen.length, 0))
const PEN_COUNT_IS = ([want, more]) => Framework.app.puzzle.cells.reduce((n, c) => n + c.pen.length, 0) === want || (more && Framework.app.puzzle.cells.reduce((n, c) => n + c.pen.length, 0) > want)
// A note's left edge on the page, by its text; the page runs it, so it names its own selector.
const NOTE_LEFT = ([selector, text]) => [...document.querySelectorAll(selector)].find((t) => t.textContent === text)?.getBoundingClientRect().left
const COLORED = ([r, c]) => (Framework.app.puzzle.cells.find((cell) => cell.row === r && cell.col === c).colours || []).length > 0

// One run on a new page: every step's time in ms by metric name.
export async function runOnce (browser) {
  const scripts = idleScripts()
  const context = await browser.newContext(PICTURE_CONTEXT)
  try {
    const { p, errors } = await newPage(context)
    await installAtIdle(p, scripts.map((script) => script.file))
    await gotoPuzzle(p)
    const times = {}
    let started
    await startPuzzle(p, { beforeStart: () => { started = performance.now() } })
    for (const script of scripts) await script.ready(p)
    times.startup = performance.now() - started
    // Where a player starts: Text Anywhere's tool picked once (its button's click is dead for a moment), then the digit tool.
    await pickTool(p, 'textanywhere')
    await p.click('#control-normal')

    // A pen line along a diagonal no row or column line covers.
    const diagonal = () => mouseDrag(p, [[2.5, 2.5], [3.5, 3.5]])
    await pickTool(p, 'pen')
    const bare = await penCount(p)
    times['pen-line-empty-board'] = await timed(p, diagonal, PEN_COUNT_IS, [bare, true])
    await p.click('#control-undo')
    await p.waitForFunction(PEN_COUNT_IS, [bare, false], { polling: 'raf', timeout: RESULT_MS })

    // Attack 78's board: 200 notes, then a line along every row and every column.
    await textAnywhere.plantNotes(p, Array.from({ length: NOTE_COUNT }, (_, i) => ({ kind: 'text', color: 1 + (i % 9), size: 14, opacity: 100, text: `n${i}`, at: [10 + (i % 20) * 27, 10 + Math.floor(i / 20) * 54] })))
    await p.evaluate(() => Framework.saveSettings())
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    await p.locator(COLOR_BY_DIGIT_BUTTON).waitFor({ state: 'visible' })
    await pickTool(p, 'textanywhere')
    if ((await textAnywhere.texts(p)).length !== NOTE_COUNT) throw new Error(`${NOTE_COUNT} notes are not drawn`)
    await pickTool(p, 'pen')
    for (let i = 0; i < 9; i++) {
      await mouseDrag(p, [[i + 0.5, 0.5], [i + 0.5, 8.5]])
      await mouseDrag(p, [[0.5, i + 0.5], [8.5, i + 0.5]])
    }
    const full = await penCount(p)
    if (await penDrawnCount(p) <= 40) throw new Error('the grid is not full of pen lines')
    times['pen-line-full-board'] = await timed(p, diagonal, PEN_COUNT_IS, [full, true])
    times['undo-full-board'] = await timed(p, () => p.click('#control-undo'), PEN_COUNT_IS, [full, false])

    // One of the 200 notes, moved by a cell.
    await pickTool(p, 'textanywhere')
    const [, , size] = await cellCentre(p, 0, 0)
    const [x, y] = await textAnywhere.noteStart(p, 'n105')
    const left = await p.evaluate(NOTE_LEFT, [TEXTS, 'n105'])
    times['note-move-200-notes'] = await timed(p, async () => {
      await p.mouse.move(x + 6, y)
      await p.mouse.down()
      await p.mouse.move(x + 6 + size, y + size / 2, { steps: 8 })
      await p.mouse.up()
    }, ([selector, text, was]) => [...document.querySelectorAll(selector)].find((t) => t.textContent === text)?.getBoundingClientRect().left !== was, [TEXTS, 'n105', left])
    await finishNote(p)

    // A digit in an empty cell, until the cell shows its color (Color by Digit starts on with Cell ticked).
    await p.click('#control-normal')
    const [row, col] = await emptyCell(p)
    await clickCell(p, row, col)
    if (await p.evaluate(COLORED, [row, col])) throw new Error('the empty cell is colored before a digit is entered')
    times['color-by-digit-digit'] = await timed(p, () => p.keyboard.press('5'), COLORED, [row, col])

    if (errors.length) throw new Error(`the page raised errors: ${errors.join('; ')}`)
    return times
  } finally {
    await context.close()
  }
}

// The median seconds of each metric over `runs` runs.
export async function measure (browser, runs = RUNS, log = () => {}) {
  const all = []
  for (let i = 0; i < runs; i++) {
    all.push(await runOnce(browser))
    log(`run ${i + 1} of ${runs}: ${JSON.stringify(Object.fromEntries(Object.entries(all[i]).map(([k, v]) => [k, rounded(v)])))}`)
  }
  return Object.fromEntries(METRICS.map((name) => [name, rounded(median(all.map((times) => times[name])))]))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runs = Number(process.env.TIME_RUNS ?? RUNS)
  if (!Number.isInteger(runs) || runs < 1) {
    console.error(`TIME_RUNS must be a whole number of 1 or more, got ${process.env.TIME_RUNS}`)
    process.exit(2)
  }
  const browser = await chromium.launch()
  try {
    console.log(JSON.stringify(await measure(browser, runs, (line) => console.error(line)), null, 2))
  } finally {
    await browser.close()
  }
}
