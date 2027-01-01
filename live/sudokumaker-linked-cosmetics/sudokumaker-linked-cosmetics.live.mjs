// What only the real SudokuMaker page shows (CODING_STANDARDS.md rule 16): the "Cells from" row on the app's own card, the app's own drawing tool, and
// `Api.updatePuzzle` with its address. Line to cells and the matching are unit tests (test/sudokumaker-linked-cosmetics.test.js).
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { publishedSource, useBrowser } from '../session.mjs'
import { closeSudokuMaker, madeUpPuzzle, openSudokuMaker } from './sudokumaker-page.mjs'

const SCRIPT = publishedSource('sudokumaker-linked-cosmetics.user.js')
const browser = useBrowser()

// The made-up puzzle's elements, by their place in the app's list.
const LINES = 2
const CUSTOM = 3
const ROW = '.linked-cosmetics-row'
const GRID = { left: 516, top: 267, cell: 92 } // where the 4x4 board stands at VIEWPORT, read off a picture of the page
// The point at the center of a cell, as a line holds it.
const P = (/** @type {number} */ col, /** @type {number} */ row) => ({ x: col + 0.5, y: row + 0.5 })
const at = (/** @type {number} */ col, /** @type {number} */ row) => /** @type {[number, number]} */ ([GRID.left + GRID.cell * (col + 0.5), GRID.top + GRID.cell * (row + 0.5)])

// `linked` gives the custom constraints, the lines element and its duplicate one key, as a saved puzzle holds them.
/** @param {{ lines?: object[], second?: boolean, duplicate?: object[], linked?: boolean, groups?: object[] }} [options] */
function puzzleWith ({ lines = [], second = false, duplicate = undefined, linked = false, groups = [] } = {}) {
  const doc = madeUpPuzzle()
  const [, , drawn, custom] = /** @type {any[]} */ (doc.puzzle.constraints)
  Object.assign(drawn, { lines })
  Object.assign(custom, { definition: { ...custom.definition, input: [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }] }, input: { groups } })
  if (second) doc.puzzle.constraints.push({ ...structuredClone(custom), name: 'Second rule' })
  if (duplicate) doc.puzzle.constraints.splice(LINES + 1, 0, { ...structuredClone(drawn), lines: duplicate })
  if (linked) for (const element of /** @type {any[]} */ (doc.puzzle.constraints).filter((c) => [1000, 2000].includes(c.type))) Object.assign(element, { style: { ...element.style, linkedCosmetics: 'kept-key' } })
  return doc
}

/** @param {import('playwright').Page} page @param {number} col @param {number} row */
const idAt = (page, col, row) => page.evaluate(([x, y]) => /** @type {any} */ (globalThis).Api.getPuzzle().helpers.cellIds.getIdFromCoordsSafe({ x, y }), [col, row])
/** @param {import('playwright').Page} page @param {number} element */
const groupsOf = (page, element) => page.evaluate((i) => JSON.parse(JSON.stringify(Object.values(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[i].config.input)[0])), element)
/** @param {import('playwright').Page} page @param {number} element @param {object[][]} lines */
const setLines = (page, element, lines) => page.evaluate(([i, drawn]) => /** @type {any} */ (globalThis).Api.updatePuzzle((/** @type {any} */ p) => { p.allConstraints[i].config.lines = drawn }, 'test'), /** @type {[number, object[][]]} */ ([element, lines]))
/** @param {import('playwright').Page} page @param {number} element */
const openCard = (page, element) => page.locator('.ConstraintEditorUI .name').nth(element).click()
// The row of the card just opened: the app keeps the card before it in the page until it has drawn the new one.
/** @param {import('playwright').Page} page @param {number} element */
const openRuleCard = async (page, element) => {
  await openCard(page, element)
  await page.waitForSelector(`.ConstraintEditorUI.selected ${ROW}`)
}
/** @param {import('playwright').Page} page @param {string} label */
const pickLines = (page, label) => page.locator(`${ROW} select`).selectOption({ label })

/** @param {import('playwright').Page} page @param {number} element @param {object[]} groups */
const waitForGroups = (page, element, groups) => page.waitForFunction(([i, want]) => JSON.stringify(Object.values(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[i].config.input)[0]) === want, /** @type {[number, string]} */ ([element, JSON.stringify(groups)]))

/**
 * A page on the recorded app with the script in, and the custom constraint's card open.
 * @param {Parameters<typeof puzzleWith>[0]} [options] @param {string} [address] @param {number} [card] the element whose card is opened
 */
async function openWithScript (options, address, card = CUSTOM) {
  const { context, page } = await openSudokuMaker(browser(), puzzleWith(options), address)
  await page.addScriptTag({ content: SCRIPT })
  await openRuleCard(page, card)
  return { context, page }
}

