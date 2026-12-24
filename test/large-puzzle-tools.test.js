'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { pageStandIn } = require('./page-stand-in.js')
const { withScript } = require('./unit-start.js')
const { scriptFromSrc } = require('./script-from-src.js')
const script = require('../src/large-puzzle-tools/large-puzzle-tools.js')

const FILE = 'large-puzzle-tools.user.js'
const tick = () => new Promise((resolve) => setTimeout(resolve, 20))

// A SudokuPad that keeps its data and settings in plain objects and has the Large Puzzle feature's three methods, each counting its calls.
function sudokupad ({ data = {}, settings = {}, refuseSetting = false } = {}) {
  const calls = { setSetting: [], saved: 0, moves: 0, transforms: 0, added: [] }
  const feature = { zoomLevel: 1, panPos: [0, 0], handleMousemove () { calls.moves++ }, handleZoomInOut () {}, updateTransform () { calls.transforms++ } }
  return {
    calls,
    feature,
    data,
    settings,
    Framework: {
      getApp: () => Promise.resolve({}),
      getData: (key) => (key in data ? data[key] : null),
      setData: (key, value) => { data[key] = value },
      removeData: (key) => { delete data[key] },
      getSetting: (key) => settings[key],
      setSetting: (key, value) => {
        calls.setSetting.push([key, value])
        if (refuseSetting) throw new Error('refused')
        settings[key] = value
      },
      saveSettings: () => { calls.saved++ },
      addSetting: (setting) => calls.added.push(setting.name),
      showDialog () {},
      closeDialog () {},
      features: { largepuzzle: feature },
      app: {}
    }
  }
}

/** @returns {Promise<string[]>} the script's warnings */
async function run (page) {
  const stand = pageStandIn()
  return /** @type {Promise<string[]>} */ (withScript(scriptFromSrc(FILE), { ...stand, Framework: page.Framework }, async ({ warnings }) => {
    await tick()
    return warnings
  }))
}

test('the first run turns Test Large Puzzle UI on and saves the marker', async () => {
  const page = sudokupad()
  await run(page)
  assert.deepEqual(page.calls.setSetting, [[script.LARGE_PUZZLE, true]])
  assert.equal(page.settings[script.LARGE_PUZZLE], true)
  assert.equal(page.data[script.TURNED_ON_KEY], true)
  assert.equal(page.calls.saved, 1, 'the setting is saved at once, not 500 ms later')
})

test('a later run never turns the setting on again, so one the solver turned off stays off', async () => {
  const page = sudokupad({ data: { [script.TURNED_ON_KEY]: true }, settings: { [script.LARGE_PUZZLE]: false } })
  await run(page)
  assert.deepEqual(page.calls.setSetting, [])
  assert.equal(page.settings[script.LARGE_PUZZLE], false)
})

test('a turn-on SudokuPad refuses leaves no marker, so the next run tries again, and the script goes on', async () => {
  const page = sudokupad({ refuseSetting: true })
  const warnings = await run(page)
  assert.equal(script.TURNED_ON_KEY in page.data, false)
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: large puzzle setting skipped')), warnings.join('\n'))
  assert.deepEqual(page.calls.added.length, 1, 'the settings entry is still added')
})

test('the board lock stops a drag move at zoom 1 and lets it through zoomed in', async () => {
  const page = sudokupad()
  await run(page)
  page.feature.handleMousemove()
  assert.equal(page.calls.moves, 0)
  page.feature.zoomLevel = 2
  page.feature.handleMousemove()
  assert.equal(page.calls.moves, 1)
})

test('a SudokuPad without the feature turns the board lock off and the rest goes on', async () => {
  const page = sudokupad()
  delete page.Framework.features.largepuzzle.handleMousemove
  // With no getApp the late feature has nothing to wait for.
  delete page.Framework.getApp
  const warnings = await run(page)
  assert.ok(warnings.some((warning) => warning.startsWith('large-puzzle-tools: board lock skipped')), warnings.join('\n'))
  assert.equal(page.settings[script.LARGE_PUZZLE], true)
  assert.equal(page.calls.added.length, 1)
})

test('only a missing marker turns the setting on', () => {
  assert.equal(script.turnsOnNow(null), true)
  assert.equal(script.turnsOnNow(undefined), true)
  assert.equal(script.turnsOnNow(true), false)
})

test('the dialog says when Test Large Puzzle UI is off', () => {
  assert.match(script.largePuzzleNote(false), /Test Large Puzzle UI is off/)
  assert.doesNotMatch(script.largePuzzleNote(true), /off/)
})
