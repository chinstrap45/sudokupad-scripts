/* eslint-env browser */
import { OBSERVATION_LIST, ORIGIN, PORTAL, idsOfKinds, overviewUrl, parseOverview, pickPuzzle, puzzleUrl, puzzles, stopObservingUrl } from './site.js'
import { OFFERED_KEY, offeredIn } from './lists.js'

export const OPENED_KEY = 'lm-list-tools:opened'
/**
 * @param {Pick<Storage, 'getItem'>} storage
 * @returns {Record<string, string>} each puzzle this tab opened from a list, to that list's address; unreadable storage or a value that is not JSON holds none
 */
export function openedIn (storage) {
  try {
    const opened = JSON.parse(storage.getItem(OPENED_KEY) || '{}')
    return opened && typeof opened === 'object' && !Array.isArray(opened) ? opened : {}
  } catch {
    return {}
  }
}
const UNOBSERVE_GAP_MS = 2000 // from one "Stop observing" request to the next: the site answers 503 to a burst
const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would leave its button waiting for good
const NOTHING_UNSOLVED = 'Nothing unsolved here'
const ONLY_ONE_LEFT = 'This is the only one left'

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Unlike Logic Masters Puzzle Preview, which asks for hundreds of pages unprompted, this script asks only when clicked, so a busy answer (503) is shown as the failure it is.
// A logged-out session gets 200 on the address asked, with the login box on the page, and a search or overview then lists every puzzle (Chris, 2026-12-20), so an answer holding a password field is a failure.
const LOGIN_BOX = /type\s*=\s*["']?password/i
/** @param {string} url */
export async function request (url) {
  const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  if (LOGIN_BOX.test(await response.clone().text())) throw new Error('the site shows its login box (logged in?)')
  return response
}

// A redirect to another page, such as a login page that answers 200 and has no puzzle links, would read as an empty search.
/** @param {string} url */
async function overviewOf (url) {
  const response = await request(url)
  const wanted = new URL(url, ORIGIN).pathname
  if (new URL(response.url).pathname !== wanted) throw new Error(`sent to ${new URL(response.url).pathname} instead of the overview (logged in?)`)
  return parseOverview(await response.text())
}

/**
 * @param {string} searchUrl
 * @param {string | null} current
 * @param {string | null} skip
 * @returns {Promise<string | null>} the puzzle's address, a message to show, or null when nothing is unsolved
 */
async function pickFor (searchUrl, current, skip) {
  const candidates = idsOfKinds(await overviewOf(overviewUrl(searchUrl)), 'notsolved').filter((id) => id !== skip)
  const picked = pickPuzzle(candidates, offeredIn(sessionStorage, searchUrl), current)
  if (!picked) return null
  if (picked.only) return ONLY_ONE_LEFT
  sessionStorage.setItem(OFFERED_KEY + searchUrl, JSON.stringify(picked.offered))
  // Every puzzle this tab opened keeps its list, so Back to an earlier one still finds it.
  sessionStorage.setItem(OPENED_KEY, JSON.stringify({ ...openedIn(sessionStorage), [picked.id]: searchUrl }))
  return puzzleUrl(picked.id)
}

/**
 * @param {string} searchUrl
 * @param {string | null} current the puzzle open now, kept out of the pick when others are left
 * @param {string | null} skip a puzzle never picked
 */
export async function goToRandom (searchUrl, current, skip) {
  const address = await pickFor(searchUrl, current, skip)
  if (address === null) return NOTHING_UNSOLVED
  if (!address.startsWith(PORTAL)) return address
  location.assign(address)
  return undefined
}

/** @param {(text: string) => void} report */
export async function unobserveSolved (report) {
  const ids = idsOfKinds(await overviewOf(overviewUrl(OBSERVATION_LIST.url)), 'solved', 'bewmiss')
  if (ids.length === 0) return 'No solved puzzles to remove'
  if (!window.confirm(`Remove ${puzzles(ids.length)} from your observation list?`)) return undefined
  let removed = 0
  for (const id of ids) {
    if (removed > 0) await sleep(UNOBSERVE_GAP_MS)
    try {
      await request(stopObservingUrl(id))
    } catch (error) {
      return `Removed ${removed} of ${ids.length}, then stopped: ${error.message}`
    }
    removed++
    report(`Removing... ${removed} of ${ids.length}`)
  }
  return `Removed ${puzzles(removed)}`
}
