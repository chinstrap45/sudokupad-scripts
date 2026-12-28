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
const FIRST_RUN = 1000
const settled = () => new Promise((resolve) => setImmediate(resolve))
const RAN_BEFORE = { ColorByDigit_ticks: { on: true }, ColorByDigit_layerSince: FIRST_RUN }

// `mockApp`'s board as the script meets SudokuPad's openings. `saved` is what SudokuPad has saved for the script.
/** @param {Record<string, unknown>} [saved] */
function fakeSudokuPad (saved = RAN_BEFORE) {
  const app = mockApp([])
  const { puzzle } = app
  const stored = { ...saved }
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: (key) => stored[key] ?? null,
    setData (key, value) { stored[key] = value },
    removeData () {},
    addControlButton () {},
    addSetting () {},
    showDialog () {},
    closeDialog () {},
    app: { tools: { colour: {} } }
  }
  const page = {
    app,
    puzzle,
    stored,
    /** @param {number | null | undefined} time When SudokuPad saved the puzzle's progress; null for none saved, undefined for one that does not say. */
    saveProgress (time) {
      if (time === null) globalThis.localStorage.removeItem('progress_made-up')
      else globalThis.localStorage.setItem('progress_made-up', JSON.stringify({ time, replay: '' }))
    },
    // SudokuPad builds the new board and says 'loaded', plays the saved progress, then says 'progressloaded'.
    async open (cells, { savedAt = /** @type {number | null | undefined} */ (null), redo = [] } = {}) {
      page.saveProgress(savedAt)
      app.emptyLayers()
      puzzle.cells = mockApp(cells.map(({ colours, ...cell }) => cell)).puzzle.cells
      puzzle.redoStack = []
      app.fire('loaded')
      page.load(cells, redo)
      await settled()
    },
    load (cells, redo = []) {
      cells.forEach(({ colours = [] }, i) => { puzzle.cells[i].colours = [...colours] })
      puzzle.redoStack = redo
      app.calls.length = 0
      app.fire('progressloaded')
    },
    colours: () => puzzle.cells.map((cell) => cell.colours.join()),
    /** @param {(warnings: string[]) => unknown} body @returns {Promise<any>} */
    run: (body) => {
      const { document, window } = pageStandIn()
      return withScript(scriptFromSrc('auto-color-cells.user.js'), { document: { ...document, ...app.boardDocument }, window, Framework }, async ({ warnings }) => {
        await settled()
        await body(warnings)
      })
    }
  }
  return page
}

const OLD_BOARD = [{ given: '1', colours: [LOW] }, { given: '9', colours: [HIGH] }, { colours: [LOW] }, { value: '2', colours: [LOW, '3'] }]
const TAKEN_OFF = ['groupstart', 'clear:colour', 'colour:3', 'groupend', 'save at once']

test('every puzzle opened in the tab shows its colors, the first one again after the others, and SudokuPad is asked for nothing', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    for (const [givens, want] of [[['1', '9'], [LOW, HIGH]], [['9', '9'], [HIGH, HIGH]], [['1', '9'], [LOW, HIGH]]]) {
      await page.open(givens.map((given) => ({ given })))
      assert.deepEqual([page.app.shown(), page.app.calls], [want, []])
    }
  })
})

test('a puzzle opened takes the mode saved since, as another tab may have', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    page.stored.ColorByDigit_ticks = { on: false }
    await page.open([{ given: '1' }])
    assert.deepEqual(page.app.shown(), [''])
  })
})

test('progress saved before the layer: the colors its digits ask for come off in one undo step, saved at once, and the player\'s stay', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    await page.open(OLD_BOARD, { savedAt: FIRST_RUN - 1 })
    assert.deepEqual(page.colours(), ['', '', LOW, '3'])
    assert.deepEqual(page.app.calls, TAKEN_OFF)
    assert.deepEqual(page.app.shown(), [LOW, HIGH, '', ''])
  })
})

