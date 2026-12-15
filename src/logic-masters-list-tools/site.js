// What the portal's pages and links look like, and the pure reading of them: no page, no storage, no request.
export const PORTAL = '/Raetselportal/'
export const ORIGIN = 'https://logic-masters.de'
export const OBSERVATION_KEY = 'beobachtung' // the site's name for the observation list, in its addresses
export const OBSERVATION_LIST = { name: 'Observation list', url: `${PORTAL}Suche/erweitert.php?suchliste=${OBSERVATION_KEY}` }
export const SEARCH_PAGE = 'Suche/erweitert.php'
export const OVERVIEW_PAGE = 'Statistik/uebersicht.php'
export const PUZZLE_PAGE = 'Raetsel/zeigen.php'
export const LIST_PAGE = 'Einstellungen/listen.php'

// ---- what the site's pages and links look like ----
/** @param {string} id */
export const puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`
const listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`
/** @param {string} id */
export const ignoreUrl = (id) => listActionUrl('ignoriert', id, 'add')
/** @param {string} id */
export const stopObservingUrl = (id) => listActionUrl(OBSERVATION_KEY, id, 'delete')
export const puzzles = (count) => `${count} solved puzzle${count === 1 ? '' : 's'}`

// The observation list is shown by the search filtered to it, that search's overview and the list's own page.
export function isObservationPage ({ pathname, search }) {
  const params = new URLSearchParams(search)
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
 */
export function pickPuzzle (candidates, offered, current, random = Math.random) {
  if (candidates.length === 0) return null
  let pool = candidates.filter((puzzle) => !offered.includes(puzzle))
  let kept = offered
  if (pool.length === 0) {
    pool = candidates.filter((puzzle) => puzzle !== current)
    if (pool.length === 0) pool = candidates
    kept = []
  }
  const id = pool[Math.floor(random() * pool.length)]
  return { id, offered: [...kept, id] }
}
