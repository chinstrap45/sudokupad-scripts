// A note beside the board with Dark Page on is drawn in a shade that reads on what is behind it (#1494).
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { openWith, reloadWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog, savedValue, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { finishNote, gridPoint } from '../board.mjs'
import { DARK_PAGE_STYLE, scriptRecord } from '../scripts.mjs'
import { settle } from '../settle.mjs'
import { contrastRatio, parseColor } from '../../lib/color-math.js'

const { BOX_KEY, COLORS_KEY, DARK_GRAY: OWN, DARK_GRAY_HEX, SCRIPT_FILE, SETTINGS_EDITOR: EDITOR, SELECTION, TEXT_BOX, TEXTS, TOOL_BUTTON, pickTextAnywhere, frames, noteAt } = textAnywhere
const SCRIPTS = ['dark-page.user.js', SCRIPT_FILE]
const LIGHT_INK = 'rgb(221, 221, 221)'
const DARK_PAGE_EDITOR = scriptRecord('dark-page.user.js').dialog.editor
// Every note here is in OWN (the dark gray a fresh install starts on), except `chosen` which is in color 3.
// Cell spots: in the margin right of the board, left of it, and r1c3, empty.
const MARGIN = [1.5, 9.4]
const ON_BOARD = [0.5, 2.3]
const BOXED = [4.5, 9.4]
const TYPED = [6.5, 9.4]
const CHOSEN = [0.2, 9.4]

const browser = useBrowser()

describe('Text Anywhere beside the board with Dark Page on', { concurrency: false }, () => {
  let context, p, errors
  const colorOf = (text) => p.locator(TEXTS).filter({ hasText: text }).evaluate((note) => window.getComputedStyle(note).color)
  const reads = (color, behind) => contrastRatio(parseColor(color), parseColor(behind)) >= 4.5
  const type = async (spot, text) => {
    await p.mouse.click(...await gridPoint(p, spot))
    await p.keyboard.type(text)
    await finishNote(p)
    await p.keyboard.press('Escape')
  }
  const dark = async (color) => {
    await openScriptDialog(p, 'Dark Page', DARK_PAGE_EDITOR)
    await p.locator(`${DARK_PAGE_EDITOR} input[type=color]`).fill(color)
    await closeDialogWith(p, 'Save', DARK_PAGE_EDITOR)
  }
  const ready = async () => {
    await p.locator(TOOL_BUTTON).waitFor({ state: 'visible' })
    await p.locator(DARK_PAGE_STYLE).waitFor({ state: 'attached' })
  }

  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), SCRIPTS, { contextOptions: { viewport: { width: 1600, height: 900 } } }))
    await ready()
    await textAnywhere.forgetNotes(p)
    await pickTextAnywhere(p)
    await type(MARGIN, 'margin')
    await type(ON_BOARD, 'board')
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('a note in the default color off the board is drawn in a light ink; the note on the board, the saved color and the swatch stay', async () => {
    assert.equal(await colorOf('margin'), LIGHT_INK)
    assert.equal(await colorOf('board'), OWN)
    assert.deepEqual((await textAnywhere.saved(p)).map((note) => note.color), [2, 2])
    assert.equal(await p.locator('.controls-input button[data-key="2"]').evaluate((b) => window.getComputedStyle(b, '::after').color), OWN)
    assert.equal((await savedValue(p, COLORS_KEY))[2], DARK_GRAY_HEX)
  })

  it('a note in a chosen color off the board is shaded until it reads, never drawn in the light ink', async () => {
    await pickTextAnywhere(p)
    await p.click('.controls-input button[data-key="3"]')
    try {
      await type(CHOSEN, 'chosen')
      const shade = await colorOf('chosen')
      assert.notEqual(shade, LIGHT_INK)
      assert.ok(reads(shade, '#000000'), shade)
    } finally {
      await pickTextAnywhere(p)
      await p.click('.controls-input button[data-key="2"]')
      await p.keyboard.press('Escape')
    }
  })

  it('the shade follows the note while it is open for typing, its caret and its outline with it, without probing document.body', async () => {
    const probe = await p.evaluateHandle(() => {
      let spans = 0
      const observer = new window.MutationObserver((records) => {
        for (const r of records) {
          for (const node of r.addedNodes) if (node.nodeName === 'SPAN') spans++
        }
      })
      observer.observe(document.body, { childList: true })
      return { count: () => spans, stop: () => observer.disconnect() }
    })
    try {
      await p.mouse.click(...await gridPoint(p, TYPED))
      await p.keyboard.type('open')
      const open = await p.locator(TEXT_BOX).evaluate((e) => { const s = window.getComputedStyle(e); return [s.color, s.caretColor] })
      assert.ok(reads(open[0], '#000000'), open[0])
      assert.equal(open[1], open[0])
      assert.equal(await p.locator(SELECTION).evaluate((e) => window.getComputedStyle(e).outlineColor), open[0])
      await finishNote(p)
      await p.keyboard.press('Escape')
      assert.equal(await probe.evaluate((h) => h.count()), 0, 'typing off-board color-2 note must not append probe spans')
    } finally {
      await probe.evaluate((h) => h.stop())
      await probe.dispose()
    }
  })

  it('a drag onto the board gives the note its own color while it is held there, and back off it the shade again', async () => {
    const shade = await colorOf('margin')
    await p.mouse.move(...await noteAt(p, MARGIN))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [2.5, 4.5]), { steps: 5 })
    await frames(p)
    assert.equal(await colorOf('margin'), OWN, 'held over the board')
    await p.mouse.move(...await gridPoint(p, [1.5, 10]), { steps: 5 })
    await frames(p)
    assert.equal(await colorOf('margin'), shade, 'held in the margin again')
    await p.mouse.move(...await gridPoint(p, [2.5, 4.5]), { steps: 5 })
    await p.mouse.up()
    assert.equal(await colorOf('margin'), OWN, 'dropped on the board')
    await p.mouse.move(...await noteAt(p, [2.5, 4.5]))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, MARGIN), { steps: 5 })
    await p.mouse.up()
    assert.equal(await colorOf('margin'), shade, 'dropped in the margin')
    await p.keyboard.press('Escape')
  })

  it('the shade follows a change of Dark Page\'s color: a white page leaves the dark gray as it is, and a gray one near it moves it', async () => {
    await dark('#ffffff')
    assert.equal(await settle(() => colorOf('margin'), OWN), OWN)
    await dark(DARK_GRAY_HEX)
    const readable = await settle(async () => reads(await colorOf('margin'), DARK_GRAY_HEX), true)
    assert.equal(readable, true, await colorOf('margin'))
    await dark('#000000')
  })

  it('a note in a White or Yellow box keeps its own color, and a Page box takes the shade', async () => {
    await pickTextAnywhere(p)
    await p.click(textAnywhere.BACKGROUND_BUTTON)
    await type(BOXED, 'boxed')
    await p.click(textAnywhere.BACKGROUND_BUTTON)
    assert.ok(reads(await colorOf('boxed'), '#000000'), 'a Page box is the page\'s color')
    for (const box of ['white', 'yellow']) {
      await p.click(textAnywhere.SETTINGS_BUTTON)
      await p.locator(`${textAnywhere.BOX_PICKS}[data-value="${box}"]`).click()
      await closeDialogWith(p, 'Save', EDITOR)
      assert.equal(await savedValue(p, BOX_KEY), box)
      assert.equal(await colorOf('boxed'), OWN, box)
    }
  })

  it('without Dark Page every note has its own color', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await p.locator(TOOL_BUTTON).waitFor({ state: 'visible' })
    assert.equal(await settle(() => colorOf('margin'), OWN), OWN)
    assert.equal(await colorOf('open'), OWN)
  })

  it('Dark Page loaded after Text Anywhere reaches the notes already drawn', async () => {
    await reloadWith(p, [SCRIPT_FILE, 'dark-page.user.js'])
    await ready()
    assert.equal(await settle(async () => reads(await colorOf('margin'), '#000000'), true), true)
    assert.deepEqual(errors, [])
  })
})
