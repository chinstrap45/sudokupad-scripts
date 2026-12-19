// Live attacks 76 to 78 (#628, from #590).
// Clicks, drags and keys are real input; the display changes are Chromium's own emulation.
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { assertNoCrash, openWithAllScripts, reloadWithScripts } from './all-scripts.mjs'
import { finishNote, gridPoint, mouseDrag, pickTool, typeText, withoutUndoMarks } from './board.mjs'
import { drawDiagonalLine, fillWithPenLines, noteMover, NOTE_COUNT, plantCrowdedNotes, RESULT_WAIT_MS } from './crowded-board.mjs'
import { penDrawnCount, penEntries as allPenEntries } from './pen.mjs'
import { evidenceDir, finishEvidence, startEvidence } from './evidence.mjs'
import { settle } from './settle.mjs'
import * as textAnywhere from './text-anywhere/text-anywhere-fixtures.mjs'
import { chromiumOnly, useBrowser } from './session.mjs'

const TIMED = process.env.LIVE_TIMING === '1'
const FULLSCREEN_BUTTON = 'button[data-control="fullscreen"]'
const WINDOW = { width: 1200, height: 900 }
const SCREEN = { width: 1600, height: 1000 }
// The most a note's left or top may sit off a whole device pixel: Text Anywhere puts a released note on whole device pixels, and the browser's layout
// rounds to 1/64 of a CSS pixel, up to 0.03 device pixels at a ratio of 2. A note drawn soft sits half a pixel off.
const CRISP_EPSILON = 0.05
const ACTION_BUDGET_MS = 3000

const browser = useBrowser()

