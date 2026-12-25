import test from 'node:test'
import assert from 'node:assert/strict'
import { switchRow, rangeRow, choiceRow, rowRules } from './dialog-rows.js'

test('a switch row is a labelled checkbox named by its data-option, with its hint under the label', () => {
  assert.equal(switchRow('x-', { id: 'on', label: 'On', hint: 'Hint.' }), '<label class="x-option"><input type="checkbox" class="setting-toggle" data-option="on"><span>On<small>Hint.</small></span></label>')
})

test('a row with an empty hint has no line under its name', () => {
  assert.doesNotMatch(switchRow('x-', { id: 'on', label: 'On', hint: '' }), /<small/)
})

test('a slider row takes its range from the slider, and a star only when asked', () => {
  const slider = { name: 'size', label: 'Size', hint: 'Hint.', range: { min: 120, max: 400, step: 10 } }
  assert.match(rangeRow('x-', slider), /<input type="range" class="x-range" data-option="size" min="120" max="400" step="10"><output data-readout="size"><\/output>/)
  assert.doesNotMatch(rangeRow('x-', slider), /\*/)
  assert.match(rangeRow('x-', { ...slider, star: true }), /<span>Size \*<\/span>/)
})

test('a choice row has one option per pair', () => {
  assert.match(choiceRow('x-', 'corner', 'Corner', [['a', 'A'], ['b', 'B']]), /<select data-option="corner"><option value="a">A<\/option><option value="b">B<\/option><\/select>/)
})

test('the rules are scoped to the editor and the prefix', () => {
  for (const rule of rowRules('#e', 'x-')) assert.match(rule, /^#e \.x-/)
})
