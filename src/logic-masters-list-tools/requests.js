/* eslint-env browser */
import { OBSERVATION_LIST, ORIGIN, idsOfKinds, overviewUrl, parseOverview, pickPuzzle, puzzleUrl, puzzles, stopObservingUrl } from './site.js'
import { OFFERED_KEY, offeredIn } from './lists.js'

// The requests the script makes, and the random and unobserve runs that are made of them.
export const OPENED_KEY = 'lm-list-tools:opened'
const UNOBSERVE_GAP_MS = 2000 // from one "Stop observing" request to the next: the site answers 503 to a burst
const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would leave its button waiting for good
export const NOTHING_UNSOLVED = 'Nothing unsolved here'

// ---- requests ----
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Unlike Logic Masters Puzzle Preview, which asks for hundreds of pages unprompted, this script asks only when clicked, so a busy answer (503)
// is shown as the failure it is and the person tries again.
// A logged-out session is not sent anywhere: the site answers 200 on the address asked, with its login box on the page, and a search or
// overview then lists every puzzle (Chris, 2026-12-20), so an answer holding the login box's password field is a failure.
const LOGIN_BOX = /type\s*=\s*["']?password/i
export async function request (url) {
  const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  if (LOGIN_BOX.test(await response.clone().text())) throw new Error('the site shows its login box (logged in?)')
  return response
}

// A redirect to another page, such as a login page that answers 200 and has no puzzle links, would read as an empty search.
export async function overviewOf (url) {
  const response = await request(url)
  const wanted = new URL(url, ORIGIN).pathname
  if (new URL(response.url).pathname !== wanted) throw new Error(`sent to ${new URL(response.url).pathname} instead of the overview (logged in?)`)
  return parseOverview(await response.text())
}

// ---- the random ----
export async function pickFor (searchUrl, current, skip) {
  const candidates = idsOfKinds(await overviewOf(overviewUrl(searchUrl)), 'notsolved').filter((id) => id !== skip)
  const picked = pickPuzzle(candidates, offeredIn(sessionStorage, searchUrl), current)
  if (!picked) return null
  sessionStorage.setItem(OFFERED_KEY + searchUrl, JSON.stringify(picked.offered))
  sessionStorage.setItem(OPENED_KEY, JSON.stringify({ url: searchUrl, id: picked.id }))
  return puzzleUrl(picked.id)
}

export async function goToRandom (searchUrl, current, skip) {
  const address = await pickFor(searchUrl, current, skip)
  if (address === null) return NOTHING_UNSOLVED
  location.assign(address)
  return undefined
}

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
