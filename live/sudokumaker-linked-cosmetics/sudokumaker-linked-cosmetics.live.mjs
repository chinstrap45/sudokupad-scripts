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

/** @param {import('playwright').Page} page @param {number} lines @param {number[][]} groups one list of group sizes for each custom constraint */
const waitForShown = (page, lines, groups) => page.waitForFunction(([n, want]) => {
  const all = /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints
  const got = all.slice(3).map((/** @type {any} */ c) => Object.values(c.config.input)[0].map((/** @type {any} */ g) => g.cells.length))
  return all[2].config.lines.length === n && JSON.stringify(got) === JSON.stringify(want)
}, /** @type {[number, number[][]]} */ ([lines, groups]))
// The same, and the lines are the ones given: a state with the same sizes but another line is not it.
/** @param {import('playwright').Page} page @param {{ x: number, y: number }[][]} lines @param {number[]} groups */
const waitForDrawn = (page, lines, groups) => page.waitForFunction(([want, sizes]) => {
  const all = /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints
  const got = all[2].config.lines.map((/** @type {any[]} */ line) => line.map((p) => [p.x, p.y]))
  const groupsNow = Object.values(all[3].config.input)[0].map((/** @type {any} */ g) => g.cells.length)
  return JSON.stringify(got) === JSON.stringify(want.map((line) => line.map((p) => [p.x, p.y]))) && JSON.stringify(groupsNow) === JSON.stringify(sizes)
}, /** @type {[{ x: number, y: number }[][], number[]]} */ ([lines, groups]))
// The keys reach the app's page, not the card's select.
/** @param {import('playwright').Page} page @param {string} key */
const press = async (page, key) => {
  await page.locator('body').evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur())
  await page.keyboard.press(key)
}
/** @param {import('playwright').Page} page @param {object[][]} lines */
const drawLines = (page, lines) => setLines(page, LINES, lines)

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

  it('one Ctrl+Z after a line drawn with the mouse takes back the line and its group, and one redo brings both back', async () => {
    const { context, page } = await openWithScript()
    try {
      await pickLines(page, 'Cosmetic lines')
      await openCard(page, LINES)
      await page.mouse.move(...at(0, 0))
      await page.mouse.down()
      await page.mouse.move(...at(1, 0), { steps: 5 })
      await page.mouse.move(...at(1, 2), { steps: 5 })
      await page.mouse.up()
      await waitForShown(page, 1, [[4]])
      await press(page, 'Control+z')
      await waitForShown(page, 0, [[]])
      await press(page, 'Control+y')
      await waitForShown(page, 1, [[4]])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('extending, moving and deleting a line, several steps in a row, each undone by one Ctrl+Z and redone by one redo', async () => {
    const { context, page } = await openWithScript({ lines: [[P(0, 0), P(1, 0)]] })
    try {
      await pickLines(page, 'Cosmetic lines')
      await waitForShown(page, 1, [[2]])
      const steps = [
        { lines: [[P(0, 0), P(1, 0), P(2, 0)]], groups: [3] },
        { lines: [[P(0, 2), P(1, 2), P(2, 2), P(3, 2)]], groups: [4] },
        { lines: [[P(0, 2), P(1, 2), P(2, 2), P(3, 2)], [P(0, 0), P(1, 0)]], groups: [4, 2] },
        { lines: [], groups: [] }
      ]
      for (const { lines, groups } of steps) {
        await drawLines(page, lines)
        await waitForDrawn(page, lines, groups)
      }
      for (const { lines, groups } of [...steps.slice(0, -1).reverse(), { lines: [[P(0, 0), P(1, 0)]], groups: [2] }]) {
        await press(page, 'Control+z')
        await waitForDrawn(page, lines, groups)
      }
      for (const { lines, groups } of steps) {
        await press(page, 'Control+y')
        await waitForDrawn(page, lines, groups)
      }
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('several quick presses of Ctrl+Z, then as many of redo, end with the lines and the groups matching at both ends', async () => {
    // Linked from the start with nothing drawn, so no press can undo the link and the puzzle as opened has each line with its group.
    const { context, page } = await openWithScript({ linked: true })
    try {
      for (const n of [1, 2, 3]) {
        await drawLines(page, Array.from({ length: n }, (_, k) => [P(0, k), P(1, k)]))
        await waitForShown(page, n, [Array.from({ length: n }, () => 2)])
      }
      await page.locator('body').evaluate(() => /** @type {HTMLElement} */ (document.activeElement)?.blur())
      for (let i = 0; i < 4; i++) await page.keyboard.press('Control+z')
      // The script may add an undo of its own to a press, so the end is any state where each line has its group.
      await page.waitForFunction(() => {
        const all = /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints
        const groups = Object.values(all[3].config.input)[0]
        return groups.length === all[2].config.lines.length && groups.every((/** @type {any} */ g) => g.cells.length === 2)
      })
      // A state that looks right may be a stop on the script's way to one more undo, so the redo waits until the puzzle has held still for several ticks.
      await page.evaluate(() => new Promise((resolve) => {
        const read = () => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints)
        let seen = read()
        let since = Date.now()
        const timer = setInterval(() => {
          const now = read()
          if (now !== seen) { seen = now; since = Date.now() } else if (Date.now() - since > 600) { clearInterval(timer); resolve(undefined) }
        }, 50)
      }))
      for (let i = 0; i < 8; i++) await page.keyboard.press('Control+y')
      await waitForShown(page, 3, [[2, 2, 2]])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('a line drawn after an undo works, and undo then takes back that line', async () => {
    const { context, page } = await openWithScript()
    try {
      await pickLines(page, 'Cosmetic lines')
      await drawLines(page, [[P(0, 0), P(1, 0)]])
      await waitForShown(page, 1, [[2]])
      await press(page, 'Control+z')
      await waitForShown(page, 0, [[]])
      await drawLines(page, [[P(0, 1), P(1, 1), P(2, 1)]])
      await waitForShown(page, 1, [[3]])
      await press(page, 'Control+z')
      await waitForShown(page, 0, [[]])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('linking is one undo step', async () => {
    const { context, page } = await openWithScript({ lines: [[P(0, 0), P(1, 0)]] })
    try {
      await pickLines(page, 'Cosmetic lines')
      await waitForShown(page, 1, [[2]])
      await press(page, 'Control+z')
      await waitForShown(page, 1, [[]])
      assert.equal(await page.evaluate(() => Boolean(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.style.linkedCosmetics)), false)
      await press(page, 'Control+y')
      await waitForShown(page, 1, [[2]])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('with two constraints linked to one lines element, one undo takes back the line and both groups', async () => {
    const { context, page } = await openWithScript({ second: true })
    try {
      await pickLines(page, 'Cosmetic lines')
      await openRuleCard(page, 4)
      await pickLines(page, 'Cosmetic lines')
      await drawLines(page, [[P(0, 0), P(1, 0)]])
      await waitForShown(page, 1, [[2], [2]])
      await press(page, 'Control+z')
      await waitForShown(page, 0, [[], []])
      await press(page, 'Control+y')
      await waitForShown(page, 1, [[2], [2]])
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('Ctrl+Z is never stuck: pressed often enough it reaches the puzzle as it was opened', async () => {
    const { context, page } = await openWithScript({ lines: [[P(0, 0), P(1, 0)]] })
    try {
      await pickLines(page, 'Cosmetic lines')
      await drawLines(page, [[P(0, 0), P(1, 0), P(2, 0)]])
      await waitForShown(page, 1, [[3]])
      await drawLines(page, [])
      await waitForShown(page, 0, [[]])
      // Each press waits for the script's own catch-up, so the presses are as a setter makes them: one after the other.
      for (let i = 0; i < 6; i++) {
        await press(page, 'Control+z')
        await page.waitForTimeout(250)
      }
      await waitForShown(page, 1, [[]])
      assert.deepEqual(await groupsOf(page, CUSTOM), [])
      assert.equal(await page.evaluate(() => Boolean(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.style.linkedCosmetics)), false)
    } finally {
      await closeSudokuMaker(context)
    }
  })

  it('without a link, undo takes exactly the presses it takes without the script', async () => {
    /** @param {boolean} withScript */
    const presses = async (withScript) => {
      const { context, page } = withScript ? await openWithScript() : await openSudokuMaker(browser(), puzzleWith())
      try {
        await drawLines(page, [[P(0, 0), P(1, 0)]])
        await drawLines(page, [[P(0, 0), P(1, 0)], [P(0, 1), P(1, 1)]])
        await page.waitForTimeout(600)
        let count = 0
        while (await page.evaluate(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[2].config.lines.length) > 1) {
          await press(page, 'Control+z')
          await page.waitForTimeout(250)
          count++
        }
        await press(page, 'Control+z')
        await page.waitForTimeout(250)
        return { count, lines: await page.evaluate(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[2].config.lines.length) }
      } finally {
        await closeSudokuMaker(context)
      }
    }
    assert.deepEqual(await presses(true), await presses(false))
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

  describe('the list of lines in a linked card', () => {
    const LIST = '.linked-cosmetics-list'
    const INPUTS = `${LIST} .scroll input`
    // The value boxes, by their place in the list.
    /** @param {import('playwright').Page} page @param {number} i */
    const box = (page, i) => page.locator(INPUTS).nth(i)
    /** @param {import('playwright').Page} page @param {number} n */
    const waitForRows = (page, n) => page.waitForFunction(([selector, want]) => document.querySelectorAll(selector).length === want, /** @type {[string, number]} */ ([INPUTS, n]))
    /** @param {import('playwright').Page} page */
    const values = (page) => groupsOf(page, CUSTOM).then((groups) => groups.map((/** @type {any} */ g) => g.value))
    // A blur that moves nothing: the list's own heading.
    /** @param {import('playwright').Page} page */
    const leave = (page) => page.locator(`${LIST} .head`).click()
    const THREE = [[P(0, 0), P(2, 0)], [P(0, 2), P(1, 2)]]

    it('lists every line with its number, first and last cell, cells and value, in place of the app\'s tabs and Value box, and unlinking brings them back', async () => {
      const { context, page } = await openWithScript({ lines: THREE, groups: [] })
      try {
        assert.equal(await page.locator(LIST).count(), 0)
        assert.ok(await page.locator('.GroupsTabStrip').isVisible())
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const rows = page.locator(`${LIST} .scroll .line`)
        assert.deepEqual(await rows.nth(0).locator('span').allTextContents(), ['1', 'R1C1', 'R1C3', '3'])
        assert.deepEqual(await rows.nth(1).locator('span').allTextContents(), ['2', 'R3C1', 'R3C2', '2'])
        assert.ok(await page.locator('.GroupsTabStrip').isHidden())
        assert.ok(await page.locator('.groupControls').isHidden())
        assert.equal(await page.locator('.GroupsTabStrip').count(), 1, 'the tabs stay in the page')
        await pickLines(page, 'Set by hand')
        await page.waitForSelector(LIST, { state: 'detached' })
        assert.ok(await page.locator('.GroupsTabStrip').isVisible())
        assert.ok(await page.locator('.groupControls').isVisible())
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('with 20 lines shows about five rows, scrolls, and keeps its place when a value is saved', async () => {
      const twenty = Array.from({ length: 20 }, (_, i) => [P(i % 4, Math.floor(i / 4) % 4)])
      const { context, page } = await openWithScript({ lines: twenty })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 20)
        const scroll = page.locator(`${LIST} .scroll`)
        const { shown, scrolls } = await scroll.evaluate((node) => ({ shown: Math.round(node.clientHeight / /** @type {HTMLElement} */ (node.querySelector('.line')).offsetHeight), scrolls: node.scrollHeight > node.clientHeight }))
        assert.equal(shown, 5)
        assert.ok(scrolls)
        await scroll.evaluate((node) => { node.scrollTop = 60 })
        await box(page, 3).fill('9')
        await leave(page)
        await page.waitForFunction(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.input.groups[3].value === '9')
        assert.equal(await scroll.evaluate((node) => node.scrollTop), 60)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('typing values with Enter between them saves each to its own group', async () => {
      const { context, page } = await openWithScript({ lines: [...THREE, [P(3, 0), P(3, 3)]] })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 3)
        await box(page, 0).click()
        await page.keyboard.type('1')
        await page.keyboard.press('Enter')
        await page.keyboard.type('22')
        await page.keyboard.press('Enter')
        await page.keyboard.type('3')
        await page.keyboard.press('Enter')
        await page.waitForFunction(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.input.groups.map((/** @type {any} */ g) => g.value).join() === '1,22,3')
        assert.deepEqual(await values(page), ['1', '22', '3'])
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('a half-typed value keeps its box, text and cursor when the list is redrawn, and is saved on leaving the box', async () => {
      const { context, page } = await openWithScript({ lines: THREE })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        await box(page, 0).click()
        await page.keyboard.type('123')
        await page.keyboard.press('ArrowLeft')
        await box(page, 0).evaluate((node) => { node.dataset.mark = 'same box' })
        // The lines change while the setter is typing: the groups are written and the list is painted again.
        await setLines(page, LINES, [[P(0, 0), P(3, 0)], THREE[1]])
        await waitForShown(page, 2, [[4, 2]])
        assert.deepEqual(await box(page, 0).evaluate((node) => [node.dataset.mark, document.activeElement === node, /** @type {HTMLInputElement} */ (node).value, /** @type {HTMLInputElement} */ (node).selectionStart]), ['same box', true, '123', 2])
        assert.deepEqual(await values(page), ['', ''])
        await leave(page)
        await page.waitForFunction(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.input.groups[0].value === '123')
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('a value stays with its line when the line is extended', async () => {
      const { context, page } = await openWithScript({ lines: THREE })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        await box(page, 1).fill('8')
        await leave(page)
        await page.waitForFunction(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.input.groups[1].value === '8')
        await setLines(page, LINES, [THREE[0], [P(0, 2), P(1, 2), P(3, 2)]])
        await waitForShown(page, 2, [[3, 4]])
        assert.deepEqual(await values(page), ['', '8'])
        await page.waitForFunction(() => /** @type {HTMLInputElement} */ (document.querySelectorAll('.linked-cosmetics-list .scroll input')[1]).value === '8')
        assert.equal(await page.locator(`${LIST} .scroll .line`).nth(1).locator('.size').textContent(), '4')
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('Draw opens the linked lines element, and a line drawn next becomes a group', async () => {
      // No line to start from: the app lays the board out where GRID says only on a puzzle with no drawn line.
      const { context, page } = await openWithScript()
      try {
        await pickLines(page, 'Cosmetic lines')
        await page.waitForSelector(LIST)
        await page.locator(`${LIST} button`, { hasText: 'Draw' }).click()
        await page.waitForSelector('.ConstraintEditorUI.selected button.toggleable.active:has-text("Add/Edit")')
        assert.equal(await page.locator('.ConstraintEditorUI.selected .name').textContent(), 'Cosmetic lines')
        await page.mouse.move(...at(0, 3))
        await page.mouse.down()
        await page.mouse.move(...at(1, 3), { steps: 5 })
        await page.mouse.up()
        const cells = await Promise.all([[0, 3], [1, 3]].map(([col, row]) => idAt(page, col, row)))
        await waitForGroups(page, CUSTOM, [{ value: '', cells }])
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('deleting the lines element keeps the cells, and the card says it is gone', async () => {
      const { context, page } = await openWithScript({ lines: [THREE[0]] })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 1)
        const before = await groupsOf(page, CUSTOM)
        await page.evaluate((i) => /** @type {any} */ (globalThis).Api.updatePuzzle((/** @type {any} */ p) => { p.allConstraints.splice(i, 1) }, 'delete lines'), LINES)
        await page.waitForFunction(() => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints.length === 3)
        // The rule's card may stay open through the deletion, and a click on an open card closes it: click only when it is not open after a wait.
        const open = page.locator(`.ConstraintEditorUI.selected ${LIST}`)
        await open.waitFor({ timeout: 3000 }).catch(async () => {
          await openCard(page, LINES)
          await open.waitFor()
        })
        await page.waitForFunction(() => /lines element is gone\. The cells are kept/.test(document.querySelector('.linked-cosmetics-list .notes')?.textContent ?? ''))
        assert.equal(await page.locator(`${LIST} > button`).isHidden(), true)
        assert.deepEqual(await groupsOf(page, LINES), before)
        assert.equal(await page.locator(`${LIST} .scroll .line`).count(), 1)
        assert.equal(await page.locator(`${ROW} select`).evaluate((node) => /** @type {HTMLSelectElement} */ (node).selectedOptions[0].textContent), 'The lines element is gone')
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('says when a line gives no cells or reaches outside the grid, and every value box has a name', async () => {
      const lines = [THREE[0], [{ x: 0, y: 0 }, { x: 1, y: 1 }], [P(1, 1), P(5, 1)]]
      const { context, page } = await openWithScript({ lines })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const notes = page.locator(`${LIST} .notes`)
        assert.match(await notes.innerText(), /1 line gives no cells\./)
        assert.match(await notes.innerText(), /1 line reaches outside the grid/)
        await setLines(page, LINES, [THREE[0]])
        await page.waitForFunction(() => document.querySelector('.linked-cosmetics-list .notes')?.textContent === '')
        await page.getByRole('textbox', { name: 'Value of line 1' }).waitFor()
        assert.equal(await page.locator(`${INPUTS}:not([aria-label])`).count(), 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })
  })

  describe('picking, flipping and deleting a line', () => {
    const LIST = '.linked-cosmetics-list'
    const ROWS = `${LIST} .scroll .line`
    const CROSSING = [[P(0, 0), P(2, 0)], [P(1, 0), P(1, 2)]]
    const TWO = [[P(0, 0), P(2, 0)], [P(0, 2), P(1, 2)]]
    /** @param {import('playwright').Page} page @param {number} n */
    const waitForRows = (page, n) => page.waitForFunction(([selector, want]) => document.querySelectorAll(selector).length === want, /** @type {[string, number]} */ ([`${LIST} .scroll input`, n]))
    // The centre of a cell on the screen, read through the board's own transform: the board's place moves with the puzzle and the window.
    /** @param {import('playwright').Page} page @param {number} col @param {number} row @returns {Promise<[number, number]>} */
    const cellPoint = (page, col, row) => page.evaluate(([c, r]) => {
      const m = /** @type {SVGGraphicsElement} */ (document.querySelector('svg.SudokuSvg > g > g[transform^="scale("]')).getScreenCTM()
      return /** @type {[number, number]} */ ([m.a * (c + 0.5) + m.e, m.d * (r + 0.5) + m.f])
    }, [col, row])
    // The board has stopped moving: its transform is the same over ten frames.
    /** @param {import('playwright').Page} page */
    const settled = (page) => page.evaluate(() => new Promise((resolve) => {
      const read = () => { const m = /** @type {SVGGraphicsElement} */ (document.querySelector('svg.SudokuSvg > g > g[transform^="scale("]')).getScreenCTM(); return [m.a, m.e, m.f].join() }
      let last = read()
      let still = 0
      const frame = () => {
        const now = read()
        still = now === last ? still + 1 : 0
        last = now
        if (still >= 10) resolve(undefined)
        else window.requestAnimationFrame(frame)
      }
      window.requestAnimationFrame(frame)
    }))
    /** @param {import('playwright').Page} page @param {number} col @param {number} row */
    const pressCell = async (page, col, row) => page.mouse.click(...await cellPoint(page, col, row))
    // The cells the app draws as the selected group are the ones it numbers, by their column and row.
    /** @param {import('playwright').Page} page @param {string[]} want */
    const waitForHighlight = (page, want) => page.waitForFunction(([cells]) => {
      const got = [...document.querySelectorAll('svg.SudokuSvg g[transform^="translate("]')]
        .filter((node) => node.querySelector(':scope > text'))
        .map((node) => /** @type {string} */ (node.getAttribute('transform')).match(/translate\(([\d.]+) ([\d.]+)\)/)?.slice(1).map((n) => Number(n) - 0.5).join(','))
        .sort()
      return JSON.stringify(got) === JSON.stringify(cells)
    }, [want])
    /** @param {import('playwright').Page} page @param {number} n */
    const waitForPicked = (page, n) => page.waitForFunction((want) => [...document.querySelectorAll('.linked-cosmetics-list .scroll .line')].findIndex((row) => row.classList.contains('picked')) === want, n)
    /** @param {import('playwright').Page} page */
    const puzzleNow = (page) => page.evaluate(() => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints.map((/** @type {any} */ c) => c.config)))
    /** @param {import('playwright').Page} page @param {number} row @param {string} name */
    const rowButton = (page, row, name) => page.locator(ROWS).nth(row).getByRole('button', { name })
    const FLIP = 'Flip the direction of this line'
    const DELETE = 'Delete this line'

    it('pressing a row highlights its line\'s cells on the board', async () => {
      const { context, page } = await openWithScript({ lines: TWO })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        await page.locator(ROWS).nth(1).locator('.first').click()
        await waitForHighlight(page, ['0,2', '1,2'])
        await waitForPicked(page, 1)
        await page.locator(ROWS).nth(0).locator('.size').click()
        await waitForHighlight(page, ['0,0', '1,0', '2,0'])
        await waitForPicked(page, 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('pressing a line on the board marks its row and brings it into view in a scrolled list', async () => {
      const singles = Array.from({ length: 12 }, (_, i) => [P(i % 4, Math.floor(i / 4))])
      const { context, page } = await openWithScript({ lines: singles })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 12)
        const scroll = page.locator(`${LIST} .scroll`)
        assert.equal(await scroll.evaluate((node) => node.scrollTop), 0)
        await pressCell(page, 3, 2)
        await waitForPicked(page, 11)
        await waitForHighlight(page, ['3,2'])
        // The last row is inside the box that scrolls.
        await page.waitForFunction(() => {
          const box = /** @type {HTMLElement} */ (document.querySelector('.linked-cosmetics-list .scroll')).getBoundingClientRect()
          const row = /** @type {HTMLElement} */ (document.querySelector('.linked-cosmetics-list .scroll .line:last-child')).getBoundingClientRect()
          return row.top >= box.top - 1 && row.bottom <= box.bottom + 1
        })
        assert.ok(await scroll.evaluate((node) => node.scrollTop) > 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('pressing again where two lines cross goes to the other line, and a cell no line passes picks nothing', async () => {
      const { context, page } = await openWithScript({ lines: CROSSING })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        await pressCell(page, 0, 0)
        await waitForPicked(page, 0)
        await pressCell(page, 1, 0)
        await waitForPicked(page, 1)
        await waitForHighlight(page, ['1,0', '1,1', '1,2'])
        await pressCell(page, 1, 0)
        await waitForPicked(page, 0)
        await waitForHighlight(page, ['0,0', '1,0', '2,0'])
        await pressCell(page, 3, 3)
        // Nothing to wait for: a press that picks nothing leaves the pick where it was.
        await page.waitForTimeout(400)
        await waitForPicked(page, 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('no press or drag on the board changes cells while a linked card is open, and the app\'s own board is back once it is closed or unlinked', async () => {
      const { context, page } = await openWithScript({ lines: TWO })
      try {
        await page.evaluate(() => { /** @type {any} */ (globalThis).reached = 0; window.addEventListener('pointerdown', () => { /** @type {any} */ (globalThis).reached++ }, true) })
        const reached = () => page.evaluate(() => /** @type {any} */ (globalThis).reached)
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const before = await puzzleNow(page)
        await page.mouse.move(...await cellPoint(page, 3, 1))
        await page.mouse.down()
        await page.mouse.move(...await cellPoint(page, 3, 3), { steps: 6 })
        await page.mouse.move(...await cellPoint(page, 1, 3), { steps: 6 })
        await page.mouse.up()
        await pressCell(page, 2, 2)
        await page.waitForTimeout(400)
        assert.equal(await puzzleNow(page), before)
        assert.equal(await reached(), 0)
        // Unlinked: the app's own card edits the group with the same press.
        await pickLines(page, 'Set by hand')
        await page.waitForSelector(LIST, { state: 'detached' })
        await pressCell(page, 2, 2)
        await page.waitForFunction(([cell]) => /** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[3].config.input.groups.some((/** @type {any} */ g) => g.cells.includes(cell)), [await idAt(page, 2, 2)])
        assert.equal(await reached(), 1)
        // Linked again, then the card closed: the press is the app's own.
        await pickLines(page, 'Cosmetic lines')
        await page.waitForSelector(LIST)
        await pressCell(page, 0, 3)
        assert.equal(await reached(), 1)
        await openCard(page, CUSTOM)
        await page.waitForSelector(LIST, { state: 'detached' })
        const closed = await reached()
        await pressCell(page, 0, 3)
        await page.waitForFunction((n) => /** @type {any} */ (globalThis).reached === n + 1, closed)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('picking works with the board zoomed or moved', async () => {
      const { context, page } = await openWithScript({ lines: CROSSING })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const matrix = () => page.evaluate(() => { const m = /** @type {SVGGraphicsElement} */ (document.querySelector('svg.SudokuSvg > g > g[transform^="scale("]')).getScreenCTM(); return [m.a, m.e, m.f].join() })
        const first = await matrix()
        // A smaller window makes the board smaller and moves it: the scale, the left and the top all change.
        await page.setViewportSize({ width: 1000, height: 600 })
        await page.waitForFunction((was) => { const m = /** @type {SVGGraphicsElement} */ (document.querySelector('svg.SudokuSvg > g > g[transform^="scale("]')).getScreenCTM(); return m.a !== Number(was.split(',')[0]) && m.e !== Number(was.split(',')[1]) && m.f !== Number(was.split(',')[2]) }, first)
        await settled(page)
        await pressCell(page, 1, 2)
        await waitForPicked(page, 1)
        await pressCell(page, 2, 0)
        await waitForPicked(page, 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('flip reverses the group\'s cells, the direction stays when the line is extended, and one Ctrl+Z takes back the flip', async () => {
      const { context, page } = await openWithScript({ lines: TWO })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const [a, b, c, d] = await Promise.all([[0, 0], [1, 0], [2, 0], [3, 0]].map(([col, row]) => idAt(page, col, row)))
        const [e, f] = await Promise.all([[0, 2], [1, 2]].map(([col, row]) => idAt(page, col, row)))
        const lines = await page.evaluate(() => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[2].config.lines))
        await rowButton(page, 0, FLIP).click()
        await waitForGroups(page, CUSTOM, [{ value: '', cells: [c, b, a] }, { value: '', cells: [e, f] }])
        assert.equal(await page.evaluate(() => JSON.stringify(/** @type {any} */ (globalThis).Api.getPuzzle().allConstraints[2].config.lines)), lines, 'the line is not redrawn')
        await page.waitForFunction(() => document.querySelector('.linked-cosmetics-list .scroll .line .first')?.textContent === 'R1C3')
        await press(page, 'Control+z')
        await waitForGroups(page, CUSTOM, [{ value: '', cells: [a, b, c] }, { value: '', cells: [e, f] }])
        await press(page, 'Control+y')
        await waitForGroups(page, CUSTOM, [{ value: '', cells: [c, b, a] }, { value: '', cells: [e, f] }])
        await setLines(page, LINES, [[P(0, 0), P(3, 0)], TWO[1]])
        await waitForGroups(page, CUSTOM, [{ value: '', cells: [d, c, b, a] }, { value: '', cells: [e, f] }])
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('delete removes the line and its group, and one Ctrl+Z brings both back', async () => {
      const { context, page } = await openWithScript({ lines: TWO })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        const cells = await Promise.all([[0, 0], [1, 0], [2, 0]].map(([col, row]) => idAt(page, col, row)))
        const others = await Promise.all([[0, 2], [1, 2]].map(([col, row]) => idAt(page, col, row)))
        await page.locator(ROWS).nth(0).locator('input').fill('5')
        await page.locator(`${LIST} .head`).click()
        await waitForGroups(page, CUSTOM, [{ value: '5', cells }, { value: '', cells: others }])
        await rowButton(page, 0, DELETE).click()
        await waitForDrawn(page, [TWO[1]], [2])
        assert.deepEqual(await groupsOf(page, CUSTOM), [{ value: '', cells: others }])
        await waitForRows(page, 1)
        await press(page, 'Control+z')
        await waitForDrawn(page, TWO, [3, 2])
        assert.deepEqual(await groupsOf(page, CUSTOM), [{ value: '5', cells }, { value: '', cells: others }])
        await press(page, 'Control+y')
        await waitForDrawn(page, [TWO[1]], [2])
      } finally {
        await closeSudokuMaker(context)
      }
    })

    it('flip and delete are buttons with a title and an accessible name on every row', async () => {
      const { context, page } = await openWithScript({ lines: TWO })
      try {
        await pickLines(page, 'Cosmetic lines')
        await waitForRows(page, 2)
        for (const name of [FLIP, DELETE]) {
          assert.equal(await page.getByRole('button', { name }).count(), 2)
          assert.deepEqual(await page.locator(`${ROWS} button[title="${name}"]`).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('aria-label'))), [name, name])
        }
        assert.equal(await page.locator(`${ROWS} button:not([title]):not([aria-label])`).count(), 0)
      } finally {
        await closeSudokuMaker(context)
      }
    })
  })
})
