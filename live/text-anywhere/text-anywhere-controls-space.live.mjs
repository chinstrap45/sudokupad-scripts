import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { openWithAllScripts, rulesWidth, setLongRules } from '../all-scripts.mjs'
import { useBrowser } from '../session.mjs'
import { boxOpen, finishNote } from '../board.mjs'
import { middleOf } from '../input.mjs'
import { TEXT_ANYWHERE_BUTTON } from '../scripts.mjs'
import { ARROW, MENU } from '../auto-color-cells/auto-color-cells-fixtures.mjs'

const { SLIDERS, TEXT_BOX, TEXTS, frames, pickTextAnywhere, tool } = textAnywhere
const WINDOW = { width: 1920, height: 1080 }
// SudokuPad's own rules pane is 14rem wide (224px at the default font): wider is the resizer's doing.
const SUDOKUPAD_RULES_PX = 224
// Between moves of a sweep over the controls box.
const SWEEP_PX = 60
// Inside a closed note's hit margin, and on an open note's edge: outside the note, so the pointer is on what lies beside it. A move lands on a whole pixel, up to 1 px further out.
const BESIDE_PX = 2
// Between the points `emptySpots` looks at.
const SPOT_STEP_PX = 6
const TRANSPARENT = 'rgba(0, 0, 0, 0)'

const browser = useBrowser()

