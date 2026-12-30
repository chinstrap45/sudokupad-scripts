// Every request is answered by this file's own routes, or aborted: nothing reaches logic-masters.de, whose pages and pictures are other authors' work.
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { PICTURE_CONTEXT } from '../page.mjs'
import { launchPersistent, useBrowser } from '../session.mjs'

const SOURCE = readFileSync(new URL('../../logic-masters-puzzle-preview.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const PORTAL = `https://${HOST}/Raetselportal/`
const LINK_COUNT = 40
const ROW_HEIGHT = 150
const VIEWPORT = { width: 1200, height: 768 }
const NEAR_MARGIN = 400 // the script's NEAR_SCREEN_PX
const ANSWER_MS = 300
const QUIET_MS = 2000
const REQUEST_GAP_MS = 200 // the script's REQUEST_GAP_MS
const BUSY_PAUSE_MS = 1500 // stands in for the script's 30 s pause
const CLOCK_SLACK_MS = 30
const HOLD_WRITE_MS = 3000
const BUSY_TEXT = 'Busy – retry'
const FAILED_TEXT = 'Failed – retry'
const WAITING_TEXT = 'Waiting – the site is busy'
const LONG_PAUSE_MS = 5000
const BOX_PX = 100 // the script's PREVIEW_PX
const SQUARE = { width: 184, height: 184 }
const WIDE = { width: 400, height: 100 }
const TALL = { width: 100, height: 160 }
const PRUNE_DELAY_MS = 5000 // the script's PRUNE_DELAY_MS
const TIMEOUT_MS = 1500 // stands in for the script's REQUEST_TIMEOUT_MS
const PUZZLE_LINKS = 'a[href*="Raetsel/zeigen.php?id="]'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

// esbuild spells const as var and 1000 as 1e3 (`npm run build`).
const PAUSE_LINE = 'var BUSY_PAUSE_MS = 30 * 1e3'
const TIMEOUT_LINE = 'var REQUEST_TIMEOUT_MS = 20 * 1e3'
const PRUNE_LINE = `var PRUNE_DELAY_MS = ${PRUNE_DELAY_MS / 1000}e3;`
const BOX_LINE = `var PREVIEW_PX = ${BOX_PX};`
const scriptWithPause = (pause) => SOURCE.replace(PAUSE_LINE, `var BUSY_PAUSE_MS = ${pause}`).replace(TIMEOUT_LINE, `var REQUEST_TIMEOUT_MS = ${TIMEOUT_MS}`)
assert.ok(SOURCE.includes(PAUSE_LINE) && SOURCE.includes(TIMEOUT_LINE), `${PAUSE_LINE} or ${TIMEOUT_LINE} is not in the script, so it is not shortened`)
assert.ok(SOURCE.includes(BOX_LINE), `${BOX_LINE} is not in the script, so BOX_PX is not its box`)
assert.ok(SOURCE.includes(PRUNE_LINE), `${PRUNE_LINE} is not in the script, so PRUNE_DELAY_MS is not its delay`)

// The portal's menu holds links that match `zeigen.php` and are not puzzles.
const MENU_LINKS = ['/Raetselportal/Raetsel/zeigen.php', 'Raetsel/zeigen.php?id=', 'Raetsel/kommentarezeigen.php?id=7', 'Raetsel/loeserzeigen.php?id=7']
const portalHtml = (links, rowHeight, extraRows) => `<!doctype html><meta charset="utf-8"><body style="margin:0"><nav>${MENU_LINKS.map((href) => `<a href="${href}">menu</a>`).join('')}</nav>${
  Array.from({ length: links }, (_, i) => `<div style="${rowHeight ? `height:${rowHeight}px` : ''}"><a href="Raetsel/zeigen.php?id=${i + 1}">Puzzle ${i + 1}</a></div>`).join('')
}${extraRows}</body>`
const puzzleHtml = (id) => `<!doctype html><meta charset="utf-8"><body><img src="bild.php?data=synthetic-${id}"></body>`
const svg = ({ width, height }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#888"/></svg>`

const rowHeights = () => [...document.querySelectorAll('body > div')].map((row) => row.getBoundingClientRect().height)

// Closed whether the test passed or not: an open Chromium keeps the process alive.
const open = []
const browser = useBrowser()

// `failPages` and `failImages` map an id to how its request fails (`drop` the connection, or an HTTP status), until the test deletes the id; `scrollAfter` is a time in ms after which the page jumps to its end.
// `profile` is the folder a later session finds again, or null. `rowHeight` 0 is a row as tall as what is in it; `picture` replaces the 1x1 PNG; `holdWrite` is a cache key the browser commits only HOLD_WRITE_MS after the script writes it, as a slow disk would.
async function session (profile, { busyPages = [], busyImages = [], hangPages = [], hangImages = [], fault = '', delay = 0, scrollTo = 0, holdWrite = '', links = LINK_COUNT, rowHeight = ROW_HEIGHT, picture = null, noImagePages = [], pause = BUSY_PAUSE_MS, failPages = {}, failImages = {}, scrollAfter = 0, extraRows = '' } = {}) {
  const context = profile
    ? await launchPersistent(profile, { headless: true, viewport: VIEWPORT })
    : await browser().newContext({ ...PICTURE_CONTEXT, viewport: VIEWPORT })
  open.push(context)
  const hits = { pages: [], images: [], aborted: [], requested: [], log: [], inFlight: 0, maxInFlight: 0 }
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== HOST) { hits.aborted.push(url.href); return route.abort() }
    if (url.pathname === '/Raetselportal/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: portalHtml(links, rowHeight, extraRows) })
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
      if (hangPages.includes(id)) return new Promise(() => {})
      hits.pages.push(id)
      if (failPages[id] === 'drop') return route.abort('connectionreset')
      if (failPages[id]) return route.fulfill({ status: failPages[id], body: 'failed' })
      if (busyPages.includes(id)) return route.fulfill({ status: 503, body: 'busy' })
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: noImagePages.includes(id) ? '<!doctype html><body>no picture</body>' : puzzleHtml(id) })
    }
    if (url.pathname.endsWith('/bild.php')) {
      const id = url.searchParams.get('data').replace('synthetic-', '')
      if (hangImages.includes(id)) return new Promise(() => {})
      hits.images.push(id)
      if (failImages[id] === 'drop') return route.abort('connectionreset')
      if (failImages[id]) return route.fulfill({ status: failImages[id], body: 'failed' })
      if (busyImages.includes(id)) return route.fulfill({ status: 503, body: 'busy' })
      return route.fulfill({ contentType: picture ? 'image/svg+xml' : 'image/png', body: picture ? svg(picture) : PNG, headers: { pragma: 'no-cache', 'cache-control': 'no-cache', expires: '0' } })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  if (fault) await context.addInitScript({ content: fault })
  if (holdWrite) {
    const holdScript = `(() => {
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (value, key) {
        const request = put.call(this, value, key)
        if (String(key).includes(${JSON.stringify(holdWrite)})) {
          window.heldWrites = (window.heldWrites || 0) + 1
          const end = Date.now() + ${HOLD_WRITE_MS} // a transaction commits when it has no request left, so a chain of reads keeps this one open
          const keepOpen = () => { if (Date.now() < end) this.get(key).onsuccess = keepOpen }
          keepOpen()
        }
        return request
      }
    })()`
    await context.addInitScript({ content: holdScript })
  }
  await context.addInitScript({
    content: `document.addEventListener('DOMContentLoaded', () => { window.scrollTo(0, ${scrollTo}); ${scrollAfter ? `setTimeout(() => window.scrollTo(0, 1e7), ${scrollAfter});` : ''} ${scriptWithPause(pause)}
;window.firstRowHeights = (${rowHeights})() })`
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(PORTAL, { waitUntil: 'domcontentloaded' })
  return { context, page, hits, errors }
}

const retry = (page, id) => page.locator(`body > div:has(a[href$="id=${id}"]) .puzzle-preview`).getByRole('button', { name: BUSY_TEXT }).click()
const times = (hits, id) => hits.filter((hit) => hit === id).length

const nearIds = (page) => page.evaluate(({ margin, links }) => [...document.querySelectorAll(links)]
  .filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > -margin && r.top < window.innerHeight + margin })
  .map((a) => new URL(a.href).searchParams.get('id')), { margin: NEAR_MARGIN, links: PUZZLE_LINKS })

const waitForShown = (page, count, timeout) => page.waitForFunction((n) => /** @type {HTMLImageElement[]} */ ([...document.querySelectorAll('.puzzle-preview img')]).filter((i) => i.complete && i.naturalWidth > 0).length >= n, count, { timeout })
const waitForLabels = (page, text, count, timeout) => page.waitForFunction(({ text, count }) => [...document.querySelectorAll('.puzzle-preview div')].filter((d) => d.textContent === text).length === count, { text, count }, { timeout })
const idsLabelled = (page, text) => page.evaluate((text) => [...document.querySelectorAll('.puzzle-preview')]
  .filter((box) => box.querySelector('div') && box.querySelector('div').textContent === text)
  .map((box) => new URL(box.parentElement.querySelector('a').href).searchParams.get('id')), text)

const boxSizes = (page) => page.$$eval('.puzzle-preview', (boxes) => boxes.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height] }))
const imageSizes = (page) => page.$$eval('.puzzle-preview img', (imgs) => imgs.map((i) => { const r = i.getBoundingClientRect(); return [r.width, r.height] }))

