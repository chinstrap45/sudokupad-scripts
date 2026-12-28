import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { MAP, plant, rectOf } from './large-puzzle-tools-fixtures.mjs'
import { middleOf } from '../input.mjs'
import { openWith, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import { turnOnLargePuzzle } from '../large-puzzle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const UI_TWEAKS_FILE = 'ui-tweaks.user.js'
// Small enough that the board, drawn at its natural size once zoomed in, is larger than the room it has, so it can be moved on both axes.
const SCALED_DOWN = { width: 520, height: 420 }
const NOTCH = 100
const ON = { LargePuzzleTools_wheelMoves: 'true' }

const browser = useBrowser()

// Every wheel event the page gets is kept, from a listener that runs before the scripts', so `defaultPrevented` can be read after they have handled it.
const recordWheels = (p) => p.addInitScript(() => { const seen = []; /** @type {any} */ (window).__wheels = seen; window.addEventListener('wheel', (event) => seen.push(event), { capture: true, passive: true }) })

async function open (scripts, saved) {
  const opened = await openWith(browser(), scripts, { contextOptions: { viewport: SCALED_DOWN }, seed: async (p) => { await plant(saved)(p); await recordWheels(p) } })
  await turnOnLargePuzzle(opened.p)
  return opened
}

const state = (p) => p.evaluate(() => { const { zoomLevel, panPos } = Framework.features.largepuzzle; return { zoomLevel, panPos: [...panPos] } })
const tool = (p) => p.evaluate(() => Framework.app.tool)
const prevented = (p) => p.evaluate(() => /** @type {any} */ (window).__wheels.map((event) => event.defaultPrevented))
const forgetWheels = (p) => p.evaluate(() => { /** @type {any} */ (window).__wheels.length = 0 })
const over = async (p, selector) => p.mouse.move(...middleOf(await p.locator(selector).boundingBox()))
// The board's top right, in this window: the minimap, at the bottom left, covers the middle of a board this small, and a wheel over the map is the map's.
const overBoard = (p) => p.mouse.move(270, 110)
// A pinch, as Chrome reports it: many small wheel events with Ctrl held.
async function pinch (p, deltaY, events) {
  await overBoard(p)
  await p.keyboard.down('Control')
  for (let i = 0; i < events; i++) await p.mouse.wheel(0, deltaY)
  await p.keyboard.up('Control')
}
// Where the pointer is on the board's drawing, as a share of its width and height: a zoom about the pointer leaves it where it was.
const boardFractionAt = (p) => p.evaluate(() => { const r = Framework.app.svgRenderer.getElem().getBoundingClientRect(); return [(270 - r.left) / r.width, (110 - r.top) / r.height] })
const stillAt = async (p) => { let last = ''; return settle(async () => { const now = JSON.stringify(await state(p)); const same = now === last; last = now; return same }, true) }
const zoomedIn = async (p) => {
  await pinch(p, -NOTCH / 2, 8)
  assert.ok(await settle(async () => (await state(p)).zoomLevel > 1.2, true), 'a pinch zooms in')
  await stillAt(p)
}

describe('Two-finger scroll alone', { concurrency: false }, () => {
  let context, p, errors
  before(async () => { ;({ context, p, errors } = await open([SCRIPT_FILE], ON)) })
  after(async () => { await context.close() })

  it('a run of small Ctrl+wheel events zooms about the pointer, and the page does not zoom', async () => {
    await overBoard(p)
    await forgetWheels(p)
    const spot = await boardFractionAt(p)
    await p.keyboard.down('Control')
    for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -12)
    await p.keyboard.up('Control')
    await stillAt(p)
    const after = await boardFractionAt(p)
    assert.ok(Math.abs(after[0] - spot[0]) < 0.01 && Math.abs(after[1] - spot[1]) < 0.01, `the point under the pointer stayed under it: ${spot} to ${after}`)
    const { zoomLevel } = await state(p)
    assert.ok(zoomLevel > 1, `zoomed in to ${zoomLevel}`)
    assert.ok(zoomLevel < 1.3, `smoothly, by about 6 x 4% and not a step of 30% a time: ${zoomLevel}`)
    assert.ok((await prevented(p)).every(Boolean), 'the browser\'s own page zoom was kept off')
  })

  it('a plain wheel with both deltas moves the board by them', async () => {
    await zoomedIn(p)
    // A pinch pans the board about the pointer, which can leave it past the edge a wheel keeps it at: back to the middle, where there is room to move either way.
    await p.evaluate(() => { const f = Framework.features.largepuzzle; f.panPos = [0, 0]; f.rawUpdateTransform() })
    const before = await state(p)
    await overBoard(p)
    await p.mouse.wheel(10, 20)
    await stillAt(p)
    const after = await state(p)
    assert.equal(after.zoomLevel, before.zoomLevel, 'no zoom')
    assert.ok(Math.abs(after.panPos[0] - before.panPos[0] - 10) <= 1, `sideways: ${before.panPos} to ${after.panPos}`)
    assert.ok(Math.abs(after.panPos[1] - before.panPos[1] - 20) <= 1, `down: ${before.panPos} to ${after.panPos}`)
  })

  it('stops at the board\'s edge, where a press on the minimap\'s far corner stops', async () => {
    await overBoard(p)
    for (let i = 0; i < 5; i++) await p.mouse.wheel(4000, 4000)
    await stillAt(p)
    const wheeled = await state(p)
    await p.mouse.wheel(300, 300)
    await stillAt(p)
    assert.deepEqual((await state(p)).panPos, wheeled.panPos, 'another turn at the edge moves nothing')
    // The map sits at the bottom left, so its top right corner is clear of it and the press there is the same stop up and to the right.
    await overBoard(p)
    for (let i = 0; i < 5; i++) await p.mouse.wheel(-4000, -4000)
    await stillAt(p)
    const map = await rectOf(p, MAP)
    await p.mouse.click(map.right - 3, map.top + 3)
    await stillAt(p)
    const pressed = await state(p)
    const up = await (async () => { await overBoard(p); for (let i = 0; i < 5; i++) await p.mouse.wheel(4000, -4000); await stillAt(p); return state(p) })()
    assert.ok(Math.abs(up.panPos[0] - pressed.panPos[0]) <= 4 && Math.abs(up.panPos[1] - pressed.panPos[1]) <= 4, `wheeled ${up.panPos}, pressed ${pressed.panPos}`)
  })

  it('at zoom 1 a plain wheel zooms as SudokuPad\'s does, and a Ctrl+wheel zooms in', async () => {
    await p.evaluate(() => { const f = Framework.features.largepuzzle; f.zoomLevel = 1; f.panPos = [0, 0]; f.rawUpdateTransform() })
    await overBoard(p)
    await p.mouse.wheel(0, -NOTCH)
    assert.ok(await settle(async () => (await state(p)).zoomLevel > 1, true), 'a plain wheel zooms one step')
    await p.evaluate(() => { const f = Framework.features.largepuzzle; f.zoomLevel = 1; f.panPos = [0, 0]; f.rawUpdateTransform() })
    await pinch(p, -NOTCH, 1)
    assert.ok(await settle(async () => (await state(p)).zoomLevel > 1, true), 'a Ctrl+wheel zooms in')
  })

  it('the page raised no error', () => { assert.deepEqual(errors, []) })
})

