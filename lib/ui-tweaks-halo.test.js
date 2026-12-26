import test from 'node:test'
import assert from 'node:assert/strict'
import { UI_TWEAKS_STYLE_IDS, HALO_LAYER_ID, MARK_GROUPS, HALO_GROUP_ORDER } from './ui-tweaks-halo.js'

test('the names are the ones UI Tweaks writes into the page', () => {
  assert.deepEqual(UI_TWEAKS_STYLE_IDS, ['ui-tweaks-style', 'ui-tweaks-halo-style'])
  assert.equal(HALO_LAYER_ID, 'ui-tweaks-halo-layer')
})

test('the halo is laid out center marks first, SudokuPad draws the corner marks first', () => {
  assert.deepEqual(MARK_GROUPS, ['cell-pencilmarks', 'cell-candidates'])
  assert.deepEqual(HALO_GROUP_ORDER, ['cell-candidates', 'cell-pencilmarks'])
})
