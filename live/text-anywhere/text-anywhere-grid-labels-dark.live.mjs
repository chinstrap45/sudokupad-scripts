import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { finishNote, gridPoint } from '../board.mjs'
import { DARK_PAGE_STYLE, GRID_LABELS_BUTTON, GRID_LABELS_DIALOG } from '../scripts.mjs'
import { FRAME_ID } from '../adjustable-grid-labels/adjustable-grid-labels-fixtures.mjs'
import { settle } from '../settle.mjs'

const { SCRIPT_FILE, TEXTS, TOOL_BUTTON, pickTextAnywhere } = textAnywhere
const LABELS_FILE = 'adjustable-grid-labels.user.js'
const FRAME = `#${FRAME_ID}`
const LIGHT_INK = 'rgb(221, 221, 221)'
const ON_CELLS = [4.5, 4.5]

const browser = useBrowser()

// Both install orders: the notes are drawn from what is on the page, not from which script ran first.
for (const files of [['dark-page.user.js', LABELS_FILE, SCRIPT_FILE], [SCRIPT_FILE, LABELS_FILE, 'dark-page.user.js']]) {
  describe(`Text Anywhere over Adjustable Grid Labels' bands with Dark Page on (${files.map((f) => f.split('.')[0]).join(', ')})`, { concurrency: false }, () => {
    let context, p, errors
    const colorOf = (text) => p.locator(TEXTS).filter({ hasText: text }).evaluate((note) => window.getComputedStyle(note).color)
    // A short note, so its middle is in the band too. The middle of the box's strip past the lit rect on one side: the labels' band.
    const overBand = (side) => p.evaluate(([which, frameId]) => {
      const box = Framework.app.svgRenderer.getElem().getBoundingClientRect()
      const lit = document.getElementById(frameId).getBoundingClientRect()
      const groups = [...document.querySelectorAll('#adjustable-grid-labels rect')].map((r) => r.getBoundingClientRect())
      const bands = groups.filter((r) => (which === 'left' ? r.right <= lit.left + 1 : r.left >= lit.right - 1) && r.height > r.width)
      const band = bands[0]
      return band ? [(band.left + band.right) / 2, (box.top + box.bottom) / 2] : null
    }, [side, FRAME_ID])
    const type = async (point, text) => {
      await p.mouse.click(...point)
      await p.keyboard.type(text)
      await finishNote(p)
      await p.keyboard.press('Escape')
    }
    const setFrame = async (value) => {
      await openScriptDialog(p, 'Adjustable Grid Labels', GRID_LABELS_DIALOG)
      await p.locator(`${GRID_LABELS_DIALOG} select[data-setting="frame"]`).selectOption(value)
      await closeDialogWith(p, 'Save', GRID_LABELS_DIALOG)
    }

    before(async () => {
      ;({ context, p, errors } = await openWith(browser(), files, { contextOptions: { viewport: { width: 1600, height: 900 } } }))
      await p.locator(TOOL_BUTTON).waitFor({ state: 'visible' })
      await p.locator(DARK_PAGE_STYLE).waitFor({ state: 'attached' })
      await p.locator(FRAME).waitFor({ state: 'attached' })
      await textAnywhere.forgetNotes(p)
      await pickTextAnywhere(p)
    })
    after(async () => { await context.close() })
    closeDialogsAFailedCaseOpens(() => p)

    it('a note over the labels has the light ink a note below the board has, and one on the grid\'s cells keeps its own', async () => {
      const sides = await Promise.all(['left', 'right'].map(overBand))
      const point = sides.find(Boolean)
      assert.ok(point, 'the labels have a band beside the grid')
      await type(point, 'Q')
      await type(await gridPoint(p, ON_CELLS), 'cells')
      assert.equal(await settle(() => colorOf('Q'), LIGHT_INK), LIGHT_INK, 'over the labels')
      assert.equal(await colorOf('cells'), textAnywhere.DARK_GRAY)
    })

    it('under the Light frame the same note is back in its own color, and under the Dark frame again the light ink, with the note up', async () => {
      await setFrame('light')
      assert.equal(await settle(() => colorOf('Q'), textAnywhere.DARK_GRAY), textAnywhere.DARK_GRAY, 'Light frame')
      assert.equal(await colorOf('cells'), textAnywhere.DARK_GRAY)
      await setFrame('dark')
      assert.equal(await settle(() => colorOf('Q'), LIGHT_INK), LIGHT_INK, 'Dark frame again')
      assert.equal(await colorOf('cells'), textAnywhere.DARK_GRAY)
      assert.deepEqual(errors, [])
    })

    it('turning the labels off and on again draws the note back in its own color and then the light ink', async () => {
      const button = GRID_LABELS_BUTTON
      await p.click(button)
      assert.equal(await settle(() => colorOf('Q'), textAnywhere.DARK_GRAY), textAnywhere.DARK_GRAY, 'labels off')
      await p.click(button)
      assert.equal(await settle(() => colorOf('Q'), LIGHT_INK), LIGHT_INK, 'labels on again')
      assert.deepEqual(errors, [])
    })
  })
}
