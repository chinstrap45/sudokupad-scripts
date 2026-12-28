'use strict'
// src/puzzle-history/restore-dialog.js: what an offer holds back, and what each answer writes. The dialog as a browser shows it, with its pictures and keys, is in live/puzzle-history/restore-dialog.live.mjs.
const test = require('node:test')
const assert = require('node:assert/strict')
const { gm, site, fill, reset } = require('./fake-gm-store.js')
const { LIMIT_BYTES } = require('../src/puzzle-history/budget.js')

const KEY = 'progress_abc'
const NOTES = 'svencodes_TextAnywhere_notes_abc'
const CHANGES = 'svencodes_TextAnywhere_changes_abc'
const progress = (time, replay) => JSON.stringify({ puzzleId: 'abc', time, replay })
const COPY = progress(100, 'vl:1,vl:2,vl:3')
const OTHER = progress(50, 'vl:7')
const NEW_PLAY = progress(900, 'vl:8,vl:9')
const env = (data) => ({ v: 0, data })

// Every window of the site: what one says on a channel reaches the others.
const channels = new Set()
class Channel {
  /** @param {string} name */
  constructor (name) { this.name = name; this.onmessage = null; channels.add(this) }
  postMessage (data) { for (const each of channels) if (each !== this && each.name === this.name) each.onmessage?.({ data }) }
  close () { channels.delete(this) }
}

/** @param {import('node:test').TestContext} t @param {{ copy?: string | null, saved?: string, mark?: number, before?: (backups: any) => void, counts?: boolean, channel?: typeof Channel | null, showModal?: () => void }} [options] */
async function openPage (t, { copy = COPY, saved, mark, before = () => {}, counts = true, channel = Channel, showModal = () => {} } = {}) {
  const page = /** @type {any} */ (globalThis)
  const kept = { document: page.document, Framework: page.Framework, window: { ...page.window } }
  const backups = await import('../src/puzzle-history/backups.js')
  const { offerRestore } = await import('../src/puzzle-history/restore-dialog.js')
  t.after(() => {
    Object.assign(page, kept)
    channels.clear()
    reset(backups)
  })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  if (copy !== null) gm.set(KEY, env({ text: copy, time: 100 }))
  if (saved !== undefined) site.set(KEY, saved)
  if (mark !== undefined) gm.set('loaded_copy_abc', env(mark))
  before(backups)

  const open = new Set()
  const element = () => {
    const el = { style: {}, attributes: {}, children: [], textContent: '', setAttribute (name, value) { el.attributes[name] = value }, append (...children) { el.children.push(...children) }, appendChild () {}, focus () {}, showModal, remove () { open.delete(el) }, get isConnected () { return open.has(el) }, get firstElementChild () { return el.children[0] } }
    return el
  }
  const listeners = {}
  const counters = { reloads: 0, saves: 0, stops: 0 }
  /** @type {any} */
  const puzzle = { puzzleId: 'abc', saveProgress () { counters.saves++ }, throttledSaveProgress: { stop () { counters.stops++ } }, on: (_, fn) => { puzzle.load = fn }, load () {} }
  const focus = { here: true }
  const listen = (type, fn, { signal }) => {
    (listeners[type] ??= new Set()).add(fn)
    signal.addEventListener('abort', () => listeners[type].delete(fn))
  }
  page.document = { hasFocus: () => focus.here, hidden: false, addEventListener: listen, createElement: element, getElementById: () => null, head: element(), body: { append: (el) => open.add(el) } }
  // Without a grid the moves cannot be played on a board, so there are no counts and no pictures.
  page.Framework = { app: { puzzle } }
  Object.assign(page.window, {
    location: { href: 'https://sudokupad.app/abc', reload: () => { counters.reloads++ } },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    BroadcastChannel: channel,
    addEventListener: listen
  })
  const skipped = []
  const skips = {}
  const feature = (name) => ({
    onSkip (fn) { skips[name] = fn },
    bind: (fn) => fn,
    run: (fn) => { try { return fn() } catch { skipped.push(name) } },
    wrap: (owner, method, body) => { const stock = owner[method]; owner[method] = (...args) => body(stock, ...args) }
  })
  const start = () => offerRestore(/** @type {any} */ ({ features: { restore: feature('restore'), restoreCounts: counts ? feature('counts') : { run () {} }, restorePictures: feature('pictures') } }))
  start()
  const texts = (el) => [el.textContent, ...el.children.flatMap(texts)].filter(Boolean)
  const fire = (type, init = {}) => {
    const event = { type, stopped: false, prevented: false, stopImmediatePropagation () { event.stopped = true }, preventDefault () { event.prevented = true }, target: { closest: () => null }, ...init }
    for (const fn of [...listeners[type] ?? []]) fn(event)
    return event
  }
  return {
    backups,
    focus,
    puzzle,
    counters,
    skipped,
    skips,
    fire,
    show: () => t.mock.timers.tick(300),
    draw: async () => { t.mock.timers.tick(300); t.mock.timers.tick(50); for (let i = 0; i < 10; i++) await Promise.resolve() },
    offered: () => [...open].map((el) => el.attributes['data-puzzle']),
    texts: () => [...open].flatMap(texts),
    press: (answer) => fire('click', { target: { closest: () => ({ getAttribute: () => answer }) } }),
    siteHas: () => [site.get(KEY), site.get(NOTES), site.get(CHANGES)],
    copied: () => { backups.copier()(); return backups.backupOf(KEY)?.text },
    anotherWindowSays: (puzzleId) => new Channel('puzzle-history-answers').postMessage(puzzleId)
  }
}

