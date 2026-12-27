// A touch screen stays untested.
/* global Framework */
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { dialogButton, paste, savedValue, STATUS } from '../settings.mjs'
import { useBrowser } from '../session.mjs'
import { closeExtrasEditorWith, EXTRAS_EDITOR, openExtrasEditor } from '../scripts.mjs'

const SLIDERS = ['thickness', 'opacity', 'dash', 'arrowSpacing', 'outlineWidth']
const HALF_PIXEL = 0.5

const browser = useBrowser()

describe('the settings dialog layout', { concurrency: false }, () => {
  let context, p, errors, editor

  const left = (locator) => locator.evaluate((el) => Math.round(el.getBoundingClientRect().x))

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser(), { contextOptions: { viewport: { width: 1200, height: 1000 } }, penTool: false }))
    ;({ editor } = extras.tools(p))
  })
  after(async () => { await context.close() })

  // SudokuPad slides the dialog in, so a position is read once the dialog has held still for STILL_FRAMES frames in a row.
  const STILL_FRAMES = 20
  const openSettledEditor = async (page) => {
    await openExtrasEditor(page)
    await page.waitForFunction((still) => new Promise((resolve) => {
      const at = () => JSON.stringify(document.querySelector('.dialog').getBoundingClientRect())
      let last = at()
      let held = 0
      const frame = () => {
        const now = at()
        held = now === last ? held + 1 : 0
        last = now
        if (held >= still) resolve(true)
        else window.requestAnimationFrame(frame)
      }
      window.requestAnimationFrame(frame)
    }), STILL_FRAMES)
  }
  const DIALOG_SHEET = 'pen-tool-extras-editor-style'
  const idsOfSheetsStylingEditor = () => p.evaluate((selector) => [...document.querySelectorAll('style')]
    .filter((el) => el.textContent.includes(`${selector} .pen-tool-extras-layout`)).map((el) => el.id), EXTRAS_EDITOR)

  // Runs first: nothing has opened the dialog yet.
  it('the dialog CSS is in no style element until the dialog opens, and a Save of a new thickness, opacity and color leaves it unwritten', async () => {
    assert.deepEqual(await idsOfSheetsStylingEditor(), [], 'before the first open')
    await openSettledEditor(p)
    assert.deepEqual(await idsOfSheetsStylingEditor(), [DIALOG_SHEET])
    const sheetText = await p.evaluateHandle((id) => document.getElementById(id).firstChild, DIALOG_SHEET)
    for (const name of ['thickness', 'opacity']) {
      await editor().locator(`input[data-setting="${name}"]`).evaluate((el) => {
        el.value = String(Number(el.value) === Number(el.min) ? el.max : el.min)
        el.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    await editor().locator('input[data-role="swatch"]').first().evaluate((el) => {
      el.value = '#123456'
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await closeExtrasEditorWith(p, 'Save')
    assert.deepEqual(await idsOfSheetsStylingEditor(), [DIALOG_SHEET], 'the page style holds none of it after Save')
    // Writing a sheet's textContent replaces its text node.
    assert.equal(await p.evaluate(([id, text]) => document.getElementById(id).firstChild === text, [DIALOG_SHEET, sheetText]), true, 'the dialog sheet was not rewritten')
  })

  // A failed check leaves its dialog open, which would fail every check after it for a reason that is not theirs.
  afterEach(async () => { if (await editor().count()) await closeExtrasEditorWith(p, 'Cancel') })
  const rect = (selector) => p.locator(selector).first().evaluate((el) => { const { left, right, top, bottom, width, height } = el.getBoundingClientRect(); return { left, right, top, bottom, width, height } })
  const near = (actual, expected, message) => assert.equal(Math.abs(actual - expected) <= HALF_PIXEL, true, `${message}: ${actual} vs ${expected}`)
  const cells = () => p.locator(`${EXTRAS_EDITOR} .pen-tool-extras-cell`).evaluateAll((els) => els.map((el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom, text: el.querySelector('.pen-tool-extras-section-title').textContent } }))

  it('the sections are a two by two grid: Pen colors | Line settings above Line styles, then Marks to cycle | Other', async () => {
    await openSettledEditor(p)
    const [colors, lines, marks, other] = await cells()
    assert.deepEqual([colors.text, lines.text, marks.text, other.text], ['Pen colors', 'Line settings', 'Marks to cycle', 'Other'])
    // Half a pixel of slack: Firefox's edges of two cells that meet differ in the last places.
    assert.equal(colors.right <= lines.left + 0.5 && marks.right <= other.left + 0.5, true, 'two columns')
    assert.equal(colors.top, lines.top)
    assert.equal(marks.top, other.top)
    assert.equal(lines.bottom <= marks.top, true, 'two rows')
    const styles = await editor().locator('.pen-tool-extras-section-title', { hasText: 'Line styles' }).evaluate((el) => el.getBoundingClientRect().top)
    assert.equal(lines.top < styles && styles < lines.bottom, true, 'Line styles is under Line settings, in the same cell')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the vertical line runs from the title line to the footer line, and the Line settings / Line styles divider starts at it', async () => {
    await openSettledEditor(p)
    const layout = await rect(`${EXTRAS_EDITOR} .pen-tool-extras-layout`)
    const [, lines, , other] = await cells()
    const footer = await rect('.dialog-options')
    near(lines.top, layout.top, 'the vertical line starts at the title line')
    near(other.bottom, footer.top, 'the vertical line ends at the footer line')
    const divider = await rect(`${EXTRAS_EDITOR} .pen-tool-extras-divider`)
    near(divider.left, lines.left, 'the inner divider starts at the vertical line')
    const borders = await editor().locator('.pen-tool-extras-cell').evaluateAll((els) => els.map((el) => { const style = window.getComputedStyle(el); return { top: style.borderTopWidth, left: style.borderLeftWidth, colour: style.borderTopColor } }))
    assert.deepEqual(borders.map((b) => b.top), ['1px', '1px', '1px', '1px'], 'a top line on every cell')
    assert.deepEqual(borders.map((b) => b.left), ['0px', '1px', '0px', '1px'], 'the vertical line is the right-hand cells\' left line')
    assert.equal(borders.every((b) => b.colour === 'rgb(221, 221, 221)'), true, 'the mockup\'s #ddd')
    const footerLine = await p.locator('.dialog-options').evaluate((el) => window.getComputedStyle(el).borderTopWidth)
    assert.equal(footerLine, '1px', 'the footer has its top line')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the pen colors are the shared color block: nine square inputs of at least 34px, 4px apart, with no numbers, in a grid as wide as the pulldown above it, which is as wide as the column', async () => {
    await openSettledEditor(p)
    const boxes = await editor().locator('input[data-role="swatch"]').evaluateAll((els) => els.map((el) => { const { left, right, top, width, height } = el.getBoundingClientRect(); return { left, right, top, width, height } }))
    assert.equal(boxes.length, 9)
    for (const box of boxes) { assert.equal(box.width >= 34 - HALF_PIXEL, true, `width ${box.width} is at least 34`); near(box.height, box.width, 'square') }
    near(boxes[1].left - boxes[0].right, 4, 'across gap')
    near(boxes[3].top - (boxes[0].top + boxes[0].height), 4, 'down gap')
    const pulldown = await rect(`${EXTRAS_EDITOR} select[data-role="color-choice"]`)
    near(pulldown.left, boxes[0].left, 'the pulldown and the grid share their left edge')
    near(pulldown.right, boxes[2].right, 'the pulldown and the grid share their right edge')
    const grid = await rect(`${EXTRAS_EDITOR} .pen-tool-extras-swatches`)
    near(grid.width, pulldown.width, 'the grid is as wide as the pulldown')
    assert.equal(await editor().locator('.pen-tool-extras-swatches b').count(), 0)
    const lastMarksColumn = await rect(`${EXTRAS_EDITOR} .pen-tool-extras-marks-table > :nth-child(5)`)
    near(pulldown.right, lastMarksColumn.right, 'the pulldown fills the column the marks table sets, and does not widen it')
    // A select is as wide as its longest option, so the longest label a preset could have must not move the column.
    await editor().locator('select[data-role="color-choice"] option').first().evaluate((option) => { option.textContent = 'A preset name much longer than the column is wide' })
    const widened = await rect(`${EXTRAS_EDITOR} select[data-role="color-choice"]`)
    near(widened.right, lastMarksColumn.right, 'a long option leaves the pulldown at the column\'s width')
    near((await rect(`${EXTRAS_EDITOR} .pen-tool-extras-marks-table > :nth-child(5)`)).right, lastMarksColumn.right, 'and the column where it was')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('all five sliders start at one x and are 96px long; Slider in panel sub-lines sit under Thickness and Opacity in grey #444', async () => {
    await openSettledEditor(p)
    const sliders = await Promise.all(SLIDERS.map((key) => rect(`${EXTRAS_EDITOR} input[data-setting="${key}"]`)))
    sliders.forEach((slider, i) => near(slider.left, sliders[0].left, `${SLIDERS[i]} left`))
    sliders.forEach((slider, i) => near(slider.width, 96, `${SLIDERS[i]} width`))
    for (const [key, next] of [['thickness', 'opacity'], ['opacity', 'dash']]) {
      const sub = editor().locator(`.pen-tool-extras-under:has(input[data-box="show.${key}"])`)
      assert.equal((await sub.textContent()).trim(), 'Slider in panel')
      assert.equal(await sub.evaluate((el) => window.getComputedStyle(el).color), 'rgb(68, 68, 68)')
      const subTop = (await sub.boundingBox()).y
      const rowTop = (await editor().locator(`[data-row="${key}"]`).boundingBox()).y
      const nextTop = (await editor().locator(`[data-row="${next}"]`).boundingBox()).y
      assert.equal(rowTop < subTop && subTop < nextTop, true, `${key}'s sub-line is between its row and the next`)
    }
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the longest opacity, 100%, fits its column', async () => {
    await openSettledEditor(p)
    await editor().locator('input[data-setting="opacity"]').fill('100')
    const readout = await editor().locator('output[data-readout="opacity"]').evaluate((el) => ({ text: el.textContent, over: Math.max(0, el.scrollWidth - el.clientWidth) }))
    assert.deepEqual(readout, { text: '100%', over: 0 })
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('each line style\'s box is before its label, and Other reads White outlines and Right click erase', async () => {
    await openSettledEditor(p)
    for (const [path, text] of [['lineStyles.dashed', 'Dashed lines'], ['lineStyles.arrows', 'Directional arrow lines'], ['outline', 'White outlines'], ['eraseClicks', 'Right click erase']]) {
      const box = editor().locator(`input[data-box="${path}"]`)
      const label = editor().locator(`label:has(input[data-box="${path}"])`)
      assert.equal((await label.textContent()).trim(), text)
      const textLeft = await label.evaluate((el) => { const range = document.createRange(); range.selectNode(el.lastChild); return range.getBoundingClientRect().left })
      assert.equal((await box.boundingBox()).x < textLeft, true, `${text}: box first`)
    }
    assert.equal(await editor().getByText('Enable', { exact: true }).count(), 0)
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the marks table has the headings X, circle, the up-and-down arrow heads and the dot, each centred over its column of boxes 28px apart', async () => {
    await openSettledEditor(p)
    const heads = await editor().locator('.pen-tool-extras-mark-head svg').evaluateAll((els) => els.map((el) => { const { left, right } = el.getBoundingClientRect(); return { centre: (left + right) / 2, stroke: window.getComputedStyle(el).strokeWidth, colour: window.getComputedStyle(el).color } }))
    assert.equal(heads.length, 4)
    const centres = async (keys) => Promise.all(keys.map((key) => editor().locator(`input[data-box="marks.${key}"]`).evaluate((el) => { const { left, right } = el.getBoundingClientRect(); return (left + right) / 2 })))
    const edge = await centres(['x', 'circle', 'directions'])
    const corner = await centres(['cornerX', 'cornerCircle'])
    const cell = await centres(['cellCross', 'cellCircle', 'cellDot'])
    edge.forEach((centre, i) => near(heads[i].centre, centre, `heading ${i} over its Edge box`))
    near(heads[3].centre, cell[2], 'the dot heading over the Cell Dot box')
    near(corner[0], edge[0], 'Corner X under X')
    near(corner[1], edge[1], 'Corner circle under circle')
    near(cell[0], edge[0], 'Cell cross under X')
    near(cell[1], edge[1], 'Cell circle under circle')
    near(edge[1] - edge[0], 28, 'boxes 28px apart')
    near(edge[2] - edge[1], 28, 'boxes 28px apart')
    near(cell[2] - edge[2], 28, 'the dot column 28px past the directions column')
    heads.forEach((head) => { assert.equal(head.stroke, '2.6px'); assert.equal(head.colour, 'rgb(68, 68, 68)') })
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the title row holds the Copy and Paste buttons (picture and word) at its right end, level with the title, and the status message has a full-width line under it', async () => {
    await openSettledEditor(p)
    const copy = p.getByRole('button', { name: 'Copy settings' })
    const paste = p.getByRole('button', { name: 'Paste settings' })
    assert.equal(await copy.getAttribute('title'), 'Copy settings')
    assert.equal(await paste.getAttribute('title'), 'Paste settings')
    assert.equal((await copy.textContent()).trim(), 'Copy')
    const title = await rect('.dialog .pen-tool-extras-title-row b')
    const buttons = [await copy.boundingBox(), await paste.boundingBox()]
    for (const button of buttons) near(button.y + button.height / 2, title.top + title.height / 2, 'level with the title')
    assert.equal(buttons[0].x < buttons[1].x, true)
    const row = () => rect('.dialog .pen-tool-extras-title-row')
    near(buttons[1].x + buttons[1].width, (await row()).right, 'Paste ends where the title row does')
    const [before, empty, dialog] = [await row(), await rect(STATUS), await rect('.dialog')]
    assert.equal(empty.height, 0, 'an empty status takes no height')
    await p.evaluate(([sel, text]) => { document.querySelector(sel).textContent = text }, [STATUS, 'Settings copied.'])
    const [after, status] = [await row(), await rect(STATUS)]
    assert.equal(after.height, before.height, 'the title row is as tall as before')
    near(status.left, after.left, 'the status starts where the title row does')
    near(status.right, after.right, 'and ends where it does')
    assert.equal(status.top >= after.bottom, true, 'under the title row')
    assert.equal((await rect('.dialog')).height > dialog.height, true, 'the dialog grows by the line')
    assert.equal(await p.locator(STATUS).evaluate((el) => window.getComputedStyle(el).textAlign), 'left')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('ticking or unticking Dashed lines, Directional arrow lines or White outlines leaves the dialog\'s rect unchanged', async () => {
    await openSettledEditor(p)
    for (const box of ['lineStyles.dashed', 'lineStyles.arrows', 'outline']) {
      const input = editor().locator(`input[data-box="${box}"]`)
      const before = await rect('.dialog')
      await input.uncheck()
      assert.deepEqual(await rect('.dialog'), before, `${box} unticked`)
      await input.check()
      assert.deepEqual(await rect('.dialog'), before, `${box} ticked`)
    }
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('the dialog is sized to its content and centred in the window, not over the board', async () => {
    await openSettledEditor(p)
    const dialog = await rect('.dialog')
    const layout = await rect(`${EXTRAS_EDITOR} .pen-tool-extras-layout`)
    assert.equal(dialog.width < layout.width + 100, true, `dialog ${dialog.width}px wide for ${layout.width}px of content`)
    assert.equal(Math.abs((dialog.left + dialog.right) / 2 - p.viewportSize().width / 2) <= 4, true, `centred at ${(dialog.left + dialog.right) / 2}`)
    assert.equal(dialog.left >= 0, true)
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('a long missing-color note in the first column wraps within it and leaves the column and the dialog as they were', async () => {
    await openSettledEditor(p)
    const before = { column: (await cells())[0].right, dialog: (await rect('.dialog')).width }
    await editor().locator('.pen-tool-extras-cell').first().evaluate((cell) => cell.insertAdjacentHTML('beforeend', '<div class="pen-tool-extras-note">Cell color page 2 has no usable color at the matching button, so pen colors 4, 5 and 6 keep SudokuPad\'s own and so does a very long run of further words.</div>'))
    near((await cells())[0].right, before.column, 'the first column is as wide as before')
    near((await rect('.dialog')).width, before.dialog, 'the dialog is as wide as before')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('at a narrow window a long status message wraps under the title row and the dialog stays on the screen', async () => {
    await p.setViewportSize({ width: 500, height: 1000 })
    try {
      await openSettledEditor(p)
      const before = (await rect('.dialog')).width
      await p.evaluate(([sel, text]) => { document.querySelector(sel).textContent = text }, [STATUS, 'Pasted 3 settings; skipped 2 that did not check out. '.repeat(3)])
      const row = await rect('.dialog .pen-tool-extras-title-row')
      const status = await rect(STATUS)
      assert.equal(status.top >= row.bottom, true, 'under the title row')
      assert.equal(status.right <= row.right + HALF_PIXEL, true, 'within the row\'s width')
      near((await rect('.dialog')).width, before, 'the dialog is as wide as before')
      assert.equal((await rect('.dialog')).right <= 500 + 1, true, 'the dialog stays on the screen')
      await closeExtrasEditorWith(p, 'Cancel')
    } finally {
      await p.setViewportSize({ width: 1200, height: 1000 })
    }
  })

  it('the version is at the right end of the footer row, after the help link to the script\'s own page', async () => {
    await openSettledEditor(p)
    const [help, version, row] = await Promise.all(['.dialog a', '.dialog small.pen-tool-extras-version', '.dialog .pen-tool-extras-bottom-row'].map((sel) => rect(sel)))
    assert.equal(await p.locator('.dialog a').textContent(), 'Help: the Pen Tool Extras page')
    assert.equal(await p.locator('.dialog a').getAttribute('href'), 'https://chinstrap45.github.io/sudokupad-scripts/pen-tool-extras.html')
    assert.equal(help.right <= version.left, true, 'help link first')
    assert.equal(row.right - version.right <= 1, true, `version ends the row: ${JSON.stringify([version, row])}`)
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('Dash length, Arrow spacing and Outline width are hidden while their own box is unticked (Dash length and Arrow spacing indented under their style names)', async () => {
    await openSettledEditor(p)
    const label = (key) => editor().locator(`[data-row="${key}"] label`)
    assert.equal(await left(editor().locator('input[data-box="lineStyles.dashed"]')) < await left(label('dash')), true)
    for (const [style, row] of [['lineStyles.dashed', 'dash'], ['lineStyles.arrows', 'arrowSpacing'], ['outline', 'outlineWidth']]) {
      await editor().locator(`input[data-box="${style}"]`).uncheck()
      assert.equal(await editor().locator(`[data-row="${row}"]`).isVisible(), false, `${row} hidden`)
      await editor().locator(`input[data-box="${style}"]`).check()
      assert.equal(await editor().locator(`[data-row="${row}"]`).isVisible(), true, `${row} back`)
    }
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('at 1280x720 the dialog is styled from SudokuPad\'s own elements: no class is stamped on them, the button row is flex and a ticked box shows its slider row', async () => {
    await p.setViewportSize({ width: 1280, height: 720 })
    try {
      await openSettledEditor(p)
      assert.deepEqual(await p.evaluate(() => [[...document.querySelector('.dialog').classList], [...document.querySelector('.dialog-options').classList]]), [['dialog'], ['dialog-options']])
      assert.equal(await p.locator('.dialog-options').evaluate((el) => window.getComputedStyle(el).display), 'flex')
      assert.equal(await p.locator('.dialog').evaluate((el) => el.getBoundingClientRect().width < window.innerWidth), true)
      assert.equal(await editor().locator('[data-row="dash"]').isVisible(), await editor().locator('input[data-box="lineStyles.dashed"]').isChecked())
      await closeExtrasEditorWith(p, 'Cancel')
    } finally {
      await p.setViewportSize({ width: 1200, height: 1000 })
    }
  })

  it('the buttons are one row at the bottom: Save, then Cancel, then Restore defaults, all at the right', async () => {
    await openSettledEditor(p)
    const [save, cancel, restore] = await p.evaluate(() => ['save', 'cancel', 'restore'].map((role) => { const { x, y, width, height } = document.querySelector(`.dialog-options button[data-role="${role}"]`).getBoundingClientRect(); return { x, y, width, height } }))
    assert.equal(save.x < cancel.x && cancel.x < restore.x, true)
    assert.equal(Math.abs(restore.y + restore.height / 2 - (save.y + save.height / 2)) <= 3, true, 'one row')
    near(restore.x + restore.width, (await rect('.dialog-options')).right, 'the last button ends at the right end of the row')
    await closeExtrasEditorWith(p, 'Cancel')
  })

  it('on a screen too narrow for two columns the cells stack in one column, in order, with no vertical line', async () => {
    await p.setViewportSize({ width: 500, height: 1000 })
    try {
      await openSettledEditor(p)
      const stacked = await cells()
      assert.deepEqual(stacked.map((cell) => cell.text), ['Pen colors', 'Line settings', 'Marks to cycle', 'Other'])
      stacked.slice(1).forEach((cell, i) => assert.equal(cell.top >= stacked[i].bottom - HALF_PIXEL, true, `${cell.text} is under ${stacked[i].text}`))
      assert.equal(await editor().locator('.pen-tool-extras-cell').nth(1).evaluate((el) => window.getComputedStyle(el).borderLeftWidth), '0px')
      await closeExtrasEditorWith(p, 'Cancel')
    } finally {
      await p.setViewportSize({ width: 1200, height: 1000 })
    }
  })

  it('at a narrow window the dialog does not run off the screen sideways', async () => {
    await p.setViewportSize({ width: 500, height: 1000 })
    try {
      await openSettledEditor(p)
      const fits = await p.evaluate((selector) => {
        const dialog = document.querySelector('.dialog').getBoundingClientRect()
        const editor = document.querySelector(selector)
        const overflowing = [...editor.querySelectorAll('input, button, select, output')].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        return { dialogRight: Math.round(dialog.right), width: window.innerWidth, overflowing: overflowing.map((el) => el.outerHTML.slice(0, 60)) }
      }, EXTRAS_EDITOR)
      assert.equal(fits.dialogRight <= fits.width + 1, true, JSON.stringify(fits))
      assert.deepEqual(fits.overflowing, [])
      await closeExtrasEditorWith(p, 'Cancel')
    } finally {
      await p.setViewportSize({ width: 1200, height: 1000 })
    }
  })

  it('no uncaught page errors', () => {
    assert.deepEqual(errors, [])
  })
})

describe('Paste settings holds some of the settings', { concurrency: false }, () => {
  let context, p, errors, editor
  const slider = (name) => editor().locator(`input[data-setting="${name}"]`)
  const swatch = (key) => editor().locator(`input[data-role="swatch"][data-key="${key}"]`)

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser(), { contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] }, penTool: false }))
    ;({ editor } = extras.tools(p))
  })
  after(async () => { await context.close() })

  it('the others keep what is saved and what is unsaved in the dialog, and pasted colors are saved and shown', async () => {
    await openExtrasEditor(p)
    await slider('thickness').fill('9')
    await closeExtrasEditorWith(p, 'Save')
    await openExtrasEditor(p)
    await slider('opacity').fill('40')
    await swatch(4).fill('#123456')
    assert.equal(await paste(p, JSON.stringify({ PenColor_dash: 6 })), 'Pasted 1 setting.')
    assert.deepEqual([await savedValue(p, 'PenColor_dash'), await savedValue(p, 'PenColor_thickness')], [6, 9], 'the saved thickness stays')
    assert.deepEqual([await slider('dash').inputValue(), await slider('opacity').inputValue(), await swatch(4).inputValue()], ['6', '40', '#123456'], 'the unsaved edits stay')
    // As another tab saves it: this one still holds the 9 that is pasted.
    await p.evaluate(() => Framework.setData('PenColor_thickness', 12))
    assert.equal(await paste(p, JSON.stringify({ PenColor_thickness: 9 })), 'Pasted 1 setting.')
    assert.equal(await savedValue(p, 'PenColor_thickness'), 9, 'a pasted value replaces what another tab saved (#2159)')
    await p.evaluate(() => Framework.setData('PenColor_thickness', 12))
    await paste(p, JSON.stringify({ PenColor_dash: 7 }))
    assert.equal(await savedValue(p, 'PenColor_thickness'), 12, 'a paste without the setting leaves what another tab saved')
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await savedValue(p, 'PenColor_thickness'), 12, 'and so does a Save with other edits')
    assert.deepEqual([await savedValue(p, 'PenColor_opacity'), (await savedValue(p, 'PenColor_colors'))[4]], [40, '#123456'], 'Save then keeps the edits')
    await openExtrasEditor(p)
    const colors = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((key) => [key, `#0${key}0${key}0${key}`]))
    assert.equal(await paste(p, JSON.stringify({ PenColor_colors: colors })), 'Pasted 1 setting.')
    assert.deepEqual(await savedValue(p, 'PenColor_colors'), colors)
    assert.equal(await swatch(4).inputValue(), '#040404')
    await closeExtrasEditorWith(p, 'Cancel')
    assert.deepEqual(errors, [])
  })

  it('Restore defaults, a paste of colors and Save restore the settings too, one another tab saved included', async () => {
    const restore = () => dialogButton(p, 'Restore defaults').click()
    await openExtrasEditor(p)
    await restore()
    await closeExtrasEditorWith(p, 'Save')
    await p.evaluate(() => Framework.setData('PenColor_thickness', 12))
    await openExtrasEditor(p)
    await restore()
    await paste(p, JSON.stringify({ PenColor_colors: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((key) => [key, `#0${key}0${key}0${key}`])) }))
    await closeExtrasEditorWith(p, 'Save')
    assert.equal(await savedValue(p, 'PenColor_thickness'), null)
  })
})

describe('a feature that goes off while the dialog is open', { concurrency: false }, () => {
  let context, p
  before(async () => {
    ;({ context, p } = await extras.open(browser(), { penTool: false, expectedSkips: [/^pen-tool-extras: colors skipped because SudokuPad changed: /] }))
  })
  after(async () => { await context.close() })

  it('is named in the dialog\'s note at once', async () => {
    await openExtrasEditor(p)
    const note = p.locator('.dialog .pen-tool-extras-off-note')
    assert.equal(await note.textContent(), '')
    await p.evaluate(() => { Framework.app.tools.colour.palette.pages[1] = undefined })
    await p.locator(`${EXTRAS_EDITOR} select[data-role="color-choice"]`).selectOption('page-2')
    assert.equal(await note.textContent(), 'Off because SudokuPad changed: colors')
    await closeExtrasEditorWith(p, 'Cancel')
  })
})
