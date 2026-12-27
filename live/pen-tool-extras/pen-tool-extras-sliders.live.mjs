// SudokuPad cancels the mouse moves of a press outside the grid, which stops the browser dragging a thumb unless the script keeps the move from it.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { readUntil } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { redoDepth, undoDepth } from '../board.mjs'
import { drag, openPenTool, penEntries } from '../pen.mjs'
import { gotoPuzzle, startPuzzle } from '../page.mjs'
import { puzzleData, puzzleIdFor } from '../puzzles.mjs'

const SLIDERS = '.pen-tool-extras-sliders'
const THICKNESS = '#pen-tool-extras-thickness'
const OPACITY = '#pen-tool-extras-opacity'

const browser = useBrowser()

describe('Pen Tool Extras\' sliders drag from the track', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await extras.open(browser(), { contextOptions: { viewport: { width: 1280, height: 720 } } }))
    await p.locator(SLIDERS).waitFor({ state: 'visible' })
  })
  after(async () => { await context.close() })

  const valueOf = (selector) => p.evaluate((s) => Number(document.querySelector(s).value), selector)

  // Leaves the mouse button down, so the caller reads the value mid-drag.
  async function dragTrack (selector, from, to) {
    const box = await p.locator(selector).boundingBox()
    const at = (fraction) => [box.x + box.width * fraction, box.y + box.height / 2]
    await p.mouse.move(...at(from))
    await p.mouse.down()
    await p.mouse.move(...at(to), { steps: 12 })
  }

  for (const [name, selector] of [['Thickness', THICKNESS], ['Opacity', OPACITY]]) {
    it(`a press on the ${name} track away from the thumb and a drag across make the value follow the pointer`, async () => {
      const { min, max } = await p.evaluate((s) => ({ min: Number(document.querySelector(s).min), max: Number(document.querySelector(s).max) }), selector)
      const range = max - min
      await dragTrack(selector, 0.1, 0.9)
      await readUntil(() => valueOf(selector), (v) => v >= min + range * 0.8)
      await p.mouse.up()
      await dragTrack(selector, 0.9, 0.2)
      await readUntil(() => valueOf(selector), (v) => v <= min + range * 0.3)
      await p.mouse.up()
    })
  }
})

// SudokuPad's pen takes a press up to one cell past the grid's edge. On a 4x4 a cell is wide enough to reach well into the panel's sliders.
describe('Pen Tool Extras\' sliders beside a 4x4 grid', { concurrency: false }, () => {
  let context, p

  before(async () => {
    ;({ context, p } = await extras.open(browser(), { contextOptions: { viewport: { width: 1920, height: 1080 } }, mode: 'document-idle' }))
    const id = await puzzleIdFor(p, puzzleData({ id: 'live-pen-sliders-4x4', rows: 4, cols: 4, boxRows: 2, boxCols: 2 }))
    await gotoPuzzle(p, new URL(`/${id}`, p.url()).href)
    await startPuzzle(p)
    await p.evaluate(() => Framework.setSetting('toolpen', true))
    await openPenTool(p)
    await p.locator(SLIDERS).waitFor({ state: 'visible' })
    for (const row of [0.5, 1.5]) await drag(p, [[row, 0.5], [row, 2.5]])
    await p.click('#control-undo')
  })
  after(async () => { await context.close() })

  const board = async () => ({ marks: await penEntries(p), undo: await undoDepth(p), redo: await redoDepth(p) })
  const valueOf = (selector) => p.locator(selector).inputValue()

  for (const [name, selector] of [['Thickness', THICKNESS], ['Opacity', OPACITY]]) {
    it(`a press or a drag along the ${name} slider changes the value and draws no mark, and Redo is kept`, async () => {
      const before = await board()
      assert.equal(before.redo > 0 && before.marks.length > 0, true, `a line is drawn and one undone: ${JSON.stringify(before)}`)
      const { x, y, width, height } = await p.locator(selector).boundingBox()
      const at = (fraction) => [x + width * fraction, y + height / 2]
      for (const fraction of [0.02, 0.15, 0.3, 0.45, 0.6, 0.8, 0.98]) {
        const was = await valueOf(selector)
        await p.mouse.click(...at(fraction))
        assert.notEqual(await valueOf(selector), was, `the press at ${fraction} moved the thumb`)
        // A press on the resting thumb, which moves nothing.
        await p.mouse.click(...at(fraction))
        assert.deepEqual(await board(), before, `a press at ${fraction} of the slider`)
      }
      await p.mouse.move(...at(0.05))
      await p.mouse.down()
      await p.mouse.move(...at(0.9), { steps: 12 })
      await p.mouse.up()
      assert.deepEqual(await board(), before, 'a drag along the slider')
    })
  }
})