test('a copy with no saved progress is offered, and until it is answered SudokuPad saves nothing; play another window saves is copied, and the offer is stale (#2266)', async (t) => {
  const { show, offered, puzzle, counters, copied, backups } = await openPage(t)
  puzzle.saveProgress(true)
  show()
  puzzle.saveProgress(true)
  assert.deepEqual([offered(), counters], [['abc'], { reloads: 0, saves: 0, stops: 1 }])
  // As another window that shows no offer would save: the player restarted there and played on.
  site.set(KEY, NEW_PLAY)
  site.set(NOTES, '[8]')
  assert.equal(copied(), NEW_PLAY)
  assert.equal(backups.backupOf(NOTES)?.text, '[8]')
  assert.equal(backups.awaitsAnswer('abc'), false)
})

for (const [what, options] of /** @type {[string, Parameters<typeof openPage>[1]][]} */ ([
  ['with no copy', { copy: null }],
  ['with its progress saved', { saved: OTHER }],
  ['whose copy has been dismissed', { before: (backups) => backups.rememberDismissed(KEY, 100) }]
])) {
  test(`a puzzle ${what} is offered nothing, and SudokuPad saves it`, async (t) => {
    const { show, offered, puzzle, counters } = await openPage(t, options)
    show()
    puzzle.saveProgress()
    assert.deepEqual([offered(), counters.saves], [[], 1])
  })
}

test('Restore writes the copy whole over what is saved, notes it has none of included, reloads, and nothing is saved on the way out', async (t) => {
  // A save beside a waiting copy: a file loaded over an older save, or what an older version left when moves were made under its bar.
  const { show, press, siteHas, puzzle, counters, copied, offered } = await openPage(t, {
    saved: OTHER, mark: 100, before () { gm.set(NOTES, env({ text: '[1]', time: 100 })); site.set(NOTES, '[2]'); site.set(CHANGES, '[3]') }
  })
  show()
  assert.deepEqual(offered(), ['abc'])
  press('restore')
  puzzle.saveProgress(true)
  assert.deepEqual([siteHas(), counters.reloads, counters.saves], [[COPY, '[1]', undefined], 1, 0])
  assert.equal(copied(), COPY)
})

