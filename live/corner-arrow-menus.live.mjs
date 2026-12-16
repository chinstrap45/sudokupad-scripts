// Both corner-arrow menus (`lib/arrow-menu.js`) open over the controls, never the board (#1743).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from './session.mjs'
import { COLOR_BY_DIGIT_BUTTON, GRID_LABELS_BUTTON, GRID_LABELS_MENU } from './scripts.mjs'

const MENUS = [
  { file: 'auto-color-cells.user.js', button: COLOR_BY_DIGIT_BUTTON, menu: '#color-by-digit-menu' },
  { file: 'adjustable-grid-labels.user.js', button: GRID_LABELS_BUTTON, menu: GRID_LABELS_MENU }
]
// lib/arrow-menu.js's MENU_OVERHANG_PX, typed out: how far the menu's right edge passes the button's where nothing clamps it.
const OVERHANG_PX = 8

const browser = useBrowser()

for (const { file, button, menu } of MENUS) {
  describe(`${file}: the corner-arrow menu`, { concurrency: false }, () => {
    const openAt = async (width, height) => {
      const opened = await openWith(browser(), [file], { contextOptions: { viewport: { width, height } } })
      await opened.p.locator(`${button} [data-role="menu"]`).click()
      await opened.p.locator(menu).waitFor({ state: 'visible' })
      const box = (selector) => opened.p.locator(selector).first().boundingBox()
      return { ...opened, menu: await box(menu), button: await box(button), board: await box('#svgrenderer') }
    }

    it('at 800x600 does not overlap the board, and stays in the window', async () => {
      const { context, errors, menu, board } = await openAt(800, 600)
      try {
        assert.equal(menu.x >= board.x + board.width, true, `right of the board: ${JSON.stringify({ menu, board })}`)
        assert.equal(menu.x + menu.width <= 800, true, `in the window: ${JSON.stringify(menu)}`)
        assert.deepEqual(errors, [])
      } finally { await context.close() }
    })

    it('at 1200x900 opens with its right edge just past the button\'s, as before', async () => {
      const { context, errors, menu, button: at } = await openAt(1200, 900)
      try {
        assert.equal(Math.abs(menu.x + menu.width - at.x - at.width - OVERHANG_PX) <= 1, true, JSON.stringify({ menu, at }))
        assert.deepEqual(errors, [])
      } finally { await context.close() }
    })
  })
}
