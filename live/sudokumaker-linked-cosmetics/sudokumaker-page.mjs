// Opens SudokuMaker from its recording (live/sudokumaker-cache.mjs, docs/agents/sudokumaker.md) with a made-up puzzle. Not a check.
// The puzzle is in the page's `?puzzle=` address, which the recording rewrites to the app's one page: no puzzle reaches SudokuMaker's server or its recording.
import { closeRouted, ensureSudokuMakerRecording, routeSudokuMaker, SUDOKUMAKER_ORIGIN } from '../sudokumaker-cache.mjs'

export const VIEWPORT = { width: 1400, height: 900 }
export const LOAD_MS = 60000
export const PUZZLE_NAME = 'Made-up cosmetics probe'
export const CUSTOM_NAME = 'Made-up rule'

// The app's document format 1.6.0; element types are numbers (`Api.PuzzleElementType`): 0 standard rules, 1 regions, 1000 custom constraint, 2000 cosmetic lines.
/** @type {() => { formatVersion: string, puzzle: { name: string, width: number, constraints: object[], [field: string]: unknown } }} */
export const madeUpPuzzle = () => ({
  formatVersion: '1.6.0',
  puzzle: {
    name: PUZZLE_NAME,
    author: '',
    comment: '',
    type: 'custom',
    width: 4,
    height: 4,
    minDigit: 1,
    maxDigit: 4,
    cells: Array.from({ length: 16 }, () => ({})),
    constraints: [
      { type: 1, regions: [0, 0, 1, 1, 0, 0, 1, 1, 2, 2, 3, 3, 2, 2, 3, 3] },
      { type: 0 },
      { type: 2000, lines: [[{ x: 0, y: 0 }, { x: 2, y: 2 }]], style: { stroke: '#ff0000', strokeWidth: 0.05 } },
      { name: CUSTOM_NAME, type: 1000, definition: { name: CUSTOM_NAME, input: [], backend: { type: 'code', code: '// made up' } }, input: {}, style: {} }
    ]
  }
})

// The app's own link form: `D` and the document's JSON, deflated raw and written base64url.
/** @param {object} doc */
export async function linkFor (doc) {
  const deflated = await new Response(new Blob([JSON.stringify(doc)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
  return `${SUDOKUMAKER_ORIGIN}/?puzzle=D${Buffer.from(deflated).toString('base64url')}`
}

/**
 * A fresh context and page on the recorded app with `doc` open, once the app's `Api` holds the puzzle. A fresh context each time: the app's service
 * worker takes over a reused context's second page. Close it with `closeSudokuMaker`.
 * `address` opens an address the app gave an earlier page, for the puzzle it saved there.
 * @param {import('playwright').Browser} browser @param {{ puzzle: { name: string } }} [doc] @param {string} [address]
 */
export async function openSudokuMaker (browser, doc = /** @type {any} */ (madeUpPuzzle()), address = undefined) {
  const url = address ?? await linkFor(doc)
  const file = await ensureSudokuMakerRecording({ url: await linkFor(madeUpPuzzle()), name: PUZZLE_NAME })
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' })
  await routeSudokuMaker(context, file)
  const page = await context.newPage()
  await page.goto(url, { waitUntil: 'load', timeout: LOAD_MS })
  await page.waitForFunction((name) => /** @type {any} */ (globalThis).Api?.getPuzzle?.().name === name, doc.puzzle.name, { timeout: LOAD_MS })
  return { context, page }
}

export const closeSudokuMaker = closeRouted

// The elements the app holds, as `{ type, config }`: what `Api.getPuzzle().allConstraints` lists.
/** @param {import('playwright').Page} page */
export const readElements = (page) => page.evaluate(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints.map((/** @type {any} */ c) => JSON.parse(JSON.stringify(c.config))))

// The made-up puzzle's elements, by their place in the app's list.
export const LINES = 2
export const CUSTOM = 3

// `linked` gives the custom constraints, the lines element and its duplicate one key, as a saved puzzle holds them.
/** @param {{ lines?: object[], second?: boolean, duplicate?: object[], linked?: boolean, groups?: object[] }} [options] */
export function puzzleWith ({ lines = [], second = false, duplicate = undefined, linked = false, groups = [] } = {}) {
  const doc = madeUpPuzzle()
  const [, , drawn, custom] = /** @type {any[]} */ (doc.puzzle.constraints)
  Object.assign(drawn, { lines })
  Object.assign(custom, { definition: { ...custom.definition, input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }] }, input: { groups } })
  if (second) doc.puzzle.constraints.push({ ...structuredClone(custom), name: 'Second rule' })
  if (duplicate) doc.puzzle.constraints.splice(LINES + 1, 0, { ...structuredClone(drawn), lines: duplicate })
  if (linked) for (const element of /** @type {any[]} */ (doc.puzzle.constraints).filter((c) => [1000, 2000].includes(c.type))) Object.assign(element, { style: { ...element.style, linkedCosmetics: 'kept-key' } })
  return doc
}
