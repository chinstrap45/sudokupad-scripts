import { OBSERVATION_LIST, ORIGIN, overviewUrl } from './site.js'

/** @typedef {import('./site.js').SearchList} SearchList */

export const RANDOMS_KEY = 'lm-list-tools:randoms'
export const DEFAULT_KEY = 'lm-list-tools:default'
export const OFFERED_KEY = 'lm-list-tools:offered:'

/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @returns {SearchList[]}
 */
export const savedRandoms = (storage) => {
  const raw = storage.getItem(RANDOMS_KEY)
  return raw === null ? [] : JSON.parse(raw)
}

// The observation list is stored only once it has been renamed or moved, or another list added after it; until then it comes first.
/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @returns {SearchList[]}
 */
export function allLists (storage) {
  const saved = savedRandoms(storage)
  return saved.some((list) => list.url === OBSERVATION_LIST.url) ? saved : [OBSERVATION_LIST, ...saved]
}

/**
 * @param {Pick<Storage, 'setItem'>} storage
 * @param {SearchList[]} lists
 */
const saveLists = (storage, lists) => storage.setItem(RANDOMS_KEY, JSON.stringify(lists))

// What a search finds: its sort order, result page and language change nothing about which puzzles a random picks from.
/** @param {string} searchUrl */
function searchKey (searchUrl) {
  const url = new URL(searchUrl, ORIGIN)
  for (const name of ['sort', 'start', 'lang']) url.searchParams.delete(name)
  url.searchParams.sort()
  return url.pathname + url.search
}

/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @param {string} searchUrl
 */
export const savedAs = (storage, searchUrl) => allLists(storage).find((list) => searchKey(list.url) === searchKey(searchUrl))

/**
 * @param {SearchList[]} lists
 * @param {string} name
 */
const cleanName = (lists, name) => {
  const clean = String(name).trim()
  if (!clean) throw new Error('Give the list a name')
  if (lists.some((list) => list.name === clean)) throw new Error(`A list is already named "${clean}"`)
  return clean
}

/**
 * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
 * @param {string} name
 * @param {string} address a search's permanent link, whole or from the path on
 */
export function addList (storage, name, address) {
  const text = String(address).trim()
  if (!text) throw new Error('An empty link is not an extended search address')
  const url = new URL(text, ORIGIN)
  overviewUrl(url.href)
  const saved = savedAs(storage, url.pathname + url.search)
  if (saved) throw new Error(`Already saved as "${saved.name}"`)
  const lists = allLists(storage)
  saveLists(storage, [...lists, { name: cleanName(lists, name), url: url.pathname + url.search }])
}

/**
 * @param {SearchList[]} lists
 * @param {SearchList} list
 */
const indexOfList = (lists, { name, url }) => {
  const at = lists.findIndex((list) => list.name === name && list.url === url)
  if (at < 0) throw new Error(`"${name}" is no longer saved`)
  return at
}

/**
 * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
 * @param {SearchList} list
 * @param {string} name
 */
export function renameList (storage, list, name) {
  const lists = allLists(storage)
  const at = indexOfList(lists, list)
  const clean = cleanName(lists.filter((_, i) => i !== at), name)
  saveLists(storage, lists.map((other, i) => (i === at ? { name: clean, url: other.url } : other)))
  return { name: clean, url: list.url }
}

/**
 * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
 * @param {SearchList} list
 * @param {-1 | 1} step
 */
export function moveList (storage, list, step) {
  const lists = [...allLists(storage)]
  const at = indexOfList(lists, list)
  const to = at + step
  if (to < 0 || to >= lists.length) return
  ;[lists[at], lists[to]] = [lists[to], lists[at]]
  saveLists(storage, lists)
}

/** @param {Pick<Storage, 'getItem'>} storage */
export function defaultList (storage) {
  const lists = allLists(storage)
  const url = storage.getItem(DEFAULT_KEY)
  return lists.find((list) => list.url === url) || lists.find((list) => list.url === OBSERVATION_LIST.url)
}

/**
 * @param {Pick<Storage, 'setItem'>} storage
 * @param {string} url
 */
export const setDefault = (storage, url) => storage.setItem(DEFAULT_KEY, url)

/**
 * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
 * @param {SearchList} list
 */
export function removeList (storage, list) {
  if (list.url === OBSERVATION_LIST.url) throw new Error('The observation list cannot be removed')
  const lists = allLists(storage)
  const at = indexOfList(lists, list)
  if (storage.getItem(DEFAULT_KEY) === list.url) setDefault(storage, OBSERVATION_LIST.url)
  saveLists(storage, lists.filter((_, i) => i !== at))
}

/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @param {string} url
 * @returns {string[]}
 */
export const offeredIn = (storage, url) => JSON.parse(storage.getItem(OFFERED_KEY + url) || '[]')
