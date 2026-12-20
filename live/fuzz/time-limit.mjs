// The time limit of the mutant and planted-bug sweeps (#1830): a mutant can freeze its page's main thread, where no Playwright call ever answers, so nothing else ends the run.
import { closeRouted } from '../cache.mjs'

/** @type {unique symbol} */
export const TIMED_OUT = Symbol('timed out')

// What `promise` gives, or `TIMED_OUT` once `ms` have passed. The work behind it goes on; `restart` below is what stops it.
/** @template T @param {Promise<T>} promise @param {number} ms @returns {Promise<T | typeof TIMED_OUT>} */
export async function withinLimit (promise, ms) {
  let timer
  try {
    return await Promise.race([promise, new Promise((/** @type {(value: typeof TIMED_OUT) => void} */ resolve) => { timer = setTimeout(resolve, ms, TIMED_OUT) })])
  } finally {
    clearTimeout(timer)
  }
}

// A browser that can be swapped for a new one, so a run past its limit does not keep a page spinning under the runs after it. The old one's routes are dropped first
// (`closeRouted`), and each step of closing it has its own limit, since a stuck page may not answer it either.
/** @param {() => Promise<import('playwright').Browser>} launch @param {{ limitMs?: number }} [options] */
export async function restartable (launch, { limitMs = 10000 } = {}) {
  let browser = await launch()
  const drop = async (/** @type {import('playwright').Browser} */ old) => {
    const step = (/** @type {Promise<unknown>} */ closing) => withinLimit(closing.catch((error) => console.log(`closing the stuck browser: ${error.message}`)), limitMs)
    for (const context of old.contexts()) await step(closeRouted(context))
    await step(old.close())
  }
  return {
    get browser () { return browser },
    async restart () {
      const old = browser
      browser = await launch()
      await drop(old)
    },
    close: () => browser.close()
  }
}
