/* global Framework */
// #1948: a press on a page-foot bar's text lands on the bar, not on the board under it. SudokuPad listens on `window` and goes by coordinates.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { NOTICE_HOST_ID } from '../lib/sudokupad.js'
import { finishNote, pickTool, TEXT_BOX, TEXTS } from './board.mjs'
import { penEntries } from './pen.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()
// At this size the bar's text lies over the grid.
const VIEWPORT = { width: 1366, height: 643 }
const HOST = `#${NOTICE_HOST_ID}`
// SudokuPad's long press fires 500 ms after the press it saw, so a check that nothing happened waits past that.
const LONG_PRESS_PAST_MS = 900
const selection = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `r${c.row + 1}c${c.col + 1}`).join(' '))
const read = async (p) => ({ selected: await selection(p), pen: await penEntries(p), boxes: await p.locator(TEXT_BOX).count(), notes: await p.locator(TEXTS).count(), tool: await p.evaluate(() => Framework.app.tool) })

// The middle of the first bar's text, and whether a cell lies under it.
const overBar = (p) => p.locator(`${HOST} > * span`).first().evaluate((span) => {
  const b = span.getBoundingClientRect()
  const x = b.left + b.width / 2
  const y = b.top + 3
  return { x, y, cell: Framework.app.puzzle.cells.some((c) => { const k = c.elem.getBoundingClientRect(); return x >= k.left && x < k.right && y >= k.top && y < k.bottom }) }
})

const TOOLS = {
  digit: (p) => p.click('#control-normal'),
  pen: (p) => pickTool(p, 'pen'),
  'Text Anywhere': (p) => pickTool(p, 'textanywhere')
}

describe('a press on a welcome bar\'s text', { concurrency: false }, () => {
  for (const [tool, prepare] of Object.entries(TOOLS)) {
    describe(`with the ${tool} tool`, { concurrency: false }, () => {
      let context, p
      before(async () => { ;({ context, p } = await openWith(browser(), ['ui-tweaks.user.js', 'text-anywhere.user.js', 'pen-tool-extras.user.js'], { firstRun: true, contextOptions: { viewport: VIEWPORT } })) })
      after(async () => { await context.close() })

      it('changes nothing on the board under it', async () => {
        await p.locator(`${HOST} > * span`).first().waitFor({ state: 'visible' })
        await prepare(p)
        const over = await overBar(p)
        assert.equal(over.cell, true, 'the bar lies over a cell here')
        const before = await read(p)
        await p.mouse.move(over.x, over.y)
        await p.mouse.down()
        // A press held a moment, as a hand makes one.
        await p.waitForTimeout(60)
        await p.mouse.up()
        await p.waitForTimeout(LONG_PRESS_PAST_MS)
        assert.deepEqual(await read(p), before)
      })
    })
  }
})

describe('a double press on a welcome bar\'s text over a note', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await openWith(browser(), ['ui-tweaks.user.js', 'text-anywhere.user.js'], { firstRun: true, contextOptions: { viewport: VIEWPORT } })) })
  after(async () => { await context.close() })

  it('does not open the note', async () => {
    await p.locator(`${HOST} > * span`).first().waitFor({ state: 'visible' })
    const { x, y } = await overBar(p)
    // The note is made with the bar out of the way: the press that makes it takes the welcome bar down for the load, so a bar of the same size is put up over it after.
    await p.locator(HOST).evaluate((host) => { host.style.display = 'none' })
    await pickTool(p, 'textanywhere')
    await p.mouse.click(x, y)
    await p.locator(TEXT_BOX).waitFor({ state: 'attached' })
    await p.keyboard.type('note')
    await finishNote(p)
    await p.locator(HOST).evaluate((host) => {
      host.style.display = ''
      host.replaceChildren()
      const bar = document.createElement('div')
      bar.style.cssText = 'padding: 6px 14px; background: #6a1b9a; color: #fff; font: 14px/1.3 sans-serif;'
      bar.append(Object.assign(document.createElement('span'), { textContent: 'A bar over a note, wide enough to lie over the press.'.repeat(3) }))
      host.append(bar)
    })
    assert.equal(await p.evaluate(([px, py, id]) => document.elementFromPoint(px, py).closest(`#${id}`) !== null, [x, y, NOTICE_HOST_ID]), true, 'the bar lies over the note')
    await p.click('#control-normal')
    const before = await read(p)
    await p.mouse.dblclick(x, y)
    await p.waitForTimeout(LONG_PRESS_PAST_MS)
    assert.deepEqual(await read(p), before)
  })
})
