// `node live/time.mjs`: times six user-visible steps on the recorded SudokuPad and prints `{ "<metric>": <seconds> }` as JSON on stdout (#1156).
// A measurement tool, not a check: `live/**/*.live.mjs` skips it, and `npm test` runs only the pure parts of it (live/time.test.mjs).
// live/README.md § The timing script has the metrics, the baseline and who runs it.
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { clickCell, emptyCell, finishNote, pickTool } from './board.mjs'
import { drawDiagonalLine, fillWithPenLines, noteMover, NOTE_COUNT, plantCrowdedNotes, RESULT_WAIT_MS } from './crowded-board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, startPuzzle } from './page.mjs'
import { penDrawnCount } from './pen.mjs'
import { COLOR_BY_DIGIT_BUTTON, SCRIPTS } from './scripts.mjs'
import { installAtIdle, scriptSource } from './session.mjs'
import * as textAnywhere from './text-anywhere/text-anywhere-fixtures.mjs'

export const METRICS = [
  'startup',
  'pen-line-empty-board',
  'pen-line-full-board',
  'note-move-200-notes',
  'undo-full-board',
  'color-by-digit-digit'
]

const DEFAULT_RUNS = 5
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

// How many runs `TIME_RUNS` asks for; anything but a whole number of 1 or more is refused.
export function runsFrom (env) {
  const text = env.TIME_RUNS ?? String(DEFAULT_RUNS)
  const runs = Number(text)
  if (!/^\d+$/.test(text) || runs < 1) throw new Error(`TIME_RUNS must be a whole number of 1 or more, got ${text}`)
  return runs
}

// Expressions the page evaluates, each written once: the pen marks on the board, and a note's left edge (undefined when the note is not drawn).
const PEN_TOTAL = 'Framework.app.puzzle.cells.reduce((n, c) => n + c.pen.length, 0)'
const noteLeft = (text) => `[...document.querySelectorAll(${JSON.stringify(textAnywhere.TEXTS)})].find((t) => t.textContent === ${JSON.stringify(text)})?.getBoundingClientRect().left`
const cellColored = (row, col) => `(Framework.app.puzzle.cells.find((c) => c.row === ${row} && c.col === ${col}).colours || []).length > 0`

// Runs `act`, then waits for the page expression `done` to hold, read every animation frame; the time is the action's to the result's.
async function timed (p, act, done) {
  const started = performance.now()
  await act()
  await p.waitForFunction(done, null, { polling: 'raf', timeout: RESULT_WAIT_MS })
  return performance.now() - started
}

const penCount = (p) => p.evaluate(PEN_TOTAL)
const waitForPen = (p, test) => p.waitForFunction(`${PEN_TOTAL} ${test}`, null, { polling: 'raf', timeout: RESULT_WAIT_MS })
// A step's own result: the line is in the cells (the count grew), or Undo took it out (the count is back).
const grewPast = (n) => `> ${n}`
const backTo = (n) => `=== ${n}`

// One run on a page of its own: each step's time in ms by metric name.
async function runOnce (browser) {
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

    await pickTool(p, 'pen')
    const bare = await penCount(p)
    times['pen-line-empty-board'] = await timed(p, () => drawDiagonalLine(p), `${PEN_TOTAL} ${grewPast(bare)}`)
    await p.click('#control-undo')
    await waitForPen(p, backTo(bare))

    // Attack 78's board: 200 notes, then a line along every row and every column.
    await plantCrowdedNotes(p)
    await p.evaluate(() => Framework.saveSettings())
    await p.reload({ waitUntil: 'load' })
    await startPuzzle(p)
    await p.locator(COLOR_BY_DIGIT_BUTTON).waitFor({ state: 'visible' })
    await pickTool(p, 'textanywhere')
    if ((await textAnywhere.texts(p)).length !== NOTE_COUNT) throw new Error(`${NOTE_COUNT} notes are not drawn`)
    await pickTool(p, 'pen')
    await fillWithPenLines(p)
    if (await penDrawnCount(p) <= 40) throw new Error('the grid is not full of pen lines')
    const full = await penCount(p)
    times['pen-line-full-board'] = await timed(p, () => drawDiagonalLine(p), `${PEN_TOTAL} ${grewPast(full)}`)
    times['undo-full-board'] = await timed(p, () => p.click('#control-undo'), `${PEN_TOTAL} ${backTo(full)}`)

    // One of the 200 notes, moved by a cell: done once it is drawn somewhere else.
    await pickTool(p, 'textanywhere')
    const move = await noteMover(p, 'n105')
    const left = await p.evaluate(noteLeft('n105'))
    times['note-move-200-notes'] = await timed(p, move, `(() => { const left = ${noteLeft('n105')}; return left !== undefined && left !== ${left} })()`)
    await finishNote(p)

    // A digit in an empty cell, until the cell shows its color (Color by Digit starts on with Cell ticked).
    await p.click('#control-normal')
    const [row, col] = await emptyCell(p)
    await clickCell(p, row, col)
    if (await p.evaluate(cellColored(row, col))) throw new Error('the empty cell is colored before a digit is entered')
    times['color-by-digit-digit'] = await timed(p, () => p.keyboard.press('5'), cellColored(row, col))

    if (errors.length) throw new Error(`the page raised errors: ${errors.join('; ')}`)
    return times
  } finally {
    await context.close()
  }
}

// The median seconds of each metric over `runs` runs; `log` is told each run's times.
async function measure (browser, runs, log) {
  const all = []
  for (let i = 0; i < runs; i++) {
    all.push(await runOnce(browser))
    log(`run ${i + 1} of ${runs}: ${JSON.stringify(Object.fromEntries(Object.entries(all[i]).map(([k, v]) => [k, rounded(v)])))}`)
  }
  return Object.fromEntries(METRICS.map((name) => [name, rounded(median(all.map((times) => times[name])))]))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let runs
  try { runs = runsFrom(process.env) } catch (e) {
    console.error(e.message)
    process.exit(2)
  }
  const browser = await chromium.launch()
  try {
    console.log(JSON.stringify(await measure(browser, runs, (line) => console.error(line)), null, 2))
  } finally {
    await browser.close()
  }
}
