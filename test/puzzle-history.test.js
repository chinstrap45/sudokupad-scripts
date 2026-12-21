'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { isCopied, nextCopy, puzzleCopies, restoreWrites, savedTime, rowState, puzzleRows, filterRows, readPuzzlePage } = require('../src/puzzle-history/puzzle-history.js')
const { lmdPage, anchor } = require('./lmd-page.js')

const INDEX = 'svencodes_TextAnywhere_index'
const NOTES = 'svencodes_TextAnywhere_notes_abc'
const progress = (time, replay = 'r') => JSON.stringify({ puzzleId: 'abc', time, replay })
const reader = (saved) => (key) => (key in saved ? saved[key] : null)

test('saved progress, Text Anywhere notes, changes and index are copied, and nothing else', () => {
  for (const key of ['progress_abc', NOTES, 'svencodes_TextAnywhere_changes_abc', INDEX]) assert.equal(isCopied(key), true, key)
  for (const key of ['svencodes_settings', 'svencodes_TextAnywhere_color', `${NOTES}_unreadable`, 'progress_abc_unreadable2', `${INDEX}_unreadable`]) assert.equal(isCopied(key), false, key)
})

test('a newer saved time replaces the backup copy, and an older or equal one does not', () => {
  const held = { text: progress(100), time: 100 }
  assert.deepEqual(nextCopy('progress_abc', progress(101), held, 999), { text: progress(101), time: 101 })
  assert.equal(nextCopy('progress_abc', progress(99), held, 999), null)
  assert.equal(nextCopy('progress_abc', progress(100, 'other'), held, 999), null)
  assert.deepEqual(nextCopy('progress_abc', progress(5), undefined, 999), { text: progress(5), time: 5 })
})

test('a saved progress with no time never replaces a copy', (t) => {
  t.mock.method(console, 'warn', () => {})
  assert.equal(savedTime('{'), null)
  assert.equal(nextCopy('progress_abc', '{', { text: progress(1), time: 1 }, 999), null)
  assert.equal(nextCopy('progress_abc', '{}', undefined, 999), null)
})

test('notes are copied when they change, and the index copy keeps every puzzle it has held', () => {
  assert.equal(nextCopy(NOTES, '[1]', { text: '[1]', time: 5 }, 999), null)
  assert.deepEqual(nextCopy(NOTES, '[2]', { text: '[1]', time: 5 }, 999), { text: '[2]', time: 999 })
  assert.deepEqual(nextCopy(INDEX, '[]', { text: '["abc","def"]', time: 5 }, 999), null)
  assert.deepEqual(nextCopy(INDEX, '["def","ghi"]', { text: '["abc","def"]', time: 5 }, 999), { text: '["abc","def","ghi"]', time: 999 })
})

test('a restore writes what is missing or older, newest first, and merges the index', () => {
  /** @type {[string, { text: string, time: number }][]} */
  const copies = [
    ['progress_old', { text: progress(10), time: 10 }],
    ['progress_newer', { text: progress(30), time: 30 }],
    ['progress_behind', { text: progress(20), time: 20 }],
    [NOTES, { text: '[1]', time: 5 }],
    [INDEX, { text: '["abc"]', time: 1 }]
  ]
  assert.deepEqual(restoreWrites(copies, reader({})), [
    ['progress_newer', progress(30)], ['progress_behind', progress(20)], ['progress_old', progress(10)], [NOTES, '[1]'], [INDEX, '["abc"]']
  ])
  assert.deepEqual(restoreWrites(copies, reader({ progress_old: progress(11), progress_newer: progress(30), progress_behind: progress(19), [NOTES]: '[2]', [INDEX]: '["def"]' })), [
    ['progress_behind', progress(20)], [INDEX, '["abc","def"]']
  ])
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
  assert.deepEqual(restoreWrites([[INDEX, { text: '["abc"]', time: 1 }]], reader({ [INDEX]: '{' })), [])
})

