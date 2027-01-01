// A puzzle made with Linked Cosmetics hands SudokuPad what the same puzzle set by hand does (#2378, docs/agents/sudokumaker.md § The hand-over).
// Both ways out of SudokuMaker, Playtest and the SudokuPad export, end in one POST the page makes; `catchHandOver` answers it (and the popup's page) on the
// context, so no request reaches SudokuPad, and the test reads the puzzle out of the POST.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { publishedSource, useBrowser } from '../session.mjs'
import { catchHandOver } from './hand-over.mjs'
import { closeSudokuMaker, madeUpPuzzle, openSudokuMaker } from './sudokumaker-page.mjs'

const SCRIPT = publishedSource('sudokumaker-linked-cosmetics.user.js')
const browser = useBrowser()
// The made-up puzzle's custom constraint, by its place in the app's list.
const CUSTOM = 3
const ROW = '.linked-cosmetics-row'
const P = (/** @type {number} */ col, /** @type {number} */ row) => ({ x: col + 0.5, y: row + 0.5 })
// Two lines: an open one along the top row, and a closed one round the two cells at the left of the bottom rows.
const DRAWN = [[P(0, 0), P(2, 0)], [P(0, 2), P(1, 2), P(1, 3), P(0, 3), P(0, 2)]]
const STYLE = { thickness: 0.15, color: '#ff0000' }
const CREATE_LINK = (/** @type {import('playwright').Response} */ r) => r.url() === 'https://sudokupad.app/admin/createlink'

// The made-up puzzle with its lines drawn in the style the export reads, and its custom constraint taking `groups`.
/** @param {{ lines: object[], groups?: object[] }} options */
function puzzle ({ lines, groups = [] }) {
  const doc = madeUpPuzzle()
  const [, , drawn, custom] = /** @type {any[]} */ (doc.puzzle.constraints)
  Object.assign(drawn, { lines, style: STYLE })
  Object.assign(custom, { definition: { ...custom.definition, input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }] }, input: { groups } })
  return doc
}

/** @param {import('playwright').Page} page */
const groupsOf = (page) => page.evaluate((i) => JSON.parse(JSON.stringify(Object.values(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[i].config.input)[0])), CUSTOM)

/**
 * A page with a puzzle linked to its lines by the script, its two groups given values and the first one flipped as a setter does, and the same puzzle set by hand
 * (the groups written out, no link, no script) in a page of its own.
 */
async function openPair () {
  const linked = await openSudokuMaker(browser(), puzzle({ lines: DRAWN }))
  await linked.page.addScriptTag({ content: SCRIPT })
  await linked.page.locator('.ConstraintEditorUI .name').nth(CUSTOM).click()
  await linked.page.waitForSelector(`.ConstraintEditorUI.selected ${ROW}`)
  await linked.page.locator(`${ROW} select`).selectOption({ label: 'Cosmetic lines' })
  await linked.page.waitForFunction((i) => Object.values(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[i].config.input)[0].length === 2, CUSTOM)
  const [top, ring] = await groupsOf(linked.page)
  const groups = [{ value: '3', cells: [...top.cells].reverse() }, { value: '5', cells: ring.cells }]
  await linked.page.evaluate(([i, given]) => /** @type {any} */ (globalThis).Api.updatePuzzle((/** @type {any} */ p) => { Object.values(p.allConstraints[i].config.input)[0].splice(0, 2, ...given) }, 'by hand'), /** @type {[number, object[]]} */ ([CUSTOM, groups]))
  await linked.page.waitForFunction(([i, want]) => JSON.stringify(Object.values(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[i].config.input)[0]) === want, /** @type {[number, string]} */ ([CUSTOM, JSON.stringify(groups)]))
  assert.ok(await linked.page.evaluate(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[2].config.style.linkedCosmetics), 'the script linked the puzzle')
  const byHand = await openSudokuMaker(browser(), puzzle({ lines: DRAWN, groups }))
  assert.deepEqual(await groupsOf(byHand.page), groups)
  return { linked, byHand, groups }
}

