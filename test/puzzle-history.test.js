'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { isCopied, nextCopy, puzzleCopies, restoreWrites, savedMoves, rowState, puzzleRows, filterRows, isInTab, tabCounts, sortRows, relativeDate, readPuzzlePage, readDifficulty, createBudget, storedSize, WARN_BYTES, fileName, fileText, mergePuzzle, PROBLEMS, readFile } = require('../src/puzzle-history/puzzle-history.js')
const { savedTime } = require('../lib/saved-progress.js')
const { gm, reset } = require('./fake-gm-store.js')
const { lmdPage, anchor, estimate } = require('./lmd-page.js')

const INDEX = 'svencodes_TextAnywhere_index'
const NOTES = 'svencodes_TextAnywhere_notes_abc'
const COLORS = 'svencodes_TextAnywhere_colors'
const progress = (time, replay = 'r') => JSON.stringify({ puzzleId: 'abc', time, replay })
// What a removal's marker saved before the moves were cut to a mark: the progress without its `time`.
const progressWithoutTime = (text) => JSON.stringify({ ...JSON.parse(text), time: undefined })
const reader = (saved) => (key) => (key in saved ? saved[key] : null)

test('saved progress, Text Anywhere notes, changes, index and note colors are copied, and nothing else', () => {
  for (const key of ['progress_abc', NOTES, 'svencodes_TextAnywhere_changes_abc', INDEX, COLORS]) assert.equal(isCopied(key), true, key)
  for (const key of ['svencodes_settings', 'svencodes_TextAnywhere_color', `${NOTES}_unreadable`, 'progress_abc_unreadable2', `${INDEX}_unreadable`]) assert.equal(isCopied(key), false, key)
})

test('a newer saved time replaces the backup copy, and an older or equal one does not', () => {
  const held = { text: progress(100), time: 100 }
  assert.deepEqual(nextCopy('progress_abc', progress(101), held, 999), { text: progress(101), time: 101 })
  assert.equal(nextCopy('progress_abc', progress(99), held, 999), null)
  assert.equal(nextCopy('progress_abc', progress(100, 'other'), held, 999), null)
  assert.deepEqual(nextCopy('progress_abc', progress(5), undefined, 999), { text: progress(5), time: 5 })
})

test('a copy dated ahead of the clock guards against older saves until its offer is answered (#2266)', () => {
  const held = { text: progress(500), time: 500 }
  assert.equal(nextCopy('progress_abc', progress(300, 'more'), held, 999), null)
  assert.equal(nextCopy('progress_abc', progress(300, 'more'), held, 999, undefined, 499), null)
  assert.deepEqual(nextCopy('progress_abc', progress(300, 'more'), held, 999, undefined, 500), { text: progress(300, 'more'), time: 300 })
  assert.equal(nextCopy('progress_abc', progress(500), held, 999, undefined, 500), null, 'the text it holds is not copied again')
})

test('a saved progress with no time never replaces a copy', (t) => {
  t.mock.method(console, 'warn', () => {})
  assert.equal(savedTime('{'), null)
  assert.equal(nextCopy('progress_abc', '{', { text: progress(1), time: 1 }, 999), null)
  assert.equal(nextCopy('progress_abc', '{}', undefined, 999), null)
})

test('a saved progress that is not a JSON object gives nothing and one warning, whoever reads it', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const { hasNoMoves, movesMark, shortidOf } = await import('../src/puzzle-history/copies.js')
  for (const text of ['{', 'null', '7']) {
    for (const [read, nothing] of /** @type {[(text: string) => unknown, unknown][]} */ ([[savedTime, null], [savedMoves, null], [movesMark, null], [shortidOf, undefined], [hasNoMoves, false]])) {
      warn.mock.resetCalls()
      assert.deepEqual([read(text), warn.mock.callCount()], [nothing, 1], `${read.name} of ${text}`)
    }
  }
})

test('notes are copied when they change, and the index copy keeps every puzzle it has held', () => {
  assert.equal(nextCopy(NOTES, '[1]', { text: '[1]', time: 5 }, 999), null)
  assert.deepEqual(nextCopy(NOTES, '[2]', { text: '[1]', time: 5 }, 999), { text: '[2]', time: 999 })
  assert.deepEqual(nextCopy(INDEX, '[]', { text: '["abc","def"]', time: 5 }, 999), null)
  assert.deepEqual(nextCopy(INDEX, '["def","ghi"]', { text: '["abc","def"]', time: 5 }, 999), { text: '["abc","def","ghi"]', time: 999 })
})

test('a removed puzzle is not copied again until SudokuPad saves a newer progress; its notes wait for that too', () => {
  const removal = { time: 100 }
  assert.equal(nextCopy('progress_abc', progress(100), undefined, 999, removal), null)
  assert.equal(nextCopy('progress_abc', progress(50), undefined, 999, removal), null)
  assert.deepEqual(nextCopy('progress_abc', progress(101), undefined, 999, removal), { text: progress(101), time: 101 })
  assert.equal(nextCopy(NOTES, '[2]', undefined, 999, removal), null)
  assert.equal(nextCopy('svencodes_TextAnywhere_changes_abc', '[2]', undefined, 999, removal), null)
  assert.deepEqual(nextCopy(NOTES, '[2]', undefined, 999), { text: '[2]', time: 999 })
})

