// #1639: with the box ticked, a drag that starts on a pen line draws in that line's pen, and SudokuPad erases and draws with it as
// usual. The selected pen is another one throughout. A drag from a mark and no line draws in the selected pen (#1785).
/* global Framework */
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { captureConsoleErrors, restartPuzzle } from '../page.mjs'
import { clickAt, colorCell, gridPoint, mouseDrag } from '../board.mjs'
import { drag, openPenTool, penEntries, PAGE_TWO, PAGE_THREE, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { closeExtrasEditorWith, openExtrasEditor } from '../scripts.mjs'

const KEY = 'PenColor_dragcolor'
const KEYS = ['PenColor_pen', 'PenColor_colors', 'ToolPen_color', KEY]
const LABEL = 'Drag from a line uses its color'

const browser = useBrowser()

describe('a drag from a line takes its pen', { concurrency: false }, () => {
  let context, p, errors, read, editor

  // The pen each entry was drawn with: the last character of `r,c:<value><pen>`.
  const pens = (entries) => [...new Set(entries.map((entry) => entry.slice(-1)))].sort()
  const added = async (before) => (await penEntries(p)).filter((entry) => !before.includes(entry))
  const selected = () => read(() => ({
    tool: document.querySelector('.tool-pen button.current')?.getAttribute('data-value'),
    saved: String(Framework.getData('ToolPen_color'))
  }))

  const setBox = async (ticked) => {
    await openExtrasEditor(p)
    await editor().getByLabel(LABEL).setChecked(ticked)
    await closeExtrasEditorWith(p, 'Save')
  }

  // SudokuPad reads a second press on one spot soon after the first as a double input, which starts no drag; a click off the grid ends that.
  const apart = () => p.mouse.click(5, 5)

  // A line along row 2 from column 2 to column 4, drawn with the pen of button `key` on `page`, and then button 1 of page 1 selected.
  const lineThenPenOne = async (page, key) => {
    await selectPenOnPage(p, page, key)
    await drag(p, [[2.5, 2.5], [2.5, 4.5]])
    const line = await penEntries(p)
    await selectPenOnPage(p, 1, 1)
    await apart()
    return line
  }

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser(), { seed: captureConsoleErrors }))
    ;({ read, editor } = extras.tools(p))
    await read((keys) => keys.forEach((k) => Framework.removeData(k)), KEYS)
  })
  beforeEach(async () => {
    await restartPuzzle(p)
    await openPenTool(p)
  })
  after(async () => {
    await read((keys) => keys.forEach((k) => Framework.removeData(k)), KEYS)
    await context.close()
  })

  it('the box is unticked on a fresh install, and a drag from a line then draws in the selected pen', async () => {
    await openExtrasEditor(p)
    assert.equal(await editor().getByLabel(LABEL).isChecked(), false)
    await closeExtrasEditorWith(p, 'Cancel')
    const line = await lineThenPenOne(1, 3)
    await drag(p, [[2.5, 3.5], [4.5, 3.5]])
    assert.deepEqual(pens(await added(line)), ['1'])
  })

  /** @type {[number, number, string, string][]} */
  const lines = [[1, 3, '3', 'a solid'], [2, 3, PAGE_TWO[2], 'a dashed'], [3, 3, `${PAGE_THREE[2]}mo`, 'an arrow']]
  for (const [page, key, chars, kind] of lines) {
    it(`a drag off ${kind} line draws in its pen, in one undo step, and leaves the selected pen selected`, async () => {
      await setBox(true)
      const line = await lineThenPenOne(page, key)
      await drag(p, [[2.5, 3.5], [4.5, 3.5]])
      const branch = await added(line)
      assert.equal(branch.length, 2, `two segments: ${branch}`)
      assert.ok(pens(branch).every((c) => chars.includes(c)), `drawn with ${pens(branch)}`)
      assert.deepEqual(await selected(), { tool: '1', saved: '1' })
      await p.click('#control-undo')
      assert.deepEqual(await settle(() => penEntries(p), line), line)
      // and a drag from an empty cell is back to the selected pen
      await openPenTool(p)
      await drag(p, [[6.5, 2.5], [6.5, 4.5]])
      assert.deepEqual(pens(await added(line)), ['1'])
    })
  }

  it('a drag along the pressed line erases it, in one undo step', async () => {
    await setBox(true)
    const line = await lineThenPenOne(1, 3)
    await drag(p, [[2.5, 2.5], [2.5, 4.5]])
    assert.deepEqual(await penEntries(p), [])
    await p.click('#control-undo')
    assert.deepEqual(await settle(() => penEntries(p), line), line)
  })

  it('the preview shows the pressed line\'s pen', async () => {
    await setBox(true)
    await lineThenPenOne(1, 3)
    await p.mouse.move(...await gridPoint(p, [2.5, 3.5]))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [4.5, 3.5]), { steps: 8 })
    const hint = await read(() => document.querySelector('.penhint')?.getAttribute('class'))
    await p.mouse.up()
    assert.equal(hint, 'penhint pencolor-3')
  })

  // Each mark is put down by clicks with pen 3: a cell's circle, cross and dot are one, two and three clicks in its middle.
  /** @type {[string, [number, number], number][]} */
  const marks = [['a cell circle', [2.5, 2.5], 1], ['a cell cross', [2.5, 2.5], 2], ['a cell dot', [2.5, 2.5], 3], ['an edge mark', [2.5, 3.0], 1], ['a corner mark', [3.0, 3.0], 1]]
  for (const [name, at, clicks] of marks) {
    it(`a drag from ${name} and no line draws in the selected pen`, async () => {
      await setBox(true)
      await selectPenOnPage(p, 1, 3)
      for (let i = 0; i < clicks; i++) {
        const held = JSON.stringify(await penEntries(p))
        await clickAt(p, at)
        assert.equal(await settle(async () => JSON.stringify(await penEntries(p)) !== held, true), true)
        await apart()
      }
      const mark = await penEntries(p)
      await selectPenOnPage(p, 1, 1)
      await apart()
      await drag(p, [at, [at[0] + 2, at[1]]])
      const line = await added(mark)
      assert.ok(line.length > 0)
      assert.deepEqual(pens(line), ['1'])
    })
  }

  it('a cell colored with the color tool is no line: a drag from it draws in the selected pen', async () => {
    await setBox(true)
    await colorCell(p, [2, 2], '3')
    await openPenTool(p)
    await selectPenOnPage(p, 1, 1)
    await drag(p, [[2.5, 2.5], [4.5, 2.5]])
    assert.deepEqual(pens(await penEntries(p)), ['1'])
  })

  it('a press on a line released without leaving it clicks with the selected pen, as it does with the box off', async () => {
    const clicked = async (ticked) => {
      await restartPuzzle(p)
      await openPenTool(p)
      await setBox(ticked)
      const line = await lineThenPenOne(1, 3)
      await clickAt(p, [2.5, 3.5])
      return settle(async () => (await added(line)).length > 0, true).then(() => added(line))
    }
    const off = await clicked(false)
    assert.deepEqual(pens(off), ['1'])
    assert.deepEqual(await clicked(true), off)
  })

  it('a drag that slides a little on a line, too short to draw, clicks with the selected pen', async () => {
    await setBox(true)
    const line = await lineThenPenOne(1, 3)
    await mouseDrag(p, [[2.5, 3.5], [2.5, 3.75]])
    await settle(async () => (await added(line)).length > 0, true)
    assert.deepEqual(pens(await added(line)), ['1'])
  })

  it('logs no console error', () => assert.deepEqual(errors, []))
})
