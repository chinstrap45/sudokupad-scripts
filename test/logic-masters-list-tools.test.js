'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, allLists, addList, renameList, moveList, removeList, defaultList, setDefault, savedAs, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST } = require('../src/logic-masters-list-tools/logic-masters-list-tools.js')

// The page's own markup (docs/research/logic-masters-list-tools/observation-list-page.md).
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
  assert.deepEqual(pickPuzzle(['a', 'b', 'c'], ['a', 'c'], 'c', () => 0), { only: false, id: 'b', offered: ['a', 'c', 'b'] })
})

test('pickPuzzle chooses by the random number among what is left', () => {
  assert.equal(/** @type {any} */ (pickPuzzle(['a', 'b', 'c', 'd'], ['a'], null, () => 0.99)).id, 'd')
  assert.equal(/** @type {any} */ (pickPuzzle(['a', 'b', 'c', 'd'], ['a'], null, () => 0)).id, 'b')
})

test('once every puzzle was offered the round starts over, without the puzzle just left first', () => {
  assert.deepEqual(pickPuzzle(['a', 'b'], ['a', 'b'], 'b', () => 0.99), { only: false, id: 'a', offered: ['a'] })
})

test('with only the puzzle left that is open now, the pick says so and offers nothing new', () => {
  assert.deepEqual(pickPuzzle(['a'], ['a'], 'a', () => 0), { only: true })
  assert.deepEqual(pickPuzzle(['b'], ['a'], 'b', () => 0), { only: true }, 'even when this tab never offered it')
  assert.equal(pickPuzzle(['a'], [], null, () => 0)?.only, false, 'from the main button there is no puzzle to stay on')
})

test('pickPuzzle with nothing unsolved picks nothing', () => {
  assert.equal(pickPuzzle([], ['a'], 'a'), null)
})

const HARD = '/Raetselportal/Suche/erweitert.php?sort=schwer&suchaz=5'
const EASY = '/Raetselportal/Suche/erweitert.php?suchaz=9'
const names = (storage) => allLists(storage).map((list) => list.name)
const withTwo = () => {
  const storage = memoryStorage()
  addList(storage, '  Hard ones ', HARD)
  addList(storage, 'Easy', EASY)
  return storage
}

test('the lists are the observation list alone at first, then each added one, its name trimmed', () => {
  assert.deepEqual(allLists(memoryStorage()), [OBSERVATION_LIST])
  const storage = withTwo()
  assert.deepEqual(allLists(storage), [OBSERVATION_LIST, { name: 'Hard ones', url: HARD }, { name: 'Easy', url: EASY }])
})

test('randoms saved by the version before keep working, after the observation list', () => {
  const storage = memoryStorage()
  storage.setItem(RANDOMS_KEY, JSON.stringify([{ name: 'Old', url: HARD }]))
  assert.deepEqual(names(storage), ['Observation list', 'Old'])
  assert.deepEqual(savedRandoms(storage), [{ name: 'Old', url: HARD }])
})

test('a full address is stored as the site\'s own path and query', () => {
  const storage = memoryStorage()
  addList(storage, 'Pasted', `  https://logic-masters.de${HARD}  `)
  assert.equal(allLists(storage)[1].url, HARD)
})

test('adding refuses a blank name, a name in use, a search already saved and a link that is not an extended search', () => {
  const storage = withTwo()
  assert.throws(() => addList(storage, '   ', '/Raetselportal/Suche/erweitert.php?suchaz=1'), /Give the list a name/)
  assert.throws(() => addList(storage, 'Easy', '/Raetselportal/Suche/erweitert.php?suchaz=1'), /already named "Easy"/)
  assert.throws(() => addList(storage, 'Again', HARD), /Already saved as "Hard ones"/)
  assert.throws(() => addList(storage, 'Puzzle', '/Raetselportal/Raetsel/zeigen.php?id=1'), /not an extended search address/)
  assert.throws(() => addList(storage, 'Nothing', ''), /not an extended search address/)
  assert.deepEqual(names(storage), ['Observation list', 'Hard ones', 'Easy'])
})

test('a search is the same search whatever its sort order, page, language or parameter order', () => {
  const storage = withTwo()
  assert.equal(savedAs(storage, '/Raetselportal/Suche/erweitert.php?suchaz=5&lang=en&start=20').name, 'Hard ones')
  assert.equal(savedAs(storage, '/Raetselportal/Suche/erweitert.php?sort=zufall&suchliste=beobachtung').name, 'Observation list')
  addList(storage, 'Two filters', '/Raetselportal/Suche/erweitert.php?suchazvergl=gr&suchaz=12')
  assert.equal(savedAs(storage, '/Raetselportal/Suche/erweitert.php?suchaz=12&suchazvergl=gr').name, 'Two filters')
  assert.equal(savedAs(storage, '/Raetselportal/Suche/erweitert.php?suchaz=6'), undefined)
})

