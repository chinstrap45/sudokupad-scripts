import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog, closeDialogsAFailedCaseOpens } from '../settings.mjs'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const UI_TWEAKS_FILE = 'ui-tweaks.user.js'
const OPTION = `${UI_TWEAKS_DIALOG} input[data-option="rightDrag"]`
// SudokuPad draws the recorded puzzle at 0.64 of its own size in this window, so it is scaled down to fit and can be zoomed.
const SCALED_DOWN = { width: 700, height: 500 }
const DRAG = [60, 30]
// Zoom is capped at 2 less the board's own scale and floored at 1, so this many notches in reach the cap and this many out come back to 1.
const NOTCHES = 8
// A pause after a drag that should do nothing: the feature pans on the next frame, so a board still at rest after this was not moved by it.
const NOTHING_HAPPENS_MS = 100

const browser = useBrowser()

async function open (scripts, options = {}) {
  const opened = await openWith(browser(), scripts, { contextOptions: { viewport: SCALED_DOWN }, ...options })
  // The script's first run turned the setting on.
  await opened.p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  return opened
}

const state = (p) => p.evaluate(() => {
  const { zoomLevel, panPos } = Framework.features.largepuzzle
  return { zoomLevel, panPos: [...panPos] }
})
const boardMiddle = async (p) => {
  const box = await p.locator('#board').boundingBox()
  return [box.x + box.width / 2, box.y + box.height / 2]
}
async function rightDrag (p) {
  const [x, y] = await boardMiddle(p)
  await p.mouse.move(x, y)
  await p.mouse.down({ button: 'right' })
  await p.mouse.move(x + DRAG[0], y + DRAG[1], { steps: 8 })
  await p.mouse.up({ button: 'right' })
}
async function wheel (p, deltaY) {
  await p.mouse.move(...await boardMiddle(p))
  for (let i = 0; i < NOTCHES; i++) await p.mouse.wheel(0, deltaY)
}

// At zoom 1 a drag changes nothing; zoomed in it pans; zooming back out centers the board.
async function assertLock (p) {
  const before = await state(p)
  await rightDrag(p)
  await p.waitForTimeout(NOTHING_HAPPENS_MS)
  assert.deepEqual(await state(p), before, 'a right-drag at zoom 1 leaves the board where it was')
  await wheel(p, -100)
  assert.ok(await settle(async () => (await state(p)).zoomLevel > 1, true), 'the wheel zooms in')
  const zoomed = await state(p)
  await rightDrag(p)
  assert.ok(await settle(async () => (await state(p)).panPos[0] !== zoomed.panPos[0], true), `zoomed in, the drag pans from ${zoomed.panPos}`)
  await wheel(p, 100)
  assert.ok(await settle(async () => (await state(p)).zoomLevel === 1, true), 'the wheel zooms back to 1')
  assert.deepEqual((await state(p)).panPos, [0, 0], 'zooming back out centers the board')
}

describe('Large Puzzle Tools alone', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await open([SCRIPT_FILE])) })
  after(async () => { await context.close() })

  it('keeps the board in place at zoom 1, pans zoomed in and centers on zooming out', async () => {
    await assertLock(p)
  })
})

for (const optionOn of [true, false]) {
  describe(`with UI Tweaks installed, its right-drag option ${optionOn ? 'on' : 'off'}`, { concurrency: false }, () => {
    let context, p
    before(async () => {
      ;({ context, p } = await open([SCRIPT_FILE, UI_TWEAKS_FILE]))
      await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
      await p.locator(OPTION).setChecked(optionOn)
      await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
    })
    after(async () => { await context.close() })
    closeDialogsAFailedCaseOpens(() => p)

    it('still locks the board', async () => {
      await assertLock(p)
    })
  })
}

describe('when the lock cannot start', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    ;({ context, p, errors } = await openWith(browser(), [], { contextOptions: { viewport: SCALED_DOWN }, expectedSkips: [/^large-puzzle-tools: board lock skipped/] }))
    await p.evaluate(() => { Framework.features.largepuzzle.handleZoomInOut = undefined })
    await addScripts(p, [SCRIPT_FILE])
    await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  })
  after(async () => { await context.close() })

  it('leaves SudokuPad\'s own drag, and the rest of the script goes on', async () => {
    assert.equal(await p.evaluate(() => Framework.getSetting('largepuzzle')), true, 'the first run still turned the setting on')
    await rightDrag(p)
    assert.ok(await settle(async () => (await state(p)).panPos[0] === -DRAG[0], true), `SudokuPad's own drag pans at zoom 1: ${JSON.stringify(await state(p))}`)
    assert.deepEqual(errors, [])
  })
})
