// Shared by the live checks: the page's clock, held still. Not a check itself, so `live/**/*.live.mjs` skips it.

/** @typedef {import('playwright').Page} Page */

// Longer than any wait between the page's own reading of the time and the stop.
const AHEAD_MS = 60 * 1000

// Time enough, given to `pass`, for the page's next animation frame.
export const FRAME_PASSED_MS = 20

// Runs `check` with the page's clock stopped: dates, animation frames and the timers set inside `check` go on only by the `pass(ms)` it is given, so what must be read or pressed before
// one of those timers runs out is on time however slow the machine is. A timer already running when the clock stops is not held: it runs on in real time, or, in a page whose clock
// was stopped before, runs out at the stop. So what starts the timer goes inside `check`. CSS transitions, input events and the page's answers to them go on as ever.
// The clock runs on afterwards, a minute ahead, in this page and after its reloads.
/**
 * @template T
 * @param {Page} p
 * @param {(pass: (ms: number) => Promise<void>) => Promise<T>} check
 * @returns {Promise<T>}
 */
export async function withClockStopped (p, check) {
  await p.clock.install()
  await p.clock.pauseAt(await p.evaluate(() => Date.now()) + AHEAD_MS)
  try {
    return await check((ms) => p.clock.runFor(ms))
  } finally {
    await p.clock.resume()
  }
}