test('renaming changes the name only, the observation list\'s too, and refuses a blank or used one', () => {
  const storage = withTwo()
  renameList(storage, { name: 'Easy', url: EASY }, ' Gentle ')
  renameList(storage, OBSERVATION_LIST, 'Watched')
  renameList(storage, { name: 'Gentle', url: EASY }, 'Gentle ') // its own name is not one in use
  assert.deepEqual(names(storage), ['Watched', 'Hard ones', 'Gentle'])
  assert.equal(allLists(storage)[0].url, OBSERVATION_LIST.url)
  assert.throws(() => renameList(storage, { name: 'Gentle', url: EASY }, 'Watched'), /already named/)
  assert.throws(() => renameList(storage, { name: 'Gentle', url: EASY }, ' '), /Give the list a name/)
  assert.deepEqual(names(storage), ['Watched', 'Hard ones', 'Gentle'])
})

test('moving swaps a list with its neighbour, the observation list included, and stops at the ends', () => {
  const storage = withTwo()
  moveList(storage, OBSERVATION_LIST, 1)
  assert.deepEqual(names(storage), ['Hard ones', 'Observation list', 'Easy'])
  moveList(storage, { name: 'Easy', url: EASY }, -1)
  assert.deepEqual(names(storage), ['Hard ones', 'Easy', 'Observation list'])
  moveList(storage, { name: 'Hard ones', url: HARD }, -1)
  moveList(storage, OBSERVATION_LIST, 1)
  assert.deepEqual(names(storage), ['Hard ones', 'Easy', 'Observation list'])
})

test('removing takes a list off, and never the observation list', () => {
  const storage = withTwo()
  removeList(storage, { name: 'Hard ones', url: HARD })
  assert.throws(() => removeList(storage, OBSERVATION_LIST), /cannot be removed/)
  assert.deepEqual(names(storage), ['Observation list', 'Easy'])
})

test('the default is the observation list until one is picked, and again once the picked one is removed, even if it is added back', () => {
  const storage = withTwo()
  assert.equal(defaultList(storage).name, 'Observation list')
  setDefault(storage, EASY)
  assert.equal(defaultList(storage).name, 'Easy')
  removeList(storage, { name: 'Easy', url: EASY })
  assert.equal(defaultList(storage).name, 'Observation list')
  addList(storage, 'Easy', EASY)
  assert.equal(defaultList(storage).name, 'Observation list')
})

test('a saved list that cannot be read throws and is not taken for an empty one', () => {
  const storage = memoryStorage()
  storage.setItem(RANDOMS_KEY, '{not json')
  assert.throws(() => savedRandoms(storage), SyntaxError)
})

const { request } = require('../src/logic-masters-list-tools/requests.js')
const { openedPuzzle } = require('../src/logic-masters-list-tools/controls.js')

const realFetch = globalThis.fetch
test.afterEach(() => { globalThis.fetch = realFetch })
const answering = (body, status = 200) => { globalThis.fetch = async () => new Response(body, { status }) }

test('a request answered with the login box\'s password field is a failure, whatever the case or quoting of the markup', async () => {
  for (const field of ['<input type="password" name="pw">', '<INPUT TYPE=PASSWORD>', "<input type = 'password'>"]) {
    answering(`<body>You are not logged in. ${field}</body>`)
    await assert.rejects(request('/Raetselportal/Einstellungen/listen.php?list=ignoriert&id=A&aktion=add'), /login box \(logged in\?\)/)
  }
})

test('a request answered without a password field returns its response, body still readable', async () => {
  answering('<body>ok <input type="text"></body>')
  assert.equal(await (await request('/x')).text(), '<body>ok <input type="text"></body>')
})

test('a request answered with an error status fails with it', async () => {
  answering('busy', 503)
  await assert.rejects(request('/x'), /HTTP 503/)
})

test('openedPuzzle reads what the script stored for this puzzle, and null for a value that is not JSON', () => {
  const store = { value: null }
  globalThis.sessionStorage = /** @type {any} */ ({ getItem: () => store.value })
  globalThis.location = /** @type {any} */ ({ pathname: '/Raetselportal/Raetsel/zeigen.php', search: '?id=A1' })
  store.value = JSON.stringify({ B9: '/t', A1: '/s' })
  assert.deepEqual(openedPuzzle(), { opened: { url: '/s', id: 'A1' }, id: 'A1' })
  store.value = JSON.stringify({ B9: '/t' })
  assert.equal(openedPuzzle(), null, 'a puzzle this tab did not open')
  store.value = '{not json'
  assert.equal(openedPuzzle(), null)
  store.value = JSON.stringify({ url: '/s', id: 'B2' })
  assert.equal(openedPuzzle(), null)
  delete globalThis.sessionStorage
  delete globalThis.location
})
