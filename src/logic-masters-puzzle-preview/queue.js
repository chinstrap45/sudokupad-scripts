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