const labelLooks = (page, text) => page.$$eval('.puzzle-preview > div', (labels, text) => labels.filter((label) => label.textContent === text).map((label) => {
  const range = document.createRange()
  range.selectNodeContents(label)
  const words = range.getBoundingClientRect()
  const box = label.parentElement.getBoundingClientRect()
  const own = label.getBoundingClientRect()
  const style = window.getComputedStyle(label)
  return { size: [own.width, own.height], border: style.borderStyle, tinted: style.backgroundColor !== 'rgba(0, 0, 0, 0)', offCentre: Math.max(Math.abs((words.left + words.right - box.left - box.right) / 2), Math.abs((words.top + words.bottom - box.top - box.bottom) / 2)) }
}), text)
const assertPlaceholders = async (page, text) => {
  const looks = await labelLooks(page, text)
  assert.notEqual(looks.length, 0, `no label says ${text}`)
  for (const { offCentre, ...look } of looks) {
    assert.deepEqual(look, { size: [BOX_PX, BOX_PX], border: 'dashed', tinted: true }, text)
    assert.ok(offCentre <= 2, `${text} is ${offCentre} px off centre`)
  }
}

const imageStore = (page, mode, use) => page.evaluate(({ mode, use }) => new Promise((resolve, reject) => {
  const run = new Function(`return ${use}`)() // eslint-disable-line no-new-func -- Playwright passes no function into the page, so `use` goes as its source
  const open = window.indexedDB.open('lm-puzzle-preview', 1)
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const tx = open.result.transaction('images', mode)
    const request = run(tx.objectStore('images'))
    tx.oncomplete = () => { open.result.close(); resolve(request && request.result) }
    tx.onerror = () => reject(tx.error)
  }
}), { mode, use: use.toString() })