describe('Text Anywhere and the empty space in SudokuPad\'s controls box', { concurrency: false }, () => {
  let context, p, errors

  const closeBox = async () => { await p.keyboard.press('Escape'); await p.locator(TEXT_BOX).waitFor({ state: 'detached' }) }
  const centerOf = (selector) => p.locator(selector).first().evaluate((e) => {
    const b = e.getBoundingClientRect()
    return [b.x + b.width / 2, b.y + b.height / 2]
  })
  const emptySpots = () => p.evaluate(([transparent, step]) => {
    const box = document.querySelector('#controls').getBoundingClientRect()
    const spots = []
    for (let y = box.y + 2; y < box.bottom; y += step) {
      for (let x = box.x + 2; x < box.right; x += step) {
        const stack = document.elementsFromPoint(x, y).filter((e) => e.closest('#controls'))
        const plain = (e) => {
          const s = window.getComputedStyle(e)
          const ownText = [...e.childNodes].some((n) => n.nodeType === window.Node.TEXT_NODE && n.textContent.trim())
          return e.tagName === 'DIV' && !ownText && s.backgroundColor === transparent && s.backgroundImage === 'none'
        }
        if (stack.length && stack.every(plain)) spots.push({ at: [x, y], target: `${stack[0].tagName}.${stack[0].className}` })
      }
    }
    return spots
  }, /** @type {[string, number]} */ ([TRANSPARENT, SPOT_STEP_PX]))

  before(async () => {
    ;({ context, p, errors } = await openWithAllScripts(browser(), { contextOptions: { viewport: WINDOW, permissions: ['clipboard-write'] } }))
    await setLongRules(p)
    await pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('the rules pane is widened', async () => {
    await p.locator('.puzzle-rules.rules-resizer-text').waitFor({ state: 'attached' })
    assert.ok((await rulesWidth(p)) > SUDOKUPAD_RULES_PX, 'Auto Rules Resizer widened the pane')
  })

  it('a press on empty space inside the controls box opens a note there', async () => {
    const spots = await emptySpots()
    assert.ok(spots.length > 0, 'the controls box has empty space')
    const targets = [...new Set(spots.map((s) => s.target))]
    const failed = []
    for (const target of targets) {
      const { at } = spots.find((s) => s.target === target)
      await p.mouse.click(...at)
      if (!(await boxOpen(p))) failed.push(`${target} at ${at}`)
      else await closeBox()
    }
    assert.deepEqual(failed, [], 'presses on these empty targets started no note')
  })

  it('a press just below the widened rules pane opens a note', async () => {
    const [x, y] = await p.locator('.puzzle-rules').evaluate((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.bottom + 1] })
    assert.ok((await p.evaluate(([px, py]) => document.elementFromPoint(px, py).closest('#controls') !== null, [x, y])), 'the point is inside the controls box')
    await p.mouse.click(x, y)
    assert.equal(await boxOpen(p), true, 'a note opened below the rules')
    await closeBox()
  })

  it('a press on empty space in Text Anywhere\'s own panel, over its fill, does not open a note', async () => {
    const at = await p.locator(SLIDERS).evaluate((sliders) => {
      const b = sliders.getBoundingClientRect()
      for (let y = b.y + 1; y < b.bottom; y += 2) {
        for (let x = b.x + 1; x < b.right; x += 2) if (document.elementFromPoint(x, y) === sliders) return [x, y]
      }
      return null
    })
    assert.notEqual(at, null, 'the sliders have a spot of their own')
    await p.mouse.click(...at)
    assert.equal(await boxOpen(p), false, 'the panel opened a note')
  })

  it('a press on the copy-rules icon\'s own div, which has only a picture, does not open a note', async () => {
    const at = await p.locator('.rules-copy').evaluate((copy) => {
      const b = copy.getBoundingClientRect()
      for (let y = b.y + 1; y < b.bottom; y += 2) {
        for (let x = b.x + 1; x < b.right; x += 2) if (document.elementFromPoint(x, y) === copy) return [x, y]
      }
      return null
    })
    assert.notEqual(at, null, 'the icon\'s div has a spot of its own')
    await p.mouse.click(...at)
    assert.equal(await boxOpen(p), false, 'the copy-rules icon opened a note')
  })

  it('a press on a row of Auto Color Cells\'s profile menu opens no note and leaves Text Anywhere\'s button on top (#829)', async () => {
    await p.locator(ARROW).click()
    await p.locator(MENU).waitFor({ state: 'visible' })
    await p.locator(`${MENU} [data-act=pick][data-target=cells]`).nth(1).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await boxOpen(p), false, 'the menu row opened a note')
    const [x, y] = await centerOf(TEXT_ANYWHERE_BUTTON)
    assert.equal(await p.evaluate(([px, py, button]) => document.elementFromPoint(px, py).closest(button) !== null, [x, y, TEXT_ANYWHERE_BUTTON]), true, 'the tool button is on top')
  })

  // How many times `act`, and the frames after it, ask the page for every element under a point.
  const lookupsIn = async (act) => {
    await p.evaluate(() => {
      window.__lookups = 0
      const stock = document.elementsFromPoint
      document.elementsFromPoint = function (x, y) { window.__lookups++; return stock.call(this, x, y) }
    })
    try {
      await act()
      await frames(p)
      return await p.evaluate(() => window.__lookups)
    } finally {
      await p.evaluate(() => { delete document.elementsFromPoint })
    }
  }

  it('with no note on the page, moving over the controls never asks the page what is under the pointer, whichever tool is current', async () => {
    assert.deepEqual(await textAnywhere.texts(p), [])
    const box = await p.locator('#controls').boundingBox()
    const sweep = async () => {
      for (let y = box.y + 2; y < box.y + box.height; y += SWEEP_PX) for (let x = box.x + 2; x < box.x + box.width; x += SWEEP_PX) await p.mouse.move(x, y)
    }
    await p.keyboard.press('z')
    assert.equal(await tool(p), 'normal')
    assert.equal(await lookupsIn(sweep), 0, 'with the Digit tool')
    await pickTextAnywhere(p)
    assert.equal(await lookupsIn(sweep), 0, 'with Text Anywhere')
  })

  describe('a note beside the pointer', () => {
    const hovered = () => p.locator(`${TEXTS}.text-anywhere-hovered`).count()
    const pageCursor = () => p.evaluate(() => window.getComputedStyle(document.documentElement).cursor)
    const beside = async (selector) => {
      const b = await p.locator(selector).boundingBox()
      return [b.x - BESIDE_PX, b.y + b.height / 2]
    }
    const isOn = (selector, at) => p.evaluate(([s, [x, y]]) => document.elementFromPoint(x, y).closest(s) !== null, [selector, at])
    const moveTo = async (at) => { await p.mouse.move(...at); await frames(p) }
    const AWAY = [2, 2]

    // One note, first with its left edge over empty space in the controls box, then dragged until that edge is over a digit button.
    const KEY = '.controls-input button.digit'
    before(async () => {
      await pickTextAnywhere(p)
      const spots = (await emptySpots()).map((s) => s.at)
      const isSpot = ([x, y]) => spots.some(([sx, sy]) => sx === x && sy === y)
      // Empty all round, so the point beside the note is empty too.
      const empty = spots.find(([x, y]) => [[-SPOT_STEP_PX, 0], [SPOT_STEP_PX, 0], [0, -SPOT_STEP_PX], [0, SPOT_STEP_PX]].every(([dx, dy]) => isSpot([x + dx, y + dy])))
      await p.mouse.click(...empty)
      await p.keyboard.type('beside')
      await finishNote(p)
      await p.keyboard.press('Escape')
    })
    // The page goes on to the next test as it came: no note, and none open.
    after(async () => {
      if (await boxOpen(p)) await closeBox()
      await p.mouse.click(...middleOf(await p.locator(TEXTS).boundingBox()), { button: 'right' })
      await p.locator(TEXTS).waitFor({ state: 'detached' })
    })
    const dragOverKey = async () => {
      const note = await p.locator(TEXTS).boundingBox()
      const key = middleOf(await p.locator(KEY).first().boundingBox())
      const from = middleOf(note)
      await p.mouse.move(...from)
      await p.mouse.down()
      await p.mouse.move(from[0] + key[0] - note.x, key[1], { steps: 5 })
      await p.mouse.up()
      await p.keyboard.press('Escape')
      const at = await beside(TEXTS)
      assert.equal(await isOn(KEY, at), true, 'the point beside the note is on a digit button')
      return at
    }

    it('over empty space in the controls the page is asked what is under the pointer with Text Anywhere current, and not with another tool', async () => {
      const at = await beside(TEXTS)
      const come = async () => { await moveTo(AWAY); await moveTo(at) }
      assert.notEqual(await lookupsIn(come), 0, 'Text Anywhere current')
      await p.keyboard.press('z')
      assert.equal(await tool(p), 'normal')
      assert.equal(await lookupsIn(come), 0, 'the Digit tool current')
      await pickTextAnywhere(p)
    })

    it('over empty space in the controls the note shows its hover outline, also in a redraw after T with the pointer still', async () => {
      const at = await beside(TEXTS)
      assert.equal(await isOn('#controls', at), true, 'the point beside the note is in the controls box')
      await moveTo(at)
      assert.equal(await hovered(), 1, 'Text Anywhere current')
      await p.keyboard.press('z')
      await moveTo(AWAY)
      await moveTo(at)
      assert.equal(await hovered(), 0, 'the Digit tool current')
      await p.keyboard.press('t')
      assert.equal(await settle(() => tool(p), 'textanywhere'), 'textanywhere')
      // The note is drawn again with the pointer still, so the outline comes from the place kept under the Digit tool. Not Ctrl+Z: a held Ctrl switches the tool. Not `app.undo()`: that starts SudokuPad's repeat, which undoes again 0.7 s on unless a press ends it.
      await p.evaluate(() => Framework.app.act({ type: 'undo' }))
      await p.locator(TEXTS).waitFor({ state: 'detached' })
      await p.evaluate(() => Framework.app.act({ type: 'redo' }))
      await p.locator(TEXTS).waitFor()
      assert.equal(await settle(hovered, 1), 1, 'redrawn after T, the pointer still')
    })

    it('over a button the note shows no hover outline, also in a redraw after T with the pointer still, and open it shows no move cursor', async () => {
      const at = await dragOverKey()
      await moveTo(at)
      assert.equal(await hovered(), 0, 'Text Anywhere current')
      await p.keyboard.press('z')
      await moveTo(AWAY)
      await moveTo(at)
      await p.keyboard.press('t')
      assert.equal(await settle(() => tool(p), 'textanywhere'), 'textanywhere')
      // The drag undone and done again draws the note away and back beside the pointer, which stays still.
      // Read in one go: a redraw swaps the note's element.
      const left = () => p.evaluate((selector) => Math.round(document.querySelector(selector)?.getBoundingClientRect().x ?? NaN), TEXTS)
      const dragged = await left()
      await p.evaluate(() => Framework.app.act({ type: 'undo' }))
      await settle(async () => await left() !== dragged, true)
      assert.notEqual(await left(), dragged, 'the drag is undone')
      await p.evaluate(() => Framework.app.act({ type: 'redo' }))
      assert.equal(await settle(left, dragged), dragged, 'and done again')
      assert.equal(await hovered(), 0, 'redrawn after T, the pointer still')
      await p.mouse.dblclick(...middleOf(await p.locator(TEXTS).boundingBox()))
      const edge = await beside(TEXT_BOX)
      assert.equal(await isOn(KEY, edge), true, 'the open note\'s edge is on a digit button')
      await moveTo(edge)
      assert.notEqual(await pageCursor(), 'move')
    })
  })

  it('a press on a tool button, the rules text or the timer (which pauses with its own dialog) does not open a note', async () => {
    for (const selector of [TEXT_ANYWHERE_BUTTON, '.puzzle-rules', '.controls-footer', '.timer']) {
      await p.mouse.click(...await centerOf(selector))
      assert.equal(await boxOpen(p), false, `${selector} opened a note`)
    }
  })

  it('no page error', async () => {
    // `setLongRules` has SudokuPad bind its copy-rules button a second time, so one click writes the clipboard twice, and Firefox
    // rejects the first write when the second starts.
    assert.deepEqual(errors.filter((error) => !error.startsWith('NotAllowedError: Clipboard write')), [])
  })
})
