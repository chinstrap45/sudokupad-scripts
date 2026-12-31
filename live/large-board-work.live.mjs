/* global Framework, PuzzleTools, Node, SVGGeometryElement, Document */
// The browser work of a large, nearly finished board with every script on, as counts: one guard over all scripts (#2118, docs/research/large-puzzle-speed.md § A test over all scripts). Never a time.
// Each limit names the fixes it guards; a number is the count on a 24x24 board with a margin, so a limit moves only with a reason.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { layersOf } from './layers.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from './puzzles.mjs'
import { chromiumOnly, installAtIdle, openWith, SCRIPT_FILES, useBrowser } from './session.mjs'
import { readyForPicture, startPuzzle } from './page.mjs'
import { seedAutoColorCellsOn, UI_TWEAKS_HALO_KEY } from './scripts.mjs'
import { stable } from './settle.mjs'

const browser = useBrowser()
const SIDE = 24
// The rules pane answers the pointer on a timer of its own, so each move waits for it: a pause, not a check that nothing happened.
const POINTER_PAUSE_MS = 60
// Room for a browser that splits the page a little differently; the fault of #2110 adds a hundred or more.
const LAYER_ROOM = 4
const spread = (n, make) => Array.from({ length: n }, (_, i) => make(i))
const CELLS = SIDE * SIDE
const PUZZLE = puzzleData({
  id: 'large-board-work',
  rows: SIDE,
  cols: SIDE,
  boxRows: 4,
  boxCols: 6,
  cages: spread(CELLS / 16, (i) => ({ cells: [[(i * 7) % (SIDE - 1), (i * 11) % (SIDE - 1)], [(i * 7) % (SIDE - 1), (i * 11) % (SIDE - 1) + 1]], value: String(10 + i % 20) })),
  overlays: spread(CELLS / 8, (i) => ({ center: [0.5 + (i * 3) % SIDE, 1 + (i * 5) % (SIDE - 1)], width: 0.4, height: 0.4, rounded: true, backgroundColor: '#FFFFFF', borderColor: '#000000', fontSize: 14, text: String(i % 10) })),
  underlays: spread(CELLS / 8, (i) => ({ center: [0.5 + (i * 7) % SIDE, 0.5 + (i * 9) % SIDE], width: 0.8, height: 0.8, backgroundColor: '#CFCFCF' })),
  metadata: { title: 'large board work', rules: 'Normal rules apply. '.repeat(10) }
})
// The browser calls the test counts, each from the start of a step.
const CALLS = ['getComputedStyle', 'cloneNode', 'compareDocumentPosition', 'isPointInFill', 'elementsFromPoint']
const countCalls = () => {
  if (window.location.hostname !== 'sudokupad.app') return
  const calls = /** @type {any} */ (window).__calls = {}
  const count = (owner, name) => {
    const stock = owner[name]
    owner[name] = function (...args) { calls[name] = (calls[name] ?? 0) + 1; return stock.apply(this, args) }
  }
  count(window, 'getComputedStyle')
  count(Node.prototype, 'cloneNode')
  count(Node.prototype, 'compareDocumentPosition')
  count(SVGGeometryElement.prototype, 'isPointInFill')
  count(Document.prototype, 'elementsFromPoint')
}

