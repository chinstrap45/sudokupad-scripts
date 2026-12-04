import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trackClosing } from './track-closing.mjs'

test('trackClosing resolves allClosed only once every target it opened has finished closing', async () => {
  const events = []
  let finishClose
  const targets = [{ close: async () => { events.push('closed first') } }, { close: () => new Promise((/** @type {(value?: unknown) => void} */ resolve) => { finishClose = () => { events.push('closed second'); resolve() } }) }]
  const tracked = trackClosing(async () => targets.shift())
  const first = await tracked.open()
  const second = await tracked.open()
  const settled = tracked.allClosed().then(() => events.push('all closed'))
  await first.close()
  const closing = second.close()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(events, ['closed first'])
  finishClose()
  await closing
  await settled
  assert.deepEqual(events, ['closed first', 'closed second', 'all closed'])
})

test('trackClosing counts a target still opening: allClosed waits for its close, and an open that fails holds nothing up', async () => {
  let finishOpen
  const opens = [new Promise((resolve) => { finishOpen = resolve }), Promise.reject(new Error('no page'))]
  const tracked = trackClosing(() => opens.shift())
  const opening = tracked.open()
  const failed = assert.rejects(tracked.open(), /no page/)
  let done = false
  const settled = tracked.allClosed().then(() => { done = true })
  await failed
  const target = { close: async () => {} }
  finishOpen(target)
  await opening
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(done, false)
  await target.close()
  await settled
  assert.equal(done, true)
})
