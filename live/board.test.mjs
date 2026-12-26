import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { undoAll } from './board.mjs'

/** @type {(depth: { now: number }) => any} */
const pageWithDepth = (depth) => ({ evaluate: async () => depth.now, locator: () => ({ count: async () => 0 }), click: async () => { depth.now -= 1 } })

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

  // Text Anywhere: an Undo with a note open closes it and takes its typing back, so the stack is as long as it was (ADR 0010).
  it('finishes an open note first, since an Undo with a note open leaves the depth as it was', async () => {
    const note = { open: true, depth: 2 }
    const page = {
      evaluate: async () => note.depth,
      locator: () => ({ count: async () => note.open ? 1 : 0 }),
      keyboard: { press: async () => { if (note.open) { note.open = false; note.depth += 1 } } },
      click: async () => { if (note.open) note.open = false; else note.depth -= 1 }
    }
    await undoAll(page)
    assert.equal(note.depth, 0)
  })
})
