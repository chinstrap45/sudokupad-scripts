// What the browser leaves painted when something a script drew goes away (#2347): the window is photographed after each removal, the whole page is painted anew and the window is photographed again.
// The two must match, whatever the script draws. live/README.md § The window pictures has the rule and what it cannot see.
/* global Framework */
import { appendFileSync } from 'node:fs'
import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mouseDrag, placeNote, selectCell, TEXTS, undoOnce } from './board.mjs'
import { plant, roomArea, seededNumbers, TILE_MARK } from './large-puzzle-tools/large-puzzle-tools-fixtures.mjs'
import { closeClean } from './page.mjs'
import { penDrawnCount } from './pen.mjs'
import { openPuzzleStarted, puzzleData } from './puzzles.mjs'
import { AUTO_COLOR_CELLS_MODE_KEY, AUTO_COLOR_CELLS_ON, AUTO_COLOR_LAYER, GRID_LABELS, GRID_LABELS_BUTTON, scriptRecord } from './scripts.mjs'
import { BROWSER } from './run-browser.mjs'
import { addScripts, openWith, SCRIPT_FILES } from './session.mjs'
import { settle, stable } from './settle.mjs'
import { pixelsLeft, useWindow, windowOf } from './window.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('./pixels.mjs').Picture} Picture */
/** @typedef {(below: number) => number} Random */
// `shown` counts what the script itself has on the board. `add` puts one thing more there, and `remove` (an Undo unless given) takes it away again.
/**
 * @typedef {object} Drawing
 * @property {string} file
 * @property {(p: Page) => Promise<number>} shown
 * @property {(p: Page, random: Random) => Promise<unknown>} [aim] what comes before the entry and stays
 * @property {(p: Page, random: Random) => Promise<unknown>} add
 * @property {(p: Page) => Promise<unknown>} [remove]
 * @property {Record<string, string>} [saved] settings the page opens with, by SudokuPad's data key
 * @property {(p: Page) => Promise<unknown>} [start] what empties the board of what the script draws from the start
 * @property {ReturnType<typeof puzzleData>} [puzzle] in place of the recorded one
 */

// The fault of #2347 showed in 2 to 6 of 16 removals. At the lowest rate, 1 in 8, all of 32 removals miss it once in 72 runs, and at 3 in 16 once in 770.
const REMOVALS = 32
const SEED = 2348

/** @type {(selector: string) => (p: Page) => Promise<number>} */
const countOf = (selector) => (p) => p.locator(selector).count()
// Selects one of the cells with nothing in them, before the first picture: a selection is drawn too, and stays through the entry and its Undo.
/** @type {Drawing['aim']} */
const selectEmpty = async (p, random) => {
  const empty = await p.evaluate(() => Framework.app.puzzle.cells.filter((cell) => !cell.given && cell.value === undefined).map(({ row, col }) => [row, col]))
  const [row, col] = empty[random(empty.length)]
  await selectCell(p, row, col)
}
/** @type {(type: string) => Drawing['add']} */
const enterAs = (type) => (p, random) => p.evaluate(([type, arg]) => { Framework.app.act({ type, arg }) }, [type, String(1 + random(9))])
/** @param {Random} random */
const cellMiddle = (random) => [0.5 + random(9), 0.5 + random(9)]
const pressLabelsButton = (/** @type {Page} */ p) => p.locator(GRID_LABELS_BUTTON).click()

// More than one tile each way, or Large Puzzle Tools draws none.
const LARGE = puzzleData({ id: 'window-removals', rows: 16, cols: 16, boxRows: 4, boxCols: 4, metadata: { title: 'window removals' } })

/** @type {Drawing[]} */
const DRAWINGS = [
  {
    file: 'pen-tool-extras.user.js',
    shown: penDrawnCount,
    // A line up to two cells each way, or, where it ends in its own cell, a mark.
    add: (p, random) => {
      const from = cellMiddle(random)
      return mouseDrag(p, [from, from.map((at) => Math.min(8.5, Math.max(0.5, at + random(5) - 2)))])
    }
  },
  { file: 'text-anywhere.user.js', shown: countOf(TEXTS), add: (p, random) => placeNote(p, cellMiddle(random), String(10 + random(90))) },
  { file: 'auto-color-cells.user.js', saved: { [AUTO_COLOR_CELLS_MODE_KEY]: JSON.stringify(AUTO_COLOR_CELLS_ON) }, shown: countOf(`${AUTO_COLOR_LAYER} path`), aim: selectEmpty, add: enterAs('value') },
  { file: 'ui-tweaks.user.js', saved: { UiTweaks_markHalo: '8' }, shown: countOf('#ui-tweaks-halo-layer text'), aim: selectEmpty, add: enterAs('candidates') },
  { file: 'large-puzzle-tools.user.js', puzzle: LARGE, shown: countOf(TILE_MARK), aim: selectEmpty, add: enterAs('candidates') },
  { file: 'adjustable-grid-labels.user.js', start: pressLabelsButton, shown: countOf(GRID_LABELS), add: pressLabelsButton, remove: pressLabelsButton }
]
const DRAW_NOTHING = {
  'auto-rules-resizer.user.js': 'it sizes the rules pane',
  'dark-page.user.js': 'it colors the page around the board',
  'puzzle-history.user.js': 'its button and list stand off the board'
}

