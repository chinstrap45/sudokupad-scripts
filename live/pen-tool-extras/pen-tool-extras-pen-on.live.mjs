// Pen Tool Extras turns SudokuPad's pen tool on at start. Opened with `openFresh` and `openWith`, not this script's fixtures, which turn the pen tool on.
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertNoCrash, NOTICE_BAR } from '../all-scripts.mjs'
import { captureConsoleErrors, MODES } from '../page.mjs'
import { openFresh, openWith, reloadWith, useBrowser } from '../session.mjs'
import { SCRIPT_FILE } from './pen-tool-extras-fixtures.mjs'

const PEN_BUTTON = '#control-pen'
// Any bar at the bottom of the page, a fault's or not.
const ANY_BAR = '#sudokupad-scripts-notices > *'

const browser = useBrowser()

const penToolOn = (p) => p.evaluate(() => Framework.getSetting('toolpen') === true)

async function assertPenOn (p, errors) {
  await p.locator(PEN_BUTTON).waitFor({ state: 'visible' })
  assert.equal(await penToolOn(p), true)
  assert.equal(await p.locator(ANY_BAR).count(), 0, 'no bar')
  await assertNoCrash(p, errors)
}

describe('Pen Tool Extras: the pen tool is turned on', { concurrency: 4 }, () => {
  it('on a fresh install with the pen tool off, the pen button is there with no bar', async () => {
    const stock = await openFresh(browser(), [])
    try {
      assert.equal(await penToolOn(stock.p), false, 'SudokuPad itself starts with the pen tool off')
    } finally {
      await stock.context.close()
    }
    const { context, p, errors } = await openFresh(browser(), [SCRIPT_FILE], { seed: captureConsoleErrors })
    try {
      await assertPenOn(p, errors)
    } finally {
      await context.close()
    }
  })

  for (const mode of MODES) {
    it(`injected ${mode}, the pen tool turned off in SudokuPad's settings is back on after a reload`, async () => {
      const { context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { mode, seed: captureConsoleErrors })
      try {
        await assertPenOn(p, errors)
        await p.evaluate(() => Framework.setSetting('toolpen', false))
        await p.locator(PEN_BUTTON).waitFor({ state: 'detached' })
        await reloadWith(p, mode === 'document-idle' ? [] : [SCRIPT_FILE], { mode })
        await assertPenOn(p, errors)
      } finally {
        await context.close()
      }
    })
  }

  it('when SudokuPad never loads its settings, the notice bar says the turn-on is off', async () => {
    const code = 'Object.defineProperty(Framework, "settingsInitialized", { get: () => false, set () {} })'
    const { context, p, errors } = await openWith(browser(), [{ code }, SCRIPT_FILE], { expectedSkips: [/^pen-tool-extras: automatic pen tool skipped/] })
    try {
      await p.locator(NOTICE_BAR).filter({ hasText: 'automatic pen tool' }).waitFor({ state: 'visible' })
      assert.equal(await penToolOn(p), false)
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