const rewriteImages = (page, change) => imageStore(page, 'readwrite', `(store) => {
  store.openCursor().onsuccess = (e) => {
    const cursor = e.target.result
    if (!cursor) return
    cursor.update((${change})(cursor.value))
    cursor.continue()
  }
}`)

async function settled (read, done) {
  const deadline = Date.now() + 20000
  let value = await read()
  while (!done(value) && Date.now() < deadline) { await sleep(100); value = await read() }
  return value
}

// A pause that proves a negative: nothing more was fetched, or no error was raised, in this time.
const quiet = sleep

// Alone it takes about 240 s in Chromium and 275 to 295 s in Firefox (measured 2026-12-19), most of it the script's own 200 ms between requests; the limit leaves a loaded box well over half as long again.
describe('Logic Masters Puzzle Preview', { timeout: 480000 }, () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'lm-preview-')) })
  afterEach(async () => { await Promise.all(open.splice(0).map((context) => context.close())) })
  after(() => { rmSync(dir, { recursive: true, force: true }) })

  for (const [shape, picture, shownAt] of /** @type {[string, { width: number, height: number }, number[]][]} */ ([['square', SQUARE, [100, 100]], ['wide', WIDE, [100, 25]], ['tall', TALL, [62.5, 100]]])) {
    it(`rows with a ${shape} picture are as tall at first paint as once it loads, downloaded or cached`, async () => {
      const profile = join(dir, `${shape}-profile`)
      for (const visit of ['first', 'cached']) {
        const { context, page, hits, errors } = await session(profile, { links: 3, rowHeight: 0, picture })
        await waitForShown(page, 3, 60000)
        const first = await page.evaluate(() => window.firstRowHeights)
        assert.ok(first.every((height) => height >= BOX_PX), `a row holds its box: ${first}`)
        await page.waitForFunction(() => document.querySelectorAll('.puzzle-preview > div').length === 0, null, { timeout: 5000 }) // the label goes once the picture has loaded
        assert.deepEqual(await page.$$eval('.puzzle-preview img', (/** @type {HTMLImageElement[]} */ imgs) => imgs.map((img) => img.alt)), ['Preview of Puzzle 1', 'Preview of Puzzle 2', 'Preview of Puzzle 3'])
        assert.deepEqual(await page.evaluate(rowHeights), first, visit)
        assert.deepEqual(await boxSizes(page), Array(3).fill([BOX_PX, BOX_PX]), visit)
        assert.deepEqual(await imageSizes(page), Array(3).fill(shownAt), visit)
        assert.equal(hits.images.length, visit === 'first' ? 3 : 0)
        assert.deepEqual(hits.aborted, [], 'no request leaves logic-masters.de')
        assert.deepEqual(errors, [])
        await context.close()
      }
    })
  }

  it('a box with no picture to show stays at its reserved size: no picture on the page, No preview, Busy – retry and Failed – retry', async () => {
    const { page } = await session(null, { links: 3, rowHeight: 0, noImagePages: ['1'], busyPages: ['2'], hangPages: ['3'] })
    await waitForLabels(page, 'No preview', 1, 30000)
    await waitForLabels(page, FAILED_TEXT, 1, 30000)
    await waitForLabels(page, BUSY_TEXT, 1, 5000)
    assert.deepEqual(await boxSizes(page), Array(3).fill([BOX_PX, BOX_PX]))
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

  it('a Loading, a Waiting and a Busy label each sit centred in a dashed placeholder the size of the box, and No preview is plain', async () => {
    const { page } = await session(null, { links: 4, rowHeight: 0, noImagePages: ['1'], busyPages: ['2'], pause: LONG_PAUSE_MS })
    await waitForLabels(page, BUSY_TEXT, 1, 10000)
    await waitForLabels(page, WAITING_TEXT, 2, 2000)
    await assertPlaceholders(page, BUSY_TEXT)
    await assertPlaceholders(page, WAITING_TEXT)
    await waitForLabels(page, 'Loading...', 2, 10000)
    await assertPlaceholders(page, 'Loading...')
    assert.deepEqual((await labelLooks(page, 'No preview')).map((look) => [look.border, look.tinted]), [['none', false]])
  })

  it('a puzzle link that holds only a picture gets no box, no request and no style on its parent, and one with text beside its picture keeps its preview', async () => {
    const picture = '<img src="bilder/portal.png" width="60" height="60">'
    const { page, hits, errors } = await session(null, {
      links: 2,
      rowHeight: 0,
      extraRows: `<div class="rp_schnell"><a href="Raetsel/zeigen.php?id=3">\n${picture}\n</a></div><div><a href="Raetsel/zeigen.php?id=4">${picture} Puzzle 4</a></div>`
    })
    await waitForShown(page, 3, 30000)
    assert.deepEqual(await page.$$eval('.puzzle-preview', (boxes) => boxes.map((box) => box.parentElement.querySelector('a').textContent.trim())), ['Puzzle 1', 'Puzzle 2', 'Puzzle 4'])
    assert.equal(await page.$eval('.rp_schnell', (row) => row.getAttribute('style')), null)
    await quiet(QUIET_MS) // nothing more is fetched in this time
    assert.deepEqual(hits.pages, ['1', '2', '4'])
    assert.equal(hits.requested.filter((path) => /zeigen\.php/.test(path)).length, 3, 'the menu links are not asked for')
    assert.deepEqual(errors, [])
  })

  it('a link added on its own gets its picture, a row with two links has one box, and two rows of one puzzle ask once', async () => {
    const { page, hits, errors } = await session(null, {
      links: 1,
      rowHeight: 0,
      extraRows: '<div><a href="Raetsel/zeigen.php?id=2">Puzzle 2</a> <a href="Raetsel/zeigen.php?id=2">its comments</a></div><div><a href="Raetsel/zeigen.php?id=1">Puzzle 1</a></div><div id="late"></div>'
    })
    await page.evaluate(() => {
      const link = document.createElement('a')
      link.href = 'Raetsel/zeigen.php?id=3'
      link.textContent = 'Puzzle 3'
      document.querySelector('#late').append(link)
    })
    await waitForShown(page, 4, 30000)
    assert.deepEqual(await page.$$eval('body > div', (rows) => rows.map((row) => row.querySelectorAll('.puzzle-preview').length)), [1, 1, 1, 1])
    assert.deepEqual([...hits.pages].sort(), ['1', '2', '3'])
    assert.deepEqual([...hits.images].sort(), ['1', '2', '3'])
    assert.deepEqual(errors, [])
  })

  for (const [what, fault] of [
    ['cannot be opened', 'IDBFactory.prototype.open = () => { const request = {}; setTimeout(() => request.onerror?.(), 0); return request }'],
    ['takes no write', '{ const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...args) { const request = put.apply(this, args); this.transaction.abort(); return request } }'],
    ['gives no read', '{ const get = IDBObjectStore.prototype.get; IDBObjectStore.prototype.get = function (...args) { const request = get.apply(this, args); this.transaction.abort(); return request } }']
  ]) {
    it(`with a store that ${what} the pictures still show`, async () => {
      const { page, errors } = await session(null, { links: 2, rowHeight: 0, fault })
      await waitForShown(page, 2, 30000)
      assert.deepEqual(errors, [])
    })
  }

  it('a saved picture shown again is saved as used now', async () => {
    const { page } = await session(null, { links: 2, rowHeight: 0 })
    await waitForShown(page, 2, 30000)
    await rewriteImages(page, (entry) => ({ ...entry, used: 1 }))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForShown(page, 2, 30000)
    const read = () => imageStore(page, 'readonly', (store) => store.getAll())
    const entries = await settled(read, (found) => found.every(({ used }) => used > 1)) // the new time is saved after the picture shows
    assert.deepEqual(entries.map(({ used }) => used > 1), [true, true])
  })

  it('stored pictures over 600 are trimmed after a page load, the least recently used first', async () => {
    const { page } = await session(null, { hangPages: Array.from({ length: LINK_COUNT }, (_, i) => String(i + 1)) })
    await imageStore(page, 'readwrite', (store) => {
      for (let i = 0; i < 603; i++) store.put({ blob: new Blob(), used: 1000 - i }, `image${i}`)
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    const keys = await settled(() => imageStore(page, 'readonly', (store) => store.getAllKeys()), (found) => found.length !== 603)
    assert.deepEqual(keys.sort(), Array.from({ length: 600 }, (_, i) => `image${i}`).sort())
  })

  it('with indexedDB.open throwing, as in a Firefox that blocks all cookies, the pictures show and are fetched on each load', async () => {
    const { context, page, hits, errors } = await session(null, { links: 3 })
    await waitForShown(page, 3, 30000)
    await context.addInitScript(() => {
      window.IDBFactory.prototype.open = () => { throw new DOMException('The operation is insecure.', 'SecurityError') }
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForShown(page, 3, 30000)
    assert.deepEqual(hits.pages, ['1', '2', '3', '1', '2', '3'])
    assert.deepEqual(hits.images, ['1', '2', '3', '1', '2', '3'])
    await quiet(PRUNE_DELAY_MS + 1000) // the trim of the stored pictures runs in this time
    assert.deepEqual(errors, [])
  })

  for (const [what, holdWrite] of [['picture', 'synthetic-3'], ['page entry', 'zeigen.php?id=3']]) {
    it(`a preview shows only once its ${what} is saved, so closing the tab at that moment loses no entry`, async () => {
      const profile = join(dir, `close-${what.replace(' ', '-')}-profile`)
      const first = await session(profile, { links: 3, holdWrite })
      await waitForShown(first.page, 3, 30000)
      assert.equal(await first.page.evaluate(() => /** @type {any} */ (window).heldWrites) > 0, true, `a write of the ${what} was held, so the profile is read back with none lost`)
      await first.context.close()

      const second = await session(profile, { links: 3 })
      await waitForShown(second.page, 3, 30000)
      await quiet(QUIET_MS)
      assert.deepEqual(second.hits.pages, [])
      assert.deepEqual(second.hits.images, [])
    })
  }

  it('links on or near the screen go first, then the rest in page order', async () => {
    const { page, hits } = await session(null, { scrollTo: 3000 })
    assert.equal(await page.$$eval('.puzzle-preview', (boxes) => boxes.length), LINK_COUNT, 'every link has its box at once')
    const near = await nearIds(page)
    assert.ok(near.length > 0 && near.length < LINK_COUNT && near[0] !== '1', `near links: ${near}`)
    await waitForShown(page, LINK_COUNT, 120000)
    const rest = Array.from({ length: LINK_COUNT }, (_, i) => String(i + 1)).filter((id) => !near.includes(id))
    assert.deepEqual(hits.pages, [...near, ...rest])
  })

  it('links scrolled to while the first ones wait go before the ones above them, at the same pace', async () => {
    const links = 20
    const { page, hits } = await session(null, { links, scrollAfter: 500 })
    await page.waitForFunction(() => window.scrollY > 0, null, { timeout: 5000 })
    const near = await nearIds(page)
    assert.ok(near.length > 0 && !near.includes('1') && !near.includes('8'), `near links: ${near}`)
    await page.waitForFunction((n) => document.querySelectorAll('.puzzle-preview img[src]').length >= n, near.length + 1, { timeout: 60000 }) // the near ones, and the one fetched before the jump
    assert.deepEqual([...hits.pages.slice(0, near.length + 2)].filter((id) => near.includes(id)).sort(), [...near].sort())
    assert.equal(hits.maxInFlight, 1)
    const gaps = hits.log.slice(1).map((e, i) => e.start - hits.log[i].end)
    assert.ok(Math.min(...gaps) >= REQUEST_GAP_MS - CLOCK_SLACK_MS, `gaps ${gaps}`)
    assert.deepEqual(hits.pages, [...new Set(hits.pages)], 'no puzzle page is asked twice') // the same requests as before, only in another order
  })

  for (const [what, answer, option] of /** @type {[string, string | number | null, 'failPages' | 'failImages' | 'hangPages' | 'hangImages'][]} */ ([
    ['a picture that never answers', null, 'hangImages'],
    ['a dropped connection', 'drop', 'failPages'], ['a timeout', null, 'hangPages'], ['a 500', 500, 'failPages'], ['a 502', 502, 'failPages'],
    ['a dropped picture', 'drop', 'failImages'], ['a 500 on the picture', 500, 'failImages']
  ])) {
    it(`${what} shows Failed – retry, not No preview, and a click then shows the picture`, async () => {
      const failing = answer === null ? ['2'] : { 2: answer }
      const { page, hits, errors } = await session(null, { links: 3, rowHeight: 0, [option]: failing })
      await waitForShown(page, 2, 30000)
      await waitForLabels(page, FAILED_TEXT, 1, 10000)
      assert.deepEqual(await idsLabelled(page, FAILED_TEXT), ['2'])
      assert.deepEqual(await idsLabelled(page, 'No preview'), [])
      assert.deepEqual(await page.$$eval('.puzzle-preview', (boxes) => boxes.filter((box) => box.querySelector('div')).map((box) => [window.getComputedStyle(box.querySelector('button')).color, box.querySelector('img').alt])), [['rgb(102, 102, 102)', '']])
      const before = await boxSizes(page)
      if (Array.isArray(failing)) failing.length = 0
      else delete failing[2]
      const pressed = await page.$eval('.puzzle-preview button', (/** @type {HTMLButtonElement} */ button) => { const box = button.closest('.puzzle-preview'); button.click(); return box.textContent })
      assert.equal(pressed, 'Loading...', 'the press shows at once')
      await waitForShown(page, 3, 30000)
      assert.equal(times(hits.pages, '2'), option === 'failPages' ? 2 : 1) // a page that hangs is not counted until it answers
      assert.deepEqual(await boxSizes(page), before)
      assert.equal(hits.maxInFlight, 1)
      assert.deepEqual(errors, [])
    })
  }

  it('a 503 gives only its own link "Busy – retry", the queue waits, and the next load tries that link again', async () => {
    const profile = join(dir, 'busy-profile')
    const first = await session(profile, { busyPages: ['5', '13'], busyImages: ['9'] })
    await waitForShown(first.page, LINK_COUNT - 3, 120000)
    await waitForLabels(first.page, BUSY_TEXT, 3, 5000)
    assert.deepEqual(await idsLabelled(first.page, BUSY_TEXT), ['5', '9', '13'])
    assert.equal(first.hits.pages.length, LINK_COUNT)
    assert.equal(await first.page.evaluate(() => window.localStorage.length), 0)
    const { log } = first.hits
    const at = log.findIndex((e) => e.kind === 'page' && e.id === '5')
    assert.ok(log[at + 1].start - log[at].end >= BUSY_PAUSE_MS - CLOCK_SLACK_MS, `pause ${log[at + 1].start - log[at].end} ms`)
    await first.context.close()

    const second = await session(profile)
    await waitForShown(second.page, LINK_COUNT, 60000)
    assert.deepEqual(second.hits.pages.sort((a, b) => a - b), ['5', '13'])
    assert.deepEqual(second.hits.images.sort((a, b) => a - b), ['5', '9', '13'])
  })

  it('three 503s in a row stop the run, and every link still waiting says "Busy – retry"', async () => {
    const { page, hits } = await session(null, { busyPages: ['1', '2', '3'] })
    await waitForLabels(page, BUSY_TEXT, LINK_COUNT, 60000)
    await quiet(QUIET_MS)
    assert.deepEqual(hits.pages, ['1', '2', '3'])
    assert.deepEqual(hits.images, [])
    assert.equal(await page.evaluate(() => window.localStorage.length), 0)
  })

  it('a link added after the run stopped asks for nothing and says "Busy – retry"', async () => {
    const { page, hits } = await session(null, { busyPages: ['1', '2', '3'] })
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

  it('during the pause after a Busy answer the rows not yet loaded say they are waiting, one added then too', async () => {
    const { page, errors } = await session(null, { links: 5, rowHeight: 0, busyPages: ['2'], pause: LONG_PAUSE_MS })
    await waitForLabels(page, BUSY_TEXT, 1, 10000)
    await waitForLabels(page, WAITING_TEXT, 3, 2000)
    assert.deepEqual(await idsLabelled(page, WAITING_TEXT), ['3', '4', '5'])
    await page.evaluate(() => {
      const row = document.createElement('div')
      row.innerHTML = '<a href="Raetsel/zeigen.php?id=6">Puzzle 6</a>'
      document.body.append(row)
    })
    await waitForLabels(page, WAITING_TEXT, 4, 2000)
    await waitForLabels(page, WAITING_TEXT, 0, 10000)
    await waitForShown(page, 5, 30000)
    assert.deepEqual(errors, [])
  })

  for (const [what, busy] of /** @type {[string, 'busyPages' | 'busyImages'][]} */ ([['puzzle page', 'busyPages'], ['picture', 'busyImages']])) {
    it(`a click on the label of a row whose ${what} answered Busy fetches that one again`, async () => {
      const answers = ['2']
      const { page, hits, errors } = await session(null, { links: 3, rowHeight: 0, [busy]: answers })
      await waitForShown(page, 2, 30000)
      await waitForLabels(page, BUSY_TEXT, 1, 5000)
      const before = await page.evaluate(rowHeights)
      answers.length = 0
      await retry(page, '2')
      await waitForShown(page, 3, 30000)
      assert.equal(times(hits.pages, '2'), busy === 'busyPages' ? 2 : 1)
      assert.equal(times(hits.images, '2'), busy === 'busyImages' ? 2 : 1)
      assert.equal(hits.pages.length + hits.images.length, 7)
      assert.deepEqual(await page.evaluate(rowHeights), before)
      assert.deepEqual(errors, [])
    })
  }

  it('a click during the pause is asked next, ahead of the links still waiting', async () => {
    const answers = ['2']
    const { page, hits } = await session(null, { links: 8, rowHeight: 0, busyPages: answers, pause: LONG_PAUSE_MS })
    await waitForLabels(page, BUSY_TEXT, 1, 10000)
    answers.length = 0
    await retry(page, '2')
    await waitForShown(page, 8, 60000)
    const busyAt = hits.log.findIndex((e) => e.kind === 'page' && e.id === '2')
    assert.deepEqual(hits.log.slice(busyAt + 1, busyAt + 3).map((e) => `${e.kind} ${e.id}`), ['page 2', 'image 2'])
  })

  it('after the run stopped, a click fetches that row alone, and a Busy answer leaves it to be clicked again', async () => {
    const answers = ['1', '2', '3', '5']
    const { page, hits, errors } = await session(null, { links: 8, rowHeight: 0, busyPages: answers })
    await waitForLabels(page, BUSY_TEXT, 8, 30000)
    await retry(page, '5')
    await waitForLabels(page, BUSY_TEXT, 7, 2000)
    await waitForLabels(page, BUSY_TEXT, 8, 10000)
    answers.length = 0
    await retry(page, '5')
    await retry(page, '7')
    await waitForShown(page, 2, 30000)
    await quiet(QUIET_MS) // nothing more is fetched in this time
    assert.deepEqual([...hits.pages].sort(), ['1', '2', '3', '5', '5', '7'])
    assert.deepEqual([...hits.images].sort(), ['5', '7'])
    assert.deepEqual(errors, [])
  })

  it('requests go one at a time, each starting at least 200 ms after the one before ended', async () => {
    const { page, hits } = await session(null, { delay: ANSWER_MS })
    await waitForShown(page, 5, 60000)
    assert.equal(hits.maxInFlight, 1)
    const gaps = hits.log.slice(1).map((e, i) => e.start - hits.log[i].end)
    assert.ok(gaps.length >= 9, `${gaps.length} gaps`)
    assert.ok(Math.min(...gaps) >= REQUEST_GAP_MS - CLOCK_SLACK_MS, `gaps ${gaps}`)
  })
})
