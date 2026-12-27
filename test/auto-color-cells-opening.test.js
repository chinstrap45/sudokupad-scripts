'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { withScript } = require('./unit-start.js')
const { scriptFromSrc } = require('./script-from-src.js')
const { pageStandIn } = require('./page-stand-in.js')
const { mockApp } = require('./auto-color-cells-board.js')

// Digit 1 takes key 6 (the preloaded Low/5/High) and 9 key q.
const LOW = '6'
const HIGH = 'q'

// `mockApp`'s board with SudokuPad's stacks and events, as the real script meets them with coloring on. An action goes on both stacks and empties the redo stack.
function fakeSudokuPad () {
  const app = mockApp([])
  const { puzzle, handlers: appHandlers, act } = app
  const handlers = {}
  const saves = []
  const on = (type, fn) => { (handlers[type] ??= []).push(fn) }
  const fire = (map, type) => [...(map[type] ?? [])].forEach((fn) => fn(type))
  Object.assign(puzzle, {
    stateStack: [],
    createState: () => ({ actions: 0 }),
    logReplayAct (entry) { puzzle.replayStack.push(`${entry}/0`); puzzle.saveProgress() },
    replayPlay: () => {},
    saveProgress: (force) => { saves.push(force) },
    on,
    addEventListener: on,
    removeEventListener: (type, fn) => { handlers[type] = handlers[type].filter((each) => each !== fn) }
  })
  app.act = (action) => {
    if (action.type === 'undo') return
    act(action)
    puzzle.redoStack.length = 0
    puzzle.undoStack.push(app.calls.at(-1))
    puzzle.logReplayAct(app.calls.at(-1))
  }
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: (key) => (key === 'ColorByDigit_ticks' ? { on: true } : null),
    setData () {},
    removeData () {},
    addControlButton () {},
    addSetting () {},
    showDialog () {},
    closeDialog () {},
    app: { tools: { colour: {} } }
  }
  return {
    app,
    puzzle,
    saves,
    restart: () => fire(appHandlers, 'restarted'),
    progressLoaded: () => fire(handlers, 'progressloaded'),
    // SudokuPad builds the new board and says 'loaded', plays the saved progress, then says 'progressloaded'. A '' among the givens is an empty cell.
    open (givens, { undo = [], redo = [], replay = [] } = {}) {
      puzzle.cells = mockApp(givens.map((given) => ({ given }))).puzzle.cells
      for (const stack of [puzzle.undoStack, puzzle.redoStack, puzzle.replayStack]) stack.length = 0
      fire(handlers, 'loaded')
      puzzle.undoStack.push(...undo)
      puzzle.redoStack.push(...redo)
      puzzle.replayStack.push(...replay)
      fire(handlers, 'progressloaded')
    },
    colours: () => puzzle.cells.map((cell) => cell.colours),
    /** @param {() => void} body @returns {Promise<any>} */
    run: (body) => withScript(scriptFromSrc('auto-color-cells.user.js'), { ...pageStandIn(), Framework }, async () => {
      await new Promise((resolve) => setImmediate(resolve))
      body()
    })
  }
}

// A digit entered and taken back with the coloring under it: what a reload plays from the saved progress.
const ALL_UNDONE = { undo: [], redo: ['value:4', 'groupend', 'colour:6', 'groupstart'], replay: ['gs/0', 'co:6/0', 'ge/0', 'vl:4/0', 'ud/0', 'ud/0'] }

test('every puzzle opened in the tab is colored, the first one again after the others, and none has a step to undo', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    for (const [givens, want] of [[['1', '9'], [[LOW], [HIGH]]], [['9', '9'], [[HIGH], [HIGH]]], [['1', '9'], [[LOW], [HIGH]]]]) {
      page.open(givens)
      assert.deepEqual(page.colours(), want)
      assert.deepEqual(page.puzzle.undoStack, [])
    }
  })
})

// SudokuPad's save comes a second later, under the puzzle open by then, and would delete the progress of one whose own is not read yet.
test('opening a puzzle asks SudokuPad for no save, played or not', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'])
    page.open(['1', '9'], { undo: ['value:4'], replay: ['vl:4/0'] })
    assert.deepEqual(page.colours(), [[LOW], [HIGH]])
    assert.deepEqual(page.saves, [])
    page.app.act({ type: 'value', arg: '4' })
    assert.equal(page.saves.length > 0, true, 'a move after it is saved')
  })
})

test('a board loaded twice keeps its coloring outside undo, and the first move puts all of it on the undo stack', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'])
    page.progressLoaded()
    assert.deepEqual(page.puzzle.undoStack, [])
    page.app.act({ type: 'value', arg: '4' })
    const coloring = [`colour:${LOW}`, `colour:${HIGH}`]
    assert.deepEqual(page.puzzle.undoStack.filter((act) => /^colour/.test(act)), coloring)
    // The replay matches it, or a reload would play every Redo one step off (#2031).
    assert.deepEqual(page.puzzle.replayStack.filter((act) => /^colour/.test(act)), coloring.map((act) => `${act}/0`))
  })
})

test('a puzzle opened with moves to redo is not recolored, and Redo keeps them all', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'], ALL_UNDONE)
    assert.deepEqual(page.colours(), [[], []])
    assert.deepEqual(page.puzzle.redoStack, ALL_UNDONE.redo)
  })
})

// The next digit's color tells the mode in force.
test('a puzzle with no digits, opened with moves to redo, keeps the saved mode', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open([''], { redo: ['value:4'], replay: ['vl:4/0', 'ud/0'] })
    page.app.select(page.puzzle.cells)
    page.app.act({ type: 'value', arg: '1' })
    assert.deepEqual(page.colours(), [[LOW]])
  })
})

test('a puzzle opened with only selections to redo is colored', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'], { redo: ['sl:r1c1'], replay: ['sl:r1c1/0', 'ud/0'] })
    assert.deepEqual(page.colours(), [[LOW], [HIGH]])
  })
})

const undoPastRestart = (page) => {
  page.app.preRestartSavedProgress = { replay: 'kept' }
  page.puzzle.undoStack.length = 0
  page.restart()
  page.puzzle.undoStack.length = 0
  page.app.act({ type: 'undo' })
}

test('the board an Undo past a Restart loads is not colored as a puzzle opened, in a group of its own', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'])
    undoPastRestart(page)
    // The board from before the Restart, ending in the Restart's clears.
    page.puzzle.cells.forEach((cell) => { cell.colours = [] })
    page.puzzle.undoStack.push('groupstart', 'clear:0', 'groupend')
    page.puzzle.replayStack.push('gs/0', 'cl:0/0', 'ge/0')
    page.app.calls.length = 0
    page.progressLoaded()
    assert.deepEqual(page.colours(), [[LOW], [HIGH]])
    assert.deepEqual(page.app.calls.filter((call) => /^group/.test(call)), [])
    assert.equal(page.puzzle.undoStack.at(-1), 'groupend', 'the coloring joins the clears\' step')
  })
})

test('a puzzle that loads in place of the board an Undo past a Restart asked for is colored as any puzzle opened', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'])
    undoPastRestart(page)
    page.open(['9', '9'])
    assert.deepEqual(page.colours(), [[HIGH], [HIGH]])
    assert.deepEqual(page.puzzle.undoStack, [])
  })
})
