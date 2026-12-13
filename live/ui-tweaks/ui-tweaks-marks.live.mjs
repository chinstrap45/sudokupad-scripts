/* global Framework */
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { openWith, useBrowser } from '../session.mjs'

const SCRIPT_FILE = 'ui-tweaks.user.js'
const DIALOG = UI_TWEAKS_DIALOG
const HALO = `${DIALOG} select[data-option="markHalo"]`
const FILTER = '#ui-tweaks-mark-halo'
const MARK_GROUPS = ['cell-candidates', 'cell-pencilmarks']
// The width SudokuPad's Outlines on digits gives every text's stroke (--text-stroke-width); with it off the stroke has no width.
const OUTLINE_WIDTH = '2px'

const browser = useBrowser()

// A center mark, a corner mark and an entered digit, through SudokuPad's own actions as the number pad does.
const putMarks = (p) => p.evaluate(() => {
  const a = Framework.app
  for (const [row, col, type, arg] of [[0, 2, 'candidates', '4'], [1, 1, 'pencilmarks', '5'], [3, 1, 'value', '6']]) {
    a.deselect()
    a.select(a.grid.getCell(row, col))
    a.act({ type, arg })
  }
  a.deselect()
})

// The filter, stroke color and stroke width of each group, as the page computes them; a group with no element yet reads null.
const state = (p) => p.evaluate((groups) => {
  const read = (selector) => {
    const element = document.querySelector(selector)
    if (!element) return null
    const style = window.getComputedStyle(element)
    const text = element.querySelector('text')
    if (!text) return { filter: style.filter, stroke: 'no text', strokeWidth: 'no text' }
    const textStyle = window.getComputedStyle(text)
    return { filter: style.filter, stroke: textStyle.stroke, strokeWidth: textStyle.strokeWidth }
  }
  return {
    groups: Object.fromEntries(groups.map((id) => [id, read(`#svgrenderer #${id}`)])),
    given: read('#svgrenderer #cell-givens'),
    value: read('#svgrenderer #cell-values'),
    filters: document.querySelectorAll('#ui-tweaks-mark-halo').length
  }
}, MARK_GROUPS)

async function choose (p, label) {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  await p.locator(HALO).selectOption({ label })
  await closeDialogWith(p, 'Save', DIALOG)
}

describe('Halo size on the recording, with no reload between choices', { concurrency: false }, () => {
  let context, p, errors, plain
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE]))
    await p.evaluate(() => Framework.setSetting('outlinesondigits', true))
    await putMarks(p)
    plain = await state(p)
  })
  after(async () => { await context.close() })

  it('Off by default: no filter element, and SudokuPad\'s Outlines on digits stroke on every text', async () => {
    assert.equal(plain.filters, 0)
    for (const part of ['given', 'value']) assert.equal(plain[part].strokeWidth, OUTLINE_WIDTH, part)
    for (const id of MARK_GROUPS) {
      assert.equal(plain.groups[id].filter, 'none', id)
      assert.notEqual(plain.groups[id].stroke, 'none', id)
      assert.equal(plain.groups[id].strokeWidth, OUTLINE_WIDTH, id)
    }
  })

  it('the dialog has a Marks heading over a Halo size pulldown set to Off', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    assert.equal(await p.locator(HALO).inputValue(), '0')
    assert.equal(await p.locator(`${DIALOG} .ui-tweaks-heading`).textContent(), 'Marks')
    assert.deepEqual(await p.locator(`${HALO} option`).allTextContents(), ['Off', '2 px', '4 px', '6 px', '8 px', '10 px', '12 px'])
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  it('after Save at 12 px both mark groups carry the filter and no stroke, the filter exists once, givens and entered digits keep their stroke', async () => {
    await choose(p, '12 px')
    const now = await state(p)
    assert.equal(now.filters, 1)
    for (const id of MARK_GROUPS) {
      assert.match(now.groups[id].filter, /ui-tweaks-mark-halo/, id)
      assert.equal(now.groups[id].stroke, 'none', id)
    }
    for (const part of ['given', 'value']) {
      assert.equal(now[part].filter, 'none', part)
      assert.equal(now[part].stroke, plain[part].stroke, part)
      assert.equal(now[part].strokeWidth, OUTLINE_WIDTH, part)
    }
    assert.equal(await p.locator(FILTER).count(), 1)
  })

  it('another size changes the one filter without adding a second', async () => {
    await choose(p, '4 px')
    assert.equal((await state(p)).filters, 1)
    assert.match(await p.locator(`${FILTER} feGaussianBlur`).getAttribute('stdDeviation'), /^1\.33$/)
  })

  it('Off removes the filter and gives SudokuPad\'s stroke back', async () => {
    await choose(p, 'Off')
    const now = await state(p)
    assert.equal(now.filters, 0)
    for (const id of MARK_GROUPS) assert.deepEqual(now.groups[id], plain.groups[id], id)
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})

const CENTER = `${DIALOG} select[data-option="centerMarkSize"]`
const CORNER = `${DIALOG} select[data-option="cornerMarkSize"]`
// SudokuPad's own sizes in px at a 16px root: 1.2rem and 1.3rem for center marks, 1.1rem and 1.3rem for corner marks.
const BASE_PX = { candidate: { plain: 19.2, large: 20.8 }, pencilmark: { plain: 17.6, large: 20.8 } }
// SudokuPad's 9-digit center mark at a 16px root without Large digits: 70% of its parent's size.
const NINE_DIGIT_PX = 11.2

// An empty cell for each mark: a center mark of 1, 5, 6, 9 digits and a corner mark; the recording's puzzle has givens in some cells.
const putSizedMarks = (p) => p.evaluate(() => {
  const a = Framework.app
  const cells = []
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!a.grid.getCell(r, c).given) cells.push(a.grid.getCell(r, c))
  ;['1', '12345', '123456', '123456789'].forEach((digits, i) => {
    a.deselect()
    a.select(cells[i])
    for (const arg of digits) a.act({ type: 'candidates', arg })
  })
  a.deselect()
  a.select(cells[4])
  for (const arg of '12345678') a.act({ type: 'pencilmarks', arg })
  a.deselect()
  return cells.slice(0, 5).map((cell) => cell.elem.getBoundingClientRect().width)
})

