// A touch screen stays untested.
/* global Framework, ToolPen */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { dialogButton } from '../settings.mjs'
import { cellCentre, mouseDrag, restart } from '../board.mjs'
import { PAGE_ONE, draw as drawLine, goToPenPage, openPenTool } from '../pen.mjs'
import { setInputValue } from '../input.mjs'
import { settle } from '../settle.mjs'
import { IS_FIREFOX, useBrowser } from '../session.mjs'
import { closeExtrasEditorWith, openExtrasEditor } from '../scripts.mjs'
import { decode } from '../pixels.mjs'

const OUTLINE_KEY = 'PenColor_outline'
const OPACITY_KEY = 'PenColor_opacity'
const THICKNESS_KEY = 'PenColor_thickness'
// Measured: the outline of width 0.5 ends by 4.5 units from the line's middle (3 out, plus its soft edge), width 2 is at half strength at 5.5 and fades out by 6, widths 3 and 4 fade out by 6.5, and 14 is clear of every width; 3 units out is outline at the default width of 1.
const OUTLINE_UNITS = 3
const WIDE_UNITS = 5.5
const PAST_NARROW_UNITS = 4.5
const CLEAR_UNITS = 14
const OUTLINE_WIDTH_KEY = 'PenColor_outlinewidth'
const DASH_KEY = 'PenColor_dash'

const browser = useBrowser()