test('Keep leaves what is saved, backs new play up again, and that copy is not offered again', async (t) => {
  const { show, press, siteHas, puzzle, counters, copied, offered, backups } = await openPage(t, { saved: OTHER, mark: 100 })
  show()
  press('keep')
  assert.deepEqual([siteHas()[0], offered(), counters.reloads, backups.awaitsAnswer('abc'), backups.dismissedTime(KEY)], [OTHER, [], 0, false, 100])
  puzzle.saveProgress()
  assert.equal(counters.saves, 1)
  site.set(KEY, NEW_PLAY)
  assert.equal(copied(), NEW_PLAY)
  site.delete(KEY)
  gm.set(KEY, env({ text: COPY, time: 100 }))
  puzzle.load()
  show()
  assert.deepEqual(offered(), [])
})

test('Keep dismisses the copy\'s notes with it, but for notes Text Anywhere still has, and a file with that copy brings them back', async (t) => {
  const planted = { mark: 100, before () { gm.set(NOTES, env({ text: '[1]', time: 100 })); gm.set(CHANGES, env({ text: '[2]', time: 100 })) } }
  const { show, press, backups, offered, puzzle } = await openPage(t, planted)
  const file = backups.entryOf('abc')
  site.set(CHANGES, '[2]')
  show()
  press('keep')
  assert.deepEqual([gm.has(NOTES), gm.has(CHANGES), site.get(CHANGES)], [false, true, '[2]'])
  backups.loadPuzzles([file])
  assert.equal(backups.entryOf('abc').notes.text, '[1]')
  puzzle.load()
  show()
  assert.deepEqual(offered(), ['abc'])
})

test('a restore part that turns itself off takes the dialog away, and SudokuPad saves again', async (t) => {
  const { show, offered, puzzle, counters, skips } = await openPage(t)
  show()
  assert.deepEqual(offered(), ['abc'])
  skips.restore()
  puzzle.saveProgress()
  assert.deepEqual([offered(), counters.saves], [[], 1])
})

test('a mark left for another copy than the one there holds nothing', async (t) => {
  const { backups } = await openPage(t, { saved: OTHER, mark: 50 })
  assert.equal(backups.awaitsAnswer('abc'), false)
})

test('the counts name what a board holds, and say what cannot be read', async () => {
  const { countsText } = await import('../src/puzzle-history/restore-dialog.js')
  const { noteCount } = await import('../src/puzzle-history/copies.js')
  const board = (digits, marked) => ({ digits, marked, empty: digits + marked === 0 })
  assert.equal(countsText(board(0, 0), 0), 'Empty board')
  assert.equal(countsText(board(1, 1), 1), '1 digit · 1 cell with pencil marks · 1 note')
  assert.equal(countsText(board(0, 2), 0), '0 digits · 2 cells with pencil marks')
  assert.equal(countsText(board(0, 0), noteCount('{"data":')), '0 digits · notes that cannot be read')
  assert.deepEqual([null, JSON.stringify(env([1, 2])), '{"data":7}', 'x'].map(noteCount), [0, 2, null, null])
})

test('the notes a saved value holds are the ones that can be drawn, and none when it cannot be read', async () => {
  const { drawableNotes } = await import('../src/puzzle-history/copies.js')
  const note = { kind: 'text', color: 2, size: 20, text: 'sum', at: [64, 128] }
  const onScreen = { ...note, at: undefined, fixed: [5, 6] }
  assert.deepEqual(drawableNotes(JSON.stringify(env([note, { kind: 'stroke' }, { ...note, text: '' }, onScreen]))), [note], 'a note at a point of the screen has no place on a board')
  assert.deepEqual([null, '{"data":7}', 'x'].map(drawableNotes), [[], [], []])
})

test('a save that cannot be read is not called none', async (t) => {
  const { show, texts } = await openPage(t, { saved: '{cut', mark: 100 })
  show()
  assert.ok(texts().includes('A save that cannot be read'))
  assert.ok(!texts().includes('Nothing saved'))
})

