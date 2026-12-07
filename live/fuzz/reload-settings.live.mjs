// The fuzz's reload keeps a SudokuPad setting changed just before it (#1557). SudokuPad saves its settings late, through a throttle, so a quicker
// reload loads with the pen tool off, and SudokuPad then replays every saved pen stroke in color 1 (docs/research/pen-reload-color.md).
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { useBrowser } from '../session.mjs'
import { openTarget } from './fuzz.mjs'
import { puzzleByName } from './puzzle-set.mjs'

const browser = useBrowser()

describe('the fuzz\'s reload', () => {
  it('keeps a pen line\'s color when the pen tool was turned on just before it', async () => {
    const target = await openTarget(browser(), puzzleByName('cages 9x9'), {})
    try {
      const p = target.env.page
      await p.evaluate(() => {
        // Saved off, then turned on with no time to save: what a reload straight after the page opens meets.
        Framework.setSetting('toolpen', false)
        Framework.saveSettings()
        Framework.setSetting('toolpen', true)
        const { app } = Framework
        app.act({ type: 'groupstart' })
        app.act({ type: 'pencolor', arg: '2' })
        app.act({ type: 'select', arg: [app.grid.getCell(0, 1)] })
        app.act({ type: 'pen', arg: '5' })
        app.act({ type: 'groupend' })
      })
      await target.env.reload()
      assert.deepEqual((await target.snapshot()).page.penState, ['pen-5 pencolor-2'])
    } finally {
      await target.close()
    }
  })
})
