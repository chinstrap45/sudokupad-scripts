// The harness opens every page with the one set of picture options (live/README.md § Looking at SudokuPad): a look page that stops carrying one fails here.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { PICTURE_CONTEXT, PICTURE_SETTINGS, pictureOf, VIEWPORT } from './page.mjs'
import { openWith, useBrowser } from './session.mjs'
import { openSettings } from './settings.mjs'

const browser = useBrowser()

describe('a page the harness opened (the page `npm run look` looks at)', () => {
  it('has the picture options: one viewport, a device scale of 1, the light color scheme, and the picture settings saved', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      assert.deepEqual(PICTURE_CONTEXT.viewport, VIEWPORT)
      const seen = await p.evaluate(() => ({
        width: window.innerWidth,
        height: window.innerHeight,
        scale: window.devicePixelRatio,
        dark: window.matchMedia('(prefers-color-scheme: dark)').matches,
        settings: JSON.parse(window.localStorage.getItem('svencodes_settings'))
      }))
      assert.deepEqual([seen.width, seen.height], [VIEWPORT.width, VIEWPORT.height], 'one viewport')
      assert.equal(seen.scale, 1, 'a device scale of 1')
      assert.equal(seen.dark, false, 'the light color scheme')
      assert.deepEqual(Object.fromEntries(Object.keys(PICTURE_SETTINGS).map((key) => [key, seen.settings[key]])), PICTURE_SETTINGS, 'the picture settings are saved')
      assert.equal(seen.settings.darkmode ?? false, false, "SudokuPad's own dark mode is not saved on")
    } finally {
      await context.close()
    }
  })
})

describe('pictureOf', () => {
  it('quiets the page first: nothing selected, no dialog, no focus, the mouse off the board', async () => {
    const { context, p } = await openWith(browser(), [])
    try {
      await p.evaluate(() => Framework.app.select([Framework.app.puzzle.cells[0]]))
      await p.locator('#control-undo').hover()
      await openSettings(p) // a dialog left open: the picture must not carry it
      assert.equal(await p.locator('.dialog').count(), 1, 'the dialog is open before the picture')
      const path = new URL(`../.scratch/picture-${process.pid}.png`, import.meta.url).pathname
      await pictureOf(p, { path })
      assert.equal(await p.evaluate(() => Framework.app.puzzle.selectedCells.length), 0, 'nothing selected')
      assert.equal(await p.locator('.dialog').count(), 0, 'no dialog')
      assert.equal(await p.evaluate(() => document.querySelector('#control-undo').matches(':hover')), false, 'nothing hovered')
      assert.equal(await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity).length), 0, 'no animation running')
    } finally {
      await context.close()
    }
  })
})
