export const PORTAL = '/Raetselportal/'
export const ORIGIN = 'https://logic-masters.de'
const OBSERVATION_KEY = 'beobachtung' // the site's name for the observation list, in its addresses
/** @typedef {{ name: string, url: string }} SearchList a saved search: its name and its address from the path on */

/** @type {SearchList} */
export const OBSERVATION_LIST = { name: 'Observation list', url: `${PORTAL}Suche/erweitert.php?suchliste=${OBSERVATION_KEY}` }
const SEARCH_PAGE = 'Suche/erweitert.php'
const OVERVIEW_PAGE = 'Statistik/uebersicht.php'
export const PUZZLE_PAGE = 'Raetsel/zeigen.php'
const LIST_PAGE = 'Einstellungen/listen.php'

/** @param {string} id */
export const puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`
/**
 * @param {string} list
 * @param {string} id
 * @param {string} action
 */
const listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`
/** @param {string} id */
export const ignoreUrl = (id) => listActionUrl('ignoriert', id, 'add')
/** @param {string} id */
export const stopObservingUrl = (id) => listActionUrl(OBSERVATION_KEY, id, 'delete')
/** @param {number} count */
export const puzzles = (count) => `${count} solved puzzle${count === 1 ? '' : 's'}`

// The observation list is shown by the search filtered to it, that search's overview and the list's own page.
/** @param {Pick<Location, 'pathname' | 'search'>} where */
export function isObservationPage ({ pathname, search }) {
  const params = new URLSearchParams(search)
  /**
   * @param {string} page
   * @param {string} name
   */
  const shows = (page, name) => pathname === PORTAL + page && params.get(name) === OBSERVATION_KEY
  return shows(SEARCH_PAGE, 'suchliste') || shows(OVERVIEW_PAGE, 'suchliste') || shows(LIST_PAGE, 'list')
}

// A search's overview lists every result in one request: the search's own address with the page swapped.
/** @param {string} searchUrl */
export function overviewUrl (searchUrl) {
  const url = new URL(searchUrl, ORIGIN)
  if (!url.pathname.endsWith(PORTAL + SEARCH_PAGE)) throw new Error(`${searchUrl} is not an extended search address`)
  url.pathname = PORTAL + OVERVIEW_PAGE
  return url.pathname + url.search
}

// The overview marks each puzzle link with a class for its state: notsolved, solved, bewmiss (solved and unrated) or mine.
/** @param {string} html */
export function parseOverview (html) {
  const found = []
  for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
    const kind = /class="rp_uebersicht_(\w+)"/.exec(tag)
    const id = /href="[^"]*zeigen\.php\?id=([^"&]+)/.exec(tag)
    if (kind && id) found.push({ id: id[1], kind: kind[1] })
  }
  return found
}

/**
 * @param {{ id: string, kind: string }[]} links
 * @param {...string} kinds
 */
export const idsOfKinds = (links, ...kinds) => links.filter((link) => kinds.includes(link.kind)).map((link) => link.id)

/**
 * @param {string[]} candidates
 * @param {string[]} offered
 * @param {string | null} current
 * @param {() => number} [random]
 * @returns {null | { only: true } | { only: false, id: string, offered: string[] }} null when there is no candidate; `only` when the puzzle open now is the one left, whatever was offered
 */
export function pickPuzzle (candidates, offered, current, random = Math.random) {
  if (candidates.length === 0) return null
  if (candidates.every((puzzle) => puzzle === current)) return { only: true }
  let pool = candidates.filter((puzzle) => !offered.includes(puzzle))
  let kept = offered
  if (pool.length === 0) {
    pool = candidates.filter((puzzle) => puzzle !== current)
    kept = []
  }
  const id = pool[Math.floor(random() * pool.length)]
  return { only: false, id, offered: [...kept, id] }
}
