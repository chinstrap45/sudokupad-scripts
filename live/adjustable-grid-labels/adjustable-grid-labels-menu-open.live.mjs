// Live check of how Adjustable Grid Labels' button opens and closes its menu, the way Color by Digit's does (lib/arrow-menu.js): a hold on the button opens it and does not
// turn the labels off, a right click opens it, and a resize of the window or a lost focus closes it, while the refit of its own Size slider leaves it open.
// From the keyboard its arrow opens it and the arrow keys move in it.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, closeClean, GROUP_ID, MENU, open, openMenu } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()
const SIZE = `${MENU} [data-setting="size"]`
const labelsDrawn = (p) => p.locator(`#${GROUP_ID}`).count()

describe('Adjustable Grid Labels\' menu opens and closes like Color by Digit\'s', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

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
    await openMenu(p)
    await p.setViewportSize({ width: 1100, height: 700 })
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('a lost focus closes the menu', async () => {
    await openMenu(p)
    await p.evaluate(() => window.dispatchEvent(new window.Event('blur')))
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('from the keyboard, Enter on the arrow opens the menu on its first button, the arrow keys and Enter pick a Sides chip and keep the focus on it, and Escape gives the focus back to the button', async () => {
    const focused = () => p.evaluate(() => document.activeElement.dataset.sides ?? document.activeElement.id)
    await p.locator(`${BUTTON} [data-role="menu"]`).focus()
    await p.keyboard.press('Enter')
    await p.locator(MENU).waitFor({ state: 'visible' })
    const [first, second] = await p.locator(`${MENU} [data-act="sides"]`).evaluateAll((chips) => chips.map((chip) => chip.dataset.sides))
    assert.equal(await focused(), first)
    const pressed = () => p.locator(`${MENU} [data-act="sides"][aria-pressed="true"]`).getAttribute('data-sides')
    await p.keyboard.press('Enter')
    assert.equal(await settle(pressed, first), first)
    assert.equal(await focused(), first, 'the redraw keeps the focus on the chip')
    await p.keyboard.press('ArrowRight')
    assert.equal(await focused(), second)
    await p.keyboard.press('Enter')
    assert.equal(await settle(pressed, second), second)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(`#${await focused()}`, BUTTON)
  })

  it('Enter or Space held on the arrow only opens the menu: the repeats and the release pick no Sides chip', async () => {
    const pressed = () => p.locator(`${MENU} [data-act="sides"][aria-pressed="true"]`).getAttribute('data-sides')
    for (const key of ['Enter', 'Space']) {
      await p.locator(`${BUTTON} [data-role="menu"]`).focus()
      await p.keyboard.down(key)
      await p.locator(MENU).waitFor({ state: 'visible' })
      const before = await pressed()
      for (let i = 0; i < 3; i++) await p.keyboard.down(key)
      await p.keyboard.up(key)
      assert.equal(await pressed(), before, key)
      assert.equal(before, '4')
      await p.keyboard.press('Escape')
      await p.locator(MENU).waitFor({ state: 'detached' })
    }
  })

  it('Escape on the color swatch gives the button the focus when the keyboard reached the swatch', async () => {
    const onSwatch = () => p.evaluate(() => document.activeElement.matches('input[type=color]'))
    await p.locator(`${BUTTON} [data-role="menu"]`).focus()
    await p.keyboard.press('Enter')
    for (let i = 0; i < 4 && !(await onSwatch()); i++) await p.keyboard.press('Tab')
    assert.equal(await onSwatch(), true)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await p.evaluate(() => `#${document.activeElement.id}`), BUTTON)
  })

  it('a drag of the Size slider that refits the board leaves the menu open, placed against the button once the press ends', async () => {
    await openMenu(p)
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
