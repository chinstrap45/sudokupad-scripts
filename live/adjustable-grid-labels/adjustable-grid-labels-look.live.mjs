/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { gridPoint } from '../board.mjs'
import { closeDialogWith, dialogButton, openScriptDialog } from '../settings.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, closeClean, DIALOG, FILE, fontSize, LABELS, MENU, open, openMenu, savedKeys, withPlant } from './adjustable-grid-labels-fixtures.mjs'

const NAME = 'Adjustable Grid Labels'
const browser = useBrowser()

const SIZE = `${MENU} [data-setting="size"]`
// The pen panel's thumb: 1.1rem across, ringed in SudokuPad's purple (lib/slider-row.js).
const THUMB_REM = 1.1
const PANEL_PURPLE = 'rgb(106, 27, 154)'
const COLOR = `${MENU} [data-setting="color"]`
const fill = (p) => p.locator(LABELS).first().evaluate((text) => window.getComputedStyle(text).fill)
const countWrites = (p) => p.evaluate(() => {
  window.__writes = []
  const original = Framework.setData
  Framework.setData = function (key, value) { window.__writes.push(key); return original.call(this, key, value) }
})
const writes = (p) => p.evaluate(() => window.__writes.filter((key) => key.startsWith('AdjustableGridLabels_')))
// The slider's value as a user's step sets it: an `input` event with no `change`, which a drag sends on each step before release.
const step = (p, selector, value) => p.locator(selector).evaluate((input, v) => {
  input.value = String(v)
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
}, value)

