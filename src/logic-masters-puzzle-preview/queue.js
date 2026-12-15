// One request at a time, a gap after each, and a pause when the server answers busy.
const REQUEST_GAP_MS = 200
// LMD answers 503 or 429 when it is loaded or throttling. That lookup alone fails, nothing is asked for BUSY_PAUSE_MS,
// and it is not saved, so a later visit tries again. After MAX_BUSY_IN_A_ROW busy answers in a row the page asks no more
// by itself: only a click on a Busy label does, and such a request still takes its turn here, after any pause.
const BUSY_PAUSE_MS = 30 * 1000
const MAX_BUSY_IN_A_ROW = 3
export class BusyError extends Error {}

/** @typedef {{ rank: number, clicked?: boolean, job: () => Promise<any>, resolve: (response: any) => void, reject: (error: unknown) => void }} Waiting */
/** @typedef {{ waiting: Waiting[], running: boolean, busyInARow: number, stopped: boolean, paused?: boolean, onPause?: () => void }} Queue */

function takeNext (waiting) {
  let best = 0
  waiting.forEach((entry, i) => { if (entry.rank < waiting[best].rank) best = i })
  return waiting.splice(best, 1)[0]
}

/**
 * @param {Queue} queue
 * @param {boolean} paused
 */
function setPaused (queue, paused) {
  queue.paused = paused
  if (queue.onPause) queue.onPause()
}

/**
 * @param {Queue} queue
 * @param {(ms: number) => Promise<unknown>} sleep
 */
export async function runQueue (queue, sleep) {
  queue.running = true
  await sleep(REQUEST_GAP_MS) // cache reads of a page's links finish within this, so the nearest links are queued before the first request
  while (queue.waiting.length > 0) {
    const { job, resolve, reject } = takeNext(queue.waiting)
    let busy = false
    try {
      const response = await job()
      busy = response.status === 503 || response.status === 429
      if (busy) reject(new BusyError('server busy'))
      else resolve(response)
    } catch (error) {
      reject(error)
    }
    queue.busyInARow = busy ? queue.busyInARow + 1 : 0
    if (queue.busyInARow >= MAX_BUSY_IN_A_ROW) {
      queue.stopped = true
      const dropped = queue.waiting.filter((entry) => !entry.clicked)
      queue.waiting = queue.waiting.filter((entry) => entry.clicked)
      for (const entry of dropped) entry.reject(new BusyError('server busy, stopped'))
    }
    if (busy) setPaused(queue, true)
    await sleep(busy ? BUSY_PAUSE_MS : REQUEST_GAP_MS)
    if (busy) setPaused(queue, false)
  }
  queue.running = false
}
