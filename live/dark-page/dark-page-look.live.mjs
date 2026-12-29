import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { closeDialogWith, closeDialogsAFailedCaseOpens, dialogButton, openScriptDialog } from '../settings.mjs'
import { AUTO_COLOR_CELLS_BUTTON, AUTO_COLOR_CELLS_MODE_STORAGE_KEY, DARK_PAGE_STYLE } from '../scripts.mjs'
import { pickTool } from '../board.mjs'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { DATA_KEY, DIALOG_PICKER, OWN_PURPLE, pageColorOf, SWATCH } from './dark-page-fixtures.mjs'

const FILE = 'dark-page.user.js'
const LOCAL_KEY = `svencodes_${DATA_KEY}`
const PURPLE_RING = `rgb(255, 255, 255) 0px 0px 0px 2px, ${OWN_PURPLE} 0px 0px 0px 4px`
const browser = useBrowser()

describe('what the page color dialog draws', { concurrency: false }, () => {
  let context, p, errors
  const styleOf = (selector, property) => p.locator(selector).evaluate((el, property) => window.getComputedStyle(el)[property], property)

  before(async () => {
    ({ context, p, errors } = await openWith(browser(), [FILE]))
    await openScriptDialog(p, 'Dark Page', DIALOG_PICKER)
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('each swatch is filled with the color a click on it puts on the page', async () => {
    for (const swatch of await p.locator(SWATCH).all()) {
      const fill = await swatch.evaluate((el) => window.getComputedStyle(el).backgroundColor)
      await swatch.click()
      assert.equal(await pageColorOf(p), fill, await swatch.getAttribute('aria-label'))
    }
  })

  it('a purple ring is drawn round the picked swatch and Custom… alone', async () => {
    const ring = (selector) => styleOf(selector, 'boxShadow')
    await p.locator(`${SWATCH}[aria-label=Navy]`).click()
    assert.equal(await ring(`${SWATCH}[aria-label=Navy]`), PURPLE_RING)
    assert.equal(await ring(`${SWATCH}[aria-label=Plum]`), 'none')
    assert.equal(await ring('.dialog .dark-page-custom'), 'none')
    await p.locator(DIALOG_PICKER).fill('#336699')
    assert.equal(await ring('.dialog .dark-page-custom'), PURPLE_RING)
  })

  it('the page follows the picker while it moves, before it is closed', async () => {
    // Playwright's `fill` sends `change` too, which a picker sends only as it closes.
    await p.locator(DIALOG_PICKER).evaluate((/** @type {HTMLInputElement} */ el) => { el.value = '#00ff00'; el.dispatchEvent(new window.Event('input', { bubbles: true })) })
    assert.equal(await pageColorOf(p), 'rgb(0, 255, 0)')
  })

  it('the browser\'s own color box stays unseen over Custom…, which shows the keyboard\'s focus', async () => {
    assert.equal(await styleOf(DIALOG_PICKER, 'opacity'), '0')
    await p.locator(`${SWATCH}[aria-label=Slate]`).focus()
    assert.equal(await styleOf('.dialog .dark-page-custom-wrap', 'outlineStyle'), 'none')
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(() => document.activeElement.id), 'dark-page-input')
    assert.deepEqual([await styleOf('.dialog .dark-page-custom-wrap', 'outlineStyle'), await styleOf('.dialog .dark-page-custom-wrap', 'outlineColor')], ['solid', OWN_PURPLE])
  })

  it('the page raised no error', async () => {
    await closeDialogWith(p, 'Cancel', DIALOG_PICKER)
    assert.deepEqual(errors, [])
  })
})

describe('Auto Color Cells\' chips', { concurrency: false }, () => {
  const fills = (p) => p.locator(AUTO_COLOR_CELLS_BUTTON).evaluate((button) => ({
    chips: [...button.querySelectorAll('[data-role="chips"] rect:not([fill="none"])')].map((el) => window.getComputedStyle(el).fill),
    inks: [...button.querySelectorAll('[data-role="chips"] text')].map((el) => window.getComputedStyle(el).fill),
    outline: [...button.querySelectorAll('[data-role="chips"] rect[fill="none"]')].map((el) => window.getComputedStyle(el).fill)
  }))
  const DARK_CHIP = 'rgb(42, 42, 42)'

  for (const on of [false, true]) {
    it(on ? 'keep their colors while it is on' : 'go dark while it is off, their outline with no fill', async () => {
      const { context, p } = await openWith(browser(), ['auto-color-cells.user.js', FILE], { seed: (page) => page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [AUTO_COLOR_CELLS_MODE_STORAGE_KEY, JSON.stringify({ on })]) })
      try {
        await p.locator(`${AUTO_COLOR_CELLS_BUTTON} .icon[data-on="${on}"]`).waitFor()
        const { chips, inks, outline } = await fills(p)
        assert.ok(chips.length > 0 && outline.length > 0, JSON.stringify({ chips, outline }))
        assert.deepEqual(outline, outline.map(() => 'none'))
        if (on) {
          await p.locator(DARK_PAGE_STYLE).evaluate((/** @type {HTMLStyleElement} */ style) => { style.media = 'not all' })
          assert.deepEqual({ chips, inks }, await fills(p).then(({ chips, inks }) => ({ chips, inks })), 'as with Dark Page off')
        } else {
          assert.deepEqual(chips, chips.map(() => DARK_CHIP))
          assert.deepEqual([...new Set(inks)], ['rgb(187, 187, 187)'])
        }
      } finally {
        await context.close()
      }
    })
  }
})

describe('a saved color SudokuPad cannot read as the page starts', () => {
  it('stays on the page, as the early read painted it, and a Save does not write over it', async () => {
    const { context, p } = await openWith(browser(), [], {
      expectedSkips: [/^dark-page: saved color skipped because SudokuPad changed: Error: planted read failure/],
      seed: async (page) => {
        await page.addInitScript(([key, color]) => window.localStorage.setItem(key, color), [LOCAL_KEY, '#336699'])
        await page.addInitScript((dataKey) => {
          document.addEventListener('DOMContentLoaded', () => {
            const getData = Framework.getData
            Framework.getData = function (key) {
              if (key !== dataKey) return getData.apply(this, arguments)
              Framework.getData = getData
              throw new Error('planted read failure')
            }
          })
        }, DATA_KEY)
        await page.addInitScript({ content: scriptSource(FILE) })
      }
    })
    try {
      await p.locator('#sudokupad-scripts-notices [data-script="dark-page"]').waitFor()
      assert.equal(await pageColorOf(p), 'rgb(51, 102, 153)')
      await openScriptDialog(p, 'Dark Page', DIALOG_PICKER)
      await p.locator(`${SWATCH}[aria-label=Navy]`).click()
      await dialogButton(p, 'Save').click()
      assert.equal(await p.evaluate((key) => window.localStorage.getItem(key), LOCAL_KEY), '#336699')
    } finally {
      await context.close()
    }
  })
})

describe('Text Anywhere\'s Background button, marked as mixed', () => {
  it('has the light purple outline', async () => {
    const { context, p } = await openWith(browser(), ['text-anywhere.user.js', FILE])
    try {
      await pickTool(p, 'textanywhere')
      const button = p.locator('.text-anywhere-background')
      await button.waitFor({ state: 'visible' })
      // As the panel marks it while the selected notes have different backgrounds.
      assert.equal(await button.evaluate((el) => { el.setAttribute('aria-pressed', 'mixed'); return window.getComputedStyle(el).outlineColor }), 'rgb(210, 168, 240)')
    } finally {
      await context.close()
    }
  })
})