/** @param {import('playwright').Browser} browser @param {Drawing} drawing */
async function open (browser, { file, saved = {}, puzzle }) {
  if (!puzzle) return openWith(browser, [file], { seed: plant(saved) })
  const opened = await openWith(browser, [], { seed: plant(saved) })
  const { p } = opened
  await openPuzzleStarted(p, puzzle)
  await addScripts(p, [file])
  return opened
}

it('every SudokuPad script is photographed here, or draws nothing on the board', () => {
  assert.deepEqual([...DRAWINGS.map(({ file }) => file), ...Object.keys(DRAW_NOTHING)].sort(), SCRIPT_FILES)
})

const { skip, browser, screen } = useWindow()

describe('The real window after a removal', { concurrency: false, skip }, () => {
  const done = /** @type {string[]} */ ([])
  // The run's page on GitHub names what was photographed: a check that quietly stopped running shows there.
  after(() => {
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Window pictures in ${BROWSER}\n\n${done.map((line) => `- ${line}\n`).join('')}\n`)
  })

  // The browser's own repaint is all this mark waits for: its fade is over, and boxes made anew start it again.
  it('finds a mark that shows only once the page is painted anew', async () => {
    const opened = await openWith(browser(), [])
    const { p } = opened
    try {
      await p.evaluate(() => {
        const style = document.createElement('style')
        style.textContent = '@keyframes planted-fade { from, 99% { opacity: 1 } to { opacity: 0 } } #planted { position: fixed; left: 200px; top: 300px; width: 40px; height: 3px; background: red; animation: planted-fade 600s forwards }'
        const mark = Object.assign(document.createElement('div'), { id: 'planted' })
        document.head.append(style)
        document.body.append(mark)
        mark.getAnimations()[0].finish()
      })
      const { painted, repaint, picture } = await windowOf(p, screen)
      const around = () => picture({ x: 190, y: 290, width: 60, height: 20 })
      await painted()
      const before = around()
      await painted()
      assert.equal(pixelsLeft(before, around()), 0, 'nothing changes without a repaint')
      await repaint()
      assert.equal(pixelsLeft(before, around()), 120)
    } finally {
      await closeClean(opened)
    }
  })

  for (const drawing of DRAWINGS) {
    const { file, shown, start, aim, add, remove = undoOnce } = drawing
    const { name, ready } = scriptRecord(file)
    it(`${name}: nothing it drew stays on the screen, in ${REMOVALS} removals`, async (t) => {
      const opened = await open(browser(), drawing)
      const { p } = opened
      const left = /** @type {string[]} */ ([])
      try {
        await ready(p)
        const numbers = seededNumbers(SEED, REMOVALS)
        const random = (/** @type {number} */ below) => numbers.pop() % below
        const { painted, repaint, picture } = await windowOf(p, screen)
        const area = await roomArea(p)
        const [x, y] = [Math.ceil(area.left), Math.ceil(area.top)]
        const board = () => picture({ x, y, width: Math.floor(area.right) - x, height: Math.floor(area.bottom) - y })
        const same = (/** @type {Picture} */ a, /** @type {Picture} */ b) => pixelsLeft(a, b) === 0
        // The pointer rests off the board, which would show what it hovers.
        const letGo = async () => { await p.mouse.move(0, 0); await painted() }
        await start?.(p)
        const before = await stable(() => shown(p))
        for (let i = 1; i <= REMOVALS; i++) {
          await aim?.(p, random)
          await letGo()
          const clean = board()
          await add(p, random)
          assert.equal(await settle(async () => (await shown(p)) > before, true), true, `removal ${i}: the script drew something`)
          await letGo()
          assert.equal(await settle(() => same(board(), clean), false), false, `removal ${i}: what was drawn is on the screen`)
          await remove(p)
          assert.equal(await settle(() => shown(p), before), before, `removal ${i}: the page holds it no more`)
          await letGo()
          // Not the verdict: a board that looks as it did before ends the wait, and one that does not gets about a second more.
          await settle(() => same(board(), clean), true)
          const removed = board()
          await repaint()
          await settle(() => same(board(), removed), true)
          const count = pixelsLeft(removed, board())
          if (count > 0) left.push(`removal ${i}: ${count} pixels`)
        }
      } finally {
        await closeClean(opened)
      }
      const found = `${name}: ${REMOVALS} removals, ${left.length} left something on the screen`
      done.push(found)
      t.diagnostic(found)
      // One line, since the watch's issue holds only the start of an error.
      assert.equal(left.length, 0, `${found} until the page was painted anew: ${left.join(', ')}`)
    })
  }
})
