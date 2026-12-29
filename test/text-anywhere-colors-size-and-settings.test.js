'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const textAnywhere = require('../src/text-anywhere/text-anywhere.js')
const { HELD_RAMP_MS, HELD_REPEAT_MS, HELD_SLIDER_MAX_STEPS, heldSliderSteps } = require('../lib/panel.js')

// Blind to real SudokuPad: the hold-to-repeat on the real button, and a drag on the board are `npm run test:live`'s.
test('a new note\'s size follows the cell size against a 9x9, and holding + or - repeats faster as it is held, up to a cap', () => {
  const { newNoteWidth, textSizeFor, DEFAULT_WIDTH, REFERENCE_GRID } = textAnywhere
  assert.equal(REFERENCE_GRID, 9)
  assert.equal(newNoteWidth(DEFAULT_WIDTH, 9), DEFAULT_WIDTH)
  const inCells = (grid) => textSizeFor(newNoteWidth(DEFAULT_WIDTH, grid)) / grid
  for (const grid of [4, 16]) assert.ok(Math.abs(inCells(grid) / inCells(9) - 1) < 0.2, `${grid}x${grid}`)
  assert.ok(newNoteWidth(DEFAULT_WIDTH, 4) < DEFAULT_WIDTH && newNoteWidth(DEFAULT_WIDTH, 16) > DEFAULT_WIDTH)
  assert.equal(heldSliderSteps(HELD_REPEAT_MS - 1), 0, 'a short press is one step, taken on the press')
  assert.equal(heldSliderSteps(HELD_REPEAT_MS), 1)
  const ticks = [HELD_REPEAT_MS, HELD_RAMP_MS / 2, HELD_RAMP_MS, HELD_RAMP_MS * 2].map(heldSliderSteps)
  assert.ok(ticks.every((steps, i) => i === 0 || steps >= ticks[i - 1]) && ticks.at(-1) > ticks[0], `${ticks}`)
  assert.equal(HELD_SLIDER_MAX_STEPS > 1, true)
  assert.equal(heldSliderSteps(HELD_RAMP_MS * 10), HELD_SLIDER_MAX_STEPS)
})
