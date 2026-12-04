// Pen Tool Extras' pen tool message: shown once when SudokuPad's pen tool is off. Opened with `openWith`, not this script's fixtures, which turn the pen tool on.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { assertNoCrash, NOTICE_BAR } from '../all-scripts.mjs'
import { clickCell, currentTool } from '../board.mjs'
import { captureConsoleErrors, MODES, openPage, startPuzzle } from '../page.mjs'
import { DARK_PAGE_STYLE, PEN_TOOL_EXTRAS_STYLE } from '../scripts.mjs'
import { installAtIdle, openWith, reloadWith, useBrowser } from '../session.mjs'
import { openSettingsDialog } from '../settings.mjs'
import { SCRIPT_FILE } from './pen-tool-extras-fixtures.mjs'

const { contrastRatio } = createRequire(import.meta.url)('../../test/contrast.js')

const MESSAGE = '.pen-tool-extras-pen-message'
const PEN_BUTTON = '#control-pen'
const SAVED_KEY = 'PenColor_penmessage'
const READABLE = 4.5
// More than the controls between the board and the message.
const TABS = 40

const browser = useBrowser()

const turnOn = (p) => p.locator(MESSAGE).getByRole('button', { name: 'Turn on pen tool' })
const dismiss = (p) => p.locator(MESSAGE).getByRole('button', { name: 'Dismiss' })
const setPenTool = (p, on) => p.evaluate((value) => Framework.setSetting('toolpen', value), on)
const penToolOn = (p) => p.evaluate(() => Framework.getSetting('toolpen') === true)
const selected = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))

async function withPage (options, body) {
  const { scripts = [SCRIPT_FILE], ...rest } = options
  const { context, p, errors } = await openWith(browser(), scripts, { seed: captureConsoleErrors, ...rest })
  try {
    await p.locator(PEN_TOOL_EXTRAS_STYLE).waitFor({ state: 'attached' })
    await body(p, errors)
    await assertNoCrash(p, errors)
  } finally {
    await context.close()
  }
}

// The message would be up by now: SudokuPad's settings are loaded well before Start Puzzle, and the script asks every 100 ms. So this is a "nothing happened" window.
async function assertNoMessage (p) {
  await p.locator(PEN_TOOL_EXTRAS_STYLE).waitFor({ state: 'attached' })
  await p.waitForTimeout(500)
  assert.equal(await p.locator(MESSAGE).count(), 0, 'no message')
}

// Focus moves as a user moves it: from the board, past SudokuPad's own controls.
async function tabTo (p, button) {
  for (let i = 0; i < TABS; i++) {
    await p.keyboard.press('Tab')
    if (await button.evaluate((el) => el === document.activeElement)) return
  }
  assert.fail(`${TABS} Tabs did not reach the button`)
}

