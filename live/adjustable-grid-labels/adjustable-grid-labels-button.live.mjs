/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { closeClean, readyForPicture } from '../page.mjs'
import { cellState, emptyCell, enter, gridPoint } from '../board.mjs'
import { SWITCH_OFF, SWITCH_ON, switchOn, assertSwitchPlaced } from '../button-switch.mjs'
import { BUTTON, DIALOG, expectedLabels, FILE, GROUP_ID, MENU, open, openMenu, readLabels, savedKeys, sidesOf, SUDOKUPAD_LABELS, withPlant } from './adjustable-grid-labels-fixtures.mjs'

const ALL_SIDES = expectedLabels({ rows: 9, cols: 9, r1c1: [0, 0] })
const TWO_SIDES = { ...ALL_SIDES, bottom: [], right: [] }
const browser = useBrowser()

const sidesSettle = (p, want) => settle(async () => sidesOf(await readLabels(p)), want)
const sidesRow = (p, count) => p.locator(`${MENU} [data-sides="${count}"]`)
const viewBox = (p) => p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox').split(' ').map(Number))

describe('Adjustable Grid Labels\' button', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

  it('is in SudokuPad\'s bottom row with its switch on while the labels show', async () => {
    assert.equal(await p.locator(`.controls-aux ${BUTTON}`).count(), 1)
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_ON)
  })

  it('the icon\'s numbers are white, dark while a dark page is on, and white again when it goes', async () => {
    const ink = () => p.locator(`${BUTTON} svg text`).first().evaluate((text) => window.getComputedStyle(text).fill)
    assert.equal(await settle(ink, 'rgb(255, 255, 255)'), 'rgb(255, 255, 255)')
    await p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'planted-dark-page'
      style.textContent = 'body { --dark-page-color: #000000 }'
      document.head.appendChild(style)
    })
    assert.equal(await settle(ink, 'rgb(42, 42, 42)'), 'rgb(42, 42, 42)', 'dark on the light purple band')
    await p.evaluate(() => document.getElementById('planted-dark-page').remove())
    assert.equal(await settle(ink, 'rgb(255, 255, 255)'), 'rgb(255, 255, 255)')
  })

  it('a click on its body turns the labels off and on, SudokuPad\'s own labels showing while they are off, and the state survives a reload', async () => {
    const theirs = () => p.locator(SUDOKUPAD_LABELS).evaluate((group) => window.getComputedStyle(group).display)
    await p.evaluate(() => Framework.setSetting('labelrowscols', true))
    await p.locator(`${SUDOKUPAD_LABELS} text`).first().waitFor({ state: 'attached' })
    await p.locator(BUTTON).click()
    assert.equal(await settle(() => p.locator(`#${GROUP_ID}`).count(), 0), 0, 'the label group is gone')
    assert.notEqual(await settle(theirs, 'block'), 'none', 'SudokuPad\'s labels are no longer hidden')
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'false')
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_OFF)
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_show'])
    await reloadWith(p, [FILE])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'false', 'off after a reload')
    assert.equal(await p.locator(`#${GROUP_ID}`).count(), 0)
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_OFF, 'the switch is off after a reload')
    await p.locator(BUTTON).click()
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    assert.deepEqual(await switchOn(p, BUTTON), SWITCH_ON)
    assert.equal(await settle(theirs, 'none'), 'none', 'SudokuPad\'s labels are hidden again')
    assert.deepEqual(await savedKeys(p), [])
  })

  it('the corner arrow opens the menu and a second press on it closes it; a press outside or Escape closes it too', async () => {
    await openMenu(p)
    await p.locator(`${BUTTON} [data-role="menu"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await openMenu(p)
    await p.mouse.click(5, 5)
    await p.locator(MENU).waitFor({ state: 'detached' })
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'true', 'a press outside only closed it')
    await openMenu(p)
    await p.keyboard.press('Escape')
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('a numbering row takes the tint while the pointer is on either of its buttons, and none on the empty box of a row with no reset or while it is off', async () => {
    const row = (act) => p.locator(`${MENU} .adjustable-grid-labels-line:has([data-act="${act}"])`)
    const tint = (act) => row(act).evaluate((line) => window.getComputedStyle(line).backgroundColor)
    const hover = async (act, part) => {
      const { x, y, width, height } = await row(act).locator(part).boundingBox()
      await p.mouse.move(x + width / 2, y + height / 2)
    }
    const TINT = 'rgb(246, 243, 249)'
    const PLAIN = 'rgba(0, 0, 0, 0)'
    await openMenu(p)
    await p.locator(`${MENU} [data-act="pick"]`).click()
    await p.mouse.click(...await gridPoint(p, [3.5, 2.5]))
    await openMenu(p)
    await hover('pick', '[data-act="pick"]')
    assert.deepEqual([await tint('pick'), await tint('pick-range')], [TINT, PLAIN])
    await hover('pick', '[data-act="reset"]')
    assert.equal(await tint('pick'), TINT, 'the reset tints its whole row')
    await hover('pick-range', 'span.adjustable-grid-labels-reset')
    assert.deepEqual([await tint('pick'), await tint('pick-range')], [PLAIN, PLAIN], 'the empty box')
    await p.keyboard.press('Escape')
    await p.locator(BUTTON).click()
    await openMenu(p)
    for (const button of ['pick', 'reset']) {
      await hover('pick', `[data-act="${button}"]`)
      assert.equal(await tint('pick'), PLAIN, `${button} is off with the labels`)
    }
  })

  it('the click of a press outside the menu is cancelled, and a click a key makes after the release is not', async () => {
    await openMenu(p)
    await p.evaluate(() => {
      window.cancelled = []
      document.body.addEventListener('click', (event) => window.cancelled.push(event.defaultPrevented))
    })
    await p.mouse.click(5, 5)
    await p.locator(MENU).waitFor({ state: 'detached' })
    await p.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0))) // the trap ends one task after the release
    await p.evaluate(() => document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })))
    assert.deepEqual(await p.evaluate(() => window.cancelled), [false], 'the press\'s own click never reached the body; the later one did, uncancelled')
  })

  it('the 4 sides row draws all four at once, saves it, and refits the board; the choice survives a reload, and 2 sides takes the two away again', async () => {
    const fitted = await settle(() => viewBox(p), await viewBox(p))
    await openMenu(p)
    assert.equal(await sidesRow(p, 2).getAttribute('aria-checked'), 'true')
    assert.equal(await sidesRow(p, 4).getAttribute('aria-checked'), 'false')
    await sidesRow(p, 4).click()
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.equal(await sidesRow(p, 4).getAttribute('aria-checked'), 'true')
    assert.equal(await sidesRow(p, 2).getAttribute('aria-checked'), 'false')
    assert.equal(await p.locator(MENU).count(), 1, 'the menu stays open')
    assert.notDeepEqual(await settle(() => viewBox(p), await viewBox(p)), fitted, 'the board refitted with room below and right')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_sides'])
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await openMenu(p)
    assert.equal(await sidesRow(p, 4).getAttribute('aria-checked'), 'true')
    await sidesRow(p, 2).click()
    assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    assert.deepEqual(await settle(() => viewBox(p), fitted), fitted, 'the board refitted with no room below or right')
    assert.deepEqual(await savedKeys(p), [])
  })

  it('the open menu closes on a window resize and on lost focus', async () => {
    await openMenu(p)
    await p.setViewportSize({ width: 1100, height: 700 })
    await p.locator(MENU).waitFor({ state: 'detached' })
    await openMenu(p)
    await p.evaluate(() => window.dispatchEvent(new window.Event('blur')))
    await p.locator(MENU).waitFor({ state: 'detached' })
  })

  it('Settings… closes the menu and opens the dialog', async () => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="more"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await p.locator(DIALOG).waitFor({ state: 'visible' })
  })
})

// What says "selected" in SudokuPad is a button's fill and border.
const faceOf = (p, selector) => p.locator(selector).evaluate((element) => {
  const { backgroundColor, borderColor, borderWidth, boxShadow, color } = window.getComputedStyle(element)
  return { backgroundColor, borderColor, borderWidth, boxShadow, color }
})

describe('Adjustable Grid Labels\' button beside SudokuPad\'s own', { concurrency: false }, () => {
  for (const [page, also] of [['the light page', []], ['Dark Page', ['dark-page.user.js']]]) {
    it(`on ${page}, looks like an unselected button with its switch on and off, the switch clear of the picture at 1024x450`, async () => {
      const opened = await openWith(browser(), [FILE, ...also], { contextOptions: { viewport: { width: 1024, height: 450 } } })
      const { p } = opened
      try {
        await p.locator(BUTTON).waitFor({ state: 'visible' })
        for (const want of [SWITCH_ON, SWITCH_OFF]) {
          await readyForPicture(p)
          const undo = await faceOf(p, '#control-undo')
          assert.deepEqual(await settle(() => faceOf(p, BUTTON), undo), undo)
          assert.deepEqual(await switchOn(p, BUTTON), want)
          await assertSwitchPlaced(p, BUTTON, ['[data-id="band"]', '[data-id="cell"]', '[data-role="menu"]'])
          await p.locator(BUTTON).click()
        }
      } finally {
        await closeClean(opened)
      }
    })
  }
})

describe('Adjustable Grid Labels with a failing menu', () => {
  it('turns the button off with a skip line, and the labels still draw', async () => {
    const skip = /^adjustable-grid-labels: button skipped because SudokuPad changed:/
    const code = scriptSource(FILE).replace('function drawMenu(menu) {', 'function drawMenu(menu) {\n    throw new Error(\'planted\')')
    const { context, p, errors, oneSkip } = await withPlant(browser(), code, skip)
    try {
      await p.locator(BUTTON).waitFor({ state: 'visible' })
      await p.locator(`${BUTTON} [data-role="menu"]`).click()
      await oneSkip()
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    } finally {
      await context.close()
    }
  })
})

describe('Adjustable Grid Labels with a failing button', () => {
  const skip = /^adjustable-grid-labels: button skipped because SudokuPad changed:/
  const planted = (find, plant) => scriptSource(FILE).replace(find, `${find}\n    ${plant}`)

  it('a throw while installing takes the button away with a skip line, and the labels still draw', async () => {
    const { context, p, errors, oneSkip } = await withPlant(browser(), planted('function installButton() {', 'throw new Error(\'planted\')'), skip)
    try {
      await oneSkip()
      assert.equal(await p.locator(BUTTON).count(), 0)
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    } finally {
      await context.close()
    }
  })

  it('a throw while the button shows the labels\' state takes the button away, and the labels still draw', async () => {
    const shown = 'const showButtonState = () => {'
    const { context, p, errors, oneSkip } = await withPlant(browser(), planted(shown, 'if (document.querySelector(BUTTON)) throw new Error(\'planted\')'), skip)
    try {
      await oneSkip()
      assert.equal(await p.locator(BUTTON).count(), 0)
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, TWO_SIDES), TWO_SIDES)
    } finally {
      await context.close()
    }
  })
})

describe('Adjustable Grid Labels\' Dark Page watch', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

  // Each read of the page color is a forced style recalculation.
  it('an entry makes the watch read no page color; a style added beside the head still turns the icon\'s numbers dark', async () => {
    await p.evaluate(() => {
      const real = window.getComputedStyle
      ;/** @type {any} */ (window).pageColorReads = 0
      window.getComputedStyle = (element, ...rest) => {
        const stack = String(new Error().stack)
        // The selected cell's highlight reads the color itself on each act, watch or no watch.
        if (element === document.body && stack.includes('darkPageColor') && !stack.includes('paintSelection')) /** @type {any} */ (window).pageColorReads++
        return real.call(window, element, ...rest)
      }
    })
    const cell = await emptyCell(p)
    await enter(p, ...cell, '5')
    assert.equal(await settle(async () => JSON.parse(await cellState(p, cell)).value, '5'), '5', 'the entry is on the board')
    // A second of SudokuPad's own timer ticking over.
    await p.waitForTimeout(1100)
    assert.equal(await p.evaluate(() => /** @type {any} */ (window).pageColorReads), 0)

    const ink = () => p.locator(`${BUTTON} svg text`).first().evaluate((text) => window.getComputedStyle(text).fill)
    await p.evaluate(() => {
      const style = document.createElement('style')
      style.id = 'planted-dark-page'
      document.documentElement.appendChild(style)
    })
    await p.evaluate(() => { document.getElementById('planted-dark-page').textContent = 'body { --dark-page-color: #000000 }' })
    assert.equal(await settle(ink, 'rgb(42, 42, 42)'), 'rgb(42, 42, 42)')
    assert.ok(await p.evaluate(() => /** @type {any} */ (window).pageColorReads) > 0, 'the counter does see the watch read the page color once a style is added')
  })
})
