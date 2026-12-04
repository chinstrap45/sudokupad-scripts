// The fuzz's closing path (#1429). The route checks run in a process of their own, since what a late route callback does is end the process; they
// load a local server and no SudokuPad. The last checks run the real fuzz.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { describe, it } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { openPage } from '../page.mjs'
import { useBrowser } from '../session.mjs'
import { fuzz, openTarget } from './fuzz.mjs'
import { holdRoute } from './held-route.mjs'
import { FUZZ_PUZZLES } from './puzzle-set.mjs'

// A page whose request for `/slow` sits in a route handler until `release()`; `hits` is every path the server was asked for.
const IN_FLIGHT = `
  import { createServer } from 'node:http'
  import { chromium } from 'playwright'
  import { closeRouted } from ${JSON.stringify(new URL('../cache.mjs', import.meta.url).href)}
  import { holdRoute } from ${JSON.stringify(new URL('./held-route.mjs', import.meta.url).href)}
  const hits = []
  const server = createServer((q, r) => { hits.push(q.url); r.end('served') }).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const browser = await chromium.launch()
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  hits.length = 0
  const request = () => page.evaluate(() => { window.slow = window.fetch('/slow').then(() => 'answered', () => 'failed') })
  const finish = async () => {
    await new Promise((resolve) => setTimeout(resolve, 500)) // nothing may end the process while the released handler runs
    await browser.close()
    server.close()
    console.log('hits ' + JSON.stringify(hits))
  }
`

const spawnNode = (script) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], { cwd: new URL('../../', import.meta.url), timeout: 60000 })
  let output = ''
  child.stdout.on('data', (d) => { output += d })
  child.stderr.on('data', (d) => { output += d })
  child.on('error', reject)
  child.on('close', (status) => resolve({ status, output }))
})

const run = (body) => spawnNode(IN_FLIGHT + body)

describe('closing a context with a route in flight', () => {
  for (const kind of ['page', 'context']) {
    it(`a ${kind} route that answers after the close does not end the process`, async () => {
      const r = await run(`
        const { release, inFlight } = await holdRoute(${kind}, '**/slow')
        await request()
        await inFlight
        await closeRouted(context)
        release()
        await finish()
      `)
      assert.equal(r.status, 0, r.output)
    })
  }

  it('neither a request that falls through during the close nor one made then reaches the network', async () => {
    const r = await run(`
      const { release, inFlight } = await holdRoute(page, '**/slow', 'fallback')
      await request()
      await inFlight
      const close = context.close.bind(context)
      context.close = async () => {
        release()
        await page.evaluate(() => Promise.all([window.slow, window.fetch('/late').catch(() => {})]))
        await close()
      }
      await closeRouted(context)
      await finish()
    `)
    assert.equal(r.status, 0, r.output)
    assert.match(r.output, /^hits \[\]$/m)
  })

  // Through the fuzz's own page, so that anything the fuzz did to swallow route errors would show.
  it('a route error while a fuzz page is open still ends the process', async () => {
    const r = await spawnNode(`
      import { chromium } from 'playwright'
      import { openTarget } from ${JSON.stringify(new URL('./fuzz.mjs', import.meta.url).href)}
      import { FUZZ_PUZZLES } from ${JSON.stringify(new URL('./puzzle-set.mjs', import.meta.url).href)}
      const browser = await chromium.launch()
      await openTarget(browser, FUZZ_PUZZLES[0], {})
      const [page] = browser.contexts()[0].pages()
      await page.route('**/broken', async () => { throw new Error('planted route error') })
      await page.evaluate(() => { window.fetch('/broken').catch(() => {}) })
      await new Promise(() => {}) // the error ends the process; the spawn's time limit is the backstop
    `)
    assert.equal(r.status, 1, r.output)
    assert.match(r.output, /planted route error/)
  })
})

describe('the fuzz on SudokuPad', () => {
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
    await assert.rejects(openTarget(holding, { ...FUZZ_PUZZLES[0], free: [] }, {}), /free cells/)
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
