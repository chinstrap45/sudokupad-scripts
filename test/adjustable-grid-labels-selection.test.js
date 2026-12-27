'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { nextPress, followsAct, NO_PRESS } = require('../src/adjustable-grid-labels/selection.js')

const A = { r: 2, c: 3 }
const B = { r: 5, c: 5 }
const held = { pressed: A, tool: 'pen' }

// Each row: the last press, an event, and the press that follows it.
/** @type {any[][]} */
const TABLE = [
  ['a press on a cell marks it, under the tool it was made with', NO_PRESS, { kind: 'press', spot: A, tool: 'select' }, { pressed: A, tool: 'select' }],
  ['a press outside every cell clears the mark', held, { kind: 'press', spot: null, tool: 'pen' }, { pressed: null, tool: 'pen' }],
  ['a pen mark moves the mark to the spot the pen snapped to', held, { kind: 'act', type: 'pen', pen: true, spot: B }, { pressed: B, tool: 'pen' }],
  ['a pen mark with no spot keeps the mark', held, { kind: 'act', type: 'pen', pen: true, spot: null }, held],
  ['a select inside a pen mark\'s own act group keeps the mark', held, { kind: 'act', type: 'select', pen: true, inGroup: true }, held],
  ['a select outside a group replaces the mark under the pen', held, { kind: 'act', type: 'select', pen: true, inGroup: false }, { pressed: null, tool: 'pen' }],
  ['a deselect under the pen keeps the mark', held, { kind: 'act', type: 'deselect', pen: true }, held],
  ['a deselect under a tool that selects drops the mark', { pressed: A, tool: 'select' }, { kind: 'act', type: 'deselect', pen: false }, { pressed: null, tool: 'select' }],
  ['an undo under a tool that selects drops the mark', { pressed: A, tool: 'select' }, { kind: 'act', type: 'undo', pen: false }, { pressed: null, tool: 'select' }],
  ['an act of another kind changes nothing', held, { kind: 'act', type: 'value', pen: false }, held],
  ['forgetting drops the mark and keeps the tool', held, { kind: 'forget' }, { pressed: null, tool: 'pen' }],
  ['a change of tool drops the mark', held, { kind: 'tool', held: false, tool: 'select' }, { pressed: null, tool: 'pen' }],
  ['the same tool again keeps the mark', held, { kind: 'tool', held: false, tool: 'pen' }, held],
  ['a tool a held key puts on keeps the mark', held, { kind: 'tool', held: true, tool: 'select' }, held]
]
for (const [name, last, event, next] of TABLE) {
  test(`the last press: ${name}`, () => assert.deepEqual(nextPress(last, event), next))
}

test('only a pen mark under the pen and a selection act move the highlight', () => {
  assert.equal(followsAct(true, 'pen'), true)
  assert.equal(followsAct(false, 'pen'), false)
  for (const type of ['select', 'deselect', 'undo', 'redo']) assert.equal(followsAct(false, type), true, type)
  assert.equal(followsAct(true, 'value'), false)
  assert.equal(followsAct(false, undefined), false)
})
