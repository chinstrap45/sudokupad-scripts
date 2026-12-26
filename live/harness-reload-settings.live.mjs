// What a reload through the harness keeps. `Framework.setSetting` saves late, through a throttle, so a reload straight after a change can lose it.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { selectCell } from './board.mjs'
import { gotoPuzzle, startPuzzle, waitedForStart } from './page.mjs'
import { openWith, reloadWith, useBrowser } from './session.mjs'

const browser = useBrowser()

describe('reloadWith and SudokuPad\'s settings', () => {
  it('keeps a setting changed just before the reload', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await reloadWith(p, [])
      assert.equal(await p.evaluate(() => Framework.getSetting('toolpen')), true, 'the pen tool is still on')
      assert.equal(await p.locator('#control-pen').count(), 1, 'its button is in the page')
    } finally {
      await context.close()
    }
  })
})

// SudokuPad cuts a single move made after a logged pause from the progress it loads, and a start of 1 s or more is one.
describe('a single move after a slow start', () => {
  for (const logPauses of [false, true]) {
    it(`is ${logPauses ? 'cut by SudokuPad' : 'kept'} through a reload ${logPauses ? 'with' : 'without'} \`logPauses\``, async () => {
      const { context, p } = await openWith(browser(), [])
      try {
        await gotoPuzzle(p)
        await startPuzzle(p, { beforeStart: () => waitedForStart(p), logPauses })
        await selectCell(p, 0, 2)
        await p.keyboard.press('4')
        await reloadWith(p, [])
        assert.equal(await p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), logPauses ? 'undefined' : '4')
      } finally {
        await context.close()
      }
    })
  }
})
