import test from 'node:test'
import assert from 'node:assert/strict'
import { GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID, GRID_LABELS_CLASS_PREFIX, GRID_LABELS_SELECTION_CLASSES } from './grid-labels-marks.js'

test('the names are the ones the stream rig and the page styles read', () => {
  assert.equal(GRID_LABELS_GROUP_ID, 'adjustable-grid-labels')
  assert.equal(GRID_LABELS_NUMBERS_ID, 'adjustable-grid-labels-numbers')
  assert.equal(GRID_LABELS_CLASS_PREFIX, 'adjustable-grid-labels-')
  assert.deepEqual(GRID_LABELS_SELECTION_CLASSES, ['adjustable-grid-labels-band', 'adjustable-grid-labels-name'])
})
