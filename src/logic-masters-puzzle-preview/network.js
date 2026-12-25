/* eslint-env browser */
import { BusyError, runQueue } from './queue.js'
import { currentAddress } from './freshness.js'
import { dbGet, dbPut } from './storage.js'

const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would hold the queue and leave its box at Loading...

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
/** @type {import('./queue.js').Queue} */
export const queue = { waiting: [], running: false, busyInARow: 0, stopped: false }

/** @typedef {{ rank: number, clicked: boolean, near?: () => boolean }} Turn */

/**
 * @param {() => Promise<Response>} job
 * @param {Turn} turn
 * @returns {Promise<Response>}
 */
function politely (job, turn) {
  return new Promise((resolve, reject) => {
    if (queue.stopped && !turn.clicked) return reject(new BusyError('server busy, stopped'))
    queue.waiting.push({ job, ...turn, resolve, reject })
    if (!queue.running) runQueue(queue, sleep)
  })
}

/**
 * @param {string} pageUrl
 * @param {Turn} turn
 * @returns {Promise<string | null>}
 */
async function fetchImageAddress (pageUrl, turn) {
  const response = await politely(() => fetch(pageUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const html = await response.text()
  const match = html.match(/<img[^>]+src="([^"]*bild\.php[^"]*)"/i)
  return match ? new URL(match[1].replace(/&amp;/g, '&'), pageUrl).href : null
}

// Each lookup is asked once per page view even when two links point at one puzzle, unless the answer was Busy or a failure.
/** @type {Map<string, Promise<any>>} */ // any: one map holds the address lookups (string or null) and the picture lookups (string)
const pending = new Map()
/**
 * @template T
 * @param {string} key
 * @param {() => Promise<T>} make
 * @returns {Promise<T>}
 */
function once (key, make) {
  if (!pending.has(key)) {
    const answer = make()
    pending.set(key, answer)
    // A failed answer, busy or not, is not kept, so a click asks again.
    answer.catch(() => { pending.delete(key) })
  }
  return pending.get(key)
}

/**
 * @param {string} pageUrl
 * @param {Turn} turn
 */
export function imageAddressFor (pageUrl, turn) {
  return once('page:' + pageUrl, async () => currentAddress(
    await dbGet('pages', pageUrl),
    () => fetchImageAddress(pageUrl, turn),
    (entry) => dbPut('pages', pageUrl, entry)
  ))
}

/**
 * @param {string} src
 * @param {Turn} turn
 */
async function downloadImage (src, turn) {
  const response = await politely(() => fetch(src, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.blob()
}

/**
 * @param {string} src
 * @param {Turn} turn
 */
export function pictureFor (src, turn) {
  return once('image:' + src, async () => {
    const saved = await dbGet('images', src)
    const blob = saved ? saved.blob : await downloadImage(src, turn)
    const written = dbPut('images', src, { blob, used: Date.now() })
    // A cached picture's new timestamp is not awaited: nothing is shown on it, and a lost one only changes which image is trimmed first.
    if (!saved) await written
    return URL.createObjectURL(blob)
  })
}
