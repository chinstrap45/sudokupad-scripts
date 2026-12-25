import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addToPartsNote, announceParts, copiesIdle, copiesRunning, NOTE_KEY, PARTS_ATTRIBUTE, readPartsNote, startUnlessMegapack } from './separate-copy.js'

// A page with a root, a state, and the listeners it holds until the page's scripts have started.
function makePage (readyState = 'loading') {
  const attributes = new Map()
  const listeners = []
  const doc = {
    readyState,
    documentElement: {
      getAttribute: (name) => attributes.get(name) ?? null,
      setAttribute: (name, value) => attributes.set(name, value)
    },
    addEventListener: (type, listener) => { if (type === 'DOMContentLoaded') listeners.push(listener) }
  }
  const items = new Map()
  const storage = { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) }
  const scriptsStarted = () => { doc.readyState = 'interactive'; listeners.splice(0).forEach((listener) => listener()) }
  return { doc, storage, scriptsStarted }
}
const startLog = (page, id) => {
  const log = []
  startUnlessMegapack(id, () => log.push('start'), page)
  return log
}

test('a copy with no note starts at once, with no wait', () => {
  const page = makePage()
  assert.deepEqual(startLog(page, 'dark-page'), ['start'])
  assert.deepEqual(copiesRunning(page.doc), ['dark-page'])
})

test('a copy that starts after the Megapack announced its part stays idle and says so', () => {
  const page = makePage()
  announceParts({ note: ['dark-page'], running: ['dark-page'] }, page)
  assert.deepEqual(startLog(page, 'dark-page'), [])
  assert.deepEqual(copiesIdle(page.doc), ['dark-page'])
  assert.deepEqual(copiesRunning(page.doc), [])
})

test('a copy that finds its part in the note waits, and stays idle when the Megapack shows itself first', () => {
  const page = makePage()
  page.storage.setItem(NOTE_KEY, JSON.stringify(['dark-page']))
  const log = startLog(page, 'dark-page')
  assert.deepEqual(log, [])
  announceParts({ note: ['dark-page'], running: ['dark-page'] }, page)
  page.scriptsStarted()
  assert.deepEqual(log, [])
  assert.deepEqual(copiesIdle(page.doc), ['dark-page'])
})

test('a copy that waits starts once the page\'s scripts have started with no Megapack, and clears its part of the note', () => {
  const page = makePage()
  page.storage.setItem(NOTE_KEY, JSON.stringify(['dark-page', 'text-anywhere']))
  const log = startLog(page, 'dark-page')
  assert.deepEqual(log, [])
  page.scriptsStarted()
  assert.deepEqual(log, ['start'])
  assert.deepEqual(readPartsNote(page.storage), ['text-anywhere'])
  // The next load has no note for it, so it starts with no wait.
  assert.deepEqual(startLog(makePageWith(page.storage), 'dark-page'), ['start'])
})
const makePageWith = (storage) => Object.assign(makePage(), { storage })

test('a part the Megapack holds back is in the note but not on the page, so its copy starts', () => {
  const page = makePage('interactive')
  announceParts({ note: ['dark-page'], running: [] }, page)
  assert.equal(page.doc.documentElement.getAttribute(PARTS_ATTRIBUTE), '')
  assert.deepEqual(startLog(page, 'dark-page'), ['start'])
})

test('a note about another part, or one that is not a list, makes no copy wait', () => {
  for (const note of [JSON.stringify(['text-anywhere']), '{"dark-page":true}', 'not json']) {
    const page = makePage()
    page.storage.setItem(NOTE_KEY, note)
    assert.deepEqual(startLog(page, 'dark-page'), ['start'])
  }
})

test('a page that refuses storage has no note, and a copy starts at once', () => {
  const page = makePage()
  const refusing = { getItem () { throw new Error('denied') }, setItem () { throw new Error('denied') } }
  const log = []
  startUnlessMegapack('dark-page', () => log.push('start'), { doc: page.doc, storage: refusing })
  assert.deepEqual(log, ['start'])
  assert.doesNotThrow(() => announceParts({ note: ['dark-page'], running: [] }, { doc: page.doc, storage: refusing }))
})

test('a page with no root yet tells the Megapack and a copy in the order they asked', () => {
  const page = makePage()
  const root = page.doc.documentElement
  page.doc.documentElement = null
  const watchers = []
  Object.assign(globalThis, { MutationObserver: class { constructor (callback) { this.callback = callback } observe () { watchers.push(this) } disconnect () {} } })
  const log = []
  announceParts({ note: ['dark-page'], running: ['dark-page'] }, page)
  startUnlessMegapack('dark-page', () => log.push('start'), page)
  startUnlessMegapack('text-anywhere', () => log.push('other'), page)
  assert.deepEqual(log, [], 'nothing starts before there is a root')
  page.doc.documentElement = root
  watchers.forEach((watcher) => watcher.callback())
  assert.deepEqual(log, ['other'])
  assert.deepEqual(copiesIdle(page.doc), ['dark-page'])
})

test('parts switched on by the first run join the note, so a copy of one waits for the Megapack on the next load', () => {
  const page = makePage()
  announceParts({ note: ['ui-tweaks'], running: [] }, page)
  addToPartsNote(['dark-page', 'ui-tweaks'], page)
  assert.deepEqual(readPartsNote(page.storage), ['ui-tweaks', 'dark-page'])
})
