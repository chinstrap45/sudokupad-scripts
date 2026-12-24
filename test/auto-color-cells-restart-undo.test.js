'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { trackRestartUndo } = require('../src/auto-color-cells/restart-undo.js')

const settled = () => new Promise((resolve) => queueMicrotask(() => resolve(undefined)))
const tracked = (/** @type {any} */ app) => trackRestartUndo(app, (fn) => fn)

// SudokuPad's app and puzzle as the Restart-Undo tracker sees them: PortableEvents' `on`, the undo stack and the board a Restart kept.
function restartPage () {
  const listen = (handlers) => (event, fn) => { (handlers[event] ??= []).push(fn) }
  const appHandlers = {}
  const puzzleHandlers = {}
  const app = { preRestartSavedProgress: undefined, on: listen(appHandlers), puzzle: { undoStack: [], on: listen(puzzleHandlers) } }
  const fire = (handlers, event, ...args) => (handlers[event] ?? []).forEach((fn) => fn(...args))
  const act = (type) => fire(puzzleHandlers, 'act', 'act', { type })
  return {
    app,
    // SudokuPad's own Restart: the board is kept when something was entered, the stack emptied, and 'restarted' triggered, where another script may act.
    restart ({ entered = true, actsAfter = 0 } = {}) {
      if (entered) app.preRestartSavedProgress = { replay: 'kept' }
      app.puzzle.undoStack.length = 0
      fire(puzzleHandlers, 'reset')
      fire(appHandlers, 'restarted')
      app.puzzle.undoStack.push(...Array(actsAfter).fill('co:6'))
    },
    step () { app.puzzle.undoStack.push('sl:r1c1'); act('select') },
    // The board an Undo on the empty stack loads arrives after SudokuPad's `act` for it.
    async undo () {
      const { undoStack } = app.puzzle
      const loads = undoStack.length === 0 && app.preRestartSavedProgress !== undefined
      if (undoStack.length > 0) undoStack.pop()
      if (loads) app.preRestartSavedProgress = undefined
      act('undo')
      if (!loads) return
      await settled()
      fire(puzzleHandlers, 'reset')
      undoStack.push('gs', 'cl:0', 'ge')
      fire(puzzleHandlers, 'progressloaded')
    },
    load () { app.puzzle.undoStack.length = 0; fire(puzzleHandlers, 'reset'); fire(puzzleHandlers, 'progressloaded') },
    trigger: (event) => fire(puzzleHandlers, event, event, { type: 'select' })
  }
}

test('an Undo on the stack a Restart left loads the board from before it, read once every script\'s own Restart handler has acted', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart({ actsAfter: 5 })
  await settled()
  assert.equal(tracker.loadsBoard(), true)
})

test('after a Restart with nothing entered SudokuPad kept no board for the Undo to load', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart({ entered: false })
  await settled()
  assert.equal(tracker.loadsBoard(), false)
})

test('a step after the Restart puts the next Undo on that step, and undoing it puts the stack back where the Restart left it', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart({ actsAfter: 5 })
  await settled()
  page.step()
  assert.equal(tracker.loadsBoard(), false)
  await page.undo()
  assert.equal(tracker.loadsBoard(), true)
})

test('once the board from before the Restart has loaded, the stack it brings holds steps an Undo takes back one by one', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart({ actsAfter: 5 })
  await settled()
  // Auto Color Cells' own Undo empties the stack its Restart coloring left, so SudokuPad loads the board.
  page.app.puzzle.undoStack.length = 0
  await page.undo()
  assert.equal(tracker.loadsBoard(), false)
})

test('a puzzle loaded after a Restart starts the count again: its first steps are no Restart\'s, even with SudokuPad still keeping the old board', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart({ actsAfter: 5 })
  await settled()
  page.load()
  page.app.puzzle.undoStack.push('gs', 'co:6', 'ge')
  assert.equal(tracker.loadsBoard(), false)
})

for (const event of ['reset', 'progressloaded']) {
  test(`a '${event}' alone after a Restart starts the count again`, async () => {
    const page = restartPage()
    const tracker = tracked(page.app)
    page.restart({ actsAfter: 5 })
    await settled()
    page.app.puzzle.undoStack.length = 0
    page.trigger(event)
    page.app.puzzle.undoStack.push('gs', 'co:6', 'ge')
    assert.equal(tracker.loadsBoard(), false)
  })
}

test('the tracker hands every listener to the wrapper it is given, the Restart\'s microtask body included', async () => {
  const page = restartPage()
  const wrapped = []
  const guard = (fn) => { wrapped.push(fn); return fn }
  trackRestartUndo(/** @type {any} */ (page.app), guard)
  // 'restarted' and the one listener of the two events.
  assert.equal(wrapped.length, 2)
  page.restart()
  await settled()
  assert.equal(wrapped.length, 3, 'the microtask\'s body is wrapped when the Restart schedules it')
})

test('a throw in the microtask a Restart schedules reaches the wrapper too', async () => {
  const page = restartPage()
  const caught = []
  const guard = (fn) => (...args) => { try { return fn(...args) } catch (error) { caught.push(error.name) } }
  trackRestartUndo(/** @type {any} */ (page.app), guard)
  page.restart()
  page.app.puzzle.undoStack = null
  await settled()
  assert.deepEqual(caught, ['TypeError'])
})

test('sameBoard: a Restart with something entered since the last one is a new board, and one with nothing entered keeps the old', async () => {
  const page = restartPage()
  const tracker = tracked(page.app)
  page.restart()
  assert.equal(tracker.sameBoard(), false, 'the first Restart kept a board')
  const kept = page.app.preRestartSavedProgress
  page.restart({ entered: false })
  assert.equal(page.app.preRestartSavedProgress, kept)
  assert.equal(tracker.sameBoard(), true, 'nothing entered, so the board is the one kept before')
  page.app.preRestartSavedProgress = { replay: 'newer' }
  page.restart({ entered: false })
  assert.equal(tracker.sameBoard(), false, 'a new board')
})
