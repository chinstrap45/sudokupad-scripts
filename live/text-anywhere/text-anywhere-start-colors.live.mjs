// The colors a fresh install starts with, and the ones an older install with none saved keeps (#1493).
import { afterEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { closeDialogWith, openScriptDialog, paste, savedValue } from '../settings.mjs'
import { typeText } from '../board.mjs'
import { settle } from '../settle.mjs'

const { COLORS_KEY, DARK_GRAY, NINE, OUTLINE_KEY, SCRIPT_FILE, SETTINGS_EDITOR: EDITOR, TEXTS, WIDTH_KEY, pickTextAnywhere, rgb } = textAnywhere
// r1c3 of the recorded puzzle, empty.
const EMPTY_CELL = [0, 2]

const browser = useBrowser()

const saved = (p) => savedValue(p, COLORS_KEY)
// SudokuPad's pens read as rgb(), its color 9 below black; Pen Tool Extras writes its own as #rrggbb.
const asRgb = (c) => c.startsWith('#') ? rgb(c) : c.replace(/^rgb\(-\d+, -\d+, -\d+\)$/, 'rgb(0, 0, 0)')
const pens = async (p) => (await Promise.all(NINE.map((n) => textAnywhere.penColor(p, n)))).map(asRgb)
const nine = (colors) => NINE.map((n) => rgb(colors[n]))
const noteColors = (p) => p.locator(TEXTS).evaluateAll((notes) => notes.map((note) => window.getComputedStyle(note).color))

async function firstNote (p) {
  await pickTextAnywhere(p)
  await typeText(p, EMPTY_CELL, '12')
  return settle(() => noteColors(p), [DARK_GRAY])
}

describe('Text Anywhere\'s starting colors', { concurrency: false }, () => {
  let context, p, errors
  const open = async (scripts = [SCRIPT_FILE]) => {
    ;({ context, p, errors } = await openWith(browser(), scripts, { contextOptions: { viewport: { width: 1200, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] } }))
    await p.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
  }
  afterEach(async () => {
    assert.deepEqual(errors, [])
    await context.close()
  })

  let alone

  it('a fresh install starts with Darker page 1: the first note is the dark gray, not SudokuPad\'s pink pen', async () => {
    await open()
    assert.deepEqual(await firstNote(p), [DARK_GRAY])
    alone = await saved(p)
    assert.equal(alone.preset, 'page-1')
    assert.notDeepEqual(nine(alone), await pens(p))
  })

  it('beside Pen Tool Extras the nine are the same, which are its pen colors', async () => {
    await open(['pen-tool-extras.user.js', SCRIPT_FILE])
    assert.equal(await settle(async () => (await pens(p))[1], DARK_GRAY), DARK_GRAY, 'Pen Tool Extras has darkened the pens')
    assert.deepEqual(await firstNote(p), [DARK_GRAY])
    assert.deepEqual(await saved(p), alone)
    assert.deepEqual(nine(alone), await pens(p))
  })

  it('an install with a saved look and no saved colors goes on copying the pen colors', async () => {
    await open()
    await p.evaluate((key) => Framework.setData(key, 8), WIDTH_KEY)
    await textAnywhere.reload(p)
    await pickTextAnywhere(p)
    const colors = await saved(p)
    assert.equal(colors.preset, 'pen')
    assert.deepEqual(nine(colors), await pens(p))
  })

  it('a fresh install that saves a look before the tool is first used saves the starting colors with it, so the next load keeps them', async () => {
    await open()
    await openScriptDialog(p, 'Text Anywhere', EDITOR)
    await p.locator(`${EDITOR} button[data-role="outline-pick"][data-value="none"]`).click()
    await closeDialogWith(p, 'Save', EDITOR)
    assert.equal(await savedValue(p, OUTLINE_KEY), 'none')
    await textAnywhere.reload(p)
    assert.deepEqual(await firstNote(p), [DARK_GRAY])
    assert.equal((await saved(p)).preset, 'page-1')
  })

  it('so does a fresh install that pastes looks with no colors', async () => {
    await open()
    await openScriptDialog(p, 'Text Anywhere', EDITOR)
    assert.match(await paste(p, JSON.stringify({ [OUTLINE_KEY]: 'none' })), /Pasted 1 setting\./)
    assert.equal(await savedValue(p, OUTLINE_KEY), 'none')
    await closeDialogWith(p, 'Cancel', EDITOR)
    await textAnywhere.reload(p)
    assert.deepEqual(await firstNote(p), [DARK_GRAY])
    assert.equal((await saved(p)).preset, 'page-1')
  })
})
