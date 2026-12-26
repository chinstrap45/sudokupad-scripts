import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { keydownDefaults } from '../input.mjs'
import { LETTER_MODE_KEY as MODE_KEY, numberPadText, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog, openSettingsDialog } from '../settings.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const DIGITS = '1234567890'
const LETTERS = 'ABCDEFGHIO'
const TOGGLE_BUTTON = 'button[data-control="toggleletter"]'
const TAB_OPTION = 'UiTweaks_tab'
const BUTTON_ONLY = 'UiTweaks_buttonOnly'
const FIELD = 'letters-test-field'

const browser = useBrowser()

async function letterPage (data = {}) {
  const opened = await openWith(browser(), [SCRIPT_FILE], {
    afterStart: async (p) => {
      await p.evaluate((entries) => {
        Framework.setSetting('toolletter', true)
        for (const [key, value] of entries) Framework.setData(key, value)
      }, Object.entries(data))
      await p.locator(TOGGLE_BUTTON).waitFor({ state: 'attached' })
    }
  })
  const { p } = opened
  return {
    ...opened,
    pad: () => numberPadText(p),
    saved: () => p.evaluate((key) => Framework.getData(key), MODE_KEY),
    hotkey: (mode) => p.evaluate((value) => Framework.setSetting('toolletter_mode', value), mode),
    blur: () => p.evaluate(() => window.dispatchEvent(new window.FocusEvent('blur'))),
    async reopen (value) {
      if (value !== undefined) await p.evaluate(([key, mode]) => Framework.setData(key, mode), [MODE_KEY, value])
      await reloadWith(p, [SCRIPT_FILE])
      await p.locator(TOGGLE_BUTTON).waitFor({ state: 'attached' })
    }
  }
}

describe('a held Alt, with "Tab never switches to letters" on', { concurrency: false }, () => {
  let page
  before(async () => { page = await letterPage() })
  after(async () => { await page.context.close() })

  it('a window blur while Alt is held leaves the pad on digits, and so does the late keyup', async () => {
    const { p, pad, blur } = page
    await p.keyboard.down('Alt')
    assert.equal(await pad(), LETTERS, 'held')
    await blur()
    assert.equal(await pad(), DIGITS, 'after the blur')
    await p.keyboard.up('Alt')
    assert.equal(await pad(), DIGITS, 'after the late keyup')
  })

  it('an Alt press and release leaves the pad and the saved mode as they were, and a reload opens on digits', async () => {
    const { p, pad, saved, reopen } = page
    await reopen(false)
    await p.keyboard.press('Alt')
    assert.equal(await pad(), DIGITS, 'pad')
    assert.equal(await saved(), false, 'saved')
    await reopen()
    assert.equal(await pad(), DIGITS, 'after the reload')
  })

  it('a letter mode saved on with "/" stays on through a held Alt, a blur and a reload', async () => {
    const { p, pad, saved, blur, reopen } = page
    await keydownDefaults(p, '/')
    await p.keyboard.down('Alt')
    await blur()
    await p.keyboard.up('Alt')
    assert.equal(await pad(), LETTERS, 'pad')
    assert.equal(await saved(), true, 'saved')
    await reopen()
    assert.equal(await pad(), LETTERS, 'after the reload')
  })

  it('a click on the letter button while Alt is held ends the temporary switch, so a later blur leaves a saved switch alone', async () => {
    const { p, pad, saved, blur } = page
    await keydownDefaults(p, '/')
    assert.equal(await pad(), DIGITS, 'start')
    await p.keyboard.down('Alt')
    await p.click(TOGGLE_BUTTON)
    await p.keyboard.up('Alt')
    await p.click(TOGGLE_BUTTON)
    await blur()
    assert.equal(await pad(), LETTERS, 'pad')
    assert.equal(await saved(), true, 'saved')
  })

  it('a saved "undefined" opens on digits and is saved as false', async () => {
    const { pad, saved, reopen } = page
    await reopen('undefined')
    assert.equal(await pad(), DIGITS, 'pad')
    assert.equal(await saved(), false, 'saved')
  })

  it('once "only the button switches" is saved, a held Alt leaves the pad on digits with no reload', async () => {
    const { p, pad } = page
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    await p.locator(`${UI_TWEAKS_DIALOG} input[data-option="buttonOnly"]`).check()
    await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
    await p.keyboard.down('Alt')
    const held = await pad()
    await p.keyboard.up('Alt')
    assert.equal(held, DIGITS)
  })

  it('the page raised no error', () => {
    assert.deepEqual(page.errors, [])
  })
})