test('the old colors come off with coloring off too, and the selection the progress left stays', async () => {
  const page = fakeSudokuPad({ ...RAN_BEFORE, ColorByDigit_ticks: { on: false } })
  await page.run(async () => {
    page.puzzle.selectedCells = []
    await page.open([{ given: '1' }])
    page.puzzle.selectedCells = [page.puzzle.cells[0]]
    page.app.fire('loaded')
    page.saveProgress(FIRST_RUN - 1)
    page.load([{ given: '1', colours: [LOW] }])
    assert.deepEqual([page.colours(), page.puzzle.selectedCells], [[''], [page.puzzle.cells[0]]])
  })
})

test('progress saved since, or that does not say when, or none, keeps every color', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    for (const savedAt of [FIRST_RUN, FIRST_RUN + 1, undefined, null]) {
      await page.open(OLD_BOARD, { savedAt })
      assert.deepEqual([page.colours(), page.app.calls], [[LOW, HIGH, LOW, `${LOW},3`], []], String(savedAt))
    }
  })
})

test('a board that fits no saved profile keeps every color, and nothing is saved', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    await page.open([{ given: '1', colours: ['4'] }, { given: '9', colours: ['4'] }, { value: '2', colours: [LOW] }], { savedAt: FIRST_RUN - 1 })
    assert.deepEqual([page.colours(), page.app.calls], [['4', '4', LOW], []])
  })
})

test('old progress with moves to redo keeps its colors and its Redos; one with only selections to redo does not', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    await page.open(OLD_BOARD, { savedAt: FIRST_RUN - 1, redo: ['vl:4'] })
    assert.deepEqual(page.app.calls, [])
    await page.open(OLD_BOARD, { savedAt: FIRST_RUN - 1, redo: ['sl:r1c1'] })
    assert.deepEqual(page.app.calls, TAKEN_OFF)
  })
})

test('a board that comes later into a puzzle already open, a replay file\'s or an Undo past a Restart\'s, keeps its colors', async () => {
  const page = fakeSudokuPad()
  await page.run(async () => {
    await page.open([{ given: '1' }], { savedAt: FIRST_RUN - 1 })
    page.load([{ given: '1', colours: [LOW] }])
    assert.deepEqual([page.colours(), page.app.calls], [[LOW], []])
  })
})

test('the first run is recorded once: now where an earlier version ran, and the start of time on a fresh install, whose saved colors are all the player\'s', async () => {
  const before = Date.now()
  // Each alone, as the oldest versions left them.
  const signs = { ColorByDigit_profiles: { v: 1, data: {} }, ColorByDigit_groups: [], ColorByDigit_ticks: { on: true }, ColorByDigit_mode: 'cell', ColorByDigit_auto: false, ColorByDigit_addedPreloads: true }
  for (const [key, value] of Object.entries(signs)) {
    const updated = fakeSudokuPad({ [key]: value })
    await updated.run(() => {})
    const since = Number(updated.stored.ColorByDigit_layerSince)
    assert.ok(since >= before && since <= Date.now(), `${key}: ${since}`)
  }
  const again = fakeSudokuPad({ ...RAN_BEFORE, ColorByDigit_layerSince: 5 })
  await again.run(() => {})
  assert.equal(again.stored.ColorByDigit_layerSince, 5)
  const fresh = fakeSudokuPad({})
  await fresh.run(async () => {
    await fresh.open(OLD_BOARD, { savedAt: 1 })
    assert.deepEqual(fresh.app.calls, [])
  })
  assert.equal(fresh.stored.ColorByDigit_layerSince, 0)
})

test('a first run that is not kept, or is no number, takes nothing off', async () => {
  const page = fakeSudokuPad({ ...RAN_BEFORE, ColorByDigit_layerSince: 'soon' })
  await page.run(async () => {
    await page.open(OLD_BOARD, { savedAt: FIRST_RUN - 1 })
    assert.deepEqual(page.app.calls, [])
  })
})

test('an error while the old colors come off leaves coloring on', async () => {
  const page = fakeSudokuPad()
  await page.run(async (warnings) => {
    page.app.act = () => { throw new Error('no act') }
    await page.open([{ given: '1', colours: [LOW] }, { given: '9' }, { given: '1', colours: [LOW] }], { savedAt: FIRST_RUN - 1 })
    assert.deepEqual(page.app.shown(), ['', HIGH, ''])
    assert.match(warnings.join('\n'), /old colors in saved puzzles skipped because SudokuPad changed: Error: no act/)
  })
})