describe('SudokuMaker Linked Cosmetics on the recorded app', () => {
  it('links a constraint to a lines element, and a line drawn with the mouse becomes one group of its cells in drawing order', async () => {
    const { context, page } = await openWithScript()
    try {
      await pickLines(page, 'Cosmetic lines')
      await openCard(page, LINES)
      await page.mouse.move(...at(0, 0))
      await page.mouse.down()
      await page.mouse.move(...at(1, 0), { steps: 5 })
      await page.mouse.move(...at(1, 2), { steps: 5 })
      await page.mouse.up()
      const cells = await Promise.all([[0, 0], [1, 0], [1, 1], [1, 2]].map(([col, row]) => idAt(page, col, row)))
      await waitForGroups(page, CUSTOM, [{ value: '', cells }])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('moving, extending and deleting a line changes the groups, and a redrawn line keeps its group\'s value and direction', async () => {
    const { context, page } = await openWithScript({ lines: [[{ x: 0.5, y: 0.5 }, { x: 2.5, y: 0.5 }]] })
    try {
      const [a, b, c, d] = await Promise.all([[0, 0], [1, 0], [2, 0], [3, 0]].map(([col, row]) => idAt(page, col, row)))
      const [e, f] = await Promise.all([[0, 3], [1, 3]].map(([col, row]) => idAt(page, col, row)))
      await pickLines(page, 'Cosmetic lines')
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b, c] }])
      // The setter types a value and flips the line, as the app's own card does.
      await page.evaluate(([cells]) => /** @type {any} */ (globalThis).Api.updatePuzzle((/** @type {any} */ p) => { p.allConstraints[3].config.input.groups = [{ value: '7', cells }] }, 'by hand'), [[c, b, a]])
      await setLines(page, LINES, [[P(0, 0), P(2, 0), P(3, 0)]])
      await waitForGroups(page, CUSTOM, [{ value: '7', cells: [d, c, b, a] }])
      await setLines(page, LINES, [[P(0, 0), P(2, 0), P(3, 0)], [P(0, 3), P(1, 3)]])
      await waitForGroups(page, CUSTOM, [{ value: '7', cells: [d, c, b, a] }, { value: '', cells: [e, f] }])
      // Moved one row up: the line shares no cell with the old group, so it has no value.
      const [g, h] = await Promise.all([[0, 2], [1, 2]].map(([col, row]) => idAt(page, col, row)))
      await setLines(page, LINES, [[P(0, 0), P(2, 0), P(3, 0)], [P(0, 2), P(1, 2)]])
      await waitForGroups(page, CUSTOM, [{ value: '7', cells: [d, c, b, a] }, { value: '', cells: [g, h] }])
      await setLines(page, LINES, [[P(0, 2), P(1, 2)]])
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [g, h] }])
      await setLines(page, LINES, [])
      await waitForGroups(page, CUSTOM, [])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('two constraints linked to one lines element both follow it', async () => {
    const { context, page } = await openWithScript({ lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]], second: true })
    try {
      // The elements are: regions, digits, lines, the first rule, the second rule.
      const [a, b, c] = await Promise.all([[0, 0], [1, 0], [2, 0]].map(([col, row]) => idAt(page, col, row)))
      await pickLines(page, 'Cosmetic lines')
      await openRuleCard(page, 4)
      await pickLines(page, 'Cosmetic lines')
      await waitForGroups(page, 3, [{ value: '', cells: [a, b] }])
      await waitForGroups(page, 4, [{ value: '', cells: [a, b] }])
      await setLines(page, LINES, [[P(0, 0), P(1, 0), P(2, 0)]])
      await waitForGroups(page, 3, [{ value: '', cells: [a, b, c] }])
      await waitForGroups(page, 4, [{ value: '', cells: [a, b, c] }])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('with a duplicated lines element the first in the list is used', async () => {
    const line = [{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]
    // The elements are: regions, digits, lines, its duplicate, the rule. The rule starts in step with the first.
    const { context, page } = await openWithScript({ lines: [line], duplicate: [[{ x: 0.5, y: 3.5 }, { x: 1.5, y: 3.5 }]], linked: true }, undefined, 4)
    try {
      const [a, b, c] = await Promise.all([[0, 0], [1, 0], [2, 0]].map(([col, row]) => idAt(page, col, row)))
      await waitForGroups(page, 4, [{ value: '', cells: [a, b] }])
      await setLines(page, 3, [[P(0, 2), P(1, 2)]])
      await setLines(page, LINES, [[P(0, 0), P(1, 0), P(2, 0)]])
      await waitForGroups(page, 4, [{ value: '', cells: [a, b, c] }])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('the link still works when the address the app gave the page is opened again', async () => {
    const first = await openWithScript({ lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]] })
    let address
    try {
      const before = first.page.url()
      await pickLines(first.page, 'Cosmetic lines')
      await first.page.waitForURL((url) => url.href !== before)
      address = first.page.url()
    } finally {
      await closeSudokuMaker(first.context)
    }
    const { context, page } = await openWithScript(undefined, address)
    try {
      const [a, b, c] = await Promise.all([[0, 0], [1, 0], [2, 0]].map(([col, row]) => idAt(page, col, row)))
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b] }])
      await setLines(page, LINES, [[P(0, 0), P(1, 0), P(2, 0)]])
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b, c] }])
      assert.equal(await page.locator(`${ROW} select`).evaluate((select) => /** @type {HTMLSelectElement} */ (select).selectedOptions[0].textContent), 'Cosmetic lines')
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('Set by hand unlinks and keeps the cells', async () => {
    const { context, page } = await openWithScript({ lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]] })
    try {
      const [a, b] = await Promise.all([[0, 0], [1, 0]].map(([col, row]) => idAt(page, col, row)))
      await pickLines(page, 'Cosmetic lines')
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b] }])
      await pickLines(page, 'Set by hand')
      await page.waitForFunction(() => !(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.style.linkedCosmetics))
      await setLines(page, LINES, [])
      // Nothing happens, so this waits a while for it not to.
      await page.waitForTimeout(600)
      assert.deepEqual(await groupsOf(page, CUSTOM), [{ value: '', cells: [a, b] }])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('without a link the card is the app\'s own apart from the row, and the script writes nothing to the puzzle', async () => {
    const plain = await openSudokuMaker(browser(), puzzleWith({ groups: [{ value: '3', cells: [0, 1] }] }))
    let own
    try {
      await openCard(plain.page, CUSTOM)
      own = await plain.page.locator('.ConstraintEditorUI .editor').last().innerHTML()
    } finally {
      await closeSudokuMaker(plain.context)
    }
    const { context, page } = await openWithScript({ groups: [{ value: '3', cells: [0, 1] }] })
    try {
      await page.evaluate(() => {
        const api = /** @type {any} */ (globalThis).Api
        const update = api.updatePuzzle
        api.writes = 0
        api.updatePuzzle = (/** @type {any[]} */ ...args) => { api.writes++; return update.apply(api, args) }
      })
      // A copy of the card, so the script's next tick cannot put the row back between the two reads.
      const { rows, html } = await page.locator('.ConstraintEditorUI .editor').last().evaluate((editor, selector) => {
        const copy = /** @type {HTMLElement} */ (editor.cloneNode(true))
        const found = copy.querySelectorAll(selector)
        found.forEach((node) => node.remove())
        return { rows: found.length, html: copy.innerHTML }
      }, ROW)
      assert.equal(rows, 1)
      assert.equal(html, own)
      // Nothing happens, so this waits a while for it not to: several ticks of the script.
      await page.waitForTimeout(600)
      assert.equal(await page.evaluate(() => /** @type {any} */ (globalThis).Api.writes), 0)
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('writes nothing while the mouse button is down, and catches up when it is released', async () => {
    const { context, page } = await openWithScript({ lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]] })
    try {
      const [a, b, c] = await Promise.all([[0, 0], [1, 0], [2, 0]].map(([col, row]) => idAt(page, col, row)))
      await pickLines(page, 'Cosmetic lines')
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b] }])
      await page.mouse.move(5, 5)
      await page.mouse.down()
      await setLines(page, LINES, [[P(0, 0), P(1, 0), P(2, 0)]])
      // Nothing happens, so this waits a while for it not to: several ticks of the script.
      await page.waitForTimeout(600)
      assert.deepEqual(await groupsOf(page, CUSTOM), [{ value: '', cells: [a, b] }])
      await page.mouse.up()
      await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b, c] }])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('with a needed part of the page missing, leaves the page as it is and logs one console error', async () => {
    const { context, page } = await openSudokuMaker(browser(), puzzleWith({ lines: [[{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }]] }))
    try {
      /** @type {string[]} */
      const errors = []
      page.on('console', (message) => { if (message.type() === 'error' && message.text().includes('Linked Cosmetics')) errors.push(message.text()) })
      await openCard(page, CUSTOM)
      const before = await page.evaluate(() => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints))
      const html = await page.locator('.ConstraintEditorUI .editor').last().innerHTML()
      await page.evaluate(() => { /** @type {any} */ (globalThis).Api.updatePuzzle = undefined })
      await page.addScriptTag({ content: SCRIPT })
      await page.waitForEvent('console', { predicate: (message) => message.type() === 'error' && message.text().includes('Linked Cosmetics') })
      // Nothing happens, so this waits a while for a second error and a change that should not come.
      await page.waitForTimeout(600)
      assert.equal(errors.length, 1)
      assert.match(errors[0], /Api\.updatePuzzle/)
      assert.equal(await page.locator(ROW).count(), 0)
      assert.equal(await page.evaluate(() => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints)), before)
      assert.equal(await page.locator('.ConstraintEditorUI .editor').last().innerHTML(), html)
    } finally {
      await closeSudokuMaker(context)
    }
  })
})
