// ==UserScript==
// @name         Logic Masters Puzzle Preview
// @namespace    http://tampermonkey.net/
// @version      1.5.1
// @description  Shows puzzle preview images inline on Logic Masters portal pages, cached between visits.
// @author       juggler (first version); caching and request limits by ChinStrap
// @match        https://logic-masters.de/Raetselportal/*
// @exclude      https://logic-masters.de/Raetselportal/Raetsel/*
// @exclude      https://logic-masters.de/Raetselportal/Statistik/uebersicht.php*
// @grant        none
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-puzzle-preview.user.js
// ==/UserScript==

/* eslint-env browser */

(function () {
  'use strict'

  // What is kept between visits, in this site's IndexedDB:
  // - pages:  puzzle page address -> its preview image address, so the puzzle page is not fetched again.
  // - images: image address -> the image itself, because the site sends images with "no-cache" and the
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
  const PREVIEW_PX = 100 // a preview box's width and height, and a picture is fitted inside: real previews are mostly square (docs/research/logic-masters-puzzle-preview/preview-sizes.md)
  const LINKS = 'a[href*="zeigen.php"]' // candidates: the portal's menu has more links that match, and isPuzzleLink sorts them out
  const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would hold the queue and leave its box at Loading...

  // ---- the request queue: one request at a time, a gap after each, and a pause when the server answers busy ----
  // LMD answers 503 or 429 when it is loaded or throttling. That lookup alone fails, nothing is asked for BUSY_PAUSE_MS,
  // and it is not saved, so a later visit tries again. After MAX_BUSY_IN_A_ROW busy answers in a row the page asks no more
  // by itself: only a click on a Busy label does, and such a request still takes its turn here, after any pause.
  const BUSY_PAUSE_MS = 30 * 1000
  const MAX_BUSY_IN_A_ROW = 3
  class BusyError extends Error {}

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

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { runQueue, currentAddress, imagesToDrop }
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

  /** @typedef {{ rank: number, clicked: boolean }} Turn */

  /**
   * @param {() => Promise<Response>} job
   * @param {Turn} turn
   * @returns {Promise<Response>}
   */
  function politely (job, turn) {
    return new Promise((resolve, reject) => {
      if (queue.stopped && !turn.clicked) return reject(new BusyError('server busy, stopped'))
      queue.waiting.push({ job, ...turn, resolve, reject })
      if (!queue.running) runQueue(queue, sleep)
    })
  }

  async function fetchImageAddress (pageUrl, turn) {
    const response = await politely(() => fetch(pageUrl, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const html = await response.text()
    const match = html.match(/<img[^>]+src="([^"]*bild\.php[^"]*)"/i)
    return match ? new URL(match[1].replace(/&amp;/g, '&'), pageUrl).href : null
  }

  // ---- lookups, each asked once per page view even when two links point at one puzzle, unless the answer was Busy ----
  const pending = new Map()
  function once (key, make) {
    if (!pending.has(key)) {
      const answer = make()
      pending.set(key, answer)
      // A busy answer is not kept, so a click asks again.
      answer.catch((error) => { if (error instanceof BusyError) pending.delete(key) })
    }
    return pending.get(key)
  }

  function imageAddressFor (pageUrl, turn) {
    return once('page:' + pageUrl, async () => currentAddress(
      await dbGet('pages', pageUrl),
      () => fetchImageAddress(pageUrl, turn),
      (entry) => dbPut('pages', pageUrl, entry)
    ))
  }

  async function downloadImage (src, turn) {
    const response = await politely(() => fetch(src, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), turn)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.blob()
  }

  function pictureFor (src, turn) {
    return once('image:' + src, async () => {
      const saved = await dbGet('images', src)
      const blob = saved ? saved.blob : await downloadImage(src, turn)
      const written = dbPut('images', src, { blob, used: Date.now() })
      // A cached picture's new timestamp is not awaited: nothing is shown on it, and a lost one only changes which image is trimmed first.
      if (!saved) await written
      return URL.createObjectURL(blob)
    })
  }

  // ---- the preview box ----
  const loading = new Set() // the previews still waiting for their picture
  const loadingText = () => queue.paused ? 'Waiting – the site is busy' : 'Loading...'
  queue.onPause = () => { for (const preview of loading) preview.label.textContent = loadingText() }

  function stopLoading (preview, ...words) {
    loading.delete(preview)
    preview.label.replaceChildren(...words)
  }

  function insertPreview (link) {
    const parent = link.parentElement
    if (!parent || parent.querySelector('.puzzle-preview')) return null

    const box = document.createElement('div')
    box.className = 'puzzle-preview'
    // The box has its full size from the start and never changes it, so no row grows or moves once the list is up.
    box.style.cssText = `float: left; margin-right: 10px; margin-bottom: 5px; width: ${PREVIEW_PX}px; height: ${PREVIEW_PX}px;`

    const label = document.createElement('div')
    label.style.cssText = 'font-size: 10px; text-align: center; color: #666; font-style: italic;'

    const img = document.createElement('img')
    img.decoding = 'async'
    img.alt = '' // until it loads, the label says what there is to say
    img.style.cssText = `max-width: ${PREVIEW_PX}px; max-height: ${PREVIEW_PX}px; display: none; border-radius: 2px;`
    img.onload = () => {
      img.alt = `Preview of ${link.textContent.trim()}` // only once loaded: Chromium draws the alt text of a picture that has not
      img.style.display = 'block' // in one step with the label's removal, so the box never holds both
      loading.delete(preview)
      label.remove()
    }
    const preview = { box, img, label }
    img.onerror = () => stopLoading(preview, 'No preview')

    box.append(label, img)
    parent.insertBefore(box, parent.firstChild)
    if (parent.style.overflow !== 'hidden') parent.style.overflow = 'auto'
    return preview
  }

  // A Busy label is a button: a click asks for this one picture again, ahead of the links still waiting.
  function sayBusy (link, preview) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Busy, try later'
    button.title = 'Try this picture again'
    button.style.cssText = 'font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline;'
    button.onclick = () => showPreview(link, preview, { rank: CLICKED_RANK, clicked: true })
    stopLoading(preview, button)
  }

  async function showPreview (link, preview, turn) {
    loading.add(preview)
    preview.label.textContent = loadingText()
    try {
      const src = await imageAddressFor(link.href, turn)
      if (!src) {
        stopLoading(preview, 'No preview')
        return
      }
      preview.img.src = await pictureFor(src, turn)
    } catch (error) {
      // No direct load of the address: it would skip the queue, the gap and the pause after a 503, and ask the busy server again.
      if (error instanceof BusyError) sayBusy(link, preview)
      else stopLoading(preview, 'No preview')
    }
  }

  // ---- every link is looked up, those on or near the screen first, then the rest in page order ----
  const FAR_RANK = 1e9
  const CLICKED_RANK = -1 // below every link's rank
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
      if (!preview) continue
      // Measured with this box and the ones before it in place.
      const rank = linksSeen++ + (isNearScreen(link) ? 0 : FAR_RANK)
      showPreview(link, preview, { rank, clicked: false })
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
