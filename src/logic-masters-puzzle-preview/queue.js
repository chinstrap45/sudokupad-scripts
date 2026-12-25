const REQUEST_GAP_MS = 200
// LMD answers 503 or 429 when it is loaded or throttling: that lookup alone fails and nothing is asked for BUSY_PAUSE_MS.
// After MAX_BUSY_IN_A_ROW busy answers in a row the page asks no more by itself: only a click on a Busy label does,
// and such a request still takes its turn here, after any pause.
const BUSY_PAUSE_MS = 30 * 1000
const MAX_BUSY_IN_A_ROW = 3
export class BusyError extends Error {}

const FAR_RANK = 1e9 // a link not near the screen waits behind every near one, in page order among themself
/** @typedef {{ rank: number, clicked?: boolean, near?: () => boolean, job: () => Promise<Response>, resolve: (response: Response) => void, reject: (error: unknown) => void }} Waiting */
/** @typedef {{ waiting: Waiting[], running: boolean, busyInARow: number, stopped: boolean, paused?: boolean, onPause?: () => void }} Queue */

// Nearness is read here, when the request is taken: a link scrolled to while it waited goes ahead of the ones above it. A clicked retry has the lowest rank and no `near`, so it goes first.
/** @param {Waiting} entry */
const turnOf = (entry) => entry.rank + (entry.near && !entry.near() ? FAR_RANK : 0)

/** @param {Waiting[]} waiting */
function takeNext (waiting) {
  const turns = waiting.map(turnOf)
  let best = 0
  turns.forEach((turn, i) => { if (turn < turns[best]) best = i })
  return waiting.splice(best, 1)[0]
}

/**
 * @param {Queue} line
 * @param {boolean} paused
 */
function setPaused (line, paused) {
  line.paused = paused
  if (line.onPause) line.onPause()
}

/**
 * @param {Queue} line
 * @param {(ms: number) => Promise<unknown>} pause
 */
export async function runQueue (line, pause) {
  line.running = true
  await pause(REQUEST_GAP_MS) // cache reads of a page's links finish within this, so the nearest links are queued before the first request
  while (line.waiting.length > 0) {
    const { job, resolve, reject } = takeNext(line.waiting)
    let busy = false
    try {
      const response = await job()
      busy = response.status === 503 || response.status === 429
      if (busy) reject(new BusyError('server busy'))
      else resolve(response)
    } catch (error) {
      reject(error)
    }
    line.busyInARow = busy ? line.busyInARow + 1 : 0
    if (line.busyInARow >= MAX_BUSY_IN_A_ROW) {
      line.stopped = true
      const dropped = line.waiting.filter((entry) => !entry.clicked)
      line.waiting = line.waiting.filter((entry) => entry.clicked)
      for (const entry of dropped) entry.reject(new BusyError('server busy, stopped'))
    }
    if (busy) setPaused(line, true)
    await pause(busy ? BUSY_PAUSE_MS : REQUEST_GAP_MS)
    if (busy) setPaused(line, false)
  }
  line.running = false
}