test('a click, an Escape, a highlight and an unpause are no move: a progress holding only those is not copied, and one move brings it (#2040)', () => {
  const page = /** @type {any} */ (globalThis)
  page.Replay = { decode: (text) => ({ actions: text.split(',') }) }
  try {
    for (const replay of ['sl:r1c1/0', 'sl:r1c1/0,ds/4', 'ds', 'hl:r2c2/1,up:35/35,wt/3', 'sl:r1c1/0,ds,sl:r2c2/9']) assert.equal(nextCopy('progress_abc', progress(500, replay), undefined, 999), null, replay)
    assert.deepEqual(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1'), undefined, 999), { text: progress(500, 'sl:r1c1/0,vl:5/1'), time: 500 })
    // A removed puzzle stays removed after a click or an Escape, bare ds included, and a move brings it back.
    const removal = { time: 100, moves: savedMoves(progress(100, 'sl:r1c1/0,vl:5/1')) }
    assert.equal(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,ds'), undefined, 999, removal), null)
    assert.equal(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,sl:r3c3/9'), undefined, 999, removal), null)
    assert.notEqual(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,ds,vl:6/2'), undefined, 999, removal), null)
    assert.equal(nextCopy('progress_abc', progress(500, 'ds'), undefined, 999, { time: 100 }), null)
  } finally {
    delete page.Replay
  }
  // A replay that cannot be read is never taken for one with no move.
  assert.notEqual(nextCopy('progress_abc', progress(500, 'ds'), undefined, 999), null)
  assert.notEqual(nextCopy('progress_abc', JSON.stringify({ puzzleId: 'abc', time: 500 }), undefined, 999), null)
})

test('pause and unpause entries are no move: a removed puzzle stays removed after a late Start Puzzle, and a real move brings it back (#1908)', () => {
  // SudokuPad's decode, as far as the copier reads it: the comma-separated actions of a replay text.
  const page = /** @type {any} */ (globalThis)
  page.Replay = { decode: (text) => { if (text === 'bad') throw new Error('no'); return { actions: text.split(',') } } }
  try {
    const removal = { time: 100, moves: savedMoves(progress(100, 'sl:r1c1/0,vl:5/1')) }
    assert.equal(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,up:35/35'), undefined, 999, removal), null)
    assert.equal(nextCopy('progress_abc', progress(500, 'up:35/35,sl:r1c1/0,vl:5/1,wt:3/3'), undefined, 999, removal), null)
    assert.notEqual(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,up:35/35,vl:6/2'), undefined, 999, removal), null)
    // A marker saved before the update holds the whole progress as it was.
    const old = { time: 100, moves: JSON.stringify({ puzzleId: 'abc', replay: 'sl:r1c1/0,vl:5/1' }) }
    assert.equal(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:5/1,up:35/35'), undefined, 999, old), null)
    assert.notEqual(nextCopy('progress_abc', progress(500, 'sl:r1c1/0,vl:6/1'), undefined, 999, old), null)
    const bad = { time: 100, moves: savedMoves(progress(100, 'bad')) }
    assert.equal(nextCopy('progress_abc', progress(500, 'bad'), undefined, 999, bad), null)
    assert.notEqual(nextCopy('progress_abc', progress(500, 'bad,vl:5/1'), undefined, 999, bad), null)
    assert.equal(savedMoves(progress(1, 'bad')), savedMoves(progress(2, 'bad')))
    assert.notEqual(savedMoves(progress(1, 'bad')), savedMoves(progress(1, 'bad,up:3/3')))
    assert.equal(savedMoves(savedMoves(progress(1, 'a,up:3/3'))), savedMoves(progress(1, 'a')))
  } finally {
    delete page.Replay
  }
  assert.notEqual(savedMoves(progress(1, 'a')), savedMoves(progress(1, 'a,up:3/3')))
  assert.equal(savedMoves('{'), null)
  assert.equal(nextCopy('progress_abc', progress(500, 'a'), undefined, 999, { time: 100, moves: progressWithoutTime(progress(100, 'a')) }), null)
})

test('a restore writes the puzzle\'s progress and notes as the backup has them, empties what it has none of, and merges the index', () => {
  /** @type {[string, { text: string, time: number }][]} */
  const copies = [
    ['progress_abc', { text: progress(10), time: 10 }],
    [NOTES, { text: '[1]', time: 5 }],
    [INDEX, { text: '["abc"]', time: 1 }]
  ]
  const { puzzleSavedKeys } = require('../src/puzzle-history/copies.js')
  const keys = puzzleSavedKeys('abc', 'https://sudokupad.app/abc')
  const [, , CHANGES] = keys
  const whole = [['progress_abc', progress(10)], [NOTES, '[1]'], [CHANGES, null]]
  assert.deepEqual(restoreWrites(copies, reader({}), keys), [...whole, [INDEX, '["abc"]']])
  assert.deepEqual(restoreWrites(copies, reader({ progress_abc: progress(11), [NOTES]: '[2]', [CHANGES]: '[3]', [INDEX]: '["def"]' }), keys), [...whole, [INDEX, '["abc","def"]']])
  assert.deepEqual(restoreWrites(copies.slice(0, 1), reader({ [NOTES]: '[2]' }), keys), [['progress_abc', progress(10)], [NOTES, null], [CHANGES, null]])
})

test('one puzzle\'s restore takes its progress, notes and place in the index, and no other puzzle\'s', () => {
  const held = { progress_abc: { text: progress(1), time: 1 }, progress_def: { text: progress(2), time: 2 }, [NOTES]: { text: '[1]', time: 3 } }
  const copies = puzzleCopies((key) => held[key], 'abc', 'https://sudokupad.app/abc')
  assert.deepEqual(copies, [['progress_abc', held.progress_abc], [NOTES, held[NOTES]], [INDEX, { text: '["abc"]', time: 3 }]])
  assert.deepEqual(puzzleCopies((key) => held[key], 'def', 'https://sudokupad.app/def'), [['progress_def', held.progress_def]])
})

test('a notes index that holds no list is warned about, never copied and never stops a restore', (t) => {
  t.mock.method(console, 'warn', () => {})
  assert.equal(nextCopy(INDEX, '{', undefined, 999), null)
  assert.equal(nextCopy(INDEX, '7', { text: '["abc"]', time: 5 }, 999), null)
  assert.deepEqual(nextCopy(INDEX, '["def"]', { text: '{', time: 5 }, 999), { text: '["def"]', time: 999 })
  assert.deepEqual(restoreWrites([[INDEX, { text: '["abc"]', time: 1 }]], reader({ [INDEX]: '{' }), []), [])
})

test('a row is solved by its solved record, in progress once its title is recorded, and not known before', () => {
  assert.equal(rowState({ title: 'A', solved: true }), 'Solved')
  assert.equal(rowState({ solved: true }), 'Solved')
  assert.equal(rowState({ title: '' }), 'In progress')
  assert.equal(rowState({ link: 'https://sudokupad.app/a' }), 'Not known')
  assert.equal(rowState(undefined), 'Not known')
  // A title found by Find missing titles says nothing of the puzzle having been opened.
  assert.equal(rowState({ lookup: { shortid: 's', title: 'A', setter: 'B' } }), 'Not known')
})

const copyAt = (time, extra = {}) => ({ text: JSON.stringify({ time, replay: 'r', ...extra }), time })

test('the puzzle list has one row a progress copy, newest last played first, with its record and no row for notes', () => {
  const records = { old: { title: 'Old one', setter: 'Ann', link: 'https://sudokupad.app/old-link', solved: true } }
  const rows = puzzleRows([
    ['progress_old', copyAt(1)],
    [NOTES, { text: '[1]', time: 9 }],
    ['progress_new', copyAt(3)],
    ['progress_packed/id', copyAt(2, { shortid: 'short one' })]
  ], (id) => records[id], () => undefined)
  assert.deepEqual(rows, [
    { id: 'new', title: '', setter: '', href: 'https://sudokupad.app/new', state: 'Not known', time: 3 },
    { id: 'packed/id', title: '', setter: '', shortid: 'short one', href: 'https://sudokupad.app/short%20one', state: 'Not known', time: 2 },
    { id: 'old', title: 'Old one', setter: 'Ann', href: 'https://sudokupad.app/old-link', state: 'Solved', time: 1 }
  ])
})

test('a row takes the title and setter looked up under its own short id, stays Not known, and is marked asked even with no title', () => {
  const records = {
    found: { lookup: { shortid: 's1', title: 'Found', setter: 'Sco' } },
    none: { lookup: { shortid: 's2', title: '', setter: '' } },
    // The record every puzzle with no id shares, holding another link's answer.
    undefined: { lookup: { shortid: 'other', title: 'Another', setter: 'X' } },
    opened: { title: 'Recorded', setter: 'Own', lookup: { shortid: 's4', title: 'Looked up', setter: 'Else' } }
  }
  const rows = puzzleRows([
    ['progress_found', copyAt(4, { shortid: 's1' })],
    ['progress_none', copyAt(3, { shortid: 's2' })],
    ['progress_undefined', copyAt(2, { shortid: 's3' })],
    ['progress_opened', copyAt(1, { shortid: 's4' })]
  ], (id) => records[id], () => undefined)
  assert.deepEqual(rows.map(({ title, setter, state, asked }) => [title, setter, state, asked === true]), [
    ['Found', 'Sco', 'Not known', true],
    ['', '', 'Not known', true],
    ['', '', 'Not known', false],
    ['Recorded', 'Own', 'In progress', true]
  ])
})

test('the search keeps the rows whose title or setter holds the typed text, case ignored', () => {
  const rows = [
    { title: 'Killer One', setter: 'Ann', href: 'https://sudokupad.app/zed' },
    { title: 'Two', setter: 'Bob', href: 'https://sudokupad.app/ann' }
  ]
  assert.deepEqual(filterRows(rows, 'aN'), [rows[0]])
  assert.deepEqual(filterRows(rows, 'two'), [rows[1]])
  assert.deepEqual(filterRows(rows, '  '), rows)
  assert.deepEqual(filterRows(rows, 'zed'), [])
})

const DAY = 24 * 60 * 60 * 1000
const NOW = new Date(2026, 5, 15, 12).getTime()
const listed = (days, extra = {}) => /** @type {any} */ ({ title: '', setter: '', href: 'https://sudokupad.app/x', state: 'Not known', time: NOW - days * DAY, ...extra })

test('a puzzle last played 90 days ago or less is in Recent and in its state\'s tab, and an older one only in Older', () => {
  const tabsOf = (row) => /** @type {const} */ (['Recent', 'In progress', 'Solved', 'Not known', 'Older']).filter((tab) => isInTab(row, tab, NOW))
  assert.deepEqual(tabsOf(listed(90, { state: 'Solved' })), ['Recent', 'Solved'])
  assert.deepEqual(tabsOf(listed(0, { state: 'In progress' })), ['Recent', 'In progress'])
  assert.deepEqual(tabsOf(listed(1)), ['Recent', 'Not known'])
  assert.deepEqual(tabsOf(listed(90.001, { state: 'Solved' })), ['Older'])
})

test('each tab counts the rows it holds', () => {
  const rows = [listed(0, { state: 'Solved' }), listed(1, { state: 'In progress' }), listed(100), listed(200, { state: 'Solved' })]
  assert.deepEqual(tabCounts(rows, NOW), { Recent: 2, 'In progress': 1, Solved: 1, 'Not known': 0, Older: 2 })
})

test('rows sort by last played, by title and by difficulty, untitled and unrated ones last', () => {
  const rows = [
    listed(3, { title: 'beta', difficulty: { level: 2, estimated: false } }), listed(1), listed(2, { title: 'Alpha' }), listed(4, { title: 'Gamma', difficulty: { level: 5, estimated: true } })
  ]
  const titles = (by) => sortRows(rows, by).map((row) => row.title)
  assert.deepEqual(titles('Last played'), ['', 'Alpha', 'beta', 'Gamma'])
  assert.deepEqual(titles('Title'), ['Alpha', 'beta', 'Gamma', ''])
  assert.deepEqual(titles('Difficulty'), ['Gamma', 'beta', '', 'Alpha'])
  assert.equal(rows[0].title, 'beta', 'the given list is left alone')
})

test('a date reads by calendar days: today, yesterday, then days, weeks, months and years', () => {
  const ago = (days, hours = 0) => relativeDate(new Date(2026, 5, 15 - days, 12 - hours).getTime(), NOW)
  assert.deepEqual([ago(0), ago(0, 11), ago(1, -11), ago(2), ago(6), ago(7), ago(29), ago(30), ago(364), ago(365), ago(800)],
    ['Today', 'Today', 'Yesterday', '2 days ago', '6 days ago', '1 wk ago', '4 wk ago', '1 mo ago', '12 mo ago', '1 yr ago', '2 yr ago'])
  const at = (day, hour) => new Date(2026, 5, day, hour).getTime()
  assert.deepEqual([relativeDate(at(14, 23), at(15, 1)), relativeDate(at(15, 1), at(15, 23))], ['Yesterday', 'Today'], 'the calendar day, not the hours between')
})

test('a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in the setter\'s text', () => {
  const text = [
    'https://sudokupad.app/ob4b7gr3zr', 'https://sudokupad.app/pirifjrbnl?setting-nogrid=true&amp;x=1', 'https://beta.sudokupad.app/sudoku/oldId1',
    'https://app.crackingthecryptic.com/sudoku/ctcId2', 'https://sudokupad.app/?puzzleid=query%20id&amp;x=1', 'https://sudokupad.app/ann/my-puzzle', 'https://sudokupad.app/?x=1&amp;puzzleid=later',
    'https://sudokupad.app/ob4b7gr3zr'
  ].map(anchor).join('')
  assert.deepEqual(readPuzzlePage(lmdPage({ text })), { difficulty: { level: 4, estimated: false }, ids: ['ob4b7gr3zr', 'pirifjrbnl', 'oldId1', 'ctcId2', 'query id', 'ann/my-puzzle', 'later'] })
})

test('a link to another site, to SudokuPad\'s root or too long to be a short id, and one in a comment, give no id', () => {
  const text = [
    'https://tinyurl.com/abc', 'https://notsudokupad.app/abc', 'https://sudokupad.app/', '/Raetselportal/Raetsel/zeigen.php?id=000NDC',
    `https://sudokupad.app/scl${'x'.repeat(198)}`, 'https://sudokupad.app/bad%'
  ].map(anchor).join('')
  assert.deepEqual(readPuzzlePage(lmdPage({ text, after: anchor('https://sudokupad.app/incomment') })), { difficulty: { level: 4, estimated: false }, ids: [] })
})

test('a page with the setter\'s estimate gives a difficulty marked as estimated', () => {
  assert.deepEqual(readPuzzlePage(lmdPage({ text: anchor('https://sudokupad.app/abc'), level: estimate(2) })), { difficulty: { level: 2, estimated: true }, ids: ['abc'] })
})

test('a saved difficulty reads with its kind, a whole number from an earlier version as confirmed, and anything else as none', () => {
  assert.deepEqual(readDifficulty(3), { level: 3, estimated: false })
  assert.deepEqual(readDifficulty({ level: 5, estimated: true }), { level: 5, estimated: true })
  for (const bad of [undefined, null, '3', 0, 6, 2.5, {}, { level: 6, estimated: false }, { level: 3 }]) assert.equal(readDifficulty(bad), undefined, JSON.stringify(bad))
})

test('a page with no difficulty picture, or one that is no puzzle page, gives nothing', () => {
  assert.equal(readPuzzlePage(lmdPage({ text: anchor('https://sudokupad.app/abc'), level: 'N/A' })), null)
  assert.equal(readPuzzlePage('<div class="rightcolumn"><p>a list</p></div>'), null)
  assert.equal(readPuzzlePage(lmdPage().replace('class="rp_html"', '')), null)
  // A level picture in a comment is not the puzzle's difficulty.
  assert.equal(readPuzzlePage(lmdPage({ level: '', after: '<img src="/Raetselportal/bilder/level2.png">' })), null)
  // A level picture in the setter's own text is not the puzzle's difficulty, even in a column of its own.
  assert.equal(readPuzzlePage(lmdPage({ text: '<div class="rightcolumn"><img src="/Raetselportal/bilder/level2.png"></div>', level: '' })), null)
})

test('a row takes the difficulty saved under its short id or its puzzle id, and has none when neither is saved', () => {
  const saved = { short1: { level: 2, estimated: false }, byid: { level: 5, estimated: true } }
  const rows = puzzleRows([
    ['progress_packed', copyAt(3, { shortid: 'short1' })],
    ['progress_byid', copyAt(2)],
    ['progress_neither', copyAt(1, { shortid: 'other' })]
  ], () => undefined, (id) => saved[id])
  assert.deepEqual(rows.map((row) => row.difficulty), [{ level: 2, estimated: false }, { level: 5, estimated: true }, undefined])
})

test('a copy whose text is not JSON leaves the list readable, its row linked by the puzzle id, and an empty short id is no link', (t) => {
  t.mock.method(console, 'warn', () => {})
  const rows = puzzleRows([
    ['progress_bad id', { text: '{not json', time: 3 }],
    ['progress_empty', copyAt(2, { shortid: '' })]
  ], () => undefined, () => undefined)
  assert.deepEqual(rows.map((row) => row.href), ['https://sudokupad.app/bad%20id', 'https://sudokupad.app/empty'])
})

test('opening a puzzle with no id by another link resets solved, and a puzzle with an id keeps it', async (t) => {
  const page = /** @type {any} */ (globalThis)
  const before = { GM_getValue: page.GM_getValue, GM_setValue: page.GM_setValue, GM_listValues: page.GM_listValues, Framework: page.Framework, window: page.window }
  t.after(() => Object.assign(page, before))
  const store = new Map()
  globalThis.GM_getValue = (key, fallback) => (store.has(key) ? store.get(key) : fallback)
  globalThis.GM_setValue = (key, value) => store.set(key, value)
  globalThis.GM_listValues = () => [...store.keys()]
  const { recordPuzzles } = await import('../src/puzzle-history/record.js')
  const { recordOf, saveRecord } = await import('../src/puzzle-history/backups.js')
  const handlers = {}
  const app = { on: () => {}, puzzle: { puzzleId: undefined, currentPuzzle: { title: 'T', author: 'A' }, on: (name, fn) => { handlers[name] = fn }, hasSolution: () => true, isCompleted: () => false } }
  page.Framework = { app, getSetting: () => false }
  page.window = page.window ?? page
  const feature = /** @type {any} */ ({ bind: (fn) => fn, run: (fn) => fn() })
  const open = (href, puzzleId) => {
    page.window.location = { href }
    app.puzzle.puzzleId = puzzleId
    recordPuzzles(/** @type {any} */ ({ features: { records: feature } }))
  }
  open('https://sudokupad.app/one', undefined)
  saveRecord('undefined', { solved: true })
  open('https://sudokupad.app/one', undefined)
  assert.equal(recordOf('undefined').solved, true)
  open('https://sudokupad.app/two', undefined)
  assert.equal(recordOf('undefined').solved, false)
  open('https://sudokupad.app/x', 'abc')
  saveRecord('abc', { solved: true })
  open('https://sudokupad.app/y', 'abc')
  assert.equal(recordOf('abc').solved, true)
  // Another puzzle loaded in the same page.
  app.puzzle.puzzleId = 'next'
  app.puzzle.currentPuzzle = { title: 'Next', author: 'N' }
  handlers.loaded()
  assert.deepEqual([recordOf('next').title, recordOf('next').setter, recordOf('abc').title], ['Next', 'N', 'T'])
})

test('a puzzle is solved by SudokuPad\'s dialogs, a conflict without a solution aside, and at its opening only where SudokuPad hides solved puzzles', async (t) => {
  const page = /** @type {any} */ (globalThis)
  const before = { Framework: page.Framework, window: page.window }
  t.after(() => Object.assign(page, before))
  page.window = { location: { href: 'https://sudokupad.app/abc' } }
  const { recordPuzzles } = await import('../src/puzzle-history/record.js')
  const backups = await import('../src/puzzle-history/backups.js')
  t.after(() => reset(backups))
  const feature = { bind: (fn) => fn, run: (fn) => fn() }
  const solvedAfter = ({ solution = false, conflict = false, completed = false, hides = false, says = '' }) => {
    gm.clear()
    const handlers = { '': () => {} }
    const puzzle = { puzzleId: 'abc', currentPuzzle: { title: 'T', author: 'A' }, on: () => {}, hasSolution: () => solution, sudokuConflict: conflict, isCompleted: () => completed }
    page.Framework = { app: { on: (name, fn) => { handlers[name] = fn }, puzzle }, getSetting: (name) => name === 'hidesolved' && hides }
    recordPuzzles(/** @type {any} */ ({ features: { records: feature } }))
    handlers[says]()
    return backups.recordOf('abc').solved === true
  }
  assert.equal(solvedAfter({}), false)
  assert.equal(solvedAfter({ says: 'dialogsolved' }), true)
  assert.equal(solvedAfter({ says: 'dialognoerrors' }), true)
  assert.equal(solvedAfter({ says: 'dialognoerrors', conflict: true }), false)
  // A puzzle whose own solution repeats a digit in a row.
  assert.equal(solvedAfter({ says: 'dialognoerrors', conflict: true, solution: true }), true)
  assert.equal(solvedAfter({ completed: true, hides: true }), true)
  assert.equal(solvedAfter({ completed: true }), false)
})

test('a record removed while its puzzle is open is written again by the next copy, with the title and any solved mark (#1945)', async (t) => {
  const page = /** @type {any} */ (globalThis)
  const before = { GM_getValue: page.GM_getValue, GM_setValue: page.GM_setValue, GM_deleteValue: page.GM_deleteValue, GM_listValues: page.GM_listValues, Framework: page.Framework, window: page.window }
  t.after(() => Object.assign(page, before))
  const store = new Map()
  page.GM_getValue = (key, fallback) => (store.has(key) ? store.get(key) : fallback)
  page.GM_setValue = (key, value) => store.set(key, value)
  page.GM_deleteValue = (key) => store.delete(key)
  page.GM_listValues = () => [...store.keys()]
  const { recordPuzzles } = await import('../src/puzzle-history/record.js')
  const { recordOf, removePuzzles } = await import('../src/puzzle-history/backups.js')
  const handlers = /** @type {any} */ ({})
  const app = { on: (name, fn) => { handlers[name] = fn }, puzzle: { puzzleId: 'abc', currentPuzzle: { title: 'T', author: 'A' }, on: () => {}, hasSolution: () => true, isCompleted: () => false } }
  page.Framework = { app, getSetting: () => false }
  page.window = page.window ?? page
  page.window.location = { href: 'https://sudokupad.app/abc' }
  const feature = /** @type {any} */ ({ bind: (fn) => fn, run: (fn) => fn() })
  const ensureRecord = recordPuzzles(/** @type {any} */ ({ features: { records: feature } }))
  store.set('progress_abc', { v: 0, data: { text: progress(5), time: 5 } })
  removePuzzles([{ id: 'abc', href: '', time: 5 }])
  assert.equal(recordOf('abc'), undefined)
  // No move yet, so no copy: no record either.
  ensureRecord()
  assert.equal(recordOf('abc'), undefined)
  store.set('progress_abc', { v: 0, data: { text: progress(9), time: 9 } })
  ensureRecord()
  assert.deepEqual([recordOf('abc').title, recordOf('abc').setter], ['T', 'A'])
  // Solved before the record came back: the solved mark has no title with it, and the title is added.
  store.delete('record_abc')
  handlers.dialognoerrors()
  ensureRecord()
  assert.deepEqual([recordOf('abc').title, recordOf('abc').solved], ['T', true])
})

// A storage for the budget, `get` null for a key with no value.
const heldStore = (values = {}) => {
  const held = new Map(Object.entries(values))
  return {
    held,
    get: (key) => (held.has(key) ? held.get(key) : null),
    set: (key, value) => held.set(key, value),
    remove: (key) => held.delete(key),
    keys: () => [...held.keys()]
  }
}

test('a stored value counts the bytes of its key and of its value as JSON inside JSON', () => {
  assert.equal(storedSize('ab', 'x'), 2 + '"\\"x\\""'.length)
  // A quote is escaped twice, and a two-byte letter counts twice.
  assert.equal(storedSize('k', '"'), 1 + '"\\"\\\\\\"\\""'.length)
  assert.equal(storedSize('é', 'é'), 2 + '"\\"é\\""'.length + 1)
})

test('a write that would pass the limit is refused with every value as it was, and a smaller value or a removal always works', () => {
  const store = heldStore({ a: 'x'.repeat(50), b: 'y'.repeat(50) })
  const full = storedSize('a', 'x'.repeat(50)) + storedSize('b', 'y'.repeat(50))
  const budget = createBudget(store, 1)
  assert.equal(budget.write('c', 'z'), false)
  assert.equal(budget.write('a', 'x'.repeat(51)), false)
  assert.deepEqual([...store.held], [['a', 'x'.repeat(50)], ['b', 'y'.repeat(50)]])
  assert.equal(budget.write('a', 'x'), true)
  assert.equal(budget.write('b', 'w'.repeat(50)), true)
  assert.equal(budget.total(), full - 49)
  budget.remove('b')
  assert.deepEqual([...store.held.keys()], ['a'])
  assert.equal(budget.total(), storedSize('a', 'x'))
})

test('a write up to the limit is taken and one past it refused, a lower cap for one write applying to that write', () => {
  const budget = createBudget(heldStore(), 2 * storedSize('a', '1234'))
  assert.equal(budget.write('a', '1234'), true)
  assert.equal(budget.write('b', '1234', storedSize('a', '1234')), false)
  assert.equal(budget.write('b', '1234'), true)
  assert.equal(budget.write('c', ''), false)
  budget.remove('a')
  assert.equal(budget.write('c', ''), true)
})

test('the total is added up once and kept, and added up again only after it is forgotten', () => {
  const store = heldStore({ a: '1' })
  let reads = 0
  const budget = createBudget({ ...store, keys: () => { reads++; return store.keys() } }, 1000)
  budget.write('b', '2')
  budget.write('c', '3')
  assert.deepEqual([budget.total(), reads], [3 * storedSize('a', '1'), 1])
  // Another tab's write.
  store.held.set('d', '4')
  budget.forget()
  assert.deepEqual([budget.total(), reads], [4 * storedSize('a', '1'), 2])
})

test('a picture that would take what the script holds past the warning size is not saved', async (t) => {
  const page = /** @type {any} */ (globalThis)
  const before = { GM_getValue: page.GM_getValue, GM_setValue: page.GM_setValue, GM_listValues: page.GM_listValues }
  t.after(() => Object.assign(page, before))
  const store = new Map([['filler', 'x'.repeat(WARN_BYTES - 1000)]])
  page.GM_getValue = (key, fallback) => (store.has(key) ? store.get(key) : fallback)
  page.GM_setValue = (key, value) => store.set(key, value)
  page.GM_listValues = () => [...store.keys()]
  const { forgetTotal, savePicture } = await import('../src/puzzle-history/backups.js')
  forgetTotal()
  t.after(forgetTotal)
  savePicture('big', { url: 'y'.repeat(2000), of: '1' })
  savePicture('small', { url: 'y', of: '1' })
  assert.deepEqual([...store.keys()], ['filler', 'picture_small'])
})

test('nothing else in the repo still carries the old name of Puzzle History', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const root = path.join(__dirname, '..')
  const oldName = /progress.?backup/i
  const files = require('node:child_process').execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((file) => file && !file.startsWith('docs/research/') && file !== 'changelog-history.json' && !/\.(png|jpe?g|gif|webp|ico|har)$/.test(file) && fs.existsSync(path.join(root, file)))
  const found = files.flatMap((file) => [...(oldName.test(file) ? [file] : []), ...fs.readFileSync(path.join(root, file), 'utf8').split('\n')
    .flatMap((line, i) => (oldName.test(line) && !(file === 'GLOSSARY.md' && line.trim().startsWith('_Avoid_:')) ? [`${file}:${i + 1}`] : []))])
  assert.deepEqual(found, [])
})

test('a set of writes fits when its growth does, a value that is replaced freeing what it held', () => {
  const store = heldStore({ a: 'x'.repeat(50) })
  const budget = createBudget(store, storedSize('a', 'x'.repeat(50)) + 10)
  assert.equal(budget.fits([['b', 'y'.repeat(50)]], storedSize('a', 'x'.repeat(50)) + 10), false)
  assert.equal(budget.fits([['a', 'z'.repeat(50)]], storedSize('a', 'x'.repeat(50))), true)
  assert.equal(budget.fits([['a', 'z'], ['b', 'y'.repeat(10)]], storedSize('a', 'x'.repeat(50))), true)
  assert.equal(budget.fits([['a', 'z'], ['b', 'y'.repeat(100)]], storedSize('a', 'x'.repeat(50))), false)
  assert.deepEqual([...store.held.keys()], ['a'])
})

test('a store already over its cap still takes a set of writes that grow nothing, and refuses one that grows', () => {
  const budget = createBudget(heldStore({ a: 'x'.repeat(50) }), 1)
  assert.equal(budget.fits([['a', 'x'.repeat(50)]], 1), true)
  assert.equal(budget.fits([['a', 'x'.repeat(51)]], 1), false)
})

const entry = (id, time, extra = {}) => ({ id, progress: copyAt(time), record: {}, ...extra })

test('note colors are copied only when they hold a color, and a restore writes them back only where none are saved', () => {
  const kept = { text: '{"2":"#525252"}', time: 1 }
  assert.deepEqual(nextCopy(COLORS, '{"2":"#aa22cc"}', kept, 9), { text: '{"2":"#aa22cc"}', time: 9 })
  const unusable = ['{', 'null', '{}', '{"2":"red"}']
  for (const text of unusable) assert.equal(nextCopy(COLORS, text, kept, 9), null, text)
  const copies = puzzleCopies((key) => ({ progress_abc: copyAt(10), [COLORS]: kept })[key], 'abc', 'https://sudokupad.app/abc')
  const colorsWritten = (saved) => restoreWrites(copies, reader(saved), []).filter(([key]) => key === COLORS)
  for (const saved of [{}, ...unusable.map((text) => ({ [COLORS]: text }))]) assert.deepEqual(colorsWritten(saved), [[COLORS, kept.text]])
  assert.deepEqual(colorsWritten({ [COLORS]: '{"5":"#aa22cc"}' }), [])
})

test('a file is named by the date on this computer', () => {
  assert.equal(fileName(new Date(2026, 11, 2, 23, 59).getTime()), 'puzzle-history-2026-12-02.json')
})

test('a file read back holds the puzzles it was saved with, and nothing else', () => {
  const puzzles = [entry('a', 2, { notes: { text: '[1]', time: 7 }, changes: { text: '[]', time: 7 }, difficulty: { level: 3, estimated: true }, record: { title: 'A', setter: 'B', link: 'https://sudokupad.app/a', solved: true, lookup: { shortid: 's', title: 'T', setter: 'U' } } })]
  assert.deepEqual(readFile(fileText(puzzles, 0)), { puzzles })
  assert.deepEqual(readFile(fileText([], 0)), { puzzles: [] })
  const noteColors = { text: '{"2":"#525252"}', time: 7 }
  assert.deepEqual(readFile(fileText(puzzles, 0, noteColors)), { puzzles, noteColors })
})

test('a file that is not ours, cut short, damaged or from a later version is refused', (t) => {
  t.mock.method(console, 'warn', () => {})
  const ours = JSON.parse(fileText([entry('a', 2)], 0))
  const problem = (text) => /** @type {any} */ (readFile(typeof text === 'string' ? text : JSON.stringify(text))).problem
  assert.equal(problem('not json'), 'not ours')
  assert.equal(problem(fileText([entry('a', 2)], 0).slice(0, 40)), 'not ours')
  assert.equal(problem({ puzzles: [] }), 'not ours')
  assert.equal(problem([]), 'not ours')
  assert.equal(problem({ ...ours, v: 99 }), 'later version')
  assert.equal(problem({ ...ours, puzzles: [{ ...ours.puzzles[0], progress: { text: '{', time: 2 } }] }), 'damaged')
  assert.equal(problem({ ...ours, puzzles: [{ ...ours.puzzles[0], progress: { text: progress(3), time: 2 } }] }), 'damaged')
  assert.equal(problem({ ...ours, puzzles: [{ ...ours.puzzles[0], record: { title: 7 } }] }), 'damaged')
  assert.equal(problem({ ...ours, puzzles: [{ ...ours.puzzles[0], id: '' }] }), 'damaged')
  assert.equal(problem({ ...ours, puzzles: [null] }), 'damaged')
  assert.equal(problem({ ...ours, noteColors: { text: '{}', time: 2 } }), 'damaged')
  for (const text of Object.values(PROBLEMS)) assert.match(text, /Nothing was loaded\.$/)
})

test('a link that is no SudokuPad address is left out of what is read, and a title with HTML is kept as the text it is', () => {
  const read = (link) => /** @type {any} */ (readFile(JSON.stringify({ ...JSON.parse(fileText([], 0)), puzzles: [entry('a', 2, { record: { title: '<img src=x onerror=1>', link } })] }))).puzzles[0].record
  assert.equal(read('https://sudokupad.app/a').link, 'https://sudokupad.app/a')
  assert.equal(read('https://app.sudokupad.app/a').link, 'https://app.sudokupad.app/a')
  for (const link of ['javascript:alert(1)', 'https://example.com/a', 'https://sudokupad.app.evil.com/a', 'http://sudokupad.app/a', 'data:text/html,x', 'not a link']) assert.equal(read(link).link, undefined, link)
  assert.equal(read('https://example.com').title, '<img src=x onerror=1>')
})

test('a puzzle listed twice in a file counts once, the one with the newer progress', () => {
  const file = { ...JSON.parse(fileText([], 0)), puzzles: [entry('a', 5, { record: { title: 'new' } }), entry('a', 2, { record: { title: 'old' } }), entry('b', 1), entry('b', 3, { record: { title: 'later in the file' } })] }
  assert.deepEqual(/** @type {any} */ (readFile(JSON.stringify(file))).puzzles.map(({ id, record }) => [id, record.title]), [['a', 'new'], ['b', 'later in the file']])
})

test('a puzzle joining the list keeps the newer progress with its notes, whichever side holds it', () => {
  const held = entry('a', 10, { notes: { text: 'held notes', time: 1 }, changes: { text: 'held changes', time: 1 } })
  const incoming = entry('a', 20, { notes: { text: 'file notes', time: 2 } })
  const newer = mergePuzzle(held, incoming)
  assert.deepEqual([newer.progress.time, newer.notes.text], [20, 'file notes'])
  assert.equal(newer.changes.text, 'held changes')
  const older = mergePuzzle(incoming, held)
  assert.deepEqual([older.progress.time, older.notes.text], [20, 'file notes'])
  assert.equal(mergePuzzle(entry('a', 20), entry('a', 10, { notes: { text: 'old', time: 1 } })).notes, undefined)
  // The same progress, whose notes went when its copy was dismissed.
  const whole = { notes: { text: 'n', time: 1 }, changes: { text: 'c', time: 1 } }
  const again = mergePuzzle(entry('a', 20), entry('a', 20, whole))
  assert.deepEqual({ notes: again.notes, changes: again.changes }, whole)
  assert.equal(mergePuzzle(entry('a', 10, { notes: { text: 'held notes', time: 1 } }), entry('a', 20)).notes.text, 'held notes')
  assert.equal(mergePuzzle(undefined, incoming), incoming)
})

test('a puzzle joining the list stays solved if either side says so, and a title, setter, link and difficulty missing from one come from the other', () => {
  const held = entry('a', 20, { record: { title: '', setter: 'Held setter', solved: true } })
  const incoming = entry('a', 10, { record: { title: 'File title', setter: 'File setter', link: 'https://sudokupad.app/a' }, difficulty: { level: 2, estimated: false } })
  assert.deepEqual(mergePuzzle(held, incoming).record, { title: 'File title', setter: 'Held setter', link: 'https://sudokupad.app/a', solved: true })
  assert.deepEqual(mergePuzzle(held, incoming).difficulty, { level: 2, estimated: false })
  assert.equal(mergePuzzle(incoming, held).record.solved, true)
  assert.equal(mergePuzzle(entry('a', 20), entry('a', 10, { record: { solved: true } })).record.solved, true)
  assert.equal(mergePuzzle(entry('a', 10, { record: { solved: true } }), entry('a', 20)).record.solved, true)
  assert.equal(mergePuzzle(entry('a', 20, { record: { title: 'Newer' } }), entry('a', 10, { record: { title: 'Older' } })).record.title, 'Newer')
  assert.equal(mergePuzzle(entry('a', 2, { record: { title: '' } }), entry('a', 1)).record.title, '')
  assert.equal(mergePuzzle(entry('a', 20), entry('a', 10, { record: { setter: 'Older' } })).record.setter, 'Older')
})
