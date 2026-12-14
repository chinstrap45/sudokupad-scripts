/* global Framework */
// UI Tweaks' extra color pages (#1666), on the real color tool: each added button shows its color and paints a cell in it.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { clickCell, pickTool } from '../board.mjs'
import { setInputValue } from '../input.mjs'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { settle } from '../settle.mjs'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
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

// The palette's color for `key`, and what the key's button and painted cell show, each as the browser computes it.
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

describe('color pages', { concurrency: false }, () => {
  const browser = useBrowser()
  let context, p, errors

  before(async () => { ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE])) })
  after(async () => { await context.close() })

  it('Add color page adds a fourth page, and Remove is off until one is added', async () => {
    await openDialog(p)
    assert.equal(await remove(p).isDisabled(), true)
    await add(p).click()
    assert.equal(await settle(() => pageCount(p), 4), 4)
    assert.equal(await remove(p).isDisabled(), false)
    await closeDialogWith(p, 'Cancel', DIALOG)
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

  it('three pages can be added, and Remove last added page drops one with its keys, leaving the cells their colors', async () => {
    await openDialog(p)
    await add(p).click()
    await add(p).click()
    assert.equal(await settle(() => pageCount(p), 6), 6)
    assert.equal(await add(p).isDisabled(), true)
    for (const left of [5, 4, 3]) {
      await remove(p).click()
      assert.equal(await settle(() => pageCount(p), left), left)
    }
    assert.equal(await remove(p).isDisabled(), true)
    await dialogButton(p, 'Cancel').click()
    assert.equal(await p.evaluate(() => Object.keys(Framework.getData('ToolColor_palette').colors).length), 30)
    assert.equal(await p.evaluate(() => Framework.app.puzzle.cells.filter((cell) => cell.colours.includes('u6')).length), 1)
  })

  it('no page error', () => assert.deepEqual(errors, []))
})

describe('a palette saved with extra keys before the script ran', () => {
  const browser = useBrowser()
  let context, p

  before(async () => {
    ;({ context, p } = await openWith(browser(), []))
    await p.evaluate(() => {
      const tool = Framework.app.tools.colour
      const palette = JSON.parse(JSON.stringify(tool.exportPalette()))
      palette.colors.u = 'rgb(1, 2, 3)'
      palette.pages.push(['k', 'u'])
      tool.savePalette(palette)
    })
    await reloadWith(p, [SCRIPT_FILE])
  })
  after(async () => { await context.close() })

  it('shows its colors once the script runs', async () => {
    await pickTool(p, 'colour')
    await goToPage(p, 3, () => pageButton(p).click())
    assert.equal(await shown(p, 'u'), 'rgb(1, 2, 3)')
  })
})
