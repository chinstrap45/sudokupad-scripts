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

// The filter and stroke of each group, as the page computes them; a group with no element yet reads null.
const state = (p) => p.evaluate((groups) => {
  const read = (selector) => {
    const element = document.querySelector(selector)
    if (!element) return null
    const style = window.getComputedStyle(element)
    const text = element.querySelector('text')
    return { filter: style.filter, stroke: text ? window.getComputedStyle(text).stroke : 'no text' }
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

  it('Off by default: no filter element, and SudokuPad\'s stroke on the marks', async () => {
    assert.equal(plain.filters, 0)
    for (const part of ['given', 'value']) assert.notEqual(plain[part].stroke, 'no text', part)
    for (const id of MARK_GROUPS) {
      assert.equal(plain.groups[id].filter, 'none', id)
      assert.notEqual(plain.groups[id].stroke, 'no text', id)
      assert.notEqual(plain.groups[id].stroke, 'none', id)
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
