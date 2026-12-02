'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { setTimeout: sleep } = require('node:timers/promises')
const { loadLib } = require('../test/load-lib.js')
const { fakeWindow } = require('../test/fake-window.js')

const { dropUntilPressEnds } = loadLib(['press-end'], ['dropUntilPressEnds'])

const nextTask = () => sleep(0)

test('every listed event is stopped and its default prevented', () => {
  const target = fakeWindow()
  dropUntilPressEnds(['click', 'mouseup'], target)
  for (const type of ['click', 'mouseup']) {
    const event = target.fire(type)
    assert.equal(event.stopped, true, type)
    assert.equal(event.defaultPrevented, true, type)
  }
})

test('an event outside the list reaches the page', () => {
  const target = fakeWindow()
  dropUntilPressEnds(['click'], target)
  assert.equal(target.fire('mouseup').stopped, false)
})

test('it ends at the press\'s own release: that release and the click after it are dropped, a later click is not', async () => {
  const target = fakeWindow()
  dropUntilPressEnds(['pointerup', 'click'], target)
  assert.equal(target.fire('pointerup').stopped, true)
  assert.equal(target.fire('click').stopped, true, 'the click follows its release in the same task')
  await nextTask()
  assert.equal(target.fire('click').stopped, false, 'a click a key makes is left alone')
  assert.deepEqual(target.listeners, [])
})

test('a pointercancel ends it like a pointerup', async () => {
  const target = fakeWindow()
  dropUntilPressEnds(['click'], target)
  target.fire('pointercancel')
  await nextTask()
  assert.equal(target.fire('click').stopped, false)
  assert.deepEqual(target.listeners, [])
})

test('the next press ends it when no release came', () => {
  const target = fakeWindow()
  dropUntilPressEnds(['click'], target)
  target.fire('pointerdown')
  assert.deepEqual(target.listeners, [])
  assert.equal(target.fire('click').stopped, false)
})
