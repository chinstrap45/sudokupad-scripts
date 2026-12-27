import test from 'node:test'
import assert from 'node:assert/strict'
import { boxAround } from './box-around.js'

test('boxAround holds every box, whichever reaches furthest on each side', () => {
  assert.deepEqual(boxAround([{ x: 0, y: 0, width: 10, height: 10 }, { x: -3, y: 4, width: 5, height: 20 }]), { x: -3, y: 0, width: 13, height: 24 })
  assert.deepEqual(boxAround([{ x: 1, y: 2, width: 3, height: 4 }]), { x: 1, y: 2, width: 3, height: 4 })
})