test('a row is solved by its solved record, in progress once its title is recorded, and not known before', () => {
  assert.equal(rowState({ title: 'A', solved: true }), 'Solved')
  assert.equal(rowState({ solved: true }), 'Solved')
  assert.equal(rowState({ title: '' }), 'In progress')
  assert.equal(rowState({ link: 'https://sudokupad.app/a' }), 'Not known')
  assert.equal(rowState(undefined), 'Not known')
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
    { title: '', setter: '', href: 'https://sudokupad.app/new', state: 'Not known', time: 3 },
    { title: '', setter: '', href: 'https://sudokupad.app/short%20one', state: 'Not known', time: 2 },
    { title: 'Old one', setter: 'Ann', href: 'https://sudokupad.app/old-link', state: 'Solved', time: 1 }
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

test('a Logic Masters puzzle page gives its difficulty and the id of each SudokuPad link in the setter\'s text', () => {
  const text = [
    'https://sudokupad.app/ob4b7gr3zr', 'https://sudokupad.app/pirifjrbnl?setting-nogrid=true&amp;x=1', 'https://beta.sudokupad.app/sudoku/oldId1',
    'https://app.crackingthecryptic.com/sudoku/ctcId2', 'https://sudokupad.app/?puzzleid=query%20id&amp;x=1', 'https://sudokupad.app/ann/my-puzzle', 'https://sudokupad.app/?x=1&amp;puzzleid=later',
    'https://sudokupad.app/ob4b7gr3zr'
  ].map(anchor).join('')
  assert.deepEqual(readPuzzlePage(lmdPage({ text })), { difficulty: 4, ids: ['ob4b7gr3zr', 'pirifjrbnl', 'oldId1', 'ctcId2', 'query id', 'ann/my-puzzle', 'later'] })
})

test('a link to another site, to SudokuPad\'s root or too long to be a short id, and one in a comment, give no id', () => {
  const text = [
    'https://tinyurl.com/abc', 'https://notsudokupad.app/abc', 'https://sudokupad.app/', '/Raetselportal/Raetsel/zeigen.php?id=000NDC',
    `https://sudokupad.app/scl${'x'.repeat(198)}`, 'https://sudokupad.app/bad%'
  ].map(anchor).join('')
  assert.deepEqual(readPuzzlePage(lmdPage({ text, after: anchor('https://sudokupad.app/incomment') })), { difficulty: 4, ids: [] })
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
  const saved = { short1: 2, byid: 5 }
  const rows = puzzleRows([
    ['progress_packed', copyAt(3, { shortid: 'short1' })],
    ['progress_byid', copyAt(2)],
    ['progress_neither', copyAt(1, { shortid: 'other' })]
  ], () => undefined, (id) => saved[id])
  assert.deepEqual(rows.map((row) => row.difficulty), [2, 5, undefined])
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
  const before = { GM_getValue: page.GM_getValue, GM_setValue: page.GM_setValue, Framework: page.Framework, window: page.window }
  t.after(() => Object.assign(page, before))
  const store = new Map()
  globalThis.GM_getValue = (key, fallback) => (store.has(key) ? store.get(key) : fallback)
  globalThis.GM_setValue = (key, value) => store.set(key, value)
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
})

test('the rewrite at pagehide writes only the keys it is given, and every written key is held from the copier', async (t) => {
  const page = /** @type {any} */ (globalThis)
  const before = { window: page.window }
  t.after(() => Object.assign(page, before))
  const stored = {}
  const listeners = {}
  page.window = { localStorage: { setItem: (key, text) => { stored[key] = text } }, addEventListener: (name, fn) => { listeners[name] = fn }, location: { reload () {} } }
  const { reloadWith } = await import('../src/puzzle-history/backups.js')
  const held = new Set()
  reloadWith([['progress_own', 'a'], ['progress_other', 'b'], [INDEX, 'c']], held, ['progress_own', INDEX])
  assert.deepEqual([...held], ['progress_own', 'progress_other', INDEX])
  listeners.pagehide()
  assert.deepEqual(stored, { progress_own: 'a', [INDEX]: 'c' })
})

// The script's old name stays only in docs/research's records, changelog-history.json and the glossary's _Avoid_ line (#1885).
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
