// The fuzz's closing path (#1429). The route checks run `close-child.mjs` in a process of their own; the rest run the real fuzz.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { describe, it } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { openPage } from '../page.mjs'
import { useBrowser } from '../session.mjs'
import { fuzz, openTarget } from './fuzz.mjs'
import { holdRoute } from './held-route.mjs'
import { FUZZ_PUZZLES } from './puzzle-set.mjs'

const run = (scenario) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./close-child.mjs', import.meta.url)), scenario], { timeout: 60000 })
  let output = ''
  child.stdout.on('data', (d) => { output += d })
  child.stderr.on('data', (d) => { output += d })
  child.on('error', reject)
  child.on('close', (status) => resolve({ status, output }))
})

describe('closing a context with a route in flight', () => {
  for (const kind of ['page', 'context']) {
    it(`a ${kind} route that answers after the close does not end the process`, async () => {
      const r = await run(`${kind}-route`)
      assert.equal(r.status, 0, r.output)
    })
  }

  it('neither a request that falls through during the close nor one made then reaches the network', async () => {
    const r = await run('fall-through')
    assert.equal(r.status, 0, r.output)
    assert.match(r.output, /^hits \[\]$/m)
  })

  it('a route error while a fuzz page is open still ends the process', async () => {
    const r = await run('open-error')
    assert.equal(r.status, 1, r.output)
    assert.match(r.output, /planted route error/)
  })
})

describe('the fuzz closing path on SudokuPad', () => {
  const browser = useBrowser()

  it('closes a page with a route in flight and no error follows', async () => {
    const target = await openTarget(browser(), FUZZ_PUZZLES[0], {})
    const [page] = browser().contexts()[0].pages()
    const { release, inFlight } = await holdRoute(page, '**/late')
    await page.evaluate(() => { window.fetch('/late').catch(() => {}) })
    await inFlight
    await target.close()
    release()
    await setTimeout(500) // nothing may reject while the released handler runs
  })

  it('closes a page whose open fails after loading, with a route in flight', async () => {
    let held
    // The browser as it is, but a route is in flight on each page once its puzzle has loaded.
    const holding = {
      browserType: () => browser().browserType(),
      newContext: async (options) => {
        const context = await browser().newContext(options)
        const newPage = context.newPage.bind(context)
        context.newPage = async () => {
          const page = await newPage()
          const goto = page.goto.bind(page)
          page.goto = async (...args) => {
            await goto(...args)
            held = await holdRoute(page, '**/late')
            await page.evaluate(() => { window.fetch('/late').catch(() => {}) })
            await held.inFlight
          }
          return page
        }
        return context
      }
    }
    await assert.rejects(openTarget(/** @type {import('playwright').Browser} */ (/** @type {unknown} */ (holding)), { ...FUZZ_PUZZLES[0], free: [] }, {}), /free cells/)
    assert.equal(browser().contexts().length, 0)
    held.release()
    await setTimeout(500) // nothing may reject while the released handler runs
  })

  it('closes a page that fails to load, with a route in flight', async () => {
    let held
    await assert.rejects(openPage(browser(), {
      seed: async (page) => {
        held = await holdRoute(page, '**/late')
        await page.evaluate(() => { window.fetch('https://sudokupad.app/late').catch(() => {}) })
        await held.inFlight
        throw new Error('planted open failure')
      }
    }), /planted open failure/)
    assert.equal(browser().contexts().length, 0)
    held.release()
    await setTimeout(500) // nothing may reject while the released handler runs
  })

  // A list still running when `fuzz` returns has routes in flight when the caller closes the browser.
  it('returns only once every page it opened is closed', async () => {
    const r = await fuzz({ browser: browser(), seed: 1, minutes: 0.005 })
    assert.equal(r.failed, false, r.error)
    assert.equal(browser().contexts().length, 0)
  })
})