describe('Pen Tool Extras outline: injected after Start Puzzle', { concurrency: false }, () => {
  let context, p, errors, read, editor

  const saved = (key) => read((k) => Framework.getData(k), key)
  const outlineBox = () => editor().locator('input[data-box="outline"]')
  const layerFilter = () => read(() => window.getComputedStyle(document.querySelector('#cell-pen')).filter)
  const { OUTLINE_FILTER_ID } = extras.scriptExports
  const FILTER_ON = `url("#${OUTLINE_FILTER_ID}")`

  const drawCenterOnlyLine = async (row = 8, page = 0) => {
    await openPenTool(p)
    for (let i = 0; i < page; i++) await p.click('.pen-tool-extras-page')
    await read(() => { ToolPen.tool.lineMode = 'centeronly' })
    const [, , width] = await cellCentre(p, row, 3)
    await drawLine(p, row, { col: 3, dx: 2 * width, dy: 0, steps: 8 })
    await p.mouse.move(5, 5)
  }

  const brightnessAbove = async (units, row = 8) => {
    const geometry = await read((row) => {
      const box = Framework.app.puzzle.cells.find((c) => c.row === row && c.col === 4).elem.getBoundingClientRect()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, perUnit: box.width / 64 }
    }, row)
    const y = geometry.y - units * geometry.perUnit
    const png = await p.screenshot({ clip: { x: geometry.x, y: Math.floor(y), width: 1, height: 2 } })
    return decode(png).data[0]
  }

  const reload = () => extras.reload(p)
  const clearSaved = () => read((keys) => keys.forEach((k) => Framework.removeData(k)), [OUTLINE_KEY, OUTLINE_WIDTH_KEY, OPACITY_KEY, THICKNESS_KEY, DASH_KEY])
  const widthSlider = () => editor().locator('input[data-setting="outlineWidth"]')
  const setWidth = (value) => setInputValue(widthSlider(), value)

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser()))
    ;({ read, editor } = extras.tools(p))
    await clearSaved()
    await drawCenterOnlyLine()
  })
  after(async () => {
    await clearSaved()
    await context.close()
  })

  const widthRow = () => editor().locator('[data-row="outlineWidth"]')

  it('is on by default at width 1 with nothing saved: the filter on the pen layer, the filter in the page, the box ticked and white beside the line', async () => {
    assert.equal(await saved(OUTLINE_KEY), null)
    assert.equal(await saved(OUTLINE_WIDTH_KEY), null)
    assert.equal(await layerFilter(), FILTER_ON)
    assert.equal(await read(() => document.getElementById('pen-tool-extras-outline-holder') !== null), true)
    await extras.back(p, '#000')
    assert.equal(await brightnessAbove(OUTLINE_UNITS) > 100, true, 'white beside the line')
    assert.equal(await brightnessAbove(CLEAR_UNITS), 0, 'black beyond the outline')
    await extras.unback(p)
    await openExtrasEditor(p)
    assert.equal(await outlineBox().isChecked(), true)
    assert.equal(await widthSlider().inputValue(), '1')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('Outline width is a line under the box in the slider column, hidden at once while the box is unticked and back when it is ticked; the slider keeps its value', async () => {
    await openExtrasEditor(p)
    assert.equal(await widthRow().isVisible(), true)
    await setWidth(3)
    const column = (locator) => locator.evaluate((el) => Math.round(el.getBoundingClientRect().x))
    assert.equal(await column(widthSlider()), await column(editor().locator('input[data-setting="thickness"]')), 'in the column of the Line settings sliders')
    assert.equal(await column(widthSlider()), await column(editor().locator('input[data-setting="dash"]')), 'in the column of the Line styles sliders')
    const boxBelow = await outlineBox().evaluate((el) => el.getBoundingClientRect().bottom)
    assert.equal((await widthRow().boundingBox()).y >= boxBelow - 1, true, 'under the box, not beside it')
    await outlineBox().uncheck()
    assert.equal(await widthRow().isVisible(), false)
    await outlineBox().check()
    assert.equal(await widthRow().isVisible(), true)
    assert.equal(await widthSlider().inputValue(), '3')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('Cancel leaves it on and Save with the box unticked turns it off for the line already drawn and stores an explicit false that survives a reload', async () => {
    await extras.back(p, '#000')
    await openExtrasEditor(p)
    await outlineBox().uncheck()
    await closeExtrasEditorWith(p, 'Cancel')
    assert.equal(await layerFilter(), FILTER_ON)
    assert.equal(await saved(OUTLINE_KEY), null)
    await openExtrasEditor(p)
    await outlineBox().uncheck()
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await settle(layerFilter, 'none'), 'none')
    assert.equal(await saved(OUTLINE_KEY), false)
    const beside = await brightnessAbove(OUTLINE_UNITS)
    assert.equal(beside < 100, true, `no white beside the line with no outline, read ${beside} (the line's own soft edge reads about 80 here, the outline about 140)`)
    await extras.unback(p)
    await reload()
    assert.equal(await layerFilter(), 'none')
    assert.equal(await read(() => document.getElementById('pen-tool-extras-outline-holder')), null)
    await openExtrasEditor(p)
    assert.equal(await outlineBox().isChecked(), false)
    assert.equal(await widthRow().isVisible(), false, 'the width line is hidden while the outline is off')
    await outlineBox().check()
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await settle(layerFilter, FILTER_ON), FILTER_ON)
    assert.equal(await saved(OUTLINE_KEY), null, 'on is the default and is not kept')
  })

  it('the Outline width slider is 0.5 to 4 at 1 by default; Cancel leaves the width, Save applies it to the line already drawn and saves it, and Restore defaults then Save puts back 1', async () => {
    await extras.back(p, '#000')
    await openExtrasEditor(p)
    assert.deepEqual(await widthSlider().evaluate((el) => [el.min, el.max, el.step, el.value]), ['0.5', '4', '0.5', '1'])
    await setWidth(4)
    await closeExtrasEditorWith(p, 'Cancel')
    assert.equal(await brightnessAbove(WIDE_UNITS), 0, 'Cancel left the width at 1')
    await openExtrasEditor(p)
    assert.equal(await widthSlider().inputValue(), '1', 'the dialog opens at the width in force')
    await setWidth(4)
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await saved(OUTLINE_WIDTH_KEY), 4)
    assert.equal(await settle(() => brightnessAbove(WIDE_UNITS).then((v) => v > 100), true), true, 'white 5.5 units out at width 4')
    const wideAt4 = await brightnessAbove(WIDE_UNITS)
    assert.equal(await brightnessAbove(CLEAR_UNITS), 0, 'black beyond width 4')
    await openExtrasEditor(p)
    await setWidth(2)
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await settle(() => brightnessAbove(4).then((v) => v > 100), true), true, 'white 4 units out at width 2, where width 1 reads black')
    const wideAt2 = await brightnessAbove(WIDE_UNITS)
    assert.equal(wideAt2 < wideAt4, true, `5.5 units out reads ${wideAt4} at width 4 and ${wideAt2} at width 2: the saved width, not a fixed one, reaches the drawing`)
    await openExtrasEditor(p)
    await setWidth(0.5)
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await settle(() => brightnessAbove(PAST_NARROW_UNITS), 0), 0, 'black 4.5 units out at width 0.5')
    assert.equal(await brightnessAbove(OUTLINE_UNITS) > 100, true, 'width 0.5 still draws: white 3 units out, where no outline reads about 80')
    await openExtrasEditor(p)
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await widthSlider().inputValue(), '1')
    assert.equal(await outlineBox().isChecked(), true)
    await closeExtrasEditorWith(p, 'Cancel')
    assert.equal(await saved(OUTLINE_WIDTH_KEY), 0.5, 'Restore defaults waits for Save')
    await openExtrasEditor(p)
    await outlineBox().uncheck()
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await outlineBox().isChecked(), true, 'Restore defaults ticks an unticked box')
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await saved(OUTLINE_WIDTH_KEY), null, 'the default width is not kept')
    assert.equal(await settle(() => brightnessAbove(OUTLINE_UNITS).then((v) => v > 100), true), true)
    await extras.unback(p)
  })

  it('the outline fades with the opacity slider: the pixel beside a line is brighter at 100 than at 40', async () => {
    await read(([k]) => Framework.setData(k, 100), [OPACITY_KEY])
    await reload()
    await extras.back(p, '#000')
    const solid = await brightnessAbove(OUTLINE_UNITS)
    await read(([k]) => Framework.setData(k, 40), [OPACITY_KEY])
    await reload()
    await extras.back(p, '#000')
    const faded = await brightnessAbove(OUTLINE_UNITS)
    await extras.unback(p)
    await read(([k]) => Framework.removeData(k), [OPACITY_KEY])
    assert.equal(solid > faded && faded > 0, true, `solid ${solid}, faded ${faded}`)
  })

  it('stays on over a reload, and the drag highlight is not in the outlined layer', async () => {
    await reload()
    assert.equal(await settle(layerFilter, FILTER_ON), FILTER_ON)
    await openPenTool(p)
    await p.locator('.tool-pen button[data-key="1"]').click()
    const [x, y] = await read(() => {
      const box = Framework.app.puzzle.cells.find((c) => c.row === 6 && c.col === 4).elem.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    })
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + 110, y + 10, { steps: 6 })
    const hint = await read(() => {
      const el = document.querySelector('.penhint')
      const filters = []
      for (let e = el; e && e.nodeType === 1; e = e.parentElement) filters.push(window.getComputedStyle(e).filter)
      return { found: el !== null, inPenLayer: el !== null && el.closest('#cell-pen') !== null, filters: [...new Set(filters)] }
    })
    await p.mouse.up()
    assert.deepEqual(hint, { found: true, inPenLayer: false, filters: ['none'] })
  })

  it('Restore defaults then Save turns it on at width 1 and clears the saved values; settings saved without the fields load with it on at width 1', async () => {
    await read(([k, w]) => { Framework.setData(k, false); Framework.setData(w, 3) }, [OUTLINE_KEY, OUTLINE_WIDTH_KEY])
    await reload()
    assert.equal(await layerFilter(), 'none')
    await openExtrasEditor(p)
    assert.equal(await outlineBox().isChecked(), false)
    // As another tab saves it: this one still holds the default.
    await read(([k]) => Framework.setData(k, 9), [THICKNESS_KEY])
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await outlineBox().isChecked(), true)
    assert.equal(await widthSlider().inputValue(), '1')
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await settle(layerFilter, FILTER_ON), FILTER_ON)
    assert.equal(await saved(OUTLINE_KEY), null)
    assert.equal(await saved(OUTLINE_WIDTH_KEY), null)
    assert.equal(await saved(THICKNESS_KEY), null, 'a setting another tab saved is restored too (#2159)')
    await read(([k]) => Framework.setData(k, 9), [THICKNESS_KEY])
    await reload()
    assert.equal(await layerFilter(), FILTER_ON)
    await read(([k]) => Framework.setData(k, 5), [OUTLINE_WIDTH_KEY])
    await reload()
    await openExtrasEditor(p)
    assert.equal(await widthSlider().inputValue(), '1')
    await closeExtrasEditorWith(p, 'Cancel')
    await clearSaved()
  })

  it('a mark much thinner than the outline still gets the outline: page 2 dots at Thickness 1 are white 3 units out at width 4 (it reaches 4.5 from the middle of a dot) and 2 units out at width 3', async () => {
    const DOT_ROW = 3
    await read(([t, d, o, w, op]) => { Framework.setData(t, 1); Framework.setData(d, 0); Framework.setData(o, true); Framework.setData(w, 4); Framework.setData(op, 100) }, [THICKNESS_KEY, DASH_KEY, OUTLINE_KEY, OUTLINE_WIDTH_KEY, OPACITY_KEY])
    await reload()
    await drawCenterOnlyLine(DOT_ROW, 1)
    await extras.back(p, '#000')
    assert.equal(await settle(() => brightnessAbove(OUTLINE_UNITS, DOT_ROW).then((v) => v > 200), true), true, 'white 3 units above the dots at width 4')
    await extras.unback(p)
    await read(([w]) => Framework.setData(w, 3), [OUTLINE_WIDTH_KEY])
    await reload()
    await extras.back(p, '#000')
    assert.equal(await settle(() => brightnessAbove(2, DOT_ROW).then((v) => v > 200), true), true, 'white 2 units above the dots at width 3 (a dot edge is 0.5 out, so the outline reaches 3.5 from its middle, and the pixel may sit between two dots 5 units apart)')
    await extras.unback(p)
    await clearSaved()
  })

  // Firefox leaves a removed stroke on the screen until the filter changes (#2347). No screenshot shows it, since taking one repaints the page, so this counts the filter's changes.
  it('in Firefox the outline filter changes once for each undo, redo, erase or restart that takes strokes off, one or two, and not for a stroke drawn on cells with none; in Chromium it never changes', async () => {
    const ONCE = IS_FIREFOX ? 1 : 0
    const strokes = () => read(() => document.querySelectorAll('#cell-pen .cell-pen').length)
    const changesIn = async (act, left) => {
      await read((id) => {
        window.filterChanges = 0
        window.filterWatch?.disconnect()
        window.filterWatch = new window.MutationObserver((records) => { window.filterChanges += records.length })
        window.filterWatch.observe(document.getElementById(id), { attributes: true })
      }, OUTLINE_FILTER_ID)
      await act()
      assert.equal(await settle(strokes, left), left)
      return read(() => window.filterChanges)
    }
    // A player's copy starts before Start Puzzle, and the pen layer is looked up once, at the start: it must be there by then.
    await extras.reload(p, { mode: 'document-idle' })
    await goToPenPage(p, PAGE_ONE)
    await restart(p)
    assert.equal(await settle(strokes, 0), 0)
    const [x, y] = await cellCentre(p, 2, 4)
    // Each drag starts on a cell no drag before it started on: SudokuPad takes two quick presses on one spot as a double press.
    assert.equal(await changesIn(() => drawCenterOnlyLine(2), 2), 0, 'drawn')
    assert.equal(await changesIn(() => p.click('#control-undo'), 0), ONCE, 'Undo')
    assert.equal(await changesIn(() => p.click('#control-redo'), 2), 0, 'Redo that draws')
    assert.equal(await changesIn(() => p.mouse.click(x, y, { button: 'right' }), 0), ONCE, 'right click erase')
    assert.equal(await changesIn(() => p.click('#control-undo'), 2), 0, 'Undo that draws')
    assert.equal(await changesIn(() => p.click('#control-redo'), 0), ONCE, 'Redo that erases')
    assert.equal(await changesIn(() => drawCenterOnlyLine(3), 2), 0, 'drawn again')
    assert.equal(await changesIn(() => mouseDrag(p, [[3.5, 5.5], [3.5, 3.5]]), 0), ONCE, 'erased by drawing over it')
    assert.equal(await changesIn(() => mouseDrag(p, [[5.5, 3.5], [5.5, 4.5]]), 1), 0, 'one stroke drawn')
    assert.equal(await changesIn(() => restart(p), 0), ONCE, 'restart')
  })

  it('with White outlines off a stroke is drawn and undone with no filter on the page (the last check here reads the page errors)', async () => {
    await read(([k]) => Framework.setData(k, false), [OUTLINE_KEY])
    await extras.reload(p, { mode: 'document-idle' })
    assert.equal(await read((id) => document.getElementById(id), OUTLINE_FILTER_ID), null)
    await goToPenPage(p, PAGE_ONE)
    await drawCenterOnlyLine(7)
    await p.click('#control-undo')
    const strokes = () => read(() => document.querySelectorAll('#cell-pen .cell-pen').length)
    assert.equal(await settle(strokes, 0), 0)
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})
