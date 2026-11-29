'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

const { RELEASE_EVENTS, dropUntilPressEnds } = loadLib(['press-end'], ['RELEASE_EVENTS', 'dropUntilPressEnds'])

// Listeners run in the order added; a stopped event reaches no later one, a listener added during a dispatch waits for the next event, and a removed one no longer runs.
const fakeTarget = () => {
  const listeners = []
  return {
    listeners,
    addEventListener: (type, fn, capture) => listeners.push({ type, fn, capture }),
    removeEventListener: (type, fn, capture) => {
      const at = listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture)
      if (at >= 0) listeners.splice(at, 1)
    },
    fire (type) {
      const event = { type, stopped: false, defaultPrevented: false, preventDefault () { this.defaultPrevented = true }, stopImmediatePropagation () { this.stopped = true } }
      for (const l of [...listeners].filter((x) => x.type === type)) { if (!event.stopped && listeners.includes(l)) l.fn(event) }
      return event
    }
  }
}
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0))

test('every listed event is stopped and its default prevented', () => {
  const target = fakeTarget()
  dropUntilPressEnds(['click', 'mouseup'], target)
  for (const type of ['click', 'mouseup']) {
    const event = target.fire(type)
    assert.equal(event.stopped, true, type)
    assert.equal(event.defaultPrevented, true, type)
  }
})

test('an event outside the list reaches the page', () => {
  const target = fakeTarget()
  dropUntilPressEnds(['click'], target)
  assert.equal(target.fire('mouseup').stopped, false)
})

test('it ends at the press\'s own release: that release and the click after it are dropped, a later click is not', async () => {
  const target = fakeTarget()
  dropUntilPressEnds(['pointerup', 'click'], target)
  assert.equal(target.fire('pointerup').stopped, true)
  assert.equal(target.fire('click').stopped, true, 'the click follows its release in the same task')
  await nextTask()
  assert.equal(target.fire('click').stopped, false, 'a click a key makes is left alone')
  assert.deepEqual(target.listeners, [])
})

test('a pointercancel ends it like a pointerup', async () => {
  const target = fakeTarget()
  dropUntilPressEnds(['click'], target)
  target.fire('pointercancel')
  await nextTask()
  assert.equal(target.fire('click').stopped, false)
  assert.deepEqual(target.listeners, [])
})

test('the next press ends it when no release came', () => {
  const target = fakeTarget()
  dropUntilPressEnds(['click'], target)
  target.fire('pointerdown')
  assert.deepEqual(target.listeners, [])
  assert.equal(target.fire('click').stopped, false)
})

test('the release events are the four that end a press', () => {
  assert.deepEqual(RELEASE_EVENTS, ['pointerup', 'pointercancel', 'mouseup', 'touchend'])
})