// Playtest: the button makes the puzzle and opens SudokuPad's page for it in a popup.
/** @param {import('playwright').Page} page @param {{ puzzles: object[], seen: string[] }} caught */
async function playtest (page, caught) {
  const posted = page.waitForResponse(CREATE_LINK)
  const opened = page.waitForEvent('popup')
  await page.getByText('Playtest').click()
  await posted
  await (await opened).waitForLoadState()
  return caught.puzzles.at(-1)
}

// The SudokuPad export: Share, its SudokuPad tab, "To clipboard".
/** @param {import('playwright').Page} page @param {{ puzzles: object[], seen: string[] }} caught */
async function exportToSudokuPad (page, caught) {
  await page.getByText('Share', { exact: true }).click()
  await page.getByText('SudokuPad', { exact: true }).last().click()
  const posted = page.waitForResponse(CREATE_LINK)
  await page.getByText('To clipboard').click()
  await posted
  return caught.puzzles.at(-1)
}

// The id is a hash of the saved puzzle, whose two elements carry the link's key in their style when linked, so it differs by design; everything else must not.
/** @param {any} puzzle */
const withoutId = ({ id, ...rest }) => { assert.match(id, /^sxsm_/); return rest }

/** @param {any} handed */
function assertLinesWithValues (handed, /** @type {object[]} */ groups) {
  assert.equal(handed.lines.length, 2)
  const [open, closed] = handed.lines
  assert.notDeepEqual(open.wayPoints.at(0), open.wayPoints.at(-1))
  assert.deepEqual(closed.wayPoints.at(0), closed.wayPoints.at(-1))
  const values = /** @type {any[]} */ (groups).map((g) => g.value)
  assert.deepEqual(values, ['3', '5'])
  const [flipped] = /** @type {any[]} */ (groups)
  assert.deepEqual(flipped.cells, [...flipped.cells].sort((a, b) => b - a), 'the first group runs against the cells\' order')
}

describe('SudokuMaker Linked Cosmetics hands SudokuPad what a puzzle set by hand does', () => {
  it('Playtest receives the same puzzle, and no request reaches SudokuPad', async () => {
    const { linked, byHand, groups } = await openPair()
    try {
      const fromLinked = await catchHandOver(linked.context)
      const fromHand = await catchHandOver(byHand.context)
      const a = await playtest(linked.page, fromLinked)
      const b = await playtest(byHand.page, fromHand)
      assertLinesWithValues(a, groups)
      assert.deepEqual(withoutId(a), withoutId(b))
      // Each page made one POST, answered in the page's context, and opened the short link it was given.
      assert.deepEqual(fromLinked.seen, ['POST https://sudokupad.app/admin/createlink', 'GET https://sudokupad.app/made-up'])
      assert.deepEqual(fromHand.seen, fromLinked.seen)
    } finally {
      await closeSudokuMaker(linked.context)
      await closeSudokuMaker(byHand.context)
    }
  })

  it('the SudokuPad export is the same puzzle, and no request reaches SudokuPad', async () => {
    const { linked, byHand, groups } = await openPair()
    try {
      const fromLinked = await catchHandOver(linked.context)
      const fromHand = await catchHandOver(byHand.context)
      const a = await exportToSudokuPad(linked.page, fromLinked)
      const b = await exportToSudokuPad(byHand.page, fromHand)
      assertLinesWithValues(a, groups)
      assert.deepEqual(withoutId(a), withoutId(b))
      assert.deepEqual(fromLinked.seen, ['POST https://sudokupad.app/admin/createlink'])
      assert.deepEqual(fromHand.seen, fromLinked.seen)
    } finally {
      await closeSudokuMaker(linked.context)
      await closeSudokuMaker(byHand.context)
    }
  })
})
