// The checks of the welcome bar (lib/welcome-bar.js), run by each script that has one. A check here opens with `firstRun`, since the
// harness otherwise plants the bar as answered. Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { assertNoCrash } from './all-scripts.mjs'
import { closeRouted } from './cache.mjs'
import { clickCell, currentTool, selectCell } from './board.mjs'
import { captureConsoleErrors, openPage, startPuzzle } from './page.mjs'
import { DARK_PAGE_STYLE, settingsScript } from './scripts.mjs'
import { installAtIdle, openFresh, openWith, reloadWith } from './session.mjs'
import { openSettingsDialog, pastOpening, SECTION_LABEL } from './settings.mjs'

const { contrastRatio } = createRequire(import.meta.url)('../test/contrast.js')

/** @typedef {import('playwright').Page} Page */

export const WELCOME_BAR = '.sudokupad-scripts-welcome-bar'
const READABLE = 4.5
const TABS = 40

const openOptions = (bar) => bar.getByRole('button', { name: 'Open options' })
const dismiss = (bar) => bar.getByRole('button', { name: 'Dismiss' })
const selected = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))

async function tabTo (p, button) {
  for (let i = 0; i < TABS; i++) {
    await p.keyboard.press('Tab')
    if (await button.evaluate((el) => el === document.activeElement)) return
  }
  assert.fail(`${TABS} Tabs did not reach the button`)
}

// No bar goes up: it would as the script starts, so by now it would be there: a "nothing happened" window.
/** @param {Page} p */
export async function assertNoBar (p) {
  await p.waitForTimeout(500)
  assert.equal(await p.locator(WELCOME_BAR).count(), 0, 'no bar')
}

/** @param {() => import('playwright').Browser} browser @param {string} file @param {string} [line] the sentence the script adds before where its options are */
export function welcomeBarSuite (browser, file, line) {
  const { entry: name, editor } = settingsScript(file)
  const barOf = (p) => p.locator(`${WELCOME_BAR}:has([data-welcome-script="${file.replace('.user.js', '')}"])`)

  async function withFresh (body, { scripts = [file], ...options } = {}) {
    const { context, p, errors } = await openFresh(browser(), scripts, { seed: captureConsoleErrors, ...options })
    try {
      await body(p)
      await assertNoCrash(p, errors)
    } finally {
      await closeRouted(context)
    }
  }

  describe(`${name}: the welcome bar`, { concurrency: 4 }, () => {
    it('a fresh install shows it, naming where the options are, until it is answered', () => withFresh(async (p) => {
      const bar = barOf(p)
      await bar.waitFor({ state: 'visible' })
      assert.equal(await bar.locator('span').textContent(), `${name} is on. ${line ? `${line} ` : ''}Its options: Settings › ${SECTION_LABEL} › ${name}`)
      await reloadWith(p, [])
      await bar.waitFor({ state: 'visible' })
    }))

    it('dismissed, it does not return after a reload', () => withFresh(async (p) => {
      await dismiss(barOf(p)).click()
      assert.equal(await p.locator(WELCOME_BAR).count(), 0)
      assert.equal(await p.locator('.dialog').count(), 0, 'no dialog opened')
      await reloadWith(p, [])
      await assertNoBar(p)
    }))

    it('Open options opens its dialog, and the bar does not return after a reload', () => withFresh(async (p) => {
      await openOptions(barOf(p)).click()
      await p.locator(editor).waitFor({ state: 'visible' })
      assert.equal(await p.locator(WELCOME_BAR).count(), 0)
      await pastOpening(p)
      await p.keyboard.press('Escape')
      await p.locator(editor).waitFor({ state: 'detached' })
      await reloadWith(p, [])
      await assertNoBar(p)
    }))

    it('a press on the board hides it until the next load', () => withFresh(async (p) => {
      await barOf(p).waitFor({ state: 'visible' })
      await clickCell(p, 3, 3)
      await barOf(p).waitFor({ state: 'detached' })
      await reloadWith(p, [])
      await barOf(p).waitFor({ state: 'visible' })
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
        await bar.evaluate((el) => document.body.append(el.parentElement))
        assert.equal(await bar.isVisible(), false, 'a bar put up while the dialog is open')
        await p.keyboard.press('Escape')
        await bar.waitFor({ state: 'visible' })
        await assertNoCrash(p, errors)
      } finally {
        await closeRouted(context)
      }
    })

    for (const key of ['Enter', 'Space']) {
      it(`${key} presses each button and does nothing else in the puzzle`, async () => {
        for (const [button, dialogs] of /** @type {const} */ ([[openOptions, 1], [dismiss, 0]])) {
          await withFresh(async (p) => {
            await button(barOf(p)).waitFor({ state: 'visible' })
            await selectCell(p, 3, 3)
            const before = await selected(p)
            assert.equal(before.length, 1)
            const tool = await currentTool(p)
            await tabTo(p, button(barOf(p)))
            assert.equal(await button(barOf(p)).evaluate((el) => window.getComputedStyle(el).outlineStyle), 'solid', 'the focus shows')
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

    it('a click on either button leaves the selection alone, and the next key reaches the puzzle', async () => {
      for (const button of [openOptions, dismiss]) {
        await withFresh(async (p) => {
          await button(barOf(p)).waitFor({ state: 'visible' })
          await selectCell(p, 3, 3)
          const before = await selected(p)
          assert.equal(before.length, 1)
          await button(barOf(p)).click()
          assert.deepEqual(await selected(p), before)
          if (button === openOptions) {
            await p.locator(editor).waitFor({ state: 'visible' })
            await pastOpening(p)
            await p.keyboard.press('Escape')
            await p.locator(editor).waitFor({ state: 'detached' })
          }
          await p.keyboard.press('ArrowRight')
          assert.deepEqual(await selected(p), [[before[0][0], before[0][1] + 1]])
        })
      }
    })

    it('when the saved answer cannot be read, it does not show and the notice bar says so', async () => {
      const code = `{ const read = Framework.getData.bind(Framework)
        Framework.getData = (key) => { if (String(key).endsWith('-welcome-bar')) throw new Error('planted'); return read(key) } }`
      const { context, p } = await openWith(browser(), [{ code }, file], { firstRun: true, expectedSkips: [new RegExp(`^${file.replace('.user.js', '')}: welcome bar skipped`)] })
      try {
        await p.locator('#sudokupad-scripts-notices [data-script]').filter({ hasText: 'welcome bar is off' }).waitFor({ state: 'visible' })
        await assertNoBar(p)
      } finally {
        await closeRouted(context)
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
