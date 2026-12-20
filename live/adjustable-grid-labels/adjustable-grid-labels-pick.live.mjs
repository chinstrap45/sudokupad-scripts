/* global Framework, ToolPen */
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { collectWarnings, openPage } from '../page.mjs'
import { gridPoint, undoDepth } from '../board.mjs'
import { draw, penEntries, openPenTool } from '../pen.mjs'
import { installAll, loadInPlace, openPuzzleId, puzzleIdFor } from '../puzzles.mjs'
import { reloadWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { COLOR_BY_DIGIT_BUTTON, labelOn } from '../scripts.mjs'
import { BUTTON, closeClean, DARK_PAGE_COLOR_VAR, expectedLabels, FILE as GRID, FRAME_ID, GROUP_ID, MENU, openMenu, PICK_LINE, PICK_PREFIX, PLAIN, readLabels, RING, sidesOf, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'

const PICKING = 'html.adjustable-grid-labels-picking'
const PRESS_CLAIMED = 'data-sudokupad-scripts-press-claimed'
const LINE_MODE_BUTTON = '.pen-tool-extras-mode'
const SHADE = '.adjustable-grid-labels-shade'
// A point on the bottom bar, off the board.
const OFF_BOARD = /** @type {[number, number]} */ ([600, 880])
const PEN = 'pen-tool-extras.user.js'
const browser = useBrowser()

const expectedFor = ([row, col], rows = 11, cols = 11) => expectedLabels({ rows, cols, r1c1: [row, col] })
const sidesNow = async (p) => sidesOf(await readLabels(p))
const labelsAre = (p, want) => settle(() => sidesNow(p), want)
const storedKeys = (p) => p.evaluate(() => Object.keys(window.localStorage).filter((k) => /AdjustableGridLabels_pick/.test(k)).sort())
const startPick = async (p) => {
  await openMenu(p)
  await p.locator(`${MENU} [data-act="pick"]`).click()
  await p.locator(MENU).waitFor({ state: 'detached' })
  await p.locator(PICK_LINE).waitFor({ state: 'visible' })
}
const pickModeEnded = (p) => p.locator(PICK_LINE).waitFor({ state: 'detached' })
const pressCell = async (p, row, col, options) => p.mouse.click(...await gridPoint(p, [row + 0.5, col + 0.5]), options)
const hoverCell = async (p, row, col) => p.mouse.move(...await gridPoint(p, [row + 0.5, col + 0.5]))
// The pick's shade in cells: `[row, col, rows, cols]`, or null with none on the board.
const shaded = (p) => p.evaluate((selector) => {
  const size = Framework.app.svgRenderer.constructor.CellSize
  const rects = [...document.querySelectorAll(selector)]
  if (rects.length > 1) return rects.length
  return rects[0] ? ['y', 'x', 'height', 'width'].map((name) => Number(rects[0].getAttribute(name)) / size) : null
}, SHADE)
const shadeIs = async (p, want) => assert.deepEqual(await settle(() => shaded(p), want), want)
// The line's box against the labels' on screen, its own left edge, and how light its fill is (0 to 255).
const linePlacement = (p) => p.evaluate(([lineSelector, groupId]) => {
  const line = document.querySelector(lineSelector)
  const [box, labels] = [line, document.getElementById(groupId)].map((e) => e.getBoundingClientRect())
  const [r, g, b] = window.getComputedStyle(line).backgroundColor.match(/\d+/g).map(Number)
  return { gap: Math.round(labels.top - box.bottom), offCentre: Math.round((box.left + box.right) / 2 - (labels.left + labels.right) / 2), left: Math.round(box.left), light: (r + g + b) / 3 }
}, [PICK_LINE, GROUP_ID])
const board = (p) => p.evaluate(() => JSON.stringify({
  cells: Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours, c.pen]),
  selected: Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`)
}))
const cursorOnBoard = (p) => p.evaluate(() => window.getComputedStyle(document.querySelector('#svgrenderer')).cursor)
const claimed = (p) => p.evaluate((name) => document.documentElement.hasAttribute(name), PRESS_CLAIMED)
const lineMode = (p) => p.evaluate(() => ToolPen.tool.lineMode)
// Every timer the page set before this call has run once it resolves, a zero-delay one included.
const timersRun = (p) => p.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))

describe('Adjustable Grid Labels\' pick, on an outer-ring grid', { concurrency: false }, () => {
  let context, p, errors

  afterEach(() => closeClean({ context, errors }))

  // Every script is installed at idle, `first` ahead of the rest; `patch` and `expectedSkips` plant a break, as `installAll` and `openPage` take them, and
  // `warned` takes the script's warnings.
  const open = async (data, /** @type {{ first?: string, patch?: Parameters<typeof installAll>[1], expectedSkips?: RegExp[], warned?: string[] }} */ { first = GRID, patch, expectedSkips, warned = [] } = {}) => {
    const seed = async (page) => {
      collectWarnings(page, warned, /^adjustable-grid-labels: /)
      await plantEarlierInstall(page)
      await installAll(page, patch, { first })
    }
    ;({ context, p, errors } = await openPage(browser(), { expectedSkips, seed }))
    const id = await puzzleIdFor(p, data)
    await openPuzzleId(p, id)
    await settle(async () => (await readLabels(p)).top.length, data === RING ? 11 : 9)
    return id
  }

  it('Choose r1c1… closes the menu and a press on a cell puts label 1 on its row and column; pick mode shows only while on', async () => {
    await open(RING)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.equal(await p.locator(PICK_LINE).count(), 0, 'no line before pick mode')
    await startPick(p)
    assert.equal(await p.locator(PICKING).count(), 1, 'the page is marked while picking')
    assert.equal(await cursorOnBoard(p), 'crosshair')
    assert.equal(await claimed(p), true, 'the shared marker is held')
    await pressCell(p, 3, 2)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 2])), expectedFor([3, 2]))
    assert.equal(await p.locator(PICK_LINE).count(), 0, 'the line is gone')
    assert.equal(await p.locator(PICKING).count(), 0, 'the mark is gone')
    assert.notEqual(await cursorOnBoard(p), 'crosshair')
    assert.equal(await claimed(p), false, 'the shared marker is released')
    assert.deepEqual((await storedKeys(p)).length, 2, 'the pick and the index are saved')
  })

  it('while picking, the cell under the pointer is filled and the labels count from it, with nothing saved; off the board and after Escape they are back', async () => {
    await open(RING)
    await startPick(p)
    assert.equal(await shaded(p), null, 'nothing is filled before the pointer is on a cell')
    await hoverCell(p, 3, 2)
    await shadeIs(p, [3, 2, 1, 1])
    assert.deepEqual(await p.locator(SHADE).evaluate((rect) => { const { fill, fillOpacity } = window.getComputedStyle(rect); return [fill, fillOpacity] }), ['rgb(106, 27, 154)', '0.3'], 'the bands\' own fill does not take the shade\'s')
    assert.deepEqual(await labelsAre(p, { ...expectedFor([3, 2]), r1c1: ['1', '1'] }), { ...expectedFor([3, 2]), r1c1: ['1', '1'] }, 'the numbers follow; the r1c1 attributes stay on what is picked')
    await hoverCell(p, 6, 7)
    await shadeIs(p, [6, 7, 1, 1])
    assert.deepEqual(await labelsAre(p, { ...expectedFor([6, 7]), r1c1: ['1', '1'] }), { ...expectedFor([6, 7]), r1c1: ['1', '1'] })
    assert.deepEqual(await storedKeys(p), [])
    await p.mouse.move(...OFF_BOARD)
    await shadeIs(p, null)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]), 'off the board')
    await hoverCell(p, 3, 2)
    await shadeIs(p, [3, 2, 1, 1])
    await p.keyboard.press('Escape')
    await pickModeEnded(p)
    await shadeIs(p, null)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]), 'after Escape')
  })

  it('a pick leaves no fill behind', async () => {
    await open(RING)
    await startPick(p)
    await pressCell(p, 3, 2)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 2])), expectedFor([3, 2]))
    assert.equal(await shaded(p), null)
  })

  it('Choose labelled cells… fills the cell under the pointer, keeps the first cell marked, and shades the rectangle from it to the pointer, with the labels unchanged', async () => {
    await open(RING)
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick-range"]`).click()
    await p.locator(PICK_LINE).waitFor({ state: 'visible' })
    await hoverCell(p, 6, 7)
    await shadeIs(p, [6, 7, 1, 1])
    await pressCell(p, 6, 7)
    await shadeIs(p, [6, 7, 1, 1])
    await hoverCell(p, 2, 9)
    await shadeIs(p, [2, 7, 5, 3])
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]))
    // The page turning light (this suite's pages have Dark Page on) redraws the labels in the middle of the range pick, and takes the dark frame off.
    await hoverCell(p, 2, 9)
    assert.equal(await p.locator(`#${FRAME_ID}`).count(), 1, 'the dark frame is up')
    await p.evaluate((name) => {
      document.body.style.setProperty(name, '#fff', 'important')
      // The labels look at the page again on a change of its elements, not of an attribute.
      document.head.append(document.createElement('style'))
    }, DARK_PAGE_COLOR_VAR)
    assert.equal(await settle(() => p.locator(`#${FRAME_ID}`).count(), 0), 0, 'the labels were redrawn')
    await shadeIs(p, [2, 7, 5, 3])
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]), 'a redraw leaves the numbers on what is picked')
    await p.mouse.move(...OFF_BOARD)
    await shadeIs(p, [6, 7, 1, 1])
    await pressCell(p, 2, 9)
    await pickModeEnded(p)
    await shadeIs(p, null)
  })

  it('the line of pick mode is light and sits on the top of the board, centred on it, also after the window changes size', async () => {
    await open(RING)
    await startPick(p)
    const boardTop = () => p.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, GROUP_ID)
    for (const size of [null, { width: 1600, height: 1100 }]) {
      if (size) {
        // SudokuPad fits the board some time after the resize, so wait until it has moved.
        const was = await boardTop()
        await p.setViewportSize(size)
        assert.equal(await settle(async () => await boardTop() !== was, true), true, 'the board moved')
      }
      const placed = await settle(async () => { const { gap, offCentre } = await linePlacement(p); return Math.abs(gap) <= 1 && Math.abs(offCentre) <= 1 }, true)
      assert.equal(placed, true, JSON.stringify(await linePlacement(p)))
      assert.ok((await linePlacement(p)).light > 200, JSON.stringify(await linePlacement(p)))
    }
  })

  it('in a window where the line is wider than twice the board\'s centre, the line starts at the window\'s left edge', async () => {
    await open(RING)
    await startPick(p)
    await p.setViewportSize({ width: 600, height: 500 })
    assert.equal(await settle(async () => (await linePlacement(p)).left, 0), 0, JSON.stringify(await linePlacement(p)))
  })

  it('the pick survives a reload and a visit to another puzzle and back; another puzzle has none', async () => {
    const ringId = await open(RING)
    await startPick(p)
    await pressCell(p, 0, 4)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]))
    await reloadWith(p, [])
    await settle(async () => (await readLabels(p)).top.length, 11)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]), 'after a reload')
    await openPuzzleId(p, await puzzleIdFor(p, PLAIN))
    assert.deepEqual(await labelsAre(p, expectedFor([0, 0], 9, 9)), expectedFor([0, 0], 9, 9), 'another puzzle has no pick')
    await openPuzzleId(p, ringId)
    assert.deepEqual(await labelsAre(p, expectedFor([0, 4])), expectedFor([0, 4]), 'back on the first puzzle')
    await loadInPlace(p, 'labels-ring-in-place', { source: ringId })
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]), 'a puzzle loaded in the tab has its own, none')
  })

  it('Reset returns label 1 to SudokuPad\'s rule, removes the saved row, and the attributes follow', async () => {
    await open(RING)
    await startPick(p)
    await pressCell(p, 5, 6)
    assert.deepEqual(await labelsAre(p, expectedFor([5, 6])), expectedFor([5, 6]))
    await openMenu(p)
    await p.locator(`${MENU} [data-act="reset"]`).click()
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.deepEqual(await storedKeys(p), [], 'no saved row and no index entry')
  })

  it('Escape ends pick mode with the labels and the saved value unchanged', async () => {
    await open(RING)
    await startPick(p)
    await p.keyboard.press('Escape')
    await pickModeEnded(p)
    assert.equal(await p.locator(PICKING).count(), 0)
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]))
    assert.deepEqual(await storedKeys(p), [])
  })

  it('a key other than Escape leaves pick mode on, and the next press on a cell picks it', async () => {
    await open(RING)
    await startPick(p)
    await p.keyboard.press('Shift')
    assert.equal(await p.locator(PICK_LINE).count(), 1, 'the line is still up')
    await pressCell(p, 2, 5)
    assert.deepEqual(await labelsAre(p, expectedFor([2, 5])), expectedFor([2, 5]))
  })

  it('a right press on a cell ends pick mode with nothing picked, no pen line erased and nothing else changed, with the pen tool on', async () => {
    await open(RING)
    await draw(p, 3, { col: 2 })
    const before = await board(p)
    const pens = await penEntries(p)
    assert.notDeepEqual(pens, [], 'a pen line runs through the pressed cell')
    const depth = await undoDepth(p)
    await startPick(p)
    await pressCell(p, 3, 3, { button: 'right' })
    await pickModeEnded(p)
    assert.equal(await claimed(p), false, 'the shared marker is released')
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]))
    assert.deepEqual(await storedKeys(p), [])
    assert.deepEqual(await penEntries(p), pens)
    assert.equal(await board(p), before)
    assert.equal(await undoDepth(p), depth)
  })

  it('a press on a cell picks it whatever element is on top of it', async () => {
    await open(RING)
    const [x, y] = await gridPoint(p, [3.5, 2.5])
    await p.evaluate(([left, top]) => {
      const cover = document.createElement('div')
      cover.id = 'cover'
      cover.style.cssText = `position: fixed; left: ${left - 10}px; top: ${top - 10}px; width: 20px; height: 20px; z-index: 5000;`
      document.body.append(cover)
    }, [x, y])
    await startPick(p)
    assert.equal(await p.evaluate(([left, top]) => document.elementFromPoint(left, top).id, [x, y]), 'cover', 'the element is on top of the cell')
    await p.mouse.click(x, y)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 2])), expectedFor([3, 2]))
  })

  it('a press that is not on a cell ends pick mode and does nothing else', async () => {
    await open(RING)
    const before = await board(p)
    const depth = await undoDepth(p)
    await startPick(p)
    await p.mouse.click(...OFF_BOARD)
    await pickModeEnded(p)
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]))
    assert.deepEqual(await storedKeys(p), [])
    assert.equal(await board(p), before)
    assert.equal(await undoDepth(p), depth)
    // Pick mode is over: the next press on a cell is SudokuPad's again and selects it.
    await pressCell(p, 4, 4)
    assert.equal(await settle(async () => (await board(p)) !== before, true), true, 'a later press on a cell selects it')
  })

  it('a press with no screen matrix ends pick mode and leaves pick mode working', async () => {
    await open(RING)
    await startPick(p)
    await p.evaluate(() => {
      window.__ctm = Framework.app.svgRenderer.getElem().getScreenCTM
      Framework.app.svgRenderer.getElem().getScreenCTM = () => null
    })
    await pressCell(p, 4, 4)
    await pickModeEnded(p)
    await p.evaluate(() => { delete Framework.app.svgRenderer.getElem().getScreenCTM })
    assert.deepEqual(await sidesNow(p), expectedFor([1, 1]))
    await startPick(p)
    await pressCell(p, 3, 2)
    await pickModeEnded(p)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 2])), expectedFor([3, 2]), 'pick mode still works')
  })

  for (const [name, first] of [['Adjustable Grid Labels', GRID], ['Pen Tool Extras', PEN]]) {
    it(`the pick press leaves no digit, selection, pen mark, erased line or undo step with the pen tool on and ${name} installed first`, async () => {
      await open(RING, { first })
      assert.equal(await openPenTool(p), true)
      await draw(p, 3, { col: 2 })
      const before = await board(p)
      const pens = await penEntries(p)
      assert.notDeepEqual(pens, [], 'a pen line runs through the pressed cell')
      const depth = await undoDepth(p)
      await startPick(p)
      await pressCell(p, 3, 3)
      assert.deepEqual(await labelsAre(p, expectedFor([3, 3])), expectedFor([3, 3]))
      assert.equal(await board(p), before)
      assert.deepEqual(await penEntries(p), pens)
      assert.equal(await undoDepth(p), depth)
    })
  }

  it('the pick press leaves the selection and every cell alone with the digit tool on, where a press on a cell selects it', async () => {
    await open(RING)
    const before = await board(p)
    const depth = await undoDepth(p)
    await startPick(p)
    await pressCell(p, 3, 3)
    assert.deepEqual(await labelsAre(p, expectedFor([3, 3])), expectedFor([3, 3]))
    assert.equal(await board(p), before, 'no selection and no cell changed')
    assert.equal(await undoDepth(p), depth)
    await pressCell(p, 3, 3)
    assert.equal(await settle(async () => (await board(p)) !== before, true), true, 'the next press on the cell selects it')
  })

  // A press the pick takes is stopped at the window, so Auto Color Cells' button never sees it and its mode does not step on the release.
  it('a press on Auto Color Cells\'s button ends pick mode and leaves its mode alone', async () => {
    await open(RING)
    const mode = await labelOn(p)
    await startPick(p)
    await p.locator(COLOR_BY_DIGIT_BUTTON).click()
    await pickModeEnded(p)
    await timersRun(p)
    assert.equal(await labelOn(p), mode)
  })

  // The click that follows the press is dropped, so Pen Tool Extras' line mode button, which acts on a click, does nothing.
  it('a press on Pen Tool Extras\' line mode button ends pick mode and leaves the line mode alone', async () => {
    await open(RING)
    assert.equal(await openPenTool(p), true)
    const mode = await lineMode(p)
    await startPick(p)
    await p.locator(LINE_MODE_BUTTON).click()
    await pickModeEnded(p)
    await timersRun(p)
    assert.equal(await lineMode(p), mode)
  })

  it('after a pick, a button worked by Enter still works: only the pick press\'s own click is dropped', async () => {
    await open(RING)
    await startPick(p)
    await pressCell(p, 4, 4)
    assert.deepEqual(await labelsAre(p, expectedFor([4, 4])), expectedFor([4, 4]))
    await timersRun(p)
    await p.evaluate(() => {
      const button = document.createElement('button')
      button.id = 'probe'
      button.textContent = 'probe'
      button.addEventListener('click', () => { button.dataset.clicks = /** @type {string} */ (/** @type {unknown} */ (Number(button.dataset.clicks || 0) + 1)) })
      document.body.append(button)
      button.focus()
    })
    await p.keyboard.press('Enter')
    assert.equal(await p.locator('#probe').getAttribute('data-clicks'), '1')
  })

  it('a pick that throws turns the pick off with a skip line, and the labels stay drawn from SudokuPad\'s rule', async () => {
    const skip = /^adjustable-grid-labels: pick skipped because SudokuPad changed:/
    // The selection highlight reads a press's cell through the same function, so the planted throw turns it off too, and the labels stay.
    const highlightSkip = /^adjustable-grid-labels: selection highlight skipped because SudokuPad changed:/
    const patch = (file, code) => file === GRID ? code.replace('function cellUnder(event) {', 'function cellUnder(event) {\n    throw new Error(\'planted\')') : code
    const warned = []
    await open(RING, { patch, expectedSkips: [skip, highlightSkip], warned })
    await startPick(p)
    await pressCell(p, 3, 2)
    await pickModeEnded(p)
    assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
    assert.equal(await claimed(p), false, 'the shared marker is released')
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.deepEqual(await storedKeys(p), [])
    await openMenu(p)
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).isDisabled(), true, 'Choose r1c1… is off in the menu')
  })

  it('the r1c1 row and its reset are off in the menu while the saved Show labels is off', async () => {
    await open(RING)
    await startPick(p)
    await pressCell(p, 2, 2)
    await pickModeEnded(p)
    await p.evaluate(() => Framework.setData('AdjustableGridLabels_show', { v: 0, data: false }))
    await reloadWith(p, [])
    await openMenu(p)
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).isDisabled(), true)
    assert.equal(await p.locator(`${MENU} [data-act="reset"]`).isDisabled(), true)
  })

  it('each numbering row says its value, and a reset is there only while that value is not the default', async () => {
    await open(RING)
    const rows = () => p.locator(`${MENU} .adjustable-grid-labels-value`).allTextContents()
    const resets = () => p.locator(`${MENU} button.adjustable-grid-labels-reset`).evaluateAll((list) => list.map((el) => el.getAttribute('data-act')))
    await openMenu(p)
    assert.deepEqual(await rows(), ['r2c2', 'all'])
    assert.deepEqual(await resets(), [])
    await p.keyboard.press('Escape')
    await startPick(p)
    await pressCell(p, 2, 3)
    await pickModeEnded(p)
    await openMenu(p)
    assert.deepEqual(await rows(), ['r3c4', 'all'])
    assert.deepEqual(await resets(), ['reset'])
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    // From the keyboard: the reset goes once pressed, and the focus moves to its row.
    await p.locator(`${BUTTON} [data-role="menu"]`).focus()
    await p.keyboard.press('Enter')
    await p.locator(`${MENU} [data-act="reset"]`).focus()
    await p.keyboard.press('Enter')
    assert.deepEqual(await settle(rows, ['r2c2', 'all']), ['r2c2', 'all'])
    assert.deepEqual(await resets(), [])
    assert.equal(await p.evaluate(() => document.activeElement.getAttribute('data-act')), 'pick')
  })

  it('with the saved picks and ranges unreadable, opening the menu costs the pick alone, and the labels go on', async () => {
    const skip = /^adjustable-grid-labels: pick skipped because SudokuPad changed:/
    const warned = []
    const patch = (file, code) => file === GRID ? code.replace(/var (loadPick|loadLabelledRange) = \(store, puzzle\) => [^\n]+/g, 'var $1 = () => { throw new Error(\'planted\') }') : code
    await open(RING, { patch, expectedSkips: [skip], warned })
    await openMenu(p)
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).isDisabled(), true)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
    assert.deepEqual(warned.filter((line) => /skipped/.test(line) && !skip.test(line)), [], 'no other feature is skipped')
  })

  it('with no puzzle loaded the menu opens with no values, and nothing is skipped', async () => {
    await open(RING)
    await p.evaluate(() => {
      const { puzzle } = /** @type {any} */ (Framework.app)
      puzzle.currentPuzzle = undefined
      puzzle.getMinMaxRC = () => []
    })
    await openMenu(p)
    assert.deepEqual(await p.locator(`${MENU} .adjustable-grid-labels-value`).allTextContents(), ['', ''])
    assert.equal(await p.locator(`${MENU} [data-act="pick"]`).count(), 1)
  })

  it('a malformed saved pick reads as no pick, with no page error', async () => {
    const id = await open(RING)
    await p.evaluate(([key]) => Framework.setData(key, { v: 0, data: { row: 'x', col: 1 } }), [`${PICK_PREFIX}${id}`])
    await reloadWith(p, [])
    await settle(async () => (await readLabels(p)).top.length, 11)
    assert.deepEqual(await labelsAre(p, expectedFor([1, 1])), expectedFor([1, 1]))
  })
})
