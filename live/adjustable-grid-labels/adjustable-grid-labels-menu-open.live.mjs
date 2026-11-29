// Live check of how Adjustable Grid Labels' button opens and closes its menu, the way Color by Digit's does (lib/arrow-menu.js): a hold on the button opens it and does not
// turn the labels off, a right click opens it, and a resize of the window or a lost focus closes it, while the refit of its own Size slider leaves it open.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, GROUP_ID, LABELS, MENU } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const browser = useBrowser()
const SIZE = `${MENU} [data-setting="size"]`
const labelsDrawn = (p) => p.locator(`#${GROUP_ID}`).count()
const openArrow = async (p) => {
  await p.locator(`${BUTTON} [data-role="menu"]`).click()
  await p.locator(MENU).waitFor({ state: 'visible' })
}

describe('Adjustable Grid Labels\' menu opens and closes like Color by Digit\'s', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => {
    ;({ context, p, errors } = await openWith(browser(), [FILE]))
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    await p.locator(BUTTON).waitFor({ state: 'visible' })
  })
  afterEach(async () => {
    try {
      assert.deepEqual(errors, [], 'no page error or skip line')
    } finally {
      await context?.close()
    }
  })

  it('a hold on the button opens the menu, and letting go does not also turn the labels off', async () => {
    const box = await p.locator(BUTTON).boundingBox()
    await p.mouse.move(box.x + 4, box.y + 4)
    await p.mouse.down()
    await p.locator(MENU).waitFor({ state: 'visible' })
    await p.mouse.up()
    assert.equal(await p.locator(MENU).count(), 1, 'the release leaves the menu open')
    assert.equal(await labelsDrawn(p), 1, 'the labels are still on')
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'true')
  })

  it('a right click on the button opens the menu and leaves the labels on', async () => {
    await p.locator(BUTTON).click({ button: 'right', position: { x: 4, y: 4 } })
    await p.locator(MENU).waitFor({ state: 'visible' })
    assert.equal(await labelsDrawn(p), 1)
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'true')
  })

  it('a resize of the window closes the menu', async () => {
    await openArrow(p)
    await p.setViewportSize({ width: 1100, height: 700 })
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('a lost focus closes the menu', async () => {
    await openArrow(p)
    await p.evaluate(() => window.dispatchEvent(new window.Event('blur')))
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('a drag of the Size slider that refits the board leaves the menu open, placed against the button once the press ends', async () => {
    await openArrow(p)
    await p.evaluate(() => {
      window.__refits = 0
      window.addEventListener('resize', () => { window.__refits += 1 })
    })
    const box = await p.locator(SIZE).boundingBox()
    // The press goes on the thumb, at 100% of the 20 to 120 range: a press on the track only jumps the thumb.
    await p.mouse.move(box.x + 8 + (box.width - 16) * 0.8, box.y + box.height / 2)
    await p.mouse.down()
    // The thumb goes to the small end: from 100% to 120% the band stays in the same quarter-cell step and the board is not fitted again.
    await p.mouse.move(box.x + 2, box.y + box.height / 2, { steps: 6 })
    assert.equal(await settle(() => p.evaluate(() => window.__refits > 0), true), true, 'the drag asked the board to fit again')
    assert.equal(await p.locator(MENU).count(), 1, 'the menu is open while the button is down')
    await p.mouse.up()
    assert.equal(await p.locator(MENU).count(), 1, 'and after it')
    // Where lib/arrow-menu.js places it: its right edge 8px past the button's, kept 4px inside the window.
    const leftOff = () => p.evaluate(([menu, button]) => {
      const box = document.querySelector(menu).getBoundingClientRect()
      const at = document.querySelector(button).getBoundingClientRect()
      const wanted = Math.min(Math.max(at.right - box.width + 8, 4), window.innerWidth - box.width - 4)
      return Math.round(Math.abs(box.left - wanted))
    }, [MENU, BUTTON])
    assert.equal(await settle(leftOff, 0), 0, 'the menu is placed against the button where the refit left it')
  })
})
