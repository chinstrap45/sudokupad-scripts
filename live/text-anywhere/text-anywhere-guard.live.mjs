import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { closeDialogWith, openScriptDialog, closeLeftoverDialog, savedValue } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { chromiumOnly, missingBefore, openWith, useBrowser } from '../session.mjs'
import { collectWarnings, refuseStyleWrite } from '../page.mjs'
import { buttonLook, pressMiddle } from '../off-button.mjs'

const { TOOL_BUTTON, DIGIT_BUTTON, SETTINGS_EDITOR: EDITOR, pickTextAnywhere, script, texts, tool } = textAnywhere

const WARNING = /^text-anywhere: /
const BAR = '#sudokupad-scripts-notices [data-script="text-anywhere"]'
const NOTE = { kind: 'text', color: 1, size: 20, opacity: 100, text: '15', at: [160, 160] }

const browser = useBrowser()

const CASES = [
  {
    internal: 'Framework.addTool',
    owner: 'Framework',
    name: 'addTool',
    off: 'Text Anywhere tool',
    works: async (p) => {
      const says = 'Text Anywhere: Text Anywhere tool is off because SudokuPad changed.'
      assert.deepEqual(await settle(() => buttonLook(p, TOOL_BUTTON), { title: says, label: says, disabled: 'true', grayed: true }), { title: says, label: says, disabled: 'true', grayed: true }, 'a grayed tool button says why')
      assert.deepEqual(await settle(() => texts(p), ['15']), ['15'], 'the saved note is drawn')
      try {
        await openScriptDialog(p, 'Text Anywhere', EDITOR)
        assert.equal(await p.locator(EDITOR).isVisible(), true)
        await closeDialogWith(p, 'Cancel', EDITOR)
      } finally {
        await closeLeftoverDialog(p)
      }
      await p.locator(DIGIT_BUTTON).click()
      await pressMiddle(p, TOOL_BUTTON)
      await p.locator(TOOL_BUTTON).dispatchEvent('touchstart')
      // SudokuPad never binds its handler to a button made late, so the tool name cannot show the stop: a press that reaches the board is not cancelled.
      assert.equal(await p.locator(TOOL_BUTTON).evaluate((button) => {
        const press = new window.MouseEvent('mousedown', { bubbles: true, cancelable: true })
        button.dispatchEvent(press)
        return press.defaultPrevented
      }), true, 'a press is cancelled before it reaches the board')
      assert.equal(await tool(p), 'normal', 'a press leaves the tool in use')
      assert.equal(await p.locator(TOOL_BUTTON).count(), 1, 'one button')
    }
  },
  {
    internal: 'Framework.addSetting',
    owner: 'Framework',
    name: 'addSetting',
    off: 'settings',
    works: async (p) => {
      await pickTextAnywhere(p)
      assert.equal(await tool(p), 'textanywhere')
      assert.equal(await p.locator('.text-anywhere-settings').count(), 0, 'no gear')
      assert.deepEqual(await settle(() => texts(p), ['15']), ['15'], 'the saved note is drawn')
    }
  }
]

for (const kase of CASES) {
  describe(`SudokuPad has no ${kase.internal}`, { concurrency: false }, () => {
    let context, p, errors
    const warned = []

    before(async () => {
      ;({ context, p, errors } = await openWith(browser(), [{ code: `${missingBefore(kase.owner, kase.name)}${script}` }], {
        expectedSkips: [WARNING],
        seed: (page) => { collectWarnings(page, warned, WARNING) },
        afterStart: (page) => textAnywhere.plantNotes(page, [NOTE])
      }))
    })
    after(async () => { await context.close() })

    it('one console warning names the feature', async () => {
      assert.equal(await settle(async () => warned.length, 1), 1, warned.join('\n'))
      assert.equal(warned[0], `text-anywhere: ${kase.off} skipped because SudokuPad has no ${kase.internal}`)
    })

    it('the bar names the feature with a Report link, and goes when dismissed', async () => {
      const bar = p.locator(BAR)
      await bar.waitFor({ state: 'attached' })
      assert.match(await bar.textContent(), new RegExp(`^Text Anywhere: ${kase.off} is off because SudokuPad changed\\.Check for an updateReport`))
      assert.match(await bar.getByRole('link', { name: 'Report' }).getAttribute('href'), /^https:\/\/github\.com\/chinstrap45\/sudokupad-scripts\/issues\/new\?title=/)
      await bar.locator('button[aria-label="Dismiss"]').click()
      assert.equal(await bar.count(), 0)
    })

    it('the script\'s other features still work', chromiumOnly('the touch events are built with TouchEvent, which desktop Firefox does not have'), async () => {
      await kase.works(p)
    })

    it('the page raised no error, and no further warning came', () => {
      assert.deepEqual(errors, [])
      assert.equal(warned.length, 1, warned.join('\n'))
    })
  })
}

describe('a text color picked in edit mode cannot be shown', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { expectedSkips: [/^text-anywhere: Text Anywhere tool skipped because SudokuPad changed:/] }))
    await pickTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('the tool turns off, the bar says so, and the page gets no error', async () => {
    await textAnywhere.holdForPickers(p, `${textAnywhere.KEYPAD} button[data-key="4"]`, 'left', 'visible')
    await refuseStyleWrite(p, textAnywhere.COLORS_STYLE)
    const picker = p.locator(`${textAnywhere.PICKER}[data-key="4"]`)
    await picker.fill('#654321')
    const bar = p.locator(BAR)
    await bar.waitFor({ state: 'attached' })
    assert.match(await bar.textContent(), /^Text Anywhere: Text Anywhere tool is off because SudokuPad changed\./)
    const stored = await savedValue(p, textAnywhere.COLORS_KEY)
    await picker.fill('#00aa11')
    assert.deepEqual(await savedValue(p, textAnywhere.COLORS_KEY), stored, 'a color picked with the tool off is not saved')
    assert.deepEqual(errors, [])
  })
})
