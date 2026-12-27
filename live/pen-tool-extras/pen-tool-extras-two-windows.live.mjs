// Two windows of one browser share the saved settings: each Save writes only what was changed in its own window.
import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { holdUntil } from '../input.mjs'
import { useBrowser } from '../session.mjs'
import { closeDialogsAFailedCaseOpens, savedValue } from '../settings.mjs'
import { closeExtrasEditorWith, EXTRAS_EDITOR, openExtrasEditor } from '../scripts.mjs'

const COLORS_KEY = 'PenColor_colors'
const PICKER = '.pen-tool-extras-picker input[data-key="7"]'

const browser = useBrowser()

describe('Pen Tool Extras in two windows', { concurrency: false }, () => {
  let context, older, newer

  before(async () => {
    ;({ context, p: older } = await extras.open(browser()))
    ;({ p: newer } = await extras.openSecondWindow(context))
  })
  after(async () => { await context.close() })
  closeDialogsAFailedCaseOpens(() => older)
  closeDialogsAFailedCaseOpens(() => newer)

  const saveEdit = async (p, edit) => {
    await p.bringToFront()
    await openExtrasEditor(p)
    await edit(p.locator(EXTRAS_EDITOR))
    await closeExtrasEditorWith(p, 'Save')
  }
  const untick = (path) => (editor) => editor.locator(`input[data-box="${path}"]`).uncheck()
  const color = (pen, value) => (editor) => editor.locator(`input[data-role="swatch"][data-key="${pen}"]`).fill(value)
  const saved = (key) => savedValue(older, key)

  for (const [name, key, inNewer, inOlder] of [
    ['marks', extras.MARKS_DATA_KEY, 'circle', 'cellDot'],
    ['show', 'PenColor_sliders', 'thickness', 'opacity'],
    ['lineStyles', 'PenColor_linestyles', 'dashed', 'arrows']
  ]) {
    it(`a box of ${name} unticked in each window stays unticked after the older window's Save`, async () => {
      await saveEdit(newer, untick(`${name}.${inNewer}`))
      await saveEdit(older, untick(`${name}.${inOlder}`))
      const off = Object.entries(await saved(key)).filter(([, on]) => !on).map(([flag]) => flag)
      assert.deepEqual(off.sort(), [inNewer, inOlder].sort())
    })
  }

  it('a color edited in each window is kept, by Save and by hold to edit, and a preset picked in the older window sets all nine', async () => {
    const start = await saved(COLORS_KEY)
    await saveEdit(newer, color(2, '#ff00aa'))
    await saveEdit(older, color(5, '#00aaff'))
    const { preset, ...colors } = start
    assert.equal(preset, 'page-1', 'the windows opened on a preset')
    assert.deepEqual(await saved(COLORS_KEY), { ...colors, 2: '#ff00aa', 5: '#00aaff' })

    await saveEdit(newer, color(3, '#123456'))
    await older.bringToFront()
    await holdUntil(older, '.tool-pen button[data-key="7"]', PICKER, { state: 'visible', timeout: extras.HOLD_WAIT_MS })
    await older.locator(PICKER).fill('#654321')
    assert.deepEqual(await saved(COLORS_KEY), { ...colors, 2: '#ff00aa', 3: '#123456', 5: '#00aaff', 7: '#654321' })
    await older.keyboard.press('Escape')

    await saveEdit(older, (editor) => editor.locator('select[data-role="color-choice"]').selectOption('page-1'))
    assert.deepEqual(await saved(COLORS_KEY), start)
  })
})