describe('Pen Tool Extras: the pen tool message', { concurrency: 4 }, () => {
  for (const mode of MODES) {
    it(`injected ${mode} with the pen tool off and nothing saved, it shows, reads as no crash, and its button turns the pen tool on with no reload`, () => withPage({ mode }, async (p, errors) => {
      await turnOn(p).waitFor({ state: 'visible' })
      await assertNoCrash(p, errors)
      assert.doesNotMatch(await p.locator(MESSAGE).textContent(), /SudokuPad changed|Report/)
      assert.equal(await p.locator(PEN_BUTTON).count(), 0, 'the pen tool is off')
      await p.evaluate(() => { window.sameLoad = true })
      await turnOn(p).click()
      await p.locator(PEN_BUTTON).waitFor({ state: 'visible' })
      assert.equal(await p.evaluate(() => window.sameLoad), true, 'no reload')
      assert.equal(await penToolOn(p), true)
      assert.equal(await p.locator(MESSAGE).count(), 0, 'the message is gone')
    }))

    it(`injected ${mode} with the pen tool already on, it does not show`, () => withPage({ mode }, async (p) => {
      await setPenTool(p, true)
      // Nothing saved, so only the pen tool's setting keeps the message away.
      await p.evaluate((key) => Framework.removeData(key), SAVED_KEY)
      await reloadWith(p, mode === 'document-idle' ? [] : [SCRIPT_FILE], { mode })
      await assertNoMessage(p)
      assert.equal(await p.evaluate((key) => Framework.getData(key), SAVED_KEY), null, 'nothing was saved about it')
    }))
  }

  it('it stays out of the way of SudokuPad\'s dialogs, the Start Puzzle one included, and shows once they close', async () => {
    const { context, p, errors } = await openPage(browser(), { seed: (p, errors) => { captureConsoleErrors(p, errors); return installAtIdle(p, [SCRIPT_FILE]) } })
    const message = p.locator(MESSAGE)
    try {
      await startPuzzle(p, {
        beforeStart: async () => {
          await message.waitFor({ state: 'attached' })
          assert.equal(await message.isVisible(), false, 'under the Start Puzzle dialog')
        }
      })
      await message.waitFor({ state: 'visible' })
      await openSettingsDialog(p)
      assert.equal(await message.isVisible(), false, 'under the settings dialog')
      await p.keyboard.press('Escape')
      await message.waitFor({ state: 'visible' })
      await assertNoCrash(p, errors)
    } finally {
      await context.close()
    }
  })

  it('dismissed, it leaves the pen tool off and does not return after a reload', () => withPage({}, async (p) => {
    await dismiss(p).click()
    assert.equal(await p.locator(MESSAGE).count(), 0)
    assert.equal(await penToolOn(p), false)
    await reloadWith(p, [SCRIPT_FILE])
    await assertNoMessage(p)
    assert.equal(await p.locator(PEN_BUTTON).count(), 0, 'the pen tool is still off')
  }))

  it('after its button turned the pen tool on, turning the pen tool off does not bring it back, at once or after a reload', () => withPage({}, async (p) => {
    await turnOn(p).click()
    await p.locator(PEN_BUTTON).waitFor({ state: 'visible' })
    await setPenTool(p, false)
    await assertNoMessage(p)
    await reloadWith(p, [SCRIPT_FILE])
    assert.equal(await penToolOn(p), false)
    await assertNoMessage(p)
  }))

  it('the pen tool turned on in SudokuPad\'s settings takes it down for good', () => withPage({}, async (p) => {
    await turnOn(p).waitFor({ state: 'visible' })
    // Another setting changed leaves it up.
    await p.evaluate(() => Framework.setSetting('toolletter', true))
    assert.equal(await p.locator(MESSAGE).count(), 1)
    await setPenTool(p, true)
    assert.equal(await p.locator(MESSAGE).count(), 0)
    await setPenTool(p, false)
    await reloadWith(p, [SCRIPT_FILE])
    await assertNoMessage(p)
  }))

  for (const key of ['Enter', 'Space']) {
    it(`${key} presses each button and does nothing else in the puzzle`, async () => {
      for (const [button, on] of /** @type {[typeof turnOn, boolean][]} */ ([[turnOn, true], [dismiss, false]])) {
        await withPage({}, async (p) => {
          await button(p).waitFor({ state: 'visible' })
          await clickCell(p, 3, 3)
          const before = await selected(p)
          assert.equal(before.length, 1)
          const tool = await currentTool(p)
          await tabTo(p, button(p))
          assert.equal(await button(p).evaluate((el) => window.getComputedStyle(el).outlineStyle), 'solid', 'the focus shows')
          await p.keyboard.press(key)
          await p.locator(MESSAGE).waitFor({ state: 'detached' })
          assert.equal(await penToolOn(p), on)
          assert.equal(await p.locator('.dialog').count(), 0, 'SudokuPad\'s Enter, which checks the puzzle, did not run')
          assert.equal(await currentTool(p), tool, 'SudokuPad\'s Space, which picks the next tool, did not run')
          assert.deepEqual(await selected(p), before)
        })
      }
    })
  }

  it('a click on either button leaves the selection alone, and the next key reaches the puzzle', async () => {
    for (const button of [turnOn, dismiss]) {
      await withPage({}, async (p) => {
        await button(p).waitFor({ state: 'visible' })
        await clickCell(p, 3, 3)
        const before = await selected(p)
        assert.equal(before.length, 1)
        await button(p).click()
        assert.deepEqual(await selected(p), before)
        await p.keyboard.press('ArrowRight')
        assert.deepEqual(await selected(p), [[before[0][0], before[0][1] + 1]])
      })
    }
  })

  // Each plants a break in SudokuPad, so the script's notice bar is up and its skip line is expected.
  const withBreak = async (code, skip, body) => {
    const { context, p, errors } = await openWith(browser(), [...(code ? [{ code }] : []), SCRIPT_FILE], { expectedSkips: [skip] })
    try {
      await body(p)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  }
  const offBar = (p, feature) => p.locator(NOTICE_BAR).filter({ hasText: feature })

  it('with the saved settings off, where an answer could not be kept, it does not show', () => withBreak('Framework.removeData = undefined', /^pen-tool-extras: saved settings skipped/, async (p) => {
    await offBar(p, 'saved settings').waitFor({ state: 'visible' })
    await assertNoMessage(p)
  }))

  it('when SudokuPad never loads its settings, it does not show and the notice bar says it is off', () => withBreak('Object.defineProperty(Framework, "settingsInitialized", { get: () => false, set () {} })', /^pen-tool-extras: pen tool message skipped/, async (p) => {
    await offBar(p, 'pen tool message').waitFor({ state: 'visible' })
    assert.equal(await p.locator(MESSAGE).count(), 0)
  }))

  it('when its button fails, it goes and the notice bar says it is off', () => withBreak(null, /^pen-tool-extras: pen tool message skipped/, async (p) => {
    await turnOn(p).waitFor({ state: 'visible' })
    await p.evaluate(() => { Framework.setSetting = () => { throw new TypeError('planted failure') } })
    await turnOn(p).click()
    await offBar(p, 'pen tool message').waitFor({ state: 'visible' })
    assert.equal(await p.locator(MESSAGE).count(), 0)
  }))

  it('it reads on a Dark Page', () => withPage({ scripts: [SCRIPT_FILE, 'dark-page.user.js'] }, async (p) => {
    await p.locator(DARK_PAGE_STYLE).waitFor({ state: 'attached' })
    await turnOn(p).waitFor({ state: 'visible' })
    const channels = (text) => text.match(/[\d.]+/g).map(Number)
    const look = (locator) => locator.evaluate((el) => {
      const { color, backgroundColor, opacity } = window.getComputedStyle(el)
      return { color, backgroundColor, opacity }
    })
    const bar = await look(p.locator(MESSAGE))
    const button = await look(turnOn(p))
    const cross = await look(dismiss(p))
    assert.deepEqual([bar.opacity, button.opacity, cross.opacity], ['1', '1', '1'])
    for (const [what, ink, ground] of [['text', bar.color, bar.backgroundColor], ['button', button.color, button.backgroundColor], ['×', cross.color, bar.backgroundColor]]) {
      assert.equal(channels(ground).length, 3, `${what}: an opaque ground, not ${ground}`)
      const ratio = contrastRatio(channels(ink), channels(ground))
      assert.equal(ratio >= READABLE, true, `${what}: ${ink} on ${ground} is ${ratio.toFixed(1)}:1`)
    }
  }))
})
