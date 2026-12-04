// One route scenario of `close.live.mjs`, in a process of its own, since what a late route callback does is end the process:
//   node live/fuzz/close-child.mjs <scenario>
// All but `open-error` load a local server and no SudokuPad, and print the paths the server was asked for after the first load. Not a check itself.
import { createServer } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'
import { closeRouted } from '../cache.mjs'
import { openTarget } from './fuzz.mjs'
import { holdRoute } from './held-route.mjs'
import { FUZZ_PUZZLES } from './puzzle-set.mjs'

// A page on a local server, one request for `/slow` held by a route on `routed` ('page' or 'context'), then `close(...)` with that request still in flight.
/** @param {import('playwright').Browser} browser @param {{ routed: string, method?: string, close: Function }} scenario */
async function inFlight (browser, { routed, method, close }) {
  const hits = []
  const server = createServer((q, r) => { hits.push(q.url); r.end('served') }).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(`http://127.0.0.1:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/`)
  hits.length = 0
  const held = await holdRoute({ page, context }[routed], '**/slow', method)
  await page.evaluate(() => { window.slow = window.fetch('/slow').then(() => 'answered', () => 'failed') })
  await held.inFlight
  await close({ context, page, release: held.release })
  await sleep(500) // nothing may end the process while the released handler runs
  server.close()
  console.log(`hits ${JSON.stringify(hits)}`)
}

const closeThenRelease = async ({ context, release }) => {
  await closeRouted(context)
  release()
}

const SCENARIOS = {
  'page-route': (browser) => inFlight(browser, { routed: 'page', close: closeThenRelease }),
  'context-route': (browser) => inFlight(browser, { routed: 'context', close: closeThenRelease }),
  // The held request falls through, and another is made, after the routes are dropped and before the context has closed.
  'fall-through': (browser) => inFlight(browser, {
    routed: 'page',
    method: 'fallback',
    close: async ({ context, page, release }) => {
      const close = context.close.bind(context)
      context.close = async () => {
        release()
        await page.evaluate(() => Promise.all([window.slow, window.fetch('/late').catch(() => {})]))
        await close()
      }
      await closeRouted(context)
    }
  }),
  // Through the fuzz's own page, so that anything the fuzz did to swallow route errors would show.
  'open-error': async (browser) => {
    await openTarget(browser, FUZZ_PUZZLES[0], {})
    const [page] = browser.contexts()[0].pages()
    await page.route('**/broken', async () => { throw new Error('planted route error') })
    await page.evaluate(() => { window.fetch('/broken').catch(() => {}) })
    await new Promise(() => {}) // the error ends the process; the spawn's time limit is the backstop
  }
}

const scenario = SCENARIOS[process.argv[2]]
if (!scenario) throw new Error(`no scenario ${process.argv[2]}`)
const browser = await chromium.launch()
await scenario(browser)
await browser.close()