test('an answer in another window loads the page again, without a save and with no answer of its own', async (t) => {
  const { show, puzzle, counters, backups, anotherWindowSays, press, siteHas } = await openPage(t)
  show()
  anotherWindowSays('def')
  assert.equal(counters.reloads, 0, 'another puzzle was answered')
  site.set(KEY, NEW_PLAY)
  backups.answerPending('abc')
  anotherWindowSays('abc')
  puzzle.saveProgress(true)
  assert.deepEqual([counters.reloads, counters.saves], [1, 0])
  // A press made before the page has gone.
  for (const answer of ['restore', 'keep']) press(answer)
  assert.deepEqual([siteHas()[0], backups.dismissedTime(KEY), counters.reloads], [NEW_PLAY, 0, 3])
})

test('answered in another window while the player is there, the page waits for the player, and saves nothing until then', async (t) => {
  const { show, puzzle, counters, focus, fire, backups, anotherWindowSays } = await openPage(t)
  show()
  focus.here = false
  fire('focus')
  assert.deepEqual(counters.reloads, 0, 'not answered yet')
  backups.answerPending('abc')
  anotherWindowSays('abc')
  puzzle.saveProgress(true)
  assert.deepEqual([counters.reloads, counters.saves], [0, 0])
  fire('focus')
  assert.equal(counters.reloads, 1)
})

test('a window that was not told of the answer, in a browser that cannot tell it, finds it when the player comes to it', async (t) => {
  const { show, offered, counters, fire, backups } = await openPage(t, { channel: null })
  show()
  assert.deepEqual(offered(), ['abc'])
  backups.answerPending('abc')
  const page = /** @type {any} */ (globalThis).document
  page.hidden = true
  fire('visibilitychange')
  assert.equal(counters.reloads, 0)
  page.hidden = false
  fire('visibilitychange')
  assert.equal(counters.reloads, 1)
})

test('the notes saved when a page turns to load what was answered are there after it, whatever Text Anywhere saves on the way', async (t) => {
  const { show, fire, backups, siteHas, copied } = await openPage(t)
  show()
  site.set(KEY, NEW_PLAY)
  site.set(NOTES, '[1]')
  backups.answerPending('abc')
  fire('pagehide')
  site.set(NOTES, '[2]')
  fire('focus')
  site.set(NOTES, '[]')
  site.set(CHANGES, '[3]')
  fire('pagehide')
  copied()
  assert.deepEqual([siteHas(), backups.backupOf(NOTES)?.text], [[NEW_PLAY, '[2]', undefined], '[2]'])
})

test('another window\'s word can come before the notes it saved, which are left as they arrive', async (t) => {
  const { show, fire, backups, siteHas, anotherWindowSays } = await openPage(t)
  show()
  backups.answerPending('abc')
  anotherWindowSays('abc')
  site.set(NOTES, '[2]')
  fire('pagehide')
  assert.equal(siteHas()[1], '[2]')
})

test('a dialog the browser cannot open lets the keys go and leaves nothing waiting, so new play is backed up', async (t) => {
  const { show, fire, skips, offered, puzzle, counters, backups } = await openPage(t, { showModal () { throw new Error('planted') } })
  assert.throws(show, /planted/)
  skips.restore()
  puzzle.saveProgress()
  assert.deepEqual([offered(), fire('keydown', { key: '5' }).stopped, counters.saves, backups.awaitsAnswer('abc')], [[], false, 1, false])
})

for (const [what, change] of /** @type {[string, () => void][]} */ ([
  ['save', () => site.set(KEY, NEW_PLAY)],
  ['copy', () => gm.set(KEY, env({ text: NEW_PLAY, time: 900 }))],
  ['copy, loaded from a file in another window,', () => { gm.set(KEY, env({ text: NEW_PLAY, time: 900 })); gm.set('loaded_copy_abc', env(900)) }],
  ['answer, given in another window,', () => gm.delete('loaded_copy_abc')]
])) {
  test(`a press when the ${what} is not the one shown any more answers nothing and shows them again`, async (t) => {
    const { show, press, counters, backups } = await openPage(t)
    show()
    change()
    const before = [[...site], [...gm]]
    for (const answer of ['restore', 'keep']) press(answer)
    assert.deepEqual([[[...site], [...gm]], counters.reloads, backups.dismissedTime(KEY)], [before, 2, 0])
  })
}

