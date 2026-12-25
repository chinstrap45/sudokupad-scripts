// A file of its own: once a test calls `holdStarts()`, `boot.js` is inside the Megapack for good.
import test from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './boot.js'

const counter = () => { const calls = { count: 0 }; return { calls, start: () => { calls.count++ } } }

test('launch starts a script that is alone at once, and one that is a part of the Megapack waits for the Megapack\'s say', () => {
  const attributes = new Map()
  Object.assign(globalThis, {
    document: {
      readyState: 'loading',
      documentElement: { getAttribute: (name) => attributes.get(name) ?? null, setAttribute: (name, value) => attributes.set(name, value) },
      addEventListener () {}
    }
  })
  const { calls, start } = counter()
  attributes.set('data-megapack-parts', 'dark-page penpa-redirect')
  launch('dark-page', start)
  assert.equal(calls.count, 0, 'a copy of a part the Megapack runs started')
  launch('penpa-redirect', start, { alone: true })
  assert.equal(calls.count, 1, 'a script that is alone waited')
  launch('text-anywhere', start)
  assert.equal(calls.count, 2, 'a part the Megapack does not run waited')
})
