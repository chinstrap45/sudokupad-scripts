/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { cellCentre, mouseDrag, undoAll } from '../board.mjs'
import { penEntries, penValuesNoColor } from '../pen.mjs'
import { stable } from '../settle.mjs'
import { chromiumOnly, useBrowser } from '../session.mjs'

// SudokuPad calls `clickCell` only for a press that moved less than `App.DoubleInputDistance` (6 px), and a pen line needs about 0.7 of a cell, so a press between the two did nothing.
const SLIDE = 7
const TARGETS = {
  'cell centre': { cell: [4, 4], at: (page) => cellCentre(page, 4, 4), cycle: ['5', '6', 'z'], slide: [SLIDE, 0] },
  'edge right of (4,4)': { cell: [3, 3], at: extras.edgeRight, cycle: ['3', 'j', 'h', 'i'], slide: [0, SLIDE] },
  'inner corner (4,4)': { cell: [2, 2], at: extras.innerCorner, cycle: ['u', 'x'], slide: [SLIDE, 0] }
}

const browser = useBrowser()

describe('a press that slides past SudokuPad\'s click distance steps the cycle as a click does', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await extras.open(browser()))
  })
  after(async () => { await context.close() })

  async function slide (from, /** @type {number[]} */ [dx, dy]) {
    await p.mouse.move(...from)
    await p.mouse.down()
    await p.mouse.move(from[0] + dx / 2, from[1] + dy / 2)
    await p.mouse.move(from[0] + dx, from[1] + dy)
    await p.mouse.up()
    await p.mouse.move(5, 5)
  }

  // Presses on the centre of (4,4), holds Shift and slides past the click distance, ready to be released.
  async function slideHoldingShift () {
    const [x, y] = await cellCentre(p, 4, 4)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.keyboard.down('Shift')
    await p.mouse.move(x + SLIDE, y, { steps: 2 })
  }

  for (const [name, { cell, at, cycle, slide: way }] of Object.entries(TARGETS)) {
    it(`${name}: clicks to the last shape, then a ${SLIDE} px slide erases it, and one undo brings it back`, async () => {
      await undoAll(p)
      await p.locator('.tool-pen button[data-key="1"]').click()
      const from = await at(p)
      for (const value of cycle) {
        await p.mouse.click(...from)
        assert.deepEqual(await stable(() => extras.shown(p, cell)), { held: [value], drawn: 1 }, `click to ${value}`)
      }
      await slide(from, way)
      assert.deepEqual(await stable(() => extras.shown(p, cell)), { held: [], drawn: 0 }, 'the slid press erased the last shape')
      await p.click('#control-undo')
      assert.deepEqual(await stable(() => extras.shown(p, cell)), { held: [cycle.at(-1)], drawn: 1 }, 'one undo brings the shape back')
    })

    it(`${name}: a ${SLIDE} px slide on an empty target places the first shape`, async () => {
      await undoAll(p)
      await slide(await at(p), way)
      assert.deepEqual(await stable(() => extras.shown(p, cell)), { held: [cycle[0]], drawn: 1 })
    })
  }

  // Nothing is placed by the click that follows a release, so a negative check reads after the page has stopped changing.
  const nothing = async () => assert.deepEqual(await stable(() => penEntries(p)), [])

  it('a real line drag still draws a line and no mark', async () => {
    await undoAll(p)
    await p.locator('.tool-pen button[data-key="1"]').click()
    await mouseDrag(p, [[4.5, 4.5], [4.5, 5.5]])
    assert.deepEqual((await stable(() => penEntries(p))).map((entry) => entry.split(':')[1][0]), ['1'], 'one line stroke and no mark')
  })

  it('a slide from a cell centre that ends on the edge beside it changes nothing', async () => {
    await undoAll(p)
    const [x, y, size] = await cellCentre(p, 4, 4)
    await slide([x, y], [size / 2, 0])
    await nothing()
  })

  it('a press that leaves its cell centre and comes back changes nothing', async () => {
    await undoAll(p)
    const [x, y, size] = await cellCentre(p, 4, 4)
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + size / 2, y)
    await p.mouse.move(x + SLIDE, y)
    await p.mouse.up()
    await nothing()
  })

  it('a slid press that a held Shift turns into another tool changes nothing', async () => {
    await undoAll(p)
    await slideHoldingShift()
    await p.mouse.up()
    await p.keyboard.up('Shift')
    await nothing()
  })

  // The two releases are sent together and Playwright does not fix which lands first, so the test repeats to meet the order where Shift's keyup follows the mouseup within one task (#2114).
  // Playwright's Firefox delivers Shift's keyup first every time (#2083), which is the next test's order.
  it('a slid press whose Shift and mouse button are let go together changes nothing', chromiumOnly('Playwright\'s Firefox never delivers the mouseup first'), async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await undoAll(p)
      await slideHoldingShift()
      await Promise.all([p.mouse.up(), p.keyboard.up('Shift')])
      await nothing()
    }
  })

  it('a slid press whose Shift is let go before the mouse button places the first shape', async () => {
    await undoAll(p)
    await slideHoldingShift()
    await p.keyboard.up('Shift')
    await p.mouse.up()
    assert.deepEqual(await stable(() => extras.shown(p, [4, 4])), { held: ['5'], drawn: 1 })
  })

  it('with the corner boxes unticked, a line along one cell side draws the line and no edge mark', async () => {
    await p.evaluate(([key, boxes]) => Framework.setData(key, Object.fromEntries(boxes.map((box) => [box, false]))), [extras.MARKS_DATA_KEY, ['cornerX', 'cornerCircle']])
    await extras.reload(p)
    await undoAll(p)
    await p.locator('.tool-pen button[data-key="1"]').click()
    await mouseDrag(p, [[4.03, 5], [4.97, 5]])
    assert.deepEqual(await stable(() => penValuesNoColor(p)), ['7'], 'the line `7` and no edge mark')
  })
})
