// Every request the browser makes is answered by this file's own routes, or aborted: nothing reaches logic-masters.de, whose pages
// and pictures are other authors' work. The pages and the PNG are synthetic.
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { launchPersistent } from '../session.mjs'

const SOURCE = readFileSync(new URL('../../logic-masters-puzzle-preview.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const PORTAL = `https://${HOST}/Raetselportal/`
const LINK_COUNT = 40
const ROW_HEIGHT = 150
const VIEWPORT = { width: 1200, height: 768 }
const NEAR_MARGIN = 400 // the script's NEAR_SCREEN_PX
const LOADING_DELAY_MS = 100 // each answer is held this long, so the Loading... labels are still up when the test looks
const ANSWER_MS = 300 // long enough that two requests in flight would overlap
const QUIET_MS = 2000 // "nothing more is fetched" window
const REQUEST_GAP_MS = 200 // the script's REQUEST_GAP_MS: from the end of one request to the start of the next
const BUSY_PAUSE_MS = 1500 // stands in for the script's 30 s pause so a run takes seconds; the module-level assert on PAUSE_LINE pins the script's own value
const CLOCK_SLACK_MS = 30 // a response takes a few ms to reach the page, which the gap is measured from on the script's side
const HOLD_WRITE_MS = 3000
const BUSY_TEXT = 'Busy, try later'
const BOX_PX = 100 // stated again from the script's PREVIEW_PX, which the module-level assert on BOX_LINE pins
const SQUARE = { width: 184, height: 184 }
const WIDE = { width: 400, height: 100 } // shown 100 x 25
const TALL = { width: 100, height: 160 }
const TIMEOUT_MS = 1500 // stands in for the script's REQUEST_TIMEOUT_MS
const PUZZLE_LINKS = 'a[href*="Raetsel/zeigen.php?id="]'
// A 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

const PAUSE_LINE = 'const BUSY_PAUSE_MS = 30 * 1000'
const TIMEOUT_LINE = 'const REQUEST_TIMEOUT_MS = 20 * 1000'
const BOX_LINE = `const PREVIEW_PX = ${BOX_PX} `
const SCRIPT = SOURCE.replace(PAUSE_LINE, `const BUSY_PAUSE_MS = ${BUSY_PAUSE_MS}`).replace(TIMEOUT_LINE, `const REQUEST_TIMEOUT_MS = ${TIMEOUT_MS}`)
assert.ok(SOURCE.includes(PAUSE_LINE) && SOURCE.includes(TIMEOUT_LINE), `${PAUSE_LINE} or ${TIMEOUT_LINE} is not in the script, so it is not shortened`)
assert.ok(SOURCE.includes(BOX_LINE), `${BOX_LINE} is not in the script, so BOX_PX is not its box`)

// The portal's menu holds links that match `zeigen.php` and are not puzzles.
const MENU_LINKS = ['/Raetselportal/Raetsel/zeigen.php', 'Raetsel/zeigen.php?id=', 'Raetsel/kommentarezeigen.php?id=7', 'Raetsel/loeserzeigen.php?id=7']
const portalHtml = (links, rowHeight) => `<!doctype html><meta charset="utf-8"><body style="margin:0"><nav>${MENU_LINKS.map((href) => `<a href="${href}">menu</a>`).join('')}</nav>${
  Array.from({ length: links }, (_, i) => `<div style="${rowHeight ? `height:${rowHeight}px` : ''}"><a href="Raetsel/zeigen.php?id=${i + 1}">Puzzle ${i + 1}</a></div>`).join('')
}</body>`
const puzzleHtml = (id) => `<!doctype html><meta charset="utf-8"><body><img src="bild.php?data=synthetic-${id}"></body>`
const svg = ({ width, height }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#888"/></svg>`

// Every context a test opens, closed after it whether the test passed or not: an open Chromium keeps the process alive.
const open = []

// One browser session on `profile`, with the script injected at DOMContentLoaded as a userscript manager does.
// `busyPages` and `busyImages` are the ids whose puzzle page or image the site answers 503;
// `delay` holds each answer that long; `scrollTo` scrolls the page before the script runs;
// `links` is how many puzzles the list holds and `rowHeight` their rows' fixed height, 0 for a row as tall as what is in it;
// `picture` is the size of the picture every puzzle has in place of the 1x1 PNG; `noImagePages` are the ids whose puzzle page has none.
// `holdWrite` is a cache key that the browser commits only HOLD_WRITE_MS after the script writes it, as a slow disk would.
async function session (profile, { busyPages = [], busyImages = [], hangPages = [], delay = 0, scrollTo = 0, holdWrite = '', links = LINK_COUNT, rowHeight = ROW_HEIGHT, picture = null, noImagePages = [], watchBoxes = false } = {}) {
  const context = await launchPersistent(profile, { headless: true, viewport: VIEWPORT })
  open.push(context)
  // `log` holds each puzzle page and image request in the order the site saw them, with its start and end on this process's clock.
  const hits = { pages: [], images: [], aborted: [], requested: [], log: [], inFlight: 0, maxInFlight: 0 }
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== HOST) { hits.aborted.push(url.href); return route.abort() }
    if (url.pathname === '/Raetselportal/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: portalHtml(links, rowHeight) })
    hits.requested.push(url.pathname + url.search)
    const isPage = url.pathname.endsWith('/Raetsel/zeigen.php') && url.searchParams.get('id')
    const entry = { kind: isPage ? 'page' : 'image', id: (isPage ? url.searchParams.get('id') : url.searchParams.get('data') || '').replace('synthetic-', ''), start: Date.now(), end: 0 }
    hits.log.push(entry)
    hits.inFlight++
    hits.maxInFlight = Math.max(hits.maxInFlight, hits.inFlight)
    if (delay) await sleep(delay)
    hits.inFlight--
    entry.end = Date.now()
    if (entry.kind === 'page') {
      const id = url.searchParams.get('id')
      if (hangPages.includes(id)) return new Promise(() => {}) // never answered
      hits.pages.push(id)
      if (busyPages.includes(id)) return route.fulfill({ status: 503, body: 'busy' })
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: noImagePages.includes(id) ? '<!doctype html><body>no picture</body>' : puzzleHtml(id) })
    }
    if (url.pathname.endsWith('/bild.php')) {
      const id = url.searchParams.get('data').replace('synthetic-', '')
      hits.images.push(id)
      if (busyImages.includes(id)) return route.fulfill({ status: 503, body: 'busy' })
      return route.fulfill({ contentType: picture ? 'image/svg+xml' : 'image/png', body: picture ? svg(picture) : PNG, headers: { pragma: 'no-cache', 'cache-control': 'no-cache', expires: '0' } })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  if (holdWrite) {
    const holdScript = `(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        const request = put.call(this, value, key)
        if (String(key).includes(${JSON.stringify(holdWrite)})) {
          const end = Date.now() + ${HOLD_WRITE_MS} // a transaction commits when it has no request left, so a chain of reads keeps this one open
          const keepOpen = () => { if (Date.now() < end) this.get(key).onsuccess = keepOpen }
          keepOpen()
        }
        return request
      }
    })()`
    await context.addInitScript({ content: holdScript })
  }
  // Every height a displayed box has, after each change of the page and as each picture arrives, before the script answers it.
  if (watchBoxes) {
    await context.addInitScript({
      content: `(() => {
        window.boxHeightsSeen = []
        const look = () => { for (const box of document.querySelectorAll('.puzzle-preview')) { if (box.offsetHeight) window.boxHeightsSeen.push(box.getBoundingClientRect().height) } }
        new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true })
        document.addEventListener('load', look, true)
      })()`
    })
  }
  await context.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { window.scrollTo(0, ${scrollTo}); ${SCRIPT} })` })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(PORTAL, { waitUntil: 'domcontentloaded' })
  return { context, page, hits, errors }
}

// The ids of the links the script puts first: those within the margin of the viewport, in page order.
const nearIds = (page) => page.evaluate(({ margin, links }) => [...document.querySelectorAll(links)]
  .filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > -margin && r.top < window.innerHeight + margin })
  .map((a) => new URL(a.href).searchParams.get('id')), { margin: NEAR_MARGIN, links: PUZZLE_LINKS })

const shown = (page) => page.$$eval('.puzzle-preview img', (imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length)
const waitForShown = (page, count, timeout) => page.waitForFunction((n) => /** @type {HTMLImageElement[]} */ ([...document.querySelectorAll('.puzzle-preview img')]).filter((i) => i.complete && i.naturalWidth > 0).length >= n, count, { timeout })
const waitForLabels = (page, text, count, timeout) => page.waitForFunction(({ text, count }) => [...document.querySelectorAll('.puzzle-preview div')].filter((d) => d.textContent === text).length === count, { text, count }, { timeout })
const idsLabelled = (page, text) => page.evaluate((text) => [...document.querySelectorAll('.puzzle-preview')]
  .filter((box) => box.querySelector('div') && box.querySelector('div').textContent === text)
  .map((box) => new URL(box.parentElement.querySelector('a').href).searchParams.get('id')), text)

const boxSizes = (page) => page.$$eval('.puzzle-preview', (boxes) => boxes.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height] }))
const rowTops = (page) => page.$$eval('body > div', (rows) => rows.map((r) => r.getBoundingClientRect().top))
const waitForBoxes = (page, count) => page.waitForFunction((n) => /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.puzzle-preview')]).filter((b) => b.offsetHeight).length === n, count, { timeout: 5000 })

// Runs `use`, a page function (or its source) given the script's image store, and answers its request's result once the transaction is done.
const imageStore = (page, mode, use) => page.evaluate(({ mode, use }) => new Promise((resolve, reject) => {
  const run = new Function(`return ${use}`)() // eslint-disable-line no-new-func
  const open = window.indexedDB.open('lm-puzzle-preview', 1)
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const tx = open.result.transaction('images', mode)
    const request = run(tx.objectStore('images'))
    tx.oncomplete = () => { open.result.close(); resolve(request && request.result) }
    tx.onerror = () => reject(tx.error)
  }
}), { mode, use: use.toString() })

// Puts what `change`, a function of one entry, returns in place of every entry of the image cache.
const rewriteImages = (page, change) => imageStore(page, 'readwrite', `(store) => {
  store.openCursor().onsuccess = (e) => {
    const cursor = e.target.result
    if (!cursor) return
    cursor.update((${change})(cursor.value))
    cursor.continue()
  }
}`)

const storedSizes = async (page) => (await imageStore(page, 'readonly', (store) => store.getAll()))
  .map((entry) => [entry.width, entry.height])

// What `read` answers once `done` accepts it, or its last answer after 20 s, for the assert to show.
async function settled (read, done) {
  const deadline = Date.now() + 20000
  let value = await read()
  while (!done(value) && Date.now() < deadline) { await sleep(100); value = await read() }
  return value
}

// A pause that proves a negative: nothing more was fetched in this time.
const quiet = sleep

describe('Logic Masters Puzzle Preview', { timeout: 300000 }, () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'lm-preview-')) })
  afterEach(async () => { await Promise.all(open.splice(0).map((context) => context.close())) })
  after(() => { rmSync(dir, { recursive: true, force: true }) })

  it('no row moves once its picture loads: each box holds its space from the start', async () => {
    const { page, errors } = await session(join(dir, 'reserve-profile'), { links: 3, rowHeight: 0, picture: SQUARE, delay: ANSWER_MS })
    await waitForBoxes(page, 3)
    assert.equal(await shown(page), 0)
    assert.deepEqual(await boxSizes(page), Array(3).fill([BOX_PX, BOX_PX]))
    const before = await rowTops(page)
    await waitForShown(page, 3, 60000)
    assert.deepEqual(await rowTops(page), before)
    assert.deepEqual(errors, [])
  })

  it('a box with no picture to show stays at its reserved size: no picture on the page, No preview and Busy, try later', async () => {
    const { page } = await session(join(dir, 'empty-profile'), { links: 3, rowHeight: 0, noImagePages: ['1'], busyPages: ['2'], hangPages: ['3'] })
    await waitForLabels(page, 'No preview', 2, 30000)
    await waitForLabels(page, BUSY_TEXT, 1, 5000)
    assert.deepEqual(await boxSizes(page), Array(3).fill([BOX_PX, BOX_PX]))
  })

  for (const [shape, picture, cachedHeight, firstHeight] of /** @type {[string, { width: number, height: number }, number, number][]} */ ([['wide', WIDE, 25, BOX_PX], ['tall', TALL, 160, 160]])) {
    it(`a ${shape} picture is stored with its size, and its box has the picture's height when it comes from the cache`, async () => {
      const profile = join(dir, `${shape}-profile`)
      const first = await session(profile, { links: 3, rowHeight: 0, picture })
      await waitForShown(first.page, 3, 60000)
      assert.deepEqual(await boxSizes(first.page), Array(3).fill([BOX_PX, firstHeight]))
      assert.deepEqual(await storedSizes(first.page), Array(3).fill([picture.width, picture.height]))
      await first.context.close()

      const second = await session(profile, { links: 3, rowHeight: 0, picture, watchBoxes: true })
      await waitForShown(second.page, 3, 60000)
      assert.deepEqual(await boxSizes(second.page), Array(3).fill([BOX_PX, cachedHeight]))
      // From the moment each box is displayed it has that height, so no row moves up.
      assert.deepEqual([...new Set(await second.page.evaluate(() => window.boxHeightsSeen))], [cachedHeight])
      assert.deepEqual(second.hits.images, [])
    })
  }

  it('a picture cached before sizes were stored gets its size stored, and its box has its height', async () => {
    const profile = join(dir, 'unsized-profile')
    const first = await session(profile, { links: 3, rowHeight: 0, picture: WIDE })
    await waitForShown(first.page, 3, 60000)
    await rewriteImages(first.page, ({ blob, used }) => ({ blob, used }))
    await first.context.close()

    const second = await session(profile, { links: 3, rowHeight: 0, picture: WIDE })
    await waitForShown(second.page, 3, 60000)
    assert.deepEqual(await boxSizes(second.page), Array(3).fill([BOX_PX, 25]))
    const expected = Array(3).fill([WIDE.width, WIDE.height])
    // The entry's rewrite is not awaited by the script.
    assert.deepEqual(await settled(() => storedSizes(second.page), (sizes) => sizes.every(([width]) => width)), expected)
  })

  it('a cached picture that no longer opens leaves its box at the reserved size, saying No preview', async () => {
    const profile = join(dir, 'broken-profile')
    const first = await session(profile, { links: 3, rowHeight: 0, picture: WIDE })
    await waitForShown(first.page, 3, 60000)
    await rewriteImages(first.page, (entry) => ({ ...entry, blob: new Blob(['broken'], { type: 'image/png' }) }))
    await first.context.close()

    const second = await session(profile, { links: 3, rowHeight: 0, picture: WIDE })
    await waitForLabels(second.page, 'No preview', 3, 30000)
    assert.deepEqual(await boxSizes(second.page), Array(3).fill([BOX_PX, BOX_PX]))
  })

  it("the portal menu's zeigen.php links get no box and are not fetched", async () => {
    const { page, hits } = await session(join(dir, 'menu-profile'))
    await waitForShown(page, LINK_COUNT, 120000)
    assert.equal(await page.$$eval('nav .puzzle-preview', (boxes) => boxes.length), 0)
    assert.equal(await page.$$eval('.puzzle-preview', (boxes) => boxes.length), LINK_COUNT)
    assert.deepEqual(hits.requested.filter((path) => /zeigen\.php/.test(path) && !/^\/Raetselportal\/Raetsel\/zeigen\.php\?id=\d+$/.test(path)), [])
  })

  it("each preview picture's alt text names its link's puzzle", async () => {
    const { page } = await session(join(dir, 'alt-profile'))
    await waitForShown(page, LINK_COUNT, 120000)
    assert.deepEqual(await page.$$eval('.puzzle-preview img', (/** @type {HTMLImageElement[]} */ imgs) => imgs.map((img) => img.alt)),
      Array.from({ length: LINK_COUNT }, (_, i) => `Preview of Puzzle ${i + 1}`))
  })

  it('stored pictures over 600 are trimmed after a page load, the least recently used first', async () => {
    // No puzzle page answers, so the script stores no picture of its own.
    const { page } = await session(join(dir, 'prune-profile'), { hangPages: Array.from({ length: LINK_COUNT }, (_, i) => String(i + 1)) })
    await imageStore(page, 'readwrite', (store) => {
      for (let i = 0; i < 603; i++) store.put({ blob: new Blob(), used: 1000 - i }, `image${i}`) // image602 is the oldest
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    const keys = await settled(() => imageStore(page, 'readonly', (store) => store.getAllKeys()), (found) => found.length !== 603) // the script trims 5 s after the load
    assert.deepEqual(keys.sort(), Array.from({ length: 600 }, (_, i) => `image${i}`).sort())
  })

  it('a puzzle page that never answers ends as No preview, and the queue goes on', async () => {
    const { page } = await session(join(dir, 'hang-profile'), { hangPages: ['5'] })
    await waitForShown(page, LINK_COUNT - 1, 120000)
    await waitForLabels(page, 'No preview', 1, 5000)
    const color = await page.$$eval('.puzzle-preview div', (labels) => window.getComputedStyle(labels.find((d) => d.textContent === 'No preview')).color)
    assert.equal(color, 'rgb(102, 102, 102)') // #666
    assert.deepEqual(await page.$$eval('.puzzle-preview', (boxes) => boxes.filter((b) => b.textContent === 'No preview').map((b) => b.querySelector('img').getAttribute('alt'))), [''])
    assert.equal(await page.$$eval('.puzzle-preview div', (labels) => labels.filter((d) => d.textContent === 'Loading...').length), 0)
  })

  it('a second load in the same profile fetches no puzzle page and no image', async () => {
    const profile = join(dir, 'cache-profile')
    const first = await session(profile)
    await waitForShown(first.page, LINK_COUNT, 120000)
    assert.equal(first.hits.pages.length, LINK_COUNT)
    assert.equal(first.hits.images.length, LINK_COUNT)
    assert.deepEqual(first.errors, [])
    await first.context.close()

    const second = await session(profile)
    await waitForShown(second.page, LINK_COUNT, 60000)
    await quiet(QUIET_MS)
    assert.equal(await shown(second.page), LINK_COUNT)
    assert.deepEqual(second.hits.pages, [])
    assert.deepEqual(second.hits.images, [])
    assert.deepEqual([...first.hits.aborted, ...second.hits.aborted], [])
    assert.deepEqual(second.errors, [])
  })

  // The site's page entry and picture entry are two writes; each is held in turn, and the last preview must not show before its write is saved.
  for (const [what, holdWrite] of [['picture', `synthetic-${LINK_COUNT}`], ['page entry', `zeigen.php?id=${LINK_COUNT}`]]) {
    it(`a preview shows only once its ${what} is saved, so closing the tab at that moment loses no entry`, async () => {
      const profile = join(dir, `close-${what.replace(' ', '-')}-profile`)
      const first = await session(profile, { holdWrite })
      await waitForShown(first.page, LINK_COUNT, 120000)
      await first.context.close()

      const second = await session(profile)
      await waitForShown(second.page, LINK_COUNT, 60000)
      await quiet(QUIET_MS)
      assert.deepEqual(second.hits.pages, [])
      assert.deepEqual(second.hits.images, [])
    })
  }

  it('every link has a box at once, some still saying Loading..., and every puzzle is fetched with no scroll', async () => {
    const { page, hits, errors } = await session(join(dir, 'all-profile'), { delay: LOADING_DELAY_MS })
    await page.waitForFunction((n) => document.querySelectorAll('.puzzle-preview').length === n, LINK_COUNT, { timeout: 5000 })
    assert.ok(await page.$$eval('.puzzle-preview div', (labels) => labels.some((d) => d.textContent === 'Loading...')))
    await waitForShown(page, LINK_COUNT, 120000)
    assert.equal(await page.evaluate(() => window.scrollY), 0)
    assert.deepEqual([...hits.pages].sort((a, b) => a - b), Array.from({ length: LINK_COUNT }, (_, i) => String(i + 1)))
    assert.deepEqual(errors, [])
  })

  it('links on or near the screen go first, then the rest in page order', async () => {
    const { page, hits } = await session(join(dir, 'order-profile'), { scrollTo: 3000 })
    const near = await nearIds(page)
    assert.ok(near.length > 0 && near.length < LINK_COUNT && near[0] !== '1', `near links: ${near}`)
    await waitForShown(page, LINK_COUNT, 120000)
    const rest = Array.from({ length: LINK_COUNT }, (_, i) => String(i + 1)).filter((id) => !near.includes(id))
    assert.deepEqual(hits.pages, [...near, ...rest])
  })

  it('a 503 gives only its own link "Busy, try later", the queue waits, and the next load tries that link again', async () => {
    const profile = join(dir, 'busy-profile')
    const first = await session(profile, { busyPages: ['5', '13'], busyImages: ['9'] })
    await waitForShown(first.page, LINK_COUNT - 3, 120000)
    await waitForLabels(first.page, BUSY_TEXT, 3, 5000)
    assert.deepEqual(await idsLabelled(first.page, BUSY_TEXT), ['5', '9', '13'])
    assert.equal(first.hits.pages.length, LINK_COUNT)
    assert.equal(await first.page.evaluate(() => window.localStorage.length), 0)
    // The request after a busy answer starts a whole pause after it ended.
    const { log } = first.hits
    const at = log.findIndex((e) => e.kind === 'page' && e.id === '5')
    assert.ok(log[at + 1].start - log[at].end >= BUSY_PAUSE_MS - CLOCK_SLACK_MS, `pause ${log[at + 1].start - log[at].end} ms`)
    await first.context.close()

    const second = await session(profile)
    await waitForShown(second.page, LINK_COUNT, 60000)
    assert.deepEqual(second.hits.pages.sort((a, b) => a - b), ['5', '13'])
    assert.deepEqual(second.hits.images.sort((a, b) => a - b), ['5', '9', '13'])
  })

  it('three 503s in a row stop the run, and every link still waiting says "Busy, try later"', async () => {
    const { page, hits } = await session(join(dir, 'stop-profile'), { busyPages: ['1', '2', '3'] })
    await waitForLabels(page, BUSY_TEXT, LINK_COUNT, 60000)
    await quiet(QUIET_MS)
    assert.deepEqual(hits.pages, ['1', '2', '3'])
    assert.deepEqual(hits.images, [])
    assert.equal(await page.evaluate(() => window.localStorage.length), 0)
  })

  it('a link added after the run stopped asks for nothing and says "Busy, try later"', async () => {
    const { page, hits } = await session(join(dir, 'late-profile'), { busyPages: ['1', '2', '3'] })
    await waitForLabels(page, BUSY_TEXT, LINK_COUNT, 60000)
    await page.evaluate(() => {
      const row = document.createElement('div')
      row.innerHTML = '<a href="Raetsel/zeigen.php?id=99">Puzzle 99</a>'
      document.body.append(row)
    })
    await waitForLabels(page, BUSY_TEXT, LINK_COUNT + 1, 5000)
    await quiet(QUIET_MS) // nothing more is fetched in this time
    assert.deepEqual(hits.pages, ['1', '2', '3'])
  })

  it('requests go one at a time, each starting at least 200 ms after the one before ended', async () => {
    const { page, hits } = await session(join(dir, 'pace-profile'), { delay: ANSWER_MS })
    await waitForShown(page, 5, 60000)
    assert.equal(hits.maxInFlight, 1)
    const gaps = hits.log.slice(1).map((e, i) => e.start - hits.log[i].end)
    assert.ok(gaps.length >= 9, `${gaps.length} gaps`)
    assert.ok(Math.min(...gaps) >= REQUEST_GAP_MS - CLOCK_SLACK_MS, `gaps ${gaps}`)
  })
})