test('when the browser has no room Restore says so and changes nothing, and a later press restores', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const { show, press, siteHas, counters, texts, offered } = await openPage(t, { saved: OTHER, mark: 100, before () { gm.set(NOTES, env({ text: '[1]', time: 100 })) } })
  show()
  const { setItem } = window.localStorage
  window.localStorage.setItem = (key, text) => {
    if (key === NOTES) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    setItem(key, text)
  }
  t.after(() => { window.localStorage.setItem = setItem })
  press('restore')
  assert.deepEqual([siteHas(), counters.reloads, offered()], [[OTHER, undefined, undefined], 0, ['abc']])
  assert.ok(texts().some((text) => text.startsWith('Not restored: the browser has no room.')))
  window.localStorage.setItem = setItem
  press('restore')
  assert.deepEqual([siteHas(), counters.reloads], [[COPY, '[1]', undefined], 1])
})

test('with the script\'s own storage full the copy is offered and held all the same', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const { show, offered, copied, press, siteHas } = await openPage(t, { before: (backups) => fill(backups, 5, LIMIT_BYTES) })
  assert.equal(gm.has('loaded_copy_abc'), false)
  show()
  assert.deepEqual([offered(), copied()], [['abc'], COPY])
  press('restore')
  assert.equal(siteHas()[0], COPY)
})

test('the offer is the open puzzle\'s: the next one takes it away unanswered, and it is back with its puzzle', async (t) => {
  const { show, offered, puzzle, counters, backups } = await openPage(t)
  show()
  const loads = (id) => { puzzle.puzzleId = id; puzzle.load() }
  loads('def')
  puzzle.saveProgress()
  show()
  assert.deepEqual([offered(), counters.saves, backups.awaitsAnswer('abc')], [[], 1, true])
  loads(undefined)
  loads('abc')
  // A puzzle drawn for a list's picture goes before its dialog opens.
  loads('def')
  loads('abc')
  assert.deepEqual(offered(), [])
  show()
  puzzle.saveProgress()
  assert.deepEqual([offered(), counters.saves], [['abc'], 1])
})

test('no key or press reaches the board from the moment there is an offer, and Escape and Tab do nothing of the browser\'s own', async (t) => {
  const { show, fire, press } = await openPage(t)
  const inOwnDialog = { target: { closest: (selector) => selector === '.dialog' ? {} : null } }
  assert.deepEqual([fire('keydown', { key: '5' }).stopped, fire('pointerdown').stopped], [true, true], 'nothing would save it')
  assert.equal(fire('click', inOwnDialog).stopped, false, 'a list of SudokuPad works until the dialog opens')
  show()
  assert.equal(fire('click', inOwnDialog).stopped, true)
  for (const type of ['keydown', 'keyup', 'pointerdown', 'mousedown', 'mousemove', 'click', 'wheel', 'paste']) assert.equal(fire(type, { key: '5' }).stopped, true, type)
  assert.deepEqual(['Escape', 'Tab', 'Enter', ' '].map((key) => fire('keydown', { key }).prevented), [true, true, false, false])
  press('keep')
  assert.equal(fire('keydown', { key: '5' }).stopped, false, 'answered')
})

for (const counts of [true, false]) {
  test(`with a board that cannot be played or drawn${counts ? '' : ', that part being off already'}, the dates and the answers are there and it says so`, async (t) => {
    const { draw, texts, press, siteHas, skipped } = await openPage(t, { counts, before () { gm.set(NOTES, env({ text: JSON.stringify(env(['a note'])), time: 100 })) } })
    await draw()
    assert.deepEqual(texts().filter((text) => /^(Nothing saved|Saved |No picture|Drawing)/.test(text)).map((text) => text.slice(0, 13)), ['Nothing saved', 'No picture of', `Saved ${new Date(100).toLocaleString()}`.slice(0, 13), 'No picture of'])
    assert.deepEqual(skipped, counts ? ['counts', 'counts'] : [])
    assert.ok(texts().includes('1 note'), 'the notes need no board to be counted')
    press('restore')
    assert.equal(siteHas()[0], COPY)
  })
}