describe('Adjustable Grid Labels\' Look section', { concurrency: false }, () => {
  let context, p, errors

  beforeEach(async () => { ;({ context, p, errors } = await open(browser())) })
  afterEach(() => closeClean({ context, errors }))

  it('the menu has a Number color row and a Size row between Sides and Numbering, with no Default color and no Bold', async () => {
    await openMenu(p)
    assert.equal(await p.locator(SIZE).getAttribute('aria-label'), 'Size')
    assert.equal(await p.locator(`${MENU} .adjustable-grid-labels-menu-slider`).getAttribute('title'), 'Size')
    assert.equal(await p.locator(COLOR).getAttribute('aria-label'), 'Number color')
    const [color, size] = await p.locator(`${MENU} .adjustable-grid-labels-row`).evaluateAll((rows) => rows.map((row) => [...row.children].map((child) => { const box = child.getBoundingClientRect(); return { tag: child.tagName, text: child.textContent, left: box.left, right: box.right, top: box.top, bottom: box.bottom } })))
    assert.deepEqual(color.map((box) => [box.tag, box.text]), [['INPUT', ''], ['SPAN', 'Number color']], 'swatch, then its words')
    assert.deepEqual(size.map((box) => box.tag), ['SPAN', 'DIV', 'OUTPUT'], 'the word, slider, readout')
    assert.equal(size[0].text, 'Size')
    for (const line of [color, size]) {
      assert.ok(line.every((box, i) => i === 0 || line[i - 1].right <= box.left), 'left to right')
      assert.ok(line.every((box) => box.top < line[1].bottom && box.bottom > line[1].top), 'on one line')
    }
    assert.ok(color[1].bottom <= size[1].top, 'the color row is above the size row')
    assert.equal(await p.locator(`${MENU} [data-act="default-color"]`).count(), 0, 'no Default color in the menu')
    assert.ok(size[1].right - size[1].left >= 110, `the slider takes the rest of the row (${size[1].right - size[1].left})`)
    assert.equal(await p.locator(COLOR).getAttribute('title'), 'Number color. The default color is set in Settings.')
    assert.deepEqual(await p.locator(`${MENU} .adjustable-grid-labels-menu-title`).allTextContents(), ['Sides', 'Look', 'Numbering'])
    assert.equal(await p.locator(SIZE).inputValue(), '60')
    assert.equal(await p.locator(`${MENU} [data-readout="size"]`).textContent(), '60%')
    assert.equal(await p.locator(COLOR).count(), 1)
    assert.equal(await p.locator(`${MENU} [data-setting="bold"], ${MENU} [data-setting="highlight"]`).count(), 0)
  })

  it('the menu is one list: every row starts at the left, with no tile border and no link underline', async () => {
    await openMenu(p)
    const rows = await p.locator(`${MENU} button`).evaluateAll((buttons) => buttons.map((button) => {
      const { borderTopStyle, textDecorationLine } = window.getComputedStyle(button)
      const range = document.createRange()
      range.selectNodeContents(button)
      return { act: button.getAttribute('data-act'), border: borderTopStyle, underline: textDecorationLine, indent: Math.round(range.getBoundingClientRect().left - button.getBoundingClientRect().left) }
    }))
    assert.deepEqual(rows.map((row) => row.act), ['sides', 'sides', 'pick', 'pick-range', 'more'])
    for (const row of rows) {
      assert.deepEqual([row.border, row.underline], ['none', 'none'], row.act)
      // A Sides row's words come after its 12px dot and the row's 8px gap.
      assert.ok(row.indent <= (row.act === 'sides' ? 26 : 8), `${row.act} starts ${row.indent}px in`)
    }
  })

  it('a press on the words Number color presses the swatch, which opens its picker, and the menu stays open', async () => {
    await openMenu(p)
    await p.locator(COLOR).evaluate((input) => { window.__swatchClicks = 0; input.addEventListener('click', () => { window.__swatchClicks += 1 }) })
    const chooser = await p.locator(`${MENU} label.adjustable-grid-labels-row span`).boundingBox()
    await p.mouse.click(chooser.x + chooser.width / 2, chooser.y + chooser.height / 2)
    assert.equal(await settle(() => p.evaluate(() => window.__swatchClicks), 1), 1)
    assert.equal(await p.locator(MENU).count(), 1)
  })

  it('the menu\'s Size slider is the shared panel slider: the wedge track, the white thumb ringed in the panel purple, out of the tab order, in the panel\'s slider row', async () => {
    await openMenu(p)
    // Chromium's getComputedStyle ignores a slider's track and thumb pseudo-elements, so the rules that reach them are read from the style sheets.
    const look = await p.locator(SIZE).evaluate((input) => {
      const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).map((rule) => rule.cssText)
      const own = (pseudo) => rules.filter((text) => text.startsWith(`#${input.id}::${pseudo}`) || text.startsWith(`.${input.parentElement.className} input::${pseudo}`))
      return {
        track: own('-webkit-slider-runnable-track'),
        thumb: own('-webkit-slider-thumb'),
        tab: input.getAttribute('tabindex'),
        row: input.parentElement.className
      }
    })
    assert.ok(look.track.some((text) => text.includes('data:image/svg+xml')), 'the wedge, as Text Anywhere\'s Size')
    assert.ok(look.thumb.some((text) => text.includes(`width: ${THUMB_REM}rem`) && text.includes(`solid ${PANEL_PURPLE}`) && text.includes('background: rgb(255, 255, 255)')), 'the white thumb ringed in the panel purple')
    assert.equal(look.tab, '-1')
    assert.equal(look.row, 'adjustable-grid-labels-menu-slider', 'the panel\'s slider row class')
  })

  it('after a drag of the Size slider the focus is back on the page, and nothing on the board is selected by it', async () => {
    await openMenu(p)
    const box = await p.locator(SIZE).boundingBox()
    await p.mouse.move(box.x + 8 + (box.width - 16) * 0.8, box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 6 })
    await p.mouse.up()
    assert.equal(await settle(() => p.evaluate(() => document.activeElement === document.body), true), true, 'no slider keeps the focus')
    assert.deepEqual(await p.evaluate(() => Framework.app.puzzle.selectedCells.length), 0)
    assert.equal(await p.evaluate(() => String(window.getSelection())), '')
  })

  it('closing the menu after a slider step with no change puts the labels back as saved and saves nothing', async () => {
    const saved = await fontSize(p)
    await openMenu(p)
    await countWrites(p)
    await step(p, SIZE, 120)
    assert.equal(await settle(() => fontSize(p), '38.4px'), '38.4px', 'the step shows')
    await p.keyboard.press('Escape')
    assert.equal(await settle(() => fontSize(p), saved), saved, 'Escape puts the saved size back')
    assert.deepEqual(await writes(p), [], 'nothing was saved')
    assert.deepEqual(await savedKeys(p), [])
  })

  it('the labels follow the slider on every step before release, and one change saves once', async () => {
    await openMenu(p)
    await countWrites(p)
    for (const [value, px] of [[110, '35.2px'], [120, '38.4px'], [20, '6.4px'], [80, '25.6px']]) {
      await step(p, SIZE, value)
      assert.equal(await settle(() => fontSize(p), px), px, `at ${value}% before release`)
      assert.equal(await p.locator(`${MENU} [data-readout="size"]`).textContent(), `${value}%`)
    }
    assert.deepEqual(await writes(p), [], 'a step saves nothing')
    assert.deepEqual(await savedKeys(p), [])
    await p.locator(SIZE).dispatchEvent('change')
    assert.deepEqual(await settle(() => writes(p), ['AdjustableGridLabels_fontSize']), ['AdjustableGridLabels_fontSize'], 'one write for the drag')
    assert.equal(await fontSize(p), '25.6px')
  })

  it('a real drag of the thumb changes the labels before the mouse is released, and the size survives a reload and shows in the dialog', async () => {
    await openMenu(p)
    const box = await p.locator(SIZE).boundingBox()
    await countWrites(p)
    // The press goes on the thumb, at 100% of the 20 to 120 range: a press on the track only jumps the thumb.
    await p.mouse.move(box.x + 8 + (box.width - 16) * 0.8, box.y + box.height / 2)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 6 })
    assert.equal(await settle(() => fontSize(p), '38.4px'), '38.4px', 'the end of the slider is 120% while the button is still down')
    assert.deepEqual(await writes(p), [])
    await p.mouse.up()
    assert.equal(await settle(async () => (await writes(p)).length, 1), 1)
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(() => fontSize(p), '38.4px'), '38.4px')
    await openScriptDialog(p, NAME, DIALOG)
    assert.equal(await p.locator(`${DIALOG} [data-setting="size"]`).inputValue(), '120')
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('arrow keys step the slider, each key saves, and the keys do not reach the puzzle', async () => {
    const selected = () => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `${c.row},${c.col}`))
    await p.mouse.click(...await gridPoint(p, [2.5, 2.5]))
    assert.deepEqual(await settle(selected, ['2,2']), ['2,2'])
    await openMenu(p)
    await countWrites(p)
    await p.locator(SIZE).focus()
    await p.keyboard.press('ArrowRight')
    assert.equal(await settle(() => fontSize(p), '20.8px'), '20.8px')
    assert.deepEqual(await settle(() => writes(p), ['AdjustableGridLabels_fontSize']), ['AdjustableGridLabels_fontSize'], 'the key step saved')
    await p.keyboard.press('ArrowRight')
    assert.equal(await settle(() => fontSize(p), '22.4px'), '22.4px', 'the slider kept its focus through the save')
    assert.equal(await p.locator(SIZE).inputValue(), '70')
    assert.deepEqual(await settle(() => writes(p), ['AdjustableGridLabels_fontSize', 'AdjustableGridLabels_fontSize']), ['AdjustableGridLabels_fontSize', 'AdjustableGridLabels_fontSize'], 'one write per key')
    assert.deepEqual(await selected(), ['2,2'], 'the arrow keys did not move the selected cell')
  })

  // SudokuPad strokes board text white: `#svgrenderer text { stroke: var(--puzzle-outlines); stroke-width: var(--text-stroke-width); paint-order: stroke fill }`,
  // a 0 width unless its Outlines on digits setting is on (`.setting-outlinesondigits { --text-stroke-width: 2px }`). The numbers take no stroke at all.
  const stroke = (page) => page.locator(LABELS).first().evaluate((text) => {
    const style = window.getComputedStyle(text)
    return { stroke: style.stroke, width: style.strokeWidth, order: style.paintOrder }
  })

  it('a label has no stroke, with SudokuPad\'s Outlines on digits on, and with a nonzero stroke width planted as its rule sets it', async () => {
    assert.deepEqual(await stroke(p), { stroke: 'none', width: '0px', order: 'normal' })
    await p.evaluate(() => Framework.setSetting('outlinesondigits', true))
    try {
      assert.equal(await p.evaluate(() => window.getComputedStyle(document.querySelector('#svgrenderer text:not(#adjustable-grid-labels text)')).strokeWidth), '2px', 'the setting does stroke SudokuPad\'s own text')
      assert.deepEqual(await stroke(p), { stroke: 'none', width: '0px', order: 'normal' })
    } finally {
      await p.evaluate(() => Framework.setSetting('outlinesondigits', false))
    }
    await p.addStyleTag({ content: '#svgrenderer text { --text-stroke-width: 3px; stroke: rgba(255, 255, 255, 0.7); stroke-width: 3px; paint-order: stroke fill; }' })
    assert.deepEqual(await stroke(p), { stroke: 'none', width: '0px', order: 'normal' })
  })

  it('under Dark Page a label has no stroke either, with the same planted stroke', async () => {
    const dark = await openWith(browser(), [FILE, 'dark-page.user.js'])
    try {
      await dark.p.locator(LABELS).first().waitFor({ state: 'attached' })
      await dark.p.addStyleTag({ content: '#svgrenderer text { stroke: rgba(255, 255, 255, 0.7); stroke-width: 3px; paint-order: stroke fill; }' })
      assert.deepEqual(await stroke(dark.p), { stroke: 'none', width: '0px', order: 'normal' })
      assert.deepEqual(dark.errors, [])
    } finally {
      await dark.context.close()
    }
  })

  it('a color picked in the menu applies at once and survives a reload, the dialog\'s Default color puts the gray back, and the menu\'s swatch shows that', async () => {
    const gray = 'rgb(138, 138, 138)'
    assert.equal(await settle(() => fill(p), gray), gray)
    await openMenu(p)
    const unset = await p.locator(COLOR).inputValue()
    await p.locator(COLOR).fill('#1565c0')
    assert.equal(await settle(() => fill(p), 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    assert.deepEqual(await settle(() => savedKeys(p), ['AdjustableGridLabels_color']), ['AdjustableGridLabels_color'])
    await reloadWith(p, [FILE])
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.equal(await settle(() => fill(p), 'rgb(21, 101, 192)'), 'rgb(21, 101, 192)')
    await openScriptDialog(p, NAME, DIALOG)
    assert.equal(await p.locator(`${DIALOG} [data-setting="color"]`).inputValue(), '#1565c0')
    await p.locator(`${DIALOG} [data-act="default-color"]`).click()
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fill(p), gray), gray)
    assert.deepEqual(await savedKeys(p), [])
    await openMenu(p)
    assert.equal(await p.locator(COLOR).inputValue(), unset, 'the swatch is back on the gray it showed before a color was chosen')
  })

  it('a Save in the dialog shows in the menu when it next opens', async () => {
    await openScriptDialog(p, NAME, DIALOG)
    await p.locator(`${DIALOG} [data-setting="size"]`).fill('110')
    await p.locator(`${DIALOG} [data-setting="color"]`).fill('#00ff00')
    await closeDialogWith(p, 'Save', DIALOG)
    await openMenu(p)
    assert.equal(await p.locator(SIZE).inputValue(), '110')
    assert.equal(await p.locator(COLOR).inputValue(), '#00ff00')
  })

  it('the dialog previews its draft on the board; Cancel, Escape and a close put the saved look back and save nothing, and Save keeps it', async () => {
    const first = await fill(p)
    for (const leave of [(page) => closeDialogWith(page, 'Cancel', DIALOG), async (page) => {
      await page.keyboard.press('Escape')
      await page.locator(DIALOG).waitFor({ state: 'detached' })
    }, async (page) => {
      await page.evaluate(() => Framework.closeDialog())
      await page.locator(DIALOG).waitFor({ state: 'detached' })
    }]) {
      await openScriptDialog(p, NAME, DIALOG)
      await p.locator(`${DIALOG} [data-setting="size"]`).fill('120')
      await p.locator(`${DIALOG} [data-setting="color"]`).fill('#ff0000')
      await p.locator(`${DIALOG} [data-setting="bold"]`).check()
      assert.equal(await settle(() => fontSize(p), '38.4px'), '38.4px', 'the board follows the draft')
      assert.equal(await settle(() => fill(p), 'rgb(255, 0, 0)'), 'rgb(255, 0, 0)')
      assert.equal(await p.locator(LABELS).first().evaluate((text) => window.getComputedStyle(text).fontWeight), '700')
      await leave(p)
      assert.equal(await settle(() => fontSize(p), '19.2px'), '19.2px', 'back to the saved size')
      assert.equal(await settle(() => fill(p), first), first)
      assert.equal(await p.locator(LABELS).first().evaluate((text) => window.getComputedStyle(text).fontWeight), '400')
      assert.deepEqual(await savedKeys(p), [])
    }
    await openScriptDialog(p, NAME, DIALOG)
    await p.locator(`${DIALOG} [data-setting="size"]`).fill('120')
    await closeDialogWith(p, 'Save', DIALOG)
    assert.equal(await settle(() => fontSize(p), '38.4px'), '38.4px')
    assert.deepEqual(await savedKeys(p), ['AdjustableGridLabels_fontSize'])
  })

  it('with Show labels saved off, Restore defaults previews the labels and Cancel puts the board back as it was', async () => {
    await p.evaluate(() => Framework.setData('AdjustableGridLabels_show', { v: 0, data: false }))
    await reloadWith(p, [FILE])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
    const viewBox = () => p.evaluate(() => Framework.app.svgRenderer.getElem().getAttribute('viewBox'))
    const before = await settle(viewBox, await viewBox())
    await openScriptDialog(p, NAME, DIALOG)
    await dialogButton(p, 'Restore defaults').click()
    assert.equal(await settle(() => p.locator(LABELS).count(), 18), 18, 'the preview draws the labels')
    assert.notEqual(await settle(viewBox, await viewBox()), before, 'and the board fits round them')
    await closeDialogWith(p, 'Cancel', DIALOG)
    assert.equal(await settle(() => p.locator(LABELS).count(), 0), 0)
    assert.equal(await settle(viewBox, before), before, 'the board is fitted as it was')
  })

  it('the menu is wholly on the page at the harness window and in a window 600 high, scrolling inside itself when it must', async () => {
    const onPage = () => p.locator(MENU).evaluate((menu) => {
      const r = menu.getBoundingClientRect()
      return { inside: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth, scrolls: menu.scrollHeight > menu.clientHeight }
    })
    await openMenu(p)
    assert.equal((await onPage()).inside, true, '1200x900')
    await p.keyboard.press('Escape')
    await p.setViewportSize({ width: 1200, height: 600 })
    await openMenu(p)
    assert.equal((await onPage()).inside, true, '600 high')
    // A resize closes the menu, so a window too short for it is set first and the menu opened in it.
    await p.keyboard.press('Escape')
    await p.setViewportSize({ width: 1200, height: 260 })
    await openMenu(p)
    assert.deepEqual(await settle(onPage, { inside: true, scrolls: true }), { inside: true, scrolls: true }, 'a window too short for it scrolls the menu')
  })
})

describe('Adjustable Grid Labels with a failing Look section', () => {
  it('a throw on a Size step turns the button off with a skip line, and the labels still draw', async () => {
    const skip = /^adjustable-grid-labels: button skipped because SudokuPad changed:/
    const code = scriptSource(FILE).replace('function previewSettings(next) {', 'function previewSettings(next) {\n    if (next.size !== 60) throw new Error(\'planted\')')
    const { context, p, errors, oneSkip } = await withPlant(browser(), code, skip)
    try {
      await p.locator(BUTTON).waitFor({ state: 'visible' })
      await openMenu(p)
      await step(p, SIZE, 120)
      await oneSkip()
      assert.equal(await p.locator(BUTTON).count(), 0)
      assert.deepEqual(errors, [])
      assert.equal(await p.locator(LABELS).count(), 18)
      await openScriptDialog(p, NAME, DIALOG)
      await closeDialogWith(p, 'Cancel', DIALOG)
    } finally {
      await context.close()
    }
  })
})
