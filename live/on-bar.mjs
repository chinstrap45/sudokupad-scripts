// The checks of the "<Script> is on" bar (lib/on-bar.js), run by each script that has one. A check here opens with `firstRun`, since the
// harness otherwise plants the bar as answered. Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { assertNoCrash } from './all-scripts.mjs'
import { clickCell, currentTool } from './board.mjs'
import { captureConsoleErrors, openPage, startPuzzle } from './page.mjs'
import { DARK_PAGE_STYLE, settingsScript } from './scripts.mjs'
import { installAtIdle, openFresh, openWith, reloadWith } from './session.mjs'
import { openSettingsDialog, SECTION_LABEL } from './settings.mjs'

const { contrastRatio } = createRequire(import.meta.url)('../test/contrast.js')

/** @typedef {import('playwright').Page} Page */

export const ON_BAR = '.sudokupad-scripts-on-bar'
const READABLE = 4.5

const openOptions = (bar) => bar.getByRole('button', { name: 'Open options' })
const dismiss = (bar) => bar.getByRole('button', { name: 'Dismiss' })
const selected = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))

/** @param {() => import('playwright').Browser} browser @param {string} file */
export function onBarSuite (browser, file) {
  const { entry: name, editor } = settingsScript(file)
  const barOf = (p) => p.locator(`${ON_BAR}[data-on-bar="${file.replace('.user.js', '')}"]`)

  async function withFresh (body, { scripts = [file], ...options } = {}) {
    const { context, p, errors } = await openFresh(browser(), scripts, { seed: captureConsoleErrors, ...options })
    try {
      await body(p)
      await assertNoCrash(p, errors)
    } finally {
      await context.close()
    }
  }

  // The bar goes up as the script starts, so by now it would be there: a "nothing happened" window.
  async function assertNoBar (p) {
    await p.waitForTimeout(500)
    assert.equal(await p.locator(ON_BAR).count(), 0, 'no bar')
  }

  describe(`${name}: the "is on" bar`, { concurrency: 4 }, () => {
    it('a fresh install shows it, naming where the options are, until it is answered', () => withFresh(async (p) => {
      const bar = barOf(p)
      await bar.waitFor({ state: 'visible' })
      assert.equal(await bar.locator('span').textContent(), `${name} is on. Its options: Settings › ${SECTION_LABEL} › ${name}`)
      await reloadWith(p, [])
      await bar.waitFor({ state: 'visible' })
    }))

    it('dismissed, it does not return after a reload', () => withFresh(async (p) => {
      await dismiss(barOf(p)).click()
      assert.equal(await p.locator(ON_BAR).count(), 0)
      assert.equal(await p.locator('.dialog').count(), 0, 'no dialog opened')
      await reloadWith(p, [])
      await assertNoBar(p)
    }))

    it('Open options opens its dialog, and the bar does not return after a reload', () => withFresh(async (p) => {
      await openOptions(barOf(p)).click()
      await p.locator(editor).waitFor({ state: 'visible' })
      assert.equal(await p.locator(ON_BAR).count(), 0)
      await p.keyboard.press('Escape')
      await p.locator(editor).waitFor({ state: 'detached' })
      await reloadWith(p, [])
      await assertNoBar(p)
    }))

    it('it stays out of the way of SudokuPad\'s dialogs, the Start Puzzle one included, and shows once they close', async () => {
      const { context, p, errors } = await openPage(browser(), { firstRun: true, seed: (p, errors) => { captureConsoleErrors(p, errors); return installAtIdle(p, [file]) } })
      const bar = barOf(p)
      try {
        await startPuzzle(p, {
          beforeStart: async () => {
            await bar.waitFor({ state: 'attached' })
            assert.equal(await bar.isVisible(), false, 'under the Start Puzzle dialog')
          }
        })
        await bar.waitFor({ state: 'visible' })
        await openSettingsDialog(p)
        assert.equal(await bar.isVisible(), false, 'under the settings dialog')
        await p.keyboard.press('Escape')
        await bar.waitFor({ state: 'visible' })
        await assertNoCrash(p, errors)
      } finally {
        await context.close()
      }
    })

    for (const key of ['Enter', 'Space']) {
      it(`${key} presses each button and does nothing else in the puzzle`, async () => {
        for (const [button, dialogs] of /** @type {const} */ ([[openOptions, 1], [dismiss, 0]])) {
          await withFresh(async (p) => {
            await button(barOf(p)).waitFor({ state: 'visible' })
            await clickCell(p, 3, 3)
            const before = await selected(p)
            assert.equal(before.length, 1)
            const tool = await currentTool(p)
            await button(barOf(p)).focus()
            await p.keyboard.press(key)
            await barOf(p).waitFor({ state: 'detached' })
            await p.locator(editor).waitFor({ state: dialogs ? 'visible' : 'detached' })
            assert.equal(await p.locator('.dialog').count(), dialogs, 'SudokuPad\'s Enter, which checks the puzzle, did not run')
            assert.equal(await currentTool(p), tool, 'SudokuPad\'s Space, which picks the next tool, did not run')
            assert.deepEqual(await selected(p), before)
          })
        }
      })
    }

    it('with nowhere to save an answer, it does not show', async () => {
      // After Start Puzzle, which itself saves.
      const { context, p } = await openWith(browser(), [{ code: 'Framework.setData = undefined' }, file], { firstRun: true, expectedSkips: [new RegExp(`^${file.replace('.user.js', '')}: .* skipped`)] })
      try {
        await p.locator('#sudokupad-scripts-notices [data-script]').waitFor({ state: 'visible' })
        await assertNoBar(p)
      } finally {
        await context.close()
      }
    })

    it('it reads on a Dark Page', () => withFresh(async (p) => {
      await p.locator(DARK_PAGE_STYLE).waitFor({ state: 'attached' })
      const bar = barOf(p)
      await bar.waitFor({ state: 'visible' })
      const channels = (text) => text.match(/[\d.]+/g).map(Number)
      const look = (locator) => locator.evaluate((el) => {
        const { color, backgroundColor } = window.getComputedStyle(el)
        return { color, backgroundColor }
      })
      const ground = await look(bar)
      const button = await look(openOptions(bar))
      const cross = await look(dismiss(bar))
      for (const [what, ink, under] of [['text', ground.color, ground.backgroundColor], ['button', button.color, button.backgroundColor], ['×', cross.color, ground.backgroundColor]]) {
        const ratio = contrastRatio(channels(ink), channels(under))
        assert.equal(ratio >= READABLE, true, `${what}: ${ink} on ${under} is ${ratio.toFixed(1)}:1`)
      }
    }, { scripts: [file, 'dark-page.user.js'] }))
  })
}
