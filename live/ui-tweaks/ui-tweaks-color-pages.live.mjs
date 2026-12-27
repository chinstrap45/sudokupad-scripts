/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, pickTool } from '../board.mjs'
import { setInputValue } from '../input.mjs'
import { STATUS, actButton, closeDialogWith, dialogButton, openScriptDialog, closeDialogsAFailedCaseOpens, paste, savedValue } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { addScripts, openWith, reloadWith, useBrowser } from '../session.mjs'
import { UI_TWEAKS_DIALOG as DIALOG } from '../scripts.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const PAGE_FOUR = Array.from({ length: 10 }, (_, n) => `u${n}`)
const add = (p) => p.locator(`${DIALOG} [data-color-page="add"]`)
const remove = (p) => p.locator(`${DIALOG} [data-color-page="remove"]`)
const openDialog = (p) => openScriptDialog(p, 'UI Tweaks', DIALOG)
const pageCount = (p) => p.evaluate(() => Framework.app.tools.colour.palette.pages.length)
const pageNumber = (p) => p.evaluate(() => Framework.app.tools.colour.currentPage)
const colorButton = (p, key) => p.locator(`.controls-input button.digit[data-value="${key}"]`)
const pageButton = (p) => p.locator('button[data-control="selectpalette"]')

const wanted = (p, key) => p.evaluate((k) => {
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.color = Framework.app.tools.colour.palette.colors[k]
  const color = window.getComputedStyle(probe).color
  probe.remove()
  return color
}, key)
const shown = (p, key) => colorButton(p, key).evaluate((el) => window.getComputedStyle(el, '::after').backgroundColor)
const fill = (p, key) => p.evaluate((k) => {
  const painted = document.querySelector(`#cell-colors .color-${k}`)
  return painted && window.getComputedStyle(painted).fill
}, key)

async function assertButtonsShowTheirColors (p, keys, when) {
  for (const key of keys) assert.equal(await shown(p, key), await wanted(p, key), `button ${key} ${when}`)
}

async function goToPage (p, page, press) {
  for (let step = 0; step < 8 && await pageNumber(p) !== page; step++) await press()
  assert.equal(await pageNumber(p), page)
}

describe('UI Tweaks: color pages', { concurrency: false }, () => {
  const browser = useBrowser()
  let context, p, errors

  before(async () => { ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE])) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('under the two buttons the dialog says that a removed page turns its cells gray', async () => {
    await openDialog(p)
    const line = await p.locator(`${DIALOG} [data-color-page="add"]`).locator('xpath=following-sibling::small').textContent()
    assert.match(line, /Removing one turns its cells gray\./)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('Add color page then Cancel adds no page, and Remove is off until the draft has one', async () => {
    await openDialog(p)
    assert.equal(await remove(p).isDisabled(), true)
    await add(p).click()
    assert.equal(await remove(p).isDisabled(), false)
    assert.equal(await pageCount(p), 3, 'the palette waits for Save')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await pageCount(p), 3)
  })

  it('Add color page then Save adds a fourth page and saves the palette', async () => {
    await openDialog(p)
    await add(p).click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 4)
    assert.equal(await p.evaluate(() => Framework.getData('ToolColor_palette').pages.length), 4)
  })

  it('Remove last added page then Cancel keeps the page', async () => {
    await openDialog(p)
    await remove(p).click()
    assert.equal(await remove(p).isDisabled(), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await pageCount(p), 4)
  })

  it('Restore defaults removes the added pages from the draft, so Cancel keeps them', async () => {
    await openDialog(p)
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await remove(p).isDisabled(), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await pageCount(p), 4)
  })

  it('each button of the new page shows its color after paging with the page button, and after Tab', async () => {
    await pickTool(p, 'colour')
    await goToPage(p, 3, () => pageButton(p).click())
    await assertButtonsShowTheirColors(p, PAGE_FOUR, 'after the page button')
    await goToPage(p, 0, () => p.keyboard.press('Tab'))
    await goToPage(p, 3, () => p.keyboard.press('Tab'))
    await assertButtonsShowTheirColors(p, PAGE_FOUR, 'after Tab')
    const colors = new Set(await Promise.all(PAGE_FOUR.map((key) => shown(p, key))))
    assert.equal(colors.size, 10, 'nine colors and the transparent slot')
  })

  it('each button paints a cell in its own color', async () => {
    for (const [at, key] of PAGE_FOUR.entries()) {
      if (at === 0) continue
      await clickCell(p, 0, at - 1)
      await colorButton(p, key).click()
      const color = await wanted(p, key)
      assert.equal(await settle(() => fill(p, key), color), color, `cell painted with ${key}`)
    }
  })

  it('a color picked in SudokuPad\'s Alt edit mode shows on the button and the painted cell', async () => {
    await p.keyboard.down('AltLeft')
    await setInputValue(p.locator('.controls-input input[type="color"][data-val="u1"]'), '#102030')
    await p.keyboard.up('AltLeft')
    assert.equal(await settle(() => shown(p, 'u1'), 'rgb(16, 32, 48)'), 'rgb(16, 32, 48)')
    assert.equal(await settle(() => fill(p, 'u1'), 'rgb(16, 32, 48)'), 'rgb(16, 32, 48)')
  })

  it('a reload keeps the buttons and the painted cells', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await pickTool(p, 'colour')
    await goToPage(p, 3, () => pageButton(p).click())
    await assertButtonsShowTheirColors(p, PAGE_FOUR, 'after a reload')
    for (const key of PAGE_FOUR.slice(1)) {
      const color = await wanted(p, key)
      assert.equal(await settle(() => fill(p, key), color), color, `cell ${key} after a reload`)
    }
  })

  it('three pages can be added, and Save after removing them drops their keys, leaving the cells their colors', async () => {
    await openDialog(p)
    await add(p).click()
    await add(p).click()
    assert.equal(await add(p).isDisabled(), true)
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 6)
    assert.equal(await wanted(p, 'u1'), 'rgb(16, 32, 48)', 'the color picked on the first added page')
    await openDialog(p)
    for (let step = 0; step < 3; step++) await remove(p).click()
    assert.equal(await remove(p).isDisabled(), true)
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 3)
    assert.equal(await p.evaluate(() => Object.keys(Framework.getData('ToolColor_palette').colors).length), 30)
    assert.equal(await p.evaluate(() => Framework.app.puzzle.cells.filter((cell) => cell.colours.includes('u6')).length), 1)
  })

  it('no page error', () => assert.deepEqual(errors, []))
})

