/* global Framework */
// Live check of Adjustable Grid Labels' bottom-row button on the recorded 9x9: the button and its lit state, the click that turns the labels on and off,
// the corner arrow's menu and how it closes, the 2 sides and 4 sides chips, More settings, and a failure in the menu that costs the button only.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { collectWarnings } from '../page.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, DIALOG, expectedLabels, GROUP_ID, LABELS, MENU, openMenu, readLabels, SETTING_KEYS as KEYS, sidesOf, SUDOKUPAD_LABELS } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const ALL_SIDES = expectedLabels({ rows: 9, cols: 9, r1c1: [0, 0] })
const browser = useBrowser()

const sidesSettle = (p, want) => settle(async () => sidesOf(await readLabels(p)), want)
// The viewBox SudokuPad fits to with the labels on the top and the left only.
const TWO_SIDES_VIEW_BOX = [-64, -64, 656, 656]
const chip = (p, count) => p.locator(`${MENU} [data-sides="${count}"]`)
const viewBox = (p) => p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox').split(' ').map(Number))
const savedKeys = (p) => p.evaluate((keys) => keys.filter((key) => Framework.getData(key) !== null), KEYS)

describe('Adjustable Grid Labels\' button', { concurrency: false }, () => {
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

  it('is in SudokuPad\'s bottom row and lit while the labels show', async () => {
    assert.equal(await p.locator(`.controls-aux ${BUTTON}`).count(), 1)
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'true')
    assert.match(await p.locator(BUTTON).getAttribute('class'), /adjustable-grid-labels-on/)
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
    assert.doesNotMatch(await p.locator(BUTTON).getAttribute('class'), /adjustable-grid-labels-on/)
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_show'])
    await reloadWith(p, [FILE])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    assert.equal(await p.locator(BUTTON).getAttribute('aria-pressed'), 'false', 'off after a reload')
    assert.equal(await p.locator(`#${GROUP_ID}`).count(), 0)
    await p.locator(BUTTON).click()
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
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

  it('the 2 sides chip draws the top and left only at once, saves it, and refits the board; the choice survives a reload, and 4 sides brings the rest back', async () => {
    await openMenu(p)
    assert.equal(await chip(p, 4).getAttribute('aria-pressed'), 'true')
    assert.equal(await chip(p, 2).getAttribute('aria-pressed'), 'false')
    await chip(p, 2).click()
    const twoSides = { ...ALL_SIDES, bottom: [], right: [] }
    assert.deepEqual(await sidesSettle(p, twoSides), twoSides)
    assert.equal(await chip(p, 2).getAttribute('aria-pressed'), 'true')
    assert.equal(await chip(p, 4).getAttribute('aria-pressed'), 'false')
    assert.equal(await p.locator(MENU).count(), 1, 'the menu stays open')
    const [x, y, width, height] = await settle(() => viewBox(p), TWO_SIDES_VIEW_BOX)
    assert.deepEqual([x, y, width, height], TWO_SIDES_VIEW_BOX, 'the board refitted with no room below or right')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_sides'])
    await reloadWith(p, [FILE])
    assert.deepEqual(await sidesSettle(p, twoSides), twoSides)
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    await openMenu(p)
    assert.equal(await chip(p, 2).getAttribute('aria-pressed'), 'true')
    await chip(p, 4).click()
    assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    assert.deepEqual(await savedKeys(p), [])
  })

  it('the menu offers the two choices and no single side', async () => {
    await openMenu(p)
    assert.equal(await p.locator(`${MENU} [data-act="sides"]`).count(), 2)
    assert.equal(await p.locator(`${MENU} [data-side]`).count(), 0)
  })

  it('More settings closes the menu and opens the dialog', async () => {
    await openMenu(p)
    await p.locator(`${MENU} [data-act="more"]`).click()
    await p.locator(MENU).waitFor({ state: 'detached' })
    await p.locator(DIALOG).waitFor({ state: 'visible' })
  })
})

describe('Adjustable Grid Labels with a failing menu', () => {
  it('turns the button off with a skip line, and the labels still draw', async () => {
    const skip = /^adjustable-grid-labels: button skipped because SudokuPad changed:/
    const code = scriptSource(FILE).replace('function drawMenu (menu) {', 'function drawMenu (menu) {\n    throw new Error(\'planted\')')
    const warned = []
    const { context, p, errors } = await openWith(browser(), [{ code }], { expectedSkips: [skip], seed: (page) => collectWarnings(page, warned, /^adjustable-grid-labels: /) })
    try {
      await p.locator(BUTTON).waitFor({ state: 'visible' })
      await p.locator(`${BUTTON} [data-role="menu"]`).click()
      assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    } finally {
      await context.close()
    }
  })
})

describe('Adjustable Grid Labels with a failing button', () => {
  const skip = /^adjustable-grid-labels: button skipped because SudokuPad changed:/
  const withPlant = async (find, plant) => {
    const code = scriptSource(FILE).replace(find, `${find}\n    ${plant}`)
    const warned = []
    const opened = await openWith(browser(), [{ code }], { expectedSkips: [skip], seed: (page) => collectWarnings(page, warned, /^adjustable-grid-labels: /) })
    return { ...opened, warned }
  }

  it('a throw while installing takes the button away with a skip line, and the labels still draw', async () => {
    const { context, p, errors, warned } = await withPlant('function installButton () {', 'throw new Error(\'planted\')')
    try {
      assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
      assert.equal(await p.locator(BUTTON).count(), 0)
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    } finally {
      await context.close()
    }
  })

  it('a throw while the button shows the labels\' state takes the button away, and the labels still draw', async () => {
    const { context, p, errors, warned } = await withPlant('const showButtonState = () => {', 'throw new Error(\'planted\')')
    try {
      assert.equal(await settle(() => warned.filter((line) => skip.test(line)).length, 1), 1, warned.join('\n'))
      assert.deepEqual(errors, [])
      assert.deepEqual(await sidesSettle(p, ALL_SIDES), ALL_SIDES)
    } finally {
      await context.close()
    }
  })
})
