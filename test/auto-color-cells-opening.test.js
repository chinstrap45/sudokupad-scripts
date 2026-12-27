'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { withScript } = require('./unit-start.js')
const { scriptFromSrc } = require('./script-from-src.js')
const { pageStandIn } = require('./page-stand-in.js')

// Digit 1 takes key 6 (the preloaded Low/5/High) and 9 key q.
const LOW = '6'
const HIGH = 'q'

// A board of one row of givens, with SudokuPad's stacks and events, that the real script colors.
function fakeSudokuPad ({ mode = { on: true } } = {}) {
  const handlers = {}
  const appHandlers = {}
  const saved = { ColorByDigit_ticks: mode }
  const saves = []
  const acted = []
  const listen = (map) => (type, fn) => { (map[type] ??= []).push(fn) }
  const fire = (map, type) => [...(map[type] ?? [])].forEach((fn) => fn(type))
  const puzzle = {
    cells: [],
    selectedCells: [],
    undoStack: [],
    redoStack: [],
    replayStack: [],
    stateStack: [],
    createState: () => ({ actions: 0 }),
    logReplayAct (act) { puzzle.replayStack.push(`${act}/0`); puzzle.saveProgress() },
    replayPlay: () => {},
    saveProgress: (force) => { saves.push(force) },
    isCompleted: () => false,
    on: listen(handlers),
    addEventListener: listen(handlers),
    removeEventListener: (type, fn) => { handlers[type] = handlers[type].filter((each) => each !== fn) }
  }
  const app = {
    puzzle,
    /** @param {{ type: string, arg?: string }} action */
    act ({ type, arg }) {
      if (type === 'undo' || type === 'redo') return
      acted.push(type)
      for (const cell of puzzle.selectedCells) {
        if (type === 'colour') cell.colours = cell.colours.includes(arg) ? cell.colours.filter((key) => key !== arg) : [...cell.colours, arg]
        if (type === 'clear') cell.colours = []
      }
      puzzle.redoStack.length = 0
      puzzle.undoStack.push(`${type}:${arg}`)
      puzzle.logReplayAct(`${type}:${arg}`)
    },
    check: () => [],
    select: (cells) => { puzzle.selectedCells.push(...cells) },
    deselect: () => { puzzle.selectedCells.length = 0 },
    on: listen(appHandlers),
    refreshControls: () => {}
  }
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: (key) => saved[key] ?? null,
    setData (key, value) { saved[key] = value },
    removeData (key) { delete saved[key] },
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
    acted,
    saved,
    restart: () => fire(appHandlers, 'restarted'),
    progressLoaded: () => fire(handlers, 'progressloaded'),
    // SudokuPad builds the new board and says 'loaded', plays the saved progress, then says 'progressloaded'.
    open (givens, { colours = givens.map(() => []), undo = [], redo = [], replay = [] } = {}) {
      puzzle.cells = givens.map((given, col) => ({ row: 0, col, given, value: '', colours: [], propVisible: () => false, propGet: () => [] }))
      for (const stack of [puzzle.undoStack, puzzle.redoStack, puzzle.replayStack]) stack.length = 0
      fire(handlers, 'loaded')
      puzzle.cells.forEach((cell, i) => { cell.colours = colours[i] })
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
    assert.deepEqual(page.puzzle.undoStack.filter((act) => /^colour/.test(act)), [`colour:${LOW}`, `colour:${HIGH}`])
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

test('a puzzle opened with only selections to redo is colored', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'], { redo: ['sl:r1c1'], replay: ['sl:r1c1/0', 'ud/0'] })
    assert.deepEqual(page.colours(), [[LOW], [HIGH]])
  })
})

test('the board an Undo past a Restart loads is not colored as a puzzle opened, in a group of its own', () => {
  const page = fakeSudokuPad()
  return page.run(() => {
    page.open(['1', '9'])
    page.app.preRestartSavedProgress = { replay: 'kept' }
    page.puzzle.undoStack.length = 0
    page.restart()
    page.puzzle.undoStack.length = 0
    page.app.act({ type: 'undo' })
    // The board from before the Restart, ending in the Restart's clears.
    page.puzzle.cells.forEach((cell) => { cell.colours = [] })
    page.puzzle.undoStack.push('groupstart', 'clear:0', 'groupend')
    page.puzzle.replayStack.push('gs/0', 'cl:0/0', 'ge/0')
    page.acted.length = 0
    page.progressLoaded()
    assert.deepEqual(page.colours(), [[LOW], [HIGH]])
    assert.deepEqual(page.acted.filter((type) => /^group/.test(type)), [])
    assert.equal(page.puzzle.undoStack.at(-1), 'groupend', 'the coloring joins the clears\' step')
  })
})