describe('attacks on the display and scale', { concurrency: false }, () => {
  let context, p, errors
  beforeEach(async () => {
    ;({ context, p, errors } = await openWithAllScripts(browser()))
    await startEvidence(context, evidenceDir())
  })
  // A red test leaves a screenshot and a trace in LIVE_EVIDENCE_DIR, which the watch sets (#1211).
  afterEach(async (t) => {
    await finishEvidence(context, p, evidenceDir(), t.name, /** @type {import('node:test').TestContext & { passed: boolean }} */ (t).passed)
    await context?.close()
  })

  const rowLine = (row) => mouseDrag(p, [[row + 0.5, 1.5], [row + 0.5, 4.5]])
  // The pen lines drawn, without Text Anywhere's undo marks: a note placed or moved sends one, which draws nothing and is redrawn last in the pen layer.
  const penEntries = async (/** @type {import('playwright').Page} */ page) => withoutUndoMarks(await allPenEntries(page), textAnywhere.UNDO_MARK_PEN)
  const penBoxes = () => p.evaluate((pen) => [...document.querySelectorAll('#cell-pen .cell-pen')].filter((g) => !g.classList.contains(`pen-${pen}`)).map((g) => Object.values(g.getBoundingClientRect().toJSON()).map((v) => Math.round(v * 10) / 10)), textAnywhere.UNDO_MARK_PEN)
  // Two steps, about 1.3 px a ms at a frame each, past Text Anywhere's SNAP_MAX_SPEED, so the move is never pulled to a grid line: a pull
  // depends on how near a line the note falls, which any change in the board's size moves, and would keep the note from coming back.
  const dragBetween = async (/** @type {number[]} */ [x0, y0], /** @type {number[]} */ [x1, y1]) => {
    await p.mouse.move(x0, y0)
    await p.mouse.down()
    await p.mouse.move(x1, y1, { steps: 2 })
    await p.mouse.up()
    await textAnywhere.frames(p)
  }
  const offGrid = () => p.evaluate((selector) => {
    const box = document.querySelector(selector).getBoundingClientRect()
    return [box.left, box.top].map((side) => Math.abs(side * window.devicePixelRatio - Math.round(side * window.devicePixelRatio)))
  }, textAnywhere.TEXTS)
  const emulate = (cdp, deviceScaleFactor, size = WINDOW) => cdp.send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor, mobile: false })

  it('attack 76: the page\'s devicePixelRatio changing leaves notes and pen lines where they were, and a note moved afterward lands on whole device pixels', chromiumOnly('the display is emulated through a CDP session, which only Chromium has'), async () => {
    const cdp = await context.newCDPSession(p)
    await pickTool(p, 'textanywhere')
    await typeText(p, [4.5, 4.5], '15')
    await pickTool(p, 'pen')
    await rowLine(1)
    await rowLine(7)
    const entries = await penEntries(p)
    const boxes = await penBoxes()
    assert.equal(boxes.length > 0, true, 'the pen lines are drawn')

    for (const ratio of [1.5, 2, 1.25, 1]) {
      await emulate(cdp, ratio)
      assert.equal(await settle(() => p.evaluate(() => window.devicePixelRatio), ratio), ratio, `the page runs at ratio ${ratio}`)
      assert.deepEqual(await penEntries(p), entries, `${ratio}: the pen lines are where they were`)
      assert.deepEqual(await penBoxes(), boxes, `${ratio}: every pen line is drawn where it was, at the same size`)
      await pickTool(p, 'textanywhere')
      assert.deepEqual(await textAnywhere.noteInCells(p, '15'), [4.5, 4.5], `${ratio}: the note is where it was`)
      // A note at rest is where its click put it, on a fraction of a pixel at any ratio, ratio 1 too; a note moved at this ratio lands on whole device pixels of it, and moves back to its place.
      const there = await textAnywhere.middleAt(p, await gridPoint(p, [4.5, 4.5]))
      const away = [there[0] + 37, there[1] + 23]
      for (const [from, to] of [[there, away], [away, there]]) {
        await dragBetween(from, to)
        const off = await offGrid()
        assert.equal(off.every((part) => part < CRISP_EPSILON), true, `${ratio}: the moved note's left and top are on whole device pixels: ${off}`)
      }
      await finishNote(p)
    }
    await assertNoCrash(p, errors)
  })

  it('attack 77: SudokuPad\'s fullscreen on and off leaves the notes, the pen lines and the tools where they were and working', chromiumOnly('the display is emulated through a CDP session, which only Chromium has'), async () => {
    await pickTool(p, 'textanywhere')
    await typeText(p, [4.5, 4.5], '15')
    await pickTool(p, 'pen')
    await rowLine(1)
    let entries = await penEntries(p)
    const inFullscreen = () => p.evaluate(() => document.fullscreenElement !== null)
    const cdp = await context.newCDPSession(p)

    for (let round = 0; round < 2; round++) {
      await p.click(FULLSCREEN_BUTTON)
      assert.equal(await settle(inFullscreen, true), true, `round ${round}: fullscreen is on`)
      // Chromium's headless fullscreen keeps the window as it is, so the screen's size is emulated.
      await emulate(cdp, 1, SCREEN)
      assert.deepEqual(await penEntries(p), entries, `round ${round}: the pen lines are where they were`)
      await pickTool(p, 'textanywhere')
      assert.deepEqual(await settle(() => textAnywhere.noteInCells(p, '15'), [4.5, 4.5]), [4.5, 4.5], `round ${round}: the note is on its cell`)
      await typeText(p, [6.5 + round, 2.5], `f${round}`)
      await pickTool(p, 'pen')
      await rowLine(3 + 2 * round)
      assert.equal((await penEntries(p)).length, entries.length + 3, `round ${round}: a line can be drawn in fullscreen`)
      entries = await penEntries(p)

      await p.click(FULLSCREEN_BUTTON)
      assert.equal(await settle(inFullscreen, false), false, `round ${round}: fullscreen is off`)
      await emulate(cdp, 1, WINDOW)
      await pickTool(p, 'textanywhere')
      assert.deepEqual(await settle(() => textAnywhere.noteInCells(p, '15'), [4.5, 4.5]), [4.5, 4.5], `round ${round}: the note is on its cell again`)
      assert.deepEqual((await textAnywhere.texts(p)).sort(), ['15', ...Array.from({ length: round + 1 }, (_, i) => `f${i}`)].sort(), `round ${round}: every note is there once`)
      await pickTool(p, 'pen')
    }
    assert.equal(await p.locator(textAnywhere.TEXT_BOX).count(), 0, 'no text box is left open')
    await assertNoCrash(p, errors)
  })

  it('attack 78: 200 notes and a grid full of pen lines: a line drawn, a note moved and an undo each show their result, and stay inside the time budget when the watch runs', async (t) => {
    await plantCrowdedNotes(p)
    await reloadWithScripts(p)
    await pickTool(p, 'textanywhere')
    assert.equal((await textAnywhere.texts(p)).length, NOTE_COUNT, `${NOTE_COUNT} notes are drawn`)

    // A grid full of pen lines: a line along every row and every column, the first segment of each pen page's color.
    await pickTool(p, 'pen')
    await fillWithPenLines(p)
    const lines = await penDrawnCount(p)
    assert.equal(lines > 40, true, `the grid is full of pen lines: ${lines}`)

    const times = {}
    const timed = async (name, act, done) => {
      const started = Date.now()
      await act()
      // The result is the gate: it waits out a loaded box. The time is measured, and decides only under LIVE_TIMING=1 (live/README.md § Time budgets).
      assert.equal(await settle(done, true, RESULT_WAIT_MS, RESULT_WAIT_MS), true, `${name} shows its result`)
      times[name] = Date.now() - started
      if (TIMED) assert.equal(times[name] < ACTION_BUDGET_MS, true, `${name} takes ${times[name]} ms, over the ${ACTION_BUDGET_MS} ms budget`)
    }

    // Draw a pen line on the full grid, along a diagonal no row or column line covers, then undo it.
    const entriesBefore = (await penEntries(p)).length
    await timed('draw a pen line', () => drawDiagonalLine(p), async () => (await penEntries(p)).length > entriesBefore)
    await timed('undo the pen line', () => p.click('#control-undo'), async () => (await penEntries(p)).length === entriesBefore)

    // Draw a note among the 200, and move one by a cell.
    await pickTool(p, 'textanywhere')
    await timed('draw a note', async () => {
      await p.mouse.click(...await gridPoint(p, [8.8, 0.3]))
      await p.keyboard.type('new')
      await finishNote(p)
    }, async () => (await textAnywhere.texts(p)).length === NOTE_COUNT + 1)
    const moved = async () => (await textAnywhere.saved(p)).find((note) => note.text === 'n105').at.join()
    const placed = await moved()
    await timed('move a note', await noteMover(p, 'n105'), async () => (await moved()) !== placed)

    t.diagnostic(`budget ${ACTION_BUDGET_MS} ms per action, ${TIMED ? 'enforced' : 'not enforced (LIVE_TIMING is not 1)'}; measured ${JSON.stringify(times)} ms with ${NOTE_COUNT} notes and ${lines} pen lines`)
    await assertNoCrash(p, errors)
  })
})
