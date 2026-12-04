// ==UserScript==
// @name         Logic Masters Puzzle Preview
// @namespace    http://tampermonkey.net/
// @version      1.4.0
// @description  Shows puzzle preview images inline on Logic Masters portal pages, cached between visits.
// @author       juggler (first version); caching and request limits by ChinStrap
// @match        https://logic-masters.de/Raetselportal/*
// @exclude      https://logic-masters.de/Raetselportal/Raetsel/*
// @exclude      https://logic-masters.de/Raetselportal/Statistik/uebersicht.php*
// @grant        none
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// ==/UserScript==

/* eslint-env browser */

(function () {
  'use strict'

  // What is kept between visits, in this site's IndexedDB:
  // - pages:  puzzle page address -> its preview image address, so the puzzle page is not fetched again.
  // - images: image address -> the image itself and its width and height, because the site sends images with "no-cache" and the
  //   browser would download every one again on each visit.
  // Images are stored by address and not rechecked: if the site replaces a picture at the same address, the
  // old picture stays until the cache drops it. The page mapping is checked again after PAGE_TTL.
  const DB_NAME = 'lm-puzzle-preview'
  const PAGE_TTL = 7 * 24 * 3600 * 1000
  const MISS_TTL = 24 * 3600 * 1000
  const MAX_IMAGES = 600 // about 25 MB at the usual 40-50 KB a picture; the oldest go first
  const NEAR_SCREEN_PX = 400
  const PRUNE_DELAY_MS = 5000 // the image cache is trimmed once the page has settled
  const REQUEST_GAP_MS = 200
  const PREVIEW_PX = 100 // a preview's width, and the height held for it: real previews are mostly square (docs/research/logic-masters-puzzle-preview/preview-sizes.md)
  const LINKS = 'a[href*="zeigen.php"]' // candidates: the portal's menu has more links that match, and isPuzzleLink sorts them out
  const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would hold the queue and leave its box at Loading...

  // ---- the request queue: one request at a time, a gap after each, and a pause when the server answers busy ----
  // LMD answers 503 or 429 when it is loaded or throttling. That lookup alone fails, nothing is asked for BUSY_PAUSE_MS,
  // and it is not saved, so a later visit tries again. After MAX_BUSY_IN_A_ROW busy answers in a row the page asks no more.
  const BUSY_PAUSE_MS = 30 * 1000
  const MAX_BUSY_IN_A_ROW = 3
  class BusyError extends Error {}

  /** @typedef {{ rank: number, job: () => Promise<any>, resolve: (response: any) => void, reject: (error: unknown) => void }} Waiting */
  /** @typedef {{ waiting: Waiting[], running: boolean, busyInARow: number, stopped: boolean }} Queue */

  function takeNext (waiting) {
    let best = 0
    waiting.forEach((entry, i) => { if (entry.rank < waiting[best].rank) best = i })
    return waiting.splice(best, 1)[0]
  }

  /**
   * @param {Queue} queue
   * @param {(ms: number) => Promise<unknown>} sleep
   */
  async function runQueue (queue, sleep) {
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
        for (const entry of queue.waiting.splice(0)) entry.reject(new BusyError('server busy, stopped'))
      }
      await sleep(busy ? BUSY_PAUSE_MS : REQUEST_GAP_MS)
    }
    queue.running = false
  }

  // ---- freshness ----
  /**
   * @param {any} saved
   * @param {() => Promise<any>} lookUp
   * @param {(entry: { src: any, checked: number }) => unknown} save
   */
  async function currentAddress (saved, lookUp, save) {
    const ttl = saved && saved.src ? PAGE_TTL : MISS_TTL
    if (saved && Date.now() - saved.checked < ttl) return saved.src
    try {
      const src = await lookUp()
      await save({ src, checked: Date.now() })
      return src
    } catch (error) {
      // Nothing is saved on an error, so a later visit tries again.
      if (saved) return saved.src
      throw error
    }
  }

  // ---- pruning ----
  // `entries` are [image address, time last used] pairs.
  /**
   * @param {[any, number][]} entries
   * @param {number} limit
   */
  function imagesToDrop (entries, limit) {
    const oldestFirst = [...entries].sort((a, b) => a[1] - b[1])
    return oldestFirst.slice(0, Math.max(0, entries.length - limit)).map(([key]) => key)
  }

  // ---- size ----
  // The height a picture of this size is shown at in the box.
  /** @param {{ width: number, height: number }} size */
  function previewHeight ({ width, height }) {
    return height * Math.min(PREVIEW_PX, width) / width
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { runQueue, currentAddress, imagesToDrop, previewHeight }
  }
  if (typeof document === 'undefined') return

  // ---- storage ----
  const dbReady = new Promise((resolve) => {
    const open = indexedDB.open(DB_NAME, 1)
    open.onupgradeneeded = () => {
      open.result.createObjectStore('pages')
      open.result.createObjectStore('images')
    }
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => resolve(null) // private window or storage blocked: work without a cache
  })

  async function dbGet (store, key) {
    const db = await dbReady
    if (!db) return undefined
    return new Promise((resolve) => {
      const req = db.transaction(store).objectStore(store).get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(undefined) // a failed read counts as a miss: the lookup is made again and saved
    })
  }

  // Resolves once the write is committed. A write that fails, or cannot start, also resolves: it only means a later visit looks the entry up again.
  // A caller that shows something waits for this, so closing the tab right after it is shown loses no entry.
  async function dbPut (store, key, value) {
    const db = await dbReady
    if (!db) return
    await new Promise((/** @type {(value?: unknown) => void} */ resolve) => {
      try {
        const tx = db.transaction(store, 'readwrite')
        tx.oncomplete = tx.onerror = tx.onabort = resolve
        tx.objectStore(store).put(value, key)
      } catch (error) {
        resolve() // the connection was closed under us
      }
    })
  }

  async function pruneImages () {
    const db = await dbReady
    if (!db) return
    const store = db.transaction('images', 'readwrite').objectStore('images')
    const entries = []
    store.openCursor().onsuccess = (e) => {
      const cursor = e.target.result
      if (cursor) {
        entries.push([cursor.key, cursor.value.used])
        cursor.continue()
        return
      }
      for (const key of imagesToDrop(entries, MAX_IMAGES)) store.delete(key)
    }
  }

  // ---- network ----
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const queue = { waiting: [], running: false, busyInARow: 0, stopped: false }

  function politely (job, rank) {
    return new Promise((resolve, reject) => {
      if (queue.stopped) return reject(new BusyError('server busy, stopped'))
      queue.waiting.push({ job, rank, resolve, reject })
      if (!queue.running) runQueue(queue, sleep)
    })
  }

  async function fetchImageAddress (pageUrl, rank) {
    const response = await politely(() => fetch(pageUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), rank)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const html = await response.text()
    const match = html.match(/<img[^>]+src="([^"]*bild\.php[^"]*)"/i)
    return match ? new URL(match[1].replace(/&amp;/g, '&'), pageUrl).href : null
  }

  // ---- lookups, each asked once per page view even when two links point at one puzzle ----
  const pending = new Map()
  function once (key, make) {
    if (!pending.has(key)) pending.set(key, make())
    return pending.get(key)
  }

  function imageAddressFor (pageUrl, rank) {
    return once('page:' + pageUrl, async () => currentAddress(
      await dbGet('pages', pageUrl),
      () => fetchImageAddress(pageUrl, rank),
      (entry) => dbPut('pages', pageUrl, entry)
    ))
  }

  // The picture's own width and height, or null for one that does not open or has no size.
  function sizeOf (url) {
    return new Promise((resolve) => {
      const probe = new Image()
      probe.onload = () => resolve(probe.naturalWidth ? { width: probe.naturalWidth, height: probe.naturalHeight } : null)
      probe.onerror = () => resolve(null) // the preview's own load of it fails too, and its box says No preview
      probe.src = url
    })
  }

  async function downloadImage (src, rank) {
    const response = await politely(() => fetch(src, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), rank)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.blob()
  }

  // A picture just downloaded has no `cachedHeight`: its box is already on screen at the reserved size, and never shrinks there.
  function pictureFor (src, rank) {
    return once('image:' + src, async () => {
      const saved = await dbGet('images', src)
      const blob = saved ? saved.blob : await downloadImage(src, rank)
      const url = URL.createObjectURL(blob)
      const size = saved && saved.width ? { width: saved.width, height: saved.height } : await sizeOf(url)
      const written = dbPut('images', src, { blob, ...size, used: Date.now() })
      // A cached picture's new timestamp is not awaited: nothing is shown on it, and a lost one only changes which image is trimmed first.
      if (!saved) await written
      return { url, cachedHeight: saved && size ? previewHeight(size) : null }
    })
  }

  // The height of the picture the cache holds for a puzzle page, with no request made, or null when it holds none.
  async function savedHeight (pageUrl, rank) {
    const page = await dbGet('pages', pageUrl)
    if (!page || !page.src || !await dbGet('images', page.src)) return null
    return (await pictureFor(page.src, rank)).cachedHeight
  }

  // ---- the preview box ----
  function insertPreview (link) {
    const parent = link.parentElement
    if (!parent || parent.querySelector('.puzzle-preview')) return null

    const box = document.createElement('div')
    box.className = 'puzzle-preview'
    // The space is held before anything loads, so the rows below do not move; a taller picture still gets its own height.
    // Not displayed until the cache has been read: a cached picture's box then appears at that picture's height and never shrinks on screen.
    box.style.cssText = `display: none; float: left; margin-right: 10px; margin-bottom: 5px; width: ${PREVIEW_PX}px; min-height: ${PREVIEW_PX}px;`

    const label = document.createElement('div')
    label.textContent = 'Loading...'
    label.style.cssText = 'font-size: 10px; text-align: center; color: #666; font-style: italic;'

    const img = document.createElement('img')
    img.decoding = 'async'
    img.alt = '' // until it loads, the label says what there is to say
    img.style.cssText = `max-width: ${PREVIEW_PX}px; height: auto; display: none; border-radius: 2px;`
    img.onload = () => {
      img.alt = `Preview of ${link.textContent.trim()}` // only once loaded: Chromium draws the alt text of a picture that has not
      img.style.display = 'block' // in one step with the label's removal, so the box never holds both
      label.remove()
    }
    const preview = { box, img, label }
    img.onerror = () => showNoPicture(preview, 'No preview')

    box.append(label, img)
    parent.insertBefore(box, parent.firstChild)
    if (parent.style.overflow !== 'hidden') parent.style.overflow = 'auto'
    return preview
  }

  // A box with no picture to show has the reserved size.
  function showNoPicture ({ box, label }, why) {
    box.style.minHeight = `${PREVIEW_PX}px`
    label.textContent = why
  }

  // `order` is the link's place on the page.
  async function showPreview (link, preview, order) {
    try {
      let height = null
      try {
        height = await savedHeight(link.href, order)
      } finally {
        if (height) preview.box.style.minHeight = `${height}px`
        preview.box.style.display = ''
      }
      // Measured with this box and the ones before it in place.
      const rank = order + (isNearScreen(link) ? 0 : FAR_RANK)
      const src = await imageAddressFor(link.href, rank)
      if (!src) {
        showNoPicture(preview, 'No preview')
        return
      }
      preview.img.src = (await pictureFor(src, rank)).url
    } catch (error) {
      // No direct load of the address: it would skip the queue, the gap and the pause after a 503, and ask the busy server again.
      showNoPicture(preview, error instanceof BusyError ? 'Busy, try later' : 'No preview')
    }
  }

  // ---- every link is looked up, those on or near the screen first, then the rest in page order ----
  const FAR_RANK = 1e9
  const seen = new WeakSet()
  let linksSeen = 0

  // A puzzle's page is /Raetsel/zeigen.php with an id; the menu's "Rätsel anzeigen" has none, and kommentarezeigen.php and loeserzeigen.php are other pages.
  function isPuzzleLink (link) {
    const url = new URL(link.href, location.href)
    return url.pathname.endsWith('/Raetsel/zeigen.php') && Boolean(url.searchParams.get('id'))
  }

  function isNearScreen (link) {
    const rect = link.getBoundingClientRect()
    return rect.bottom > -NEAR_SCREEN_PX && rect.top < window.innerHeight + NEAR_SCREEN_PX
  }

  function watch (root) {
    const links = root.matches && root.matches(LINKS) ? [root] : root.querySelectorAll(LINKS)
    for (const link of links) {
      if (seen.has(link)) continue
      seen.add(link)
      if (!isPuzzleLink(link)) continue
      const preview = insertPreview(link)
      if (preview) showPreview(link, preview, linksSeen++)
    }
  }

  function init () {
    watch(document)
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) watch(node)
        }
      }
    }).observe(document.body, { childList: true, subtree: true })
    setTimeout(pruneImages, PRUNE_DELAY_MS)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
