import assert from 'node:assert/strict'
import test from 'node:test'
import { progressKey, savedTime } from './saved-progress.js'

test('a saved progress is under its puzzle id, and says when it was saved', () => {
  assert.equal(progressKey('abc'), 'progress_abc')
  assert.equal(savedTime('{"puzzleId":"abc","time":5,"replay":""}'), 5)
})

test('a saved progress whose time is missing, no number or unreadable has none', (t) => {
  t.mock.method(console, 'warn', () => {})
  for (const text of ['{}', '{"time":"5"}', '{"time":null}', '7', '{']) assert.equal(savedTime(text), null, text)
})