describe('with the switch off', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await open([SCRIPT_FILE], {})) })
  after(async () => { await context.close() })

  it('the wheel does what SudokuPad\'s does: it zooms, one step for each event, and nothing is kept from the browser', async () => {
    await overBoard(p)
    await forgetWheels(p)
    await p.mouse.wheel(0, -NOTCH)
    assert.ok(await settle(async () => (await state(p)).zoomLevel > 1, true))
    await stillAt(p)
    const before = await state(p)
    await p.mouse.wheel(30, 0)
    await p.mouse.wheel(0, NOTCH)
    assert.ok(await settle(async () => (await state(p)).zoomLevel < before.zoomLevel, true), 'zoomed back out by its step')
    assert.ok((await prevented(p)).every((kept) => !kept), 'no event was kept from SudokuPad')
  })
})

for (const scripts of [[SCRIPT_FILE, UI_TWEAKS_FILE], [UI_TWEAKS_FILE, SCRIPT_FILE]]) {
  describe(`with UI Tweaks' wheel option on, loaded ${scripts[0] === SCRIPT_FILE ? 'after' : 'before'} Large Puzzle Tools`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => {
      ;({ context, p, errors } = await open(scripts, { ...ON, UiTweaks_wheelMode: 'true' }))
      await p.click('#control-normal')
    })
    after(async () => { await context.close() })

    it('at zoom 1 a wheel over the board changes the tool, as before', async () => {
      const before = await tool(p)
      await overBoard(p)
      await p.mouse.wheel(0, NOTCH)
      assert.equal(await settle(async () => (await tool(p)) !== before, true), true, 'the tool changed')
      await p.click('#control-normal')
    })

    it('over the zoomed board a wheel moves the board and changes no tool, and Shift+wheel zooms', async () => {
      await zoomedIn(p)
      const before = { tool: await tool(p), ...await state(p) }
      await overBoard(p)
      // A whole notch: UI Tweaks changes the tool at 100 px, so a smaller turn could not tell its guard from none.
      await p.mouse.wheel(0, NOTCH)
      await stillAt(p)
      assert.equal(await tool(p), before.tool, 'no tool changed by the turn down (a turn back would hide one)')
      await p.mouse.wheel(0, -NOTCH)
      await stillAt(p)
      const after = await state(p)
      assert.equal(await tool(p), before.tool, 'no tool changed')
      assert.equal(after.zoomLevel, before.zoomLevel)
      await p.keyboard.down('Shift')
      await p.mouse.wheel(0, NOTCH)
      await p.keyboard.up('Shift')
      assert.ok(await settle(async () => (await state(p)).zoomLevel < before.zoomLevel, true), 'Shift+wheel zoomed')
      assert.equal(await tool(p), before.tool, 'no tool changed')
    })

    it('a wheel moves the board by its deltas with UI Tweaks there', async () => {
      await zoomedIn(p)
      await p.evaluate(() => { const f = Framework.features.largepuzzle; f.panPos = [0, 0]; f.rawUpdateTransform() })
      const before = await state(p)
      await overBoard(p)
      await p.mouse.wheel(0, 20)
      await stillAt(p)
      const after = await state(p)
      assert.ok(Math.abs(after.panPos[1] - before.panPos[1] - 20) <= 1, `${before.panPos} to ${after.panPos}`)
    })

    it('over the tool buttons a wheel still changes the tool', async () => {
      const before = await tool(p)
      await over(p, '#control-undo')
      await over(p, '#control-normal')
      await p.mouse.wheel(0, NOTCH)
      assert.equal(await settle(async () => (await tool(p)) !== before, true), true, 'the tool changed')
    })

    it('the page raised no error', () => { assert.deepEqual(errors, []) })
  })
}

describe('with UI Tweaks\' wheel option on and the switch off', { concurrency: false }, () => {
  let context, p
  before(async () => { ;({ context, p } = await open([SCRIPT_FILE, UI_TWEAKS_FILE], { UiTweaks_wheelMode: 'true' })); await p.click('#control-normal') })
  after(async () => { await context.close() })

  it('the wheel over the zoomed board changes the tool, as before', async () => {
    await overBoard(p)
    await p.keyboard.down('Shift')
    await p.mouse.wheel(0, -NOTCH)
    await p.keyboard.up('Shift')
    assert.ok(await settle(async () => (await state(p)).zoomLevel > 1, true), 'Shift+wheel zooms through UI Tweaks')
    await stillAt(p)
    const before = await tool(p)
    await p.mouse.wheel(0, NOTCH)
    assert.equal(await settle(async () => (await tool(p)) !== before, true), true, 'the tool changed')
  })
})
