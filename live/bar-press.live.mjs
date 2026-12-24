/* global Framework */
// #1948: a press on a page-foot bar's text lands on the bar, not on the board under it. SudokuPad listens on `window` and goes by coordinates.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { pickTool, TEXT_BOX } from './board.mjs'
import { openWith, useBrowser } from './session.mjs'

const browser = useBrowser()
// At this size the bar's text lies over the grid.
const VIEWPORT = { width: 1366, height: 643 }
const HOST = '#sudokupad-scripts-notices'
const selection = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `r${c.row + 1}c${c.col + 1}`).join(' '))

const TOOLS = {
  digit: { prepare: (p) => p.click('#control-normal') },
  'Text Anywhere': { prepare: (p) => pickTool(p, 'textanywhere') }
}

describe('a press on a welcome bar\'s text', { concurrency: false }, () => {
  for (const [tool, { prepare }] of Object.entries(TOOLS)) {
    describe(`with the ${tool} tool`, { concurrency: false }, () => {
      let context, p
      before(async () => { ;({ context, p } = await openWith(browser(), ['ui-tweaks.user.js', 'text-anywhere.user.js'], { firstRun: true, contextOptions: { viewport: VIEWPORT } })) })
      after(async () => { await context.close() })

      it('changes nothing on the board under it', async () => {
        const text = p.locator(`${HOST} > * span`).first()
        await text.waitFor({ state: 'visible' })
        await prepare(p)
        const over = await text.evaluate((span) => {
          const b = span.getBoundingClientRect()
          const x = b.left + b.width / 2
          const y = b.top + 3
          return { x, y, cell: Framework.app.puzzle.cells.some((c) => { const k = c.elem.getBoundingClientRect(); return x >= k.left && x < k.right && y >= k.top && y < k.bottom }) }
        })
        assert.equal(over.cell, true, 'the bar lies over a cell here')
        const before = { selected: await selection(p), boxes: await p.locator(TEXT_BOX).count() }
        await p.mouse.move(over.x, over.y)
        await p.mouse.down()
        await p.waitForTimeout(60)
        await p.mouse.up()
        await p.waitForTimeout(600)
        assert.deepEqual({ selected: await selection(p), boxes: await p.locator(TEXT_BOX).count() }, before)
      })
    })
  }
})