describe('a held Alt, with "Tab never switches to letters" off', { concurrency: false }, () => {
  let page
  before(async () => { page = await letterPage({ [TAB_OPTION]: false }) })
  after(async () => { await page.context.close() })

  it('a window blur while Alt is held leaves the pad on letters, as SudokuPad does', async () => {
    const { p, pad, blur } = page
    await p.keyboard.down('Alt')
    await blur()
    assert.equal(await pad(), LETTERS)
    await p.keyboard.up('Alt')
  })

  it('"/" turns letters on and off, and a saved true opens on letters', async () => {
    const { p, pad, saved, reopen } = page
    await keydownDefaults(p, '/')
    assert.equal(await pad(), LETTERS, 'on')
    await keydownDefaults(p, '/')
    assert.equal(await pad(), DIGITS, 'off')
    await reopen(true)
    assert.equal(await pad(), LETTERS, 'pad after the reload')
    assert.equal(await saved(), true, 'saved after the reload')
  })
})

for (const tabOption of [true, false]) {
  describe(`"Only the letter button switches to letters" on, "Tab never switches to letters" ${tabOption ? 'on' : 'off'}`, { concurrency: false }, () => {
    let page
    before(async () => { page = await letterPage({ [BUTTON_ONLY]: true, [TAB_OPTION]: tabOption }) })
    after(async () => { await page.context.close() })

    it('"/" and Tab do not turn letters on', async () => {
      const { p, pad, saved } = page
      assert.deepEqual(await keydownDefaults(p, '/'), [true], '"/" was prevented')
      assert.equal(await pad(), DIGITS, 'after "/"')
      assert.deepEqual(await keydownDefaults(p, 'Tab'), [true], 'Tab was prevented')
      assert.equal(await pad(), DIGITS, 'after Tab')
      assert.equal(await saved(), null, 'saved')
    })

    // Only the first two switch on a held key in SudokuPad's own code; the rest check that SudokuPad still switches on none.
    for (const [mode, key, outcome] of [
      ['altletter', 'Alt', 'does not turn letters on'],
      ['shiftletter', 'Shift', 'does not turn letters on'],
      ['althotkey', 'Alt', 'turns no letters on, as in SudokuPad itself'],
      ['shifthotkey', 'Shift', 'turns no letters on, as in SudokuPad itself'],
      ['nohotkey', 'Alt', 'turns no letters on, as in SudokuPad itself'],
      ['nohotkey', 'Shift', 'turns no letters on, as in SudokuPad itself']
    ]) {
      it(`a held ${key} under "${mode}" ${outcome}`, async () => {
        const { p, pad, saved, hotkey, blur } = page
        await hotkey(mode)
        await p.keyboard.down(key)
        assert.equal(await pad(), DIGITS, 'held')
        await blur()
        await p.keyboard.up(key)
        assert.equal(await pad(), DIGITS, 'released')
        assert.equal(await saved(), null, 'saved')
      })
    }

    it('a click on the letter button switches both ways', async () => {
      const { p, pad, saved, hotkey } = page
      await hotkey('altletter')
      await p.click(TOGGLE_BUTTON)
      assert.equal(await pad(), LETTERS, 'on')
      assert.equal(await saved(), true, 'saved on')
      await p.click(TOGGLE_BUTTON)
      assert.equal(await pad(), DIGITS, 'off')
      assert.equal(await saved(), false, 'saved off')
    })

    it('"/" while letters are on goes back to digits', async () => {
      const { p, pad, saved } = page
      await p.click(TOGGLE_BUTTON)
      await keydownDefaults(p, '/')
      assert.equal(await pad(), DIGITS, 'pad')
      assert.equal(await saved(), false, 'saved')
    })

    it('"/" typed into a text field is typed, and switches nothing', async () => {
      const { p, pad } = page
      await p.evaluate((id) => document.body.appendChild(Object.assign(document.createElement('input'), { id })), FIELD)
      for (const [state, button] of [[DIGITS, false], [LETTERS, true]]) {
        if (button) await p.click(TOGGLE_BUTTON)
        await p.locator(`#${FIELD}`).fill('')
        await p.locator(`#${FIELD}`).press('/')
        assert.equal(await p.locator(`#${FIELD}`).inputValue(), '/', 'typed')
        assert.equal(await pad(), state, 'pad')
      }
      await p.click(TOGGLE_BUTTON)
      await p.evaluate((id) => document.getElementById(id).remove(), FIELD)
    })

    it('"/" in a dialog is not prevented, and switches nothing', async () => {
      const { p, pad } = page
      await openSettingsDialog(p)
      assert.deepEqual(await keydownDefaults(p, '/'), [false])
      assert.equal(await pad(), DIGITS)
      await p.keyboard.press('Escape')
      await p.locator('.dialog').waitFor({ state: 'detached' })
    })

    for (const value of [true, 'undefined']) {
      it(`a saved ${JSON.stringify(value)} opens on digits and is saved as false`, async () => {
        const { pad, saved, reopen } = page
        await reopen(value)
        assert.equal(await pad(), DIGITS, 'pad')
        assert.equal(await saved(), false, 'saved')
      })
    }

    it('letters switched on with the button are gone after a reload', async () => {
      const { p, pad, saved, reopen } = page
      await p.click(TOGGLE_BUTTON)
      await reopen()
      assert.equal(await pad(), DIGITS, 'pad')
      assert.equal(await saved(), false, 'saved')
    })

    it('the page raised no error', () => {
      assert.deepEqual(page.errors, [])
    })
  })
}
