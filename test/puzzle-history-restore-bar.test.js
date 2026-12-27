'use strict'
// src/puzzle-history/restore-bar.js with a second page of the same puzzle: what that page saves reaches this one as `storage` events (#2224). The live
// tests in live/puzzle-history/ do the same with two real pages.
const test = require('node:test')
const assert = require('node:assert/strict')
const { gm, site, fill, reset } = require('./fake-gm-store.js')
const { LIMIT_BYTES } = require('../src/puzzle-history/budget.js')

const KEY = 'progress_abc'
const progress = (time, replay) => JSON.stringify({ puzzleId: 'abc', time, replay })
const three = 'vl:1,vl:2,vl:3'
const nine = 'vl:1,vl:2,vl:3,vl:4,vl:5,vl:6,vl:7,vl:8,vl:9'
const one = 'vl:7'
const THREE = progress(100, three)
const NINE = progress(200, nine)
const ONE = progress(300, one)
const replayIn = (text) => (text === undefined ? undefined : JSON.parse(text).replay)

// A page with the restore bar up over a three-digit backup.
async function pageWithBar (t, { before: earlier = (/** @type {any} */ backups) => {} } = {}) {
  const page = /** @type {any} */ (globalThis)
  const kept = { document: page.document, Framework: page.Framework, Replay: page.Replay, window: { ...page.window } }
  const backups = await import('../src/puzzle-history/backups.js')
  const { offerRestore } = await import('../src/puzzle-history/restore-bar.js')
  const listeners = {}
  const fire = (type, event) => (listeners[type] ?? []).forEach((fn) => fn(event))
  const element = () => {
    const el = { style: {}, setAttribute () {}, append () {}, insertBefore () {}, appendChild () {}, remove () {}, addEventListener: (type, fn) => { if (type === 'click') el.click = fn } }
    made.push(el)
    return el
  }
  /** @type {any[]} */
  const made = []
  const host = element()
  Object.assign(page, {
    document: { createElement: element, getElementById: () => host, head: host },
    Framework: { app: { puzzle: { puzzleId: 'abc' } } },
    Replay: { decode: (text) => ({ actions: text.split(',') }) }
  })
  Object.assign(page.window, {
    location: { href: 'https://sudokupad.app/abc', reload: () => fire('pagehide') },
    addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn) },
    removeEventListener () {}
  })
  t.after(() => {
    page.window = kept.window
    Object.assign(page, { document: kept.document, Framework: kept.Framework, Replay: kept.Replay })
    reset(backups)
  })
  gm.set(KEY, { v: 0, data: { text: THREE, time: 100 } })
  earlier(backups)
  const held = new Set()
  offerRestore(/** @type {any} */ ({ features: { restore: { bind: (fn) => fn } } }), { held })
  const press = (label) => made.find((el) => el.textContent === label || el.title === label).click()
  return {
    backups,
    restore: () => press('Restore'),
    retry: () => press('Retry'),
    dismiss: () => press('Dismiss'),
    // The other page answers its own bar, which this page is told nothing of.
    answeredElsewhere: () => backups.answerPending('abc'),
    savesElsewhere: (text) => {
      site.set(KEY, text)
      fire('storage', { key: KEY, newValue: text })
      // Every other value a page saves is heard too.
      fire('storage', { key: 'progress_def', newValue: ONE })
    },
    leave: () => fire('pagehide'),
    copiesElsewhere: () => backups.copier(new Set())(),
    said: () => made.map((el) => el.textContent).filter(Boolean),
    now: () => ({ site: replayIn(site.get(KEY)), backup: replayIn(backups.backupOf(KEY)?.text) })
  }
}

test('Restore gives what another page has restored and played on since, though the backup is behind it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('Restore gives the other page\'s progress also after a digit typed here was saved over it', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('with one page, Restore brings the backup back over a digit typed while the bar was up', async (t) => {
  const p = await pageWithBar(t)
  site.set(KEY, ONE)
  p.copiesElsewhere()
  p.restore()
  assert.deepEqual(p.now(), { site: three, backup: three })
})

test('Restore gives the other page\'s progress also after that page backed up a digit typed here', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  p.copiesElsewhere()
  assert.equal(p.now().backup, one)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('Restore gives the other page\'s progress for a copy dismissed before and offered again by a file', async (t) => {
  const p = await pageWithBar(t, {
    before: (backups) => {
      backups.rememberDismissed(KEY, 100)
      backups.markPending('abc', 100)
    }
  })
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('when the browser has no room for the other page\'s progress, Restore says so and Retry gives it', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  site.set(KEY, ONE)
  const { localStorage } = /** @type {any} */ (globalThis).window
  const { setItem } = localStorage
  t.after(() => { localStorage.setItem = setItem })
  localStorage.setItem = (key, text) => {
    if (text.length > THREE.length) throw new DOMException('full', 'QuotaExceededError')
    setItem(key, text)
  }
  p.restore()
  assert.deepEqual([p.now(), p.said().at(-1)], [{ site: one, backup: three }, 'Retry'])
  localStorage.setItem = setItem
  p.retry()
  assert.deepEqual(p.now(), { site: nine, backup: nine })
})

test('a digit another page typed under its own bar, not answered, does not replace the backup', async (t) => {
  const p = await pageWithBar(t)
  p.savesElsewhere(ONE)
  p.restore()
  assert.deepEqual(p.now(), { site: three, backup: three })
})

test('after × in another page and a new start there, Restore still brings back the backup', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.backups.rememberDismissed(KEY, 100)
  p.savesElsewhere(ONE)
  p.restore()
  assert.deepEqual(p.now(), { site: three, backup: three })
})

test('Restore gives the other page\'s progress when the full storage takes no newer backup', async (t) => {
  const p = await pageWithBar(t)
  p.answeredElsewhere()
  p.savesElsewhere(NINE)
  fill(p.backups, 0, LIMIT_BYTES)
  p.restore()
  assert.deepEqual(p.now(), { site: nine, backup: three })
})

test('a page left with its bar up leaves the other page\'s progress in place, unless a move was made on it', async (t) => {
  const p = await pageWithBar(t)
  p.leave()
  assert.equal(p.now().site, undefined, 'nothing saved elsewhere')
  p.savesElsewhere(NINE)
  // SudokuPad removes the key for a board with nothing on it, and saves a board of clicks alone.
  for (const left of [undefined, progress(300, 'sl:r1c1/0,sl:r1c2/0')]) {
    if (left === undefined) site.delete(KEY)
    else site.set(KEY, left)
    p.leave()
    assert.equal(p.now().site, nine, left)
  }
  site.set(KEY, ONE)
  p.leave()
  assert.equal(p.now().site, one)
  site.delete(KEY)
  p.dismiss()
  p.leave()
  assert.equal(p.now().site, undefined, 'the bar is answered')
})
