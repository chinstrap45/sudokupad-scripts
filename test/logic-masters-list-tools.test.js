'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, addRandom, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST } = require('../logic-masters-list-tools.user.js')

// The page's own markup (docs/research/logic-masters-observation-list/observation-list-page.md), with synthetic ids and titles.
const link = (kind, id) => `<a class="rp_uebersicht_${kind}" href="/Raetselportal/Raetsel/zeigen.php?id=${id}" title="Puzzle ${id}">${id}</a>`
const OVERVIEW = `<h2>Someone</h2>${link('notsolved', 'A1')} ${link('solved', 'B2')}<h2>Other</h2>${link('mine', 'C3')} ${link('bewmiss', 'D4')} ${link('notsolved', 'E5')}
<a href="/Raetselportal/Raetsel/zeigen.php?id=F6">a link with no class</a><a class="rp_uebersicht_notsolved" href="/Raetselportal/Benutzer/allgemein.php?name=x">not a puzzle</a>`

const memoryStorage = () => {
  const map = new Map()
  return { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => map.set(key, String(value)) }
}

test('parseOverview reads every puzzle link with its state, and only those', () => {
  assert.deepEqual(parseOverview(OVERVIEW), [
    { id: 'A1', kind: 'notsolved' }, { id: 'B2', kind: 'solved' }, { id: 'C3', kind: 'mine' }, { id: 'D4', kind: 'bewmiss' }, { id: 'E5', kind: 'notsolved' }
  ])
})

test('the random picks among the notsolved links only: not solved, solved and unrated, or own puzzles', () => {
  assert.deepEqual(idsOfKinds(parseOverview(OVERVIEW), 'notsolved'), ['A1', 'E5'])
})

test('Unobserve all solveds takes the solved and the solved-and-unrated links, and not own or unsolved ones', () => {
  assert.deepEqual(idsOfKinds(parseOverview(OVERVIEW), 'solved', 'bewmiss'), ['B2', 'D4'])
})

test('a search\'s overview is the same search on the overview page, every parameter kept', () => {
  assert.equal(overviewUrl('/Raetselportal/Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12'), '/Raetselportal/Statistik/uebersicht.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12')
  assert.equal(overviewUrl(OBSERVATION_LIST.url), '/Raetselportal/Statistik/uebersicht.php?suchliste=beobachtung')
})

test('an address that is not an extended search has no overview', () => {
  assert.throws(() => overviewUrl('/Raetselportal/Raetsel/zeigen.php?id=1'), /not an extended search address/)
})

test('the three list links are the ones read from the site', () => {
  assert.equal(ignoreUrl('0A1'), '/Raetselportal/Einstellungen/listen.php?list=ignoriert&id=0A1&aktion=add')
  assert.equal(stopObservingUrl('0A1'), '/Raetselportal/Einstellungen/listen.php?list=beobachtung&id=0A1&aktion=delete')
  assert.equal(puzzleUrl('0A1'), '/Raetselportal/Raetsel/zeigen.php?id=0A1')
})

test('pickPuzzle passes over what this tab was offered, and records what it picks', () => {
  assert.deepEqual(pickPuzzle(['a', 'b', 'c'], ['a', 'c'], 'c', () => 0), { id: 'b', offered: ['a', 'c', 'b'] })
})

test('pickPuzzle chooses by the random number among what is left', () => {
  assert.equal(pickPuzzle(['a', 'b', 'c', 'd'], ['a'], null, () => 0.99).id, 'd')
  assert.equal(pickPuzzle(['a', 'b', 'c', 'd'], ['a'], null, () => 0).id, 'b')
})

test('once every puzzle was offered the round starts over, without the puzzle just left first', () => {
  assert.deepEqual(pickPuzzle(['a', 'b'], ['a', 'b'], 'b', () => 0.99), { id: 'a', offered: ['a'] })
})

test('with one puzzle left the round starts over on it', () => {
  assert.deepEqual(pickPuzzle(['a'], ['a'], 'a', () => 0), { id: 'a', offered: ['a'] })
})

test('pickPuzzle with nothing unsolved picks nothing', () => {
  assert.equal(pickPuzzle([], ['a'], 'a'), null)
})

test('saved randoms: none at first, the name and search kept, a repeated name takes the new search, a blank name saves nothing', () => {
  const storage = memoryStorage()
  assert.deepEqual(savedRandoms(storage), [])
  assert.equal(addRandom(storage, '  Hard ones ', '/Raetselportal/Suche/erweitert.php?sort=schwer'), true)
  assert.equal(addRandom(storage, 'Easy', '/Raetselportal/Suche/erweitert.php?sort=leicht'), true)
  assert.equal(addRandom(storage, 'Hard ones', '/Raetselportal/Suche/erweitert.php?sort=schwer&suchaz=5'), true)
  assert.equal(addRandom(storage, '   ', '/Raetselportal/Suche/erweitert.php'), false)
  assert.deepEqual(savedRandoms(storage), [
    { name: 'Easy', url: '/Raetselportal/Suche/erweitert.php?sort=leicht' },
    { name: 'Hard ones', url: '/Raetselportal/Suche/erweitert.php?sort=schwer&suchaz=5' }
  ])
})

test('a saved list that cannot be read throws and is not taken for an empty one', () => {
  const storage = memoryStorage()
  storage.setItem(RANDOMS_KEY, '{not json')
  assert.throws(() => savedRandoms(storage), SyntaxError)
})
