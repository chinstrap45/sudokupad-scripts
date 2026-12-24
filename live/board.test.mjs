// `undoAll` of board.mjs on a fake page: every press must change the undo stack's depth, or the step fails (#1905).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { undoAll } from './board.mjs'

/** @type {(depth: { now: number }) => any} */
const pageWithDepth = (depth) => ({ evaluate: async () => depth.now, click: async () => { depth.now -= 1 } })

describe('undoAll', () => {
  it('presses until the stack is empty', async () => {
    const depth = { now: 3 }
    await undoAll(pageWithDepth(depth))
    assert.equal(depth.now, 0)
  })

  it('uses the press it is given, and fails when a press leaves the depth as it was', async () => {
    const depth = { now: 2 }
    let presses = 0
    await assert.rejects(undoAll(pageWithDepth(depth), async () => { presses += 1 }), /an undo changes the undo stack/)
    assert.equal(presses, 1)
  })
})