describe('UI Tweaks: Copy settings and Paste settings carry the added color pages (#2232)', { concurrency: false }, () => {
  const browser = useBrowser()
  let context, p, errors, copied
  const palette = () => savedValue(p, 'ToolColor_palette')
  const recolor = (key, color) => p.evaluate(([k, c]) => Framework.app.tools.colour.setColor(k, c), [key, color])

  before(async () => { ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] } })) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('Copy, Restore defaults, Save, Paste brings back the page, its picked color and the painted cell', async () => {
    await openDialog(p)
    await add(p).click()
    await closeDialogWith(p, 'Save', DIALOG)
    await recolor('u3', 'rgb(16, 32, 48)')
    await pickTool(p, 'colour')
    await clickCell(p, 0, 0)
    await p.evaluate(() => Framework.app.tools.colour.setPage(3))
    await colorButton(p, 'u3').click()
    const before = await palette()
    await openDialog(p)
    await actButton(p, 'copy-settings').click()
    await p.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
    copied = await p.evaluate(() => navigator.clipboard.readText())
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 3)
    await openDialog(p)
    assert.equal(await paste(p, copied), 'Pasted 13 settings.')
    assert.deepEqual((await palette()).pages, before.pages, 'saved at once')
    assert.deepEqual((await palette()).colors, before.colors)
    assert.equal(await pageCount(p), 4)
    assert.equal(await remove(p).isDisabled(), false, 'the dialog knows of the page')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await settle(() => fill(p, 'u3'), 'rgb(16, 32, 48)'), 'rgb(16, 32, 48)')
  })

  it('a second Paste adds no page, and one after an unsaved Restore defaults keeps the page through a Save', async () => {
    await openDialog(p)
    await paste(p, copied)
    assert.equal(await pageCount(p), 4)
    await dialogButton(p, 'Restore defaults').click()
    await paste(p, copied)
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal((await palette()).pages.length, 4)
  })

  it('a copy with no color pages in it, as an older version makes, touches no page and keeps an unsaved Add', async () => {
    const { UiTweaks_colorPages: pages, ...older } = JSON.parse(copied)
    assert.equal(pages.length, 1)
    await openDialog(p)
    await add(p).click()
    assert.equal(await paste(p, JSON.stringify(older)), 'Pasted 12 settings.')
    assert.equal(await pageCount(p), 4)
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 5)
  })

  it('a copy with a page keeps an unsaved Add too', async () => {
    await openDialog(p)
    await add(p).click()
    await paste(p, copied)
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await pageCount(p), 6)
  })

  it('a page with no room is named in the message', async () => {
    await recolor('u3', 'rgb(1, 2, 3)')
    await openDialog(p)
    assert.equal(await paste(p, copied), 'Pasted 13 settings. 1 color page could not be added.')
    assert.equal((await palette()).colors.u3, 'rgb(1, 2, 3)')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('a Paste whose options fail to save takes its page out again, in the tab and the saved palette', async () => {
    await openDialog(p)
    await dialogButton(p, 'Restore defaults').click()
    await closeDialogWith(p, 'Save', DIALOG)
    await p.evaluate(() => {
      const setData = Framework.setData
      Framework.setData = (key, value) => {
        if (key === 'UiTweaks_digitSize') { Framework.setData = setData; throw new Error('planted') }
        return setData.call(Framework, key, value)
      }
    })
    await openDialog(p)
    assert.equal(await paste(p, JSON.stringify({ ...JSON.parse(copied), UiTweaks_digitSize: 120 })), 'Could not paste: planted')
    assert.equal(await pageCount(p), 3)
    assert.equal((await palette()).pages.length, 3)
    assert.equal(await remove(p).isDisabled(), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('no page error', () => assert.deepEqual(errors, []))
})

describe('UI Tweaks: a Paste with color pages on a SudokuPad whose color tool has no setPalette', { concurrency: false }, () => {
  const browser = useBrowser()
  let context, p

  before(async () => {
    ;({ context, p } = await openWith(browser(), [], { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] }, expectedSkips: [/^ui-tweaks: extra color pages skipped/] }))
    await p.evaluate(() => { Framework.app.tools.colour.setPalette = undefined })
    await addScripts(p, [SCRIPT_FILE])
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('sets the options and says the page could not be added', async () => {
    await openDialog(p)
    assert.equal(await paste(p, JSON.stringify({ UiTweaks_hideSelect: true, UiTweaks_colorPages: [{ u0: 'transparent', u1: 'rgb(1, 2, 3)' }] })), 'Pasted 2 settings. 1 color page could not be added.')
    assert.equal(await savedValue(p, 'UiTweaks_hideSelect'), true)
    assert.equal(await savedValue(p, 'ToolColor_palette'), null)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('a palette saved with extra keys before the script ran', () => {
  const browser = useBrowser()
  let context, p

  before(async () => {
    ;({ context, p } = await openWith(browser(), []))
    await p.evaluate(() => {
      const tool = Framework.app.tools.colour
      const palette = JSON.parse(JSON.stringify(tool.exportPalette()))
      Object.assign(palette.colors, { z: 'rgb(1, 2, 3)', A: 'rgb(4, 5, 6)' })
      palette.pages.push(['k', 'z', 'A'])
      tool.savePalette(palette)
    })
    await reloadWith(p, [SCRIPT_FILE])
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('shows its colors and paints with them, an uppercase key under a new name', async () => {
    await pickTool(p, 'colour')
    await goToPage(p, 3, () => pageButton(p).click())
    for (const [at, [key, color]] of [['z', 'rgb(1, 2, 3)'], ['u0', 'rgb(4, 5, 6)']].entries()) {
      assert.equal(await shown(p, key), color, `button ${key}`)
      await clickCell(p, 0, at)
      await colorButton(p, key).click()
      assert.equal(await settle(() => fill(p, key), color), color, `cell painted with ${key}`)
    }
  })

  it('renames an uppercase key of a palette set after startup, as Import does', async () => {
    await p.evaluate(() => {
      const tool = Framework.app.tools.colour
      const palette = JSON.parse(JSON.stringify(tool.exportPalette()))
      palette.colors.B = 'rgb(7, 8, 9)'
      palette.pages[3].push('B')
      tool.setPalette(palette)
    })
    assert.deepEqual(await p.evaluate(() => Framework.app.tools.colour.palette.pages[3]), ['k', 'z', 'u0', 'u1'])
    assert.equal(await shown(p, 'u1'), 'rgb(7, 8, 9)')
  })

  it('Remove last added page leaves a page the solver made', async () => {
    await openDialog(p)
    assert.equal(await remove(p).isDisabled(), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('the color pages fail while the draft holds a new one', () => {
  const browser = useBrowser()
  let context, p

  before(async () => { ;({ context, p } = await openWith(browser(), [SCRIPT_FILE])) })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a page that cannot be written takes the whole Save back: the options saved, shown and the pages are as before', async () => {
    await openDialog(p)
    await p.locator(`${DIALOG} input[data-option="hideSelect"]`).check()
    await add(p).click()
    await p.evaluate(() => {
      const setData = Framework.setData
      Framework.setData = function (key, value) {
        if (key !== 'ToolColor_palette') return setData.call(this, key, value)
        Framework.setData = setData
        throw new Error('planted write failure')
      }
    })
    await dialogButton(p, 'Save').click()
    await p.locator(STATUS).filter({ hasText: 'Not saved: planted write failure' }).waitFor()
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await savedValue(p, 'UiTweaks_hideSelect'), null)
    assert.equal(await p.locator('.controls-aux [data-control="select"]').isVisible(), true, 'the button is still in the row')
    assert.equal(await pageCount(p), 3)
  })

  it('Save says it did not save, and keeps the dialog open', async () => {
    await openDialog(p)
    await add(p).click()
    await p.evaluate(() => Object.defineProperty(Framework.app.tools.colour, 'palette', { configurable: true, get () { throw new Error('gone') } }))
    await dialogButton(p, 'Save').click()
    assert.match(await p.locator('.dialog').textContent(), /Not saved/)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})

describe('a color tool the script cannot read', () => {
  const browser = useBrowser()
  let context, p

  before(async () => {
    ;({ context, p } = await openWith(browser(), []))
    await p.evaluate(() => { Framework.app.tools.colour.palette = {} })
    await addScripts(p, [SCRIPT_FILE])
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('turns only the color pages off, and the rest of UI Tweaks still starts', async () => {
    await openDialog(p)
    assert.match(await p.locator('.dialog .ui-tweaks-off-note').textContent(), /extra color pages/)
    assert.equal(await add(p).isDisabled(), true)
    await closeDialogWith(p, 'Cancel', DIALOG)
  })
})