// Three cells in four hold a digit, the rest two center and two corner marks, saved as a player's progress is; then the page is loaded again with the scripts.
async function openNearlyFinished (scripts, halo = 8) {
  const opened = await openWith(browser(), [], {
    firstRun: true,
    seed: async (p) => {
      await seedAutoColorCellsOn(p)
      await p.addInitScript(([key, size]) => { if (window.location.hostname === 'sudokupad.app') window.localStorage.setItem(key, size) }, [UI_TWEAKS_HALO_KEY, String(halo)])
    }
  })
  const { p } = opened
  await answerTagManager(p)
  const url = `https://sudokupad.app/${await puzzleIdFor(p, PUZZLE)}`
  await p.goto(url, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.evaluate((side) => {
    const { app } = Framework
    const act = (cells, type, arg) => { app.deselect(); app.select(cells); app.act({ type, arg }) }
    const isLeft = (c) => (c.row + 2 * c.col) % 4 === 0
    const answer = (c) => String(1 + (c.row * 6 + Math.floor(c.row / 4) + c.col) % side)
    for (let d = 1; d <= side; d++) act(app.puzzle.cells.filter((c) => !isLeft(c) && answer(c) === String(d)), 'value', String(d))
    for (let d = 1; d <= side; d++) act(app.puzzle.cells.filter((c) => isLeft(c) && answer(c) === String(d)), d % 2 ? 'candidates' : 'pencilmarks', String(d))
    app.deselect()
    app.puzzle.saveProgress(true)
  }, SIDE)
  await p.addInitScript(countCalls)
  await installAtIdle(p, scripts)
  const work = async (act) => {
    await p.evaluate(() => { const { __calls } = /** @type {any} */ (window); for (const name of Object.keys(__calls ?? {})) delete __calls[name] })
    await browser().startTracing(p, { categories: ['devtools.timeline'] })
    await act()
    await p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))))
    const { traceEvents } = JSON.parse((await browser().stopTracing()).toString())
    const restyled = traceEvents.filter(({ name }) => name === 'UpdateLayoutTree').reduce((sum, { args }) => sum + (args.elementCount ?? 0), 0)
    const calls = await p.evaluate(() => Object.assign({}, /** @type {any} */ (window).__calls))
    return { restyled, ...Object.fromEntries(CALLS.map((name) => [name, 0])), ...calls }
  }
  const quiet = () => stable(() => p.evaluate(() => document.querySelectorAll('*').length), 60000)
  const counts = {}
  counts.open = await work(async () => { await p.goto(url, { waitUntil: 'load' }); await startPuzzle(p); await quiet() })
  await readyForPicture(p)
  await quiet()
  counts.digit = await work(() => p.evaluate(() => { const { app } = Framework; app.select(app.grid.getCell(8, 8)); app.act({ type: 'value', arg: '9' }) }))
  counts.controls = await work(async () => { for (let i = 0; i < 20; i++) await p.mouse.move(900 + i * 5, 300 + i * 6) })
  const rules = /** @type {{ x: number, y: number }} */ (await p.locator('.puzzle-rules').first().boundingBox())
  counts.rules = await work(async () => { for (let i = 0; i < 4; i++) for (const at of [[rules.x + 20, rules.y + 20], [2, 2]]) { await p.mouse.move(at[0], at[1]); await p.waitForTimeout(POINTER_PAUSE_MS) } })
  counts.picture = await work(() => p.evaluate(async () => { await PuzzleTools.puzzleToSvg({ width: 100, height: 100 }) }))
  return { ...opened, counts }
}

describe('the browser\'s work on a large, nearly finished board', { concurrency: false }, () => {
  // Skipped here and not on the suite: Node does not close the browser of a suite skipped whole when the repeat run asks for its test by name, so Firefox never ended.
  it('stays about the board\'s size with every script on, the halo on and the welcome bar up', chromiumOnly('the counts are read from a Chromium trace'), async (t) => {
    const none = await openNearlyFinished([])
    await none.context.close()
    const haloOff = await openNearlyFinished(SCRIPT_FILES, 0)
    const layersWithHaloOff = await layersOf(haloOff.context, haloOff.p)
    await haloOff.context.close()
    const { context, p, errors, counts } = await openNearlyFinished(SCRIPT_FILES)
    try {
      const over = []
      const most = (step, name, limit) => { if (counts[step][name] > limit) over.push(`${step}: ${name} ${counts[step][name]}, at most ${limit}`) }
      // The styles worked out again for the opening: #2085 (a rule on `body:has()`) and #2099 (every text copied again).
      most('open', 'restyled', 38 * CELLS)
      // The halo's reading of every text: #2099. Its look over the page at each fit of the board: #2367. A look here reads about 370 styles, more than the limit leaves over.
      most('open', 'getComputedStyle', 7 * CELLS)
      // The halo asks only the shapes at a text's middle whether they hide it: #2093.
      for (const step of Object.keys(counts)) for (const name of ['compareDocumentPosition', 'isPointInFill']) most(step, name, CELLS)
      // A digit restyles about what it does with no script: #2099.
      most('digit', 'restyled', none.counts.digit.restyled + 30)
      // No step copies the halo's texts again: #2099. (#2066's halo part is absorbed by #2099's look over the page, and no limit here names it.)
      for (const step of ['digit', 'controls', 'rules', 'picture']) most(step, 'cloneNode', CELLS / 2)
      // Text Anywhere asks what is under the pointer only when it uses the answer: #2100.
      most('controls', 'elementsFromPoint', 2)
      t.diagnostic(JSON.stringify({ none: none.counts, all: counts }))
      // A call that was never counted reads 0, so the opening must show that the counters were installed (one init script installs all five).
      assert.ok(counts.open.getComputedStyle > 0 && counts.open.cloneNode > 0, 'the DOM calls are counted')
      assert.deepEqual(over, [])
      // Large Puzzle Tools' tile halo holds no drawing layer of its own: #2110. UI Tweaks' own halo in the board is guarded by live/see-through-halo.live.mjs, which this board has too few shapes for.
      const layers = await layersOf(context, p)
      t.diagnostic(`${layers} drawing layers, ${layersWithHaloOff} with the halo off`)
      assert.ok(layers <= layersWithHaloOff + LAYER_ROOM, `${layers} drawing layers with the halo on, ${layersWithHaloOff} with it off`)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