// The computed font-size of each mark by its count, and for a 10-digit mark (a 9x9 holds no tenth digit) the 9-digit mark's element cloned with data-count 10.
const sizes = (p) => p.evaluate(() => {
  document.querySelectorAll('#cell-candidates text.ten').forEach((t) => t.remove())
  const nine = /** @type {SVGTextElement} */ (document.querySelector('#cell-candidates text[data-count="9"]'))
  const ten = /** @type {SVGTextElement} */ (nine.cloneNode(true))
  ten.setAttribute('data-count', '10')
  ten.classList.add('ten')
  ten.textContent = '0123456789'
  nine.parentNode.appendChild(ten)
  const box = (t) => ({ font: parseFloat(window.getComputedStyle(t).fontSize), width: t.getBoundingClientRect().width })
  const cell = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width
  const out = { cell, center: {}, corner: box(document.querySelector('#cell-pencilmarks text')) }
  for (const t of document.querySelectorAll('#cell-candidates text')) out.center[t.getAttribute('data-count')] = box(t)
  return out
})

async function chooseSizes (p, center, corner) {
  await openScriptDialog(p, 'UI Tweaks', DIALOG)
  await p.locator(CENTER).selectOption({ label: `${center}%` })
  await p.locator(CORNER).selectOption({ label: `${corner}%` })
  await closeDialogWith(p, 'Save', DIALOG)
}

describe('Center mark size and Corner mark size on the recording, with no reload between choices', { concurrency: false }, () => {
  let context, p, errors, cellWidth
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [SCRIPT_FILE]))
    await putSizedMarks(p)
    cellWidth = (await sizes(p)).cell
  })
  after(async () => { await context.close() })

  it('the dialog lists 100 to 150 percent for each, both at 100', async () => {
    await openScriptDialog(p, 'UI Tweaks', DIALOG)
    for (const select of [CENTER, CORNER]) {
      assert.equal(await p.locator(select).inputValue(), '100')
      assert.deepEqual(await p.locator(`${select} option`).allTextContents(), ['100%', '110%', '120%', '130%', '140%', '150%'])
    }
    await closeDialogWith(p, 'Cancel', DIALOG)
  })

  for (const large of [false, true]) {
    it(`${large ? 'with' : 'without'} Large digits, after Save each step scales the 1-digit center mark and the corner mark, and a 5, 6, 9 or 10 digit center mark stays inside its cell`, async () => {
      await p.evaluate((value) => Framework.setSetting('largedigits', value), large)
      const key = large ? 'large' : 'plain'
      await chooseSizes(p, 100, 100)
      const plain = await sizes(p)
      assert.ok(Math.abs(plain.center[1].font - BASE_PX.candidate[key]) < 0.05, `1-digit mark at 100%: ${plain.center[1].font}`)
      assert.ok(Math.abs(plain.corner.font - BASE_PX.pencilmark[key]) < 0.05, `corner mark at 100%: ${plain.corner.font}`)
      for (const step of [110, 120, 130, 140, 150]) {
        await chooseSizes(p, step, step)
        const now = await sizes(p)
        assert.ok(Math.abs(now.center[1].font - plain.center[1].font * step / 100) < 0.05, `1 digit at ${step}%: ${now.center[1].font}`)
        assert.ok(Math.abs(now.corner.font - plain.corner.font * step / 100) < 0.05, `corner mark at ${step}%: ${now.corner.font}`)
        for (const count of [5, 6, 9, 10]) {
          assert.ok(now.center[count].font >= plain.center[count].font - 0.05, `${count} digits at ${step}% is not smaller`)
          assert.ok(now.center[count].font <= plain.center[count].font * step / 100 + 0.05, `${count} digits at ${step}% is no larger than the step`)
          assert.ok(now.center[count].width <= cellWidth + 0.5, `${count} digits at ${step}%: ${now.center[count].width} in a cell of ${cellWidth}`)
        }
      }
    })
  }

  it('at 100 percent again the page has no sizing rule and SudokuPad\'s own sizes', async () => {
    await p.evaluate(() => Framework.setSetting('largedigits', false))
    await chooseSizes(p, 100, 100)
    const now = await sizes(p)
    assert.ok(Math.abs(now.center[1].font - BASE_PX.candidate.plain) < 0.05, `1-digit mark: ${now.center[1].font}`)
    assert.ok(Math.abs(now.center[9].font - NINE_DIGIT_PX) < 0.05, `9-digit mark: ${now.center[9].font}`)
  })

  it('no page error', () => { assert.deepEqual(errors, []) })
})
