// ==UserScript==
// @name         Logic Masters List Tools
// @namespace    http://tampermonkey.net/
// @version      1.0.4
// @description  A random unsolved puzzle from any saved Logic Masters search, and, on your observation list, a button that takes every solved puzzle off it
// @author       ChinStrap
// @match        https://logic-masters.de/Raetselportal/*
// @grant        none
// @homepageURL  https://chinstrap45.github.io/sudokupad-scripts/
// @supportURL   https://github.com/chinstrap45/sudokupad-scripts/issues
// @license      MIT
// @updateURL    https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-list-tools.user.js
// @downloadURL  https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/logic-masters-list-tools.user.js
// ==/UserScript==

/* eslint-env browser */

(function () {
  'use strict'

  const PORTAL = '/Raetselportal/'
  const ORIGIN = 'https://logic-masters.de'
  const RANDOMS_KEY = 'lm-list-tools:randoms'
  const OPENED_KEY = 'lm-list-tools:opened'
  const OFFERED_KEY = 'lm-list-tools:offered:'
  const UNOBSERVE_GAP_MS = 2000 // from one "Stop observing" request to the next: the site answers 503 to a burst
  const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would leave its button waiting for good
  const OBSERVATION_LIST = { name: 'Observation list', url: PORTAL + 'Suche/erweitert.php?suchliste=beobachtung' }
  const SEARCH_PAGE = 'Suche/erweitert.php'
  const OVERVIEW_PAGE = 'Statistik/uebersicht.php'
  const PUZZLE_PAGE = 'Raetsel/zeigen.php'
  const LIST_PAGE = 'Einstellungen/listen.php'
  const UNOBSERVE_LABEL = 'Unobserve all solveds'
  const NOTHING_UNSOLVED = 'Nothing unsolved here'

  // ---- what the site's pages and links look like ----
  /** @param {string} id */
  const puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`
  const listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`
  /** @param {string} id */
  const ignoreUrl = (id) => listActionUrl('ignoriert', id, 'add')
  /** @param {string} id */
  const stopObservingUrl = (id) => listActionUrl('beobachtung', id, 'delete')
  const puzzles = (count) => `${count} solved puzzle${count === 1 ? '' : 's'}`

  // The observation list is shown by the search filtered to it, that search's overview and the list's own page.
  function isObservationPage ({ pathname, search }) {
    const params = new URLSearchParams(search)
    const shows = (page, name) => pathname === PORTAL + page && params.get(name) === 'beobachtung'
    return shows(SEARCH_PAGE, 'suchliste') || shows(OVERVIEW_PAGE, 'suchliste') || shows(LIST_PAGE, 'list')
  }

  // A search's overview lists every result in one request: the search's own address with the page swapped.
  /** @param {string} searchUrl */
  function overviewUrl (searchUrl) {
    const url = new URL(searchUrl, ORIGIN)
    if (!url.pathname.endsWith(PORTAL + SEARCH_PAGE)) throw new Error(`${searchUrl} is not an extended search address`)
    url.pathname = PORTAL + OVERVIEW_PAGE
    return url.pathname + url.search
  }

  // The overview marks each puzzle link with a class for its state: notsolved, solved, bewmiss (solved and unrated) or mine.
  /** @param {string} html */
  function parseOverview (html) {
    const found = []
    for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
      const kind = /class="rp_uebersicht_(\w+)"/.exec(tag)
      const id = /href="[^"]*zeigen\.php\?id=([^"&]+)/.exec(tag)
      if (kind && id) found.push({ id: id[1], kind: kind[1] })
    }
    return found
  }

  /**
   * @param {{ id: string, kind: string }[]} links
   * @param {...string} kinds
   */
  const idsOfKinds = (links, ...kinds) => links.filter((link) => kinds.includes(link.kind)).map((link) => link.id)

  /**
   * @param {string[]} candidates
   * @param {string[]} offered
   * @param {string | null} current
   * @param {() => number} [random]
   */
  function pickPuzzle (candidates, offered, current, random = Math.random) {
    if (candidates.length === 0) return null
    let pool = candidates.filter((id) => !offered.includes(id))
    let kept = offered
    if (pool.length === 0) {
      pool = candidates.filter((id) => id !== current)
      if (pool.length === 0) pool = candidates
      kept = []
    }
    const id = pool[Math.floor(random() * pool.length)]
    return { id, offered: [...kept, id] }
  }

  // ---- the saved randoms ----
  /** @param {Pick<Storage, 'getItem'>} storage */
  const savedRandoms = (storage) => {
    const raw = storage.getItem(RANDOMS_KEY)
    return raw === null ? [] : JSON.parse(raw)
  }

  /**
   * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
   * @param {string} name
   * @param {string} url
   */
  function addRandom (storage, name, url) {
    const clean = String(name).trim()
    if (!clean) return false
    storage.setItem(RANDOMS_KEY, JSON.stringify([...savedRandoms(storage).filter((random) => random.name !== clean), { name: clean, url }]))
    return true
  }

  const offeredIn = (storage, url) => JSON.parse(storage.getItem(OFFERED_KEY + url) || '[]')

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, addRandom, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST }
  }
  if (typeof document === 'undefined') return

  // ---- requests ----
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  // Unlike Logic Masters Puzzle Preview, which asks for hundreds of pages unprompted, this script asks only when clicked, so a busy answer (503)
  // is shown as the failure it is and the person tries again.
  async function request (url) {
    const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response
  }

  // A logged-out session is sent to a login page that answers 200 and has no puzzle links, which would read as an empty search.
  async function overviewOf (url) {
    const response = await request(url)
    const wanted = new URL(url, ORIGIN).pathname
    if (new URL(response.url).pathname !== wanted) throw new Error(`sent to ${new URL(response.url).pathname} instead of the overview (logged in?)`)
    return parseOverview(await response.text())
  }

  // ---- the random ----
  async function pickFor (searchUrl, current, skip) {
    const candidates = idsOfKinds(await overviewOf(overviewUrl(searchUrl)), 'notsolved').filter((id) => id !== skip)
    const picked = pickPuzzle(candidates, offeredIn(sessionStorage, searchUrl), current)
    if (!picked) return null
    sessionStorage.setItem(OFFERED_KEY + searchUrl, JSON.stringify(picked.offered))
    sessionStorage.setItem(OPENED_KEY, JSON.stringify({ url: searchUrl, id: picked.id }))
    return puzzleUrl(picked.id)
  }

  async function goToRandom (searchUrl, current, skip) {
    const address = await pickFor(searchUrl, current, skip)
    if (address === null) return NOTHING_UNSOLVED
    location.assign(address)
    return undefined
  }

  async function unobserveSolved (report) {
    const ids = idsOfKinds(await overviewOf(overviewUrl(OBSERVATION_LIST.url)), 'solved', 'bewmiss')
    if (ids.length === 0) return 'No solved puzzles to remove'
    if (!window.confirm(`Remove ${puzzles(ids.length)} from your observation list?`)) return undefined
    let removed = 0
    for (const id of ids) {
      if (removed > 0) await sleep(UNOBSERVE_GAP_MS)
      try {
        await request(stopObservingUrl(id))
      } catch (error) {
        return `Removed ${removed} of ${ids.length}, then stopped: ${error.message}`
      }
      removed++
      report(`Removing... ${removed} of ${ids.length}`)
    }
    return `Removed ${puzzles(removed)}`
  }

  // ---- the page's own controls ----
  const BUTTON_CSS = 'font: 13px sans-serif; padding: 6px 10px; border: 1px solid #888; border-radius: 4px; background: #fff; color: #000; cursor: pointer; text-align: left;'

  function makeButton (label, id) {
    const button = document.createElement('button')
    button.type = 'button'
    if (id) button.id = id
    button.textContent = label
    button.style.cssText = BUTTON_CSS
    return button
  }

  let running = 0 // actions in progress: the menu is not rebuilt under them, which would lose their status and let a second run start beside the first

  async function withStatus (button, label, work) {
    running++
    button.disabled = true
    let shown
    try {
      shown = await work((text) => { button.textContent = text })
    } catch (error) {
      shown = `${label}: ${error.message}`
    }
    button.textContent = shown === undefined ? label : shown
    button.disabled = false
    running--
  }

  /** @returns {{ label: string, random?: { name: string, url: string }, disabled?: boolean }[]} */
  function menuEntries () {
    let saved
    try {
      saved = savedRandoms(localStorage)
    } catch (error) {
      return [{ label: `Saved randoms unreadable: ${error.message}`, disabled: true }, { label: OBSERVATION_LIST.name, random: OBSERVATION_LIST }]
    }
    return [OBSERVATION_LIST, ...saved].map((random) => ({ label: random.name, random }))
  }

  function fillMenu (menu) {
    menu.replaceChildren()
    for (const { label, random, disabled } of menuEntries()) {
      const entry = makeButton(label)
      entry.className = 'lm-list-tools-random'
      entry.disabled = Boolean(disabled)
      if (random) entry.addEventListener('click', () => withStatus(entry, label, () => goToRandom(random.url, null, null)))
      menu.append(entry)
    }
  }

  // The Random button, with "Unobserve all solveds" beside it on the observation list.
  function cornerRow (random) {
    if (!isObservationPage(location)) return random
    const unobserve = makeButton(UNOBSERVE_LABEL)
    unobserve.className = 'lm-list-tools-unobserve'
    unobserve.addEventListener('click', () => withStatus(unobserve, UNOBSERVE_LABEL, unobserveSolved))
    const row = document.createElement('div')
    row.style.cssText = 'display: flex; gap: 6px;'
    row.append(unobserve, random)
    return row
  }

  function addCornerMenu () {
    const corner = document.createElement('div')
    corner.id = 'lm-list-tools'
    corner.style.cssText = 'position: fixed; right: 12px; bottom: 12px; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end; gap: 6px;'
    const menu = document.createElement('div')
    menu.id = 'lm-list-tools-menu'
    menu.style.cssText = 'flex-direction: column; gap: 4px;'
    // The inline display overrides the hidden attribute, so both are set.
    const show = (open) => {
      menu.hidden = !open
      menu.style.display = open ? 'flex' : 'none'
    }
    show(false)
    const button = makeButton('Random', 'lm-list-tools-button')
    button.addEventListener('click', () => {
      if (menu.hidden && (running === 0 || !menu.firstChild)) fillMenu(menu) // an empty menu has no status to lose
      show(menu.hidden)
    })
    // Both on the way down, so a page handler that stops the event does not keep the menu open.
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') show(false) }, true)
    document.addEventListener('click', (event) => {
      // The corner is as wide as the open menu, so the empty strip beside its button is the corner itself.
      if (event.target === corner || !corner.contains(/** @type {Node} */ (event.target))) show(false)
    }, true)
    corner.append(menu, cornerRow(button))
    document.body.append(corner)
    return corner
  }

  function addPuzzleButtons (corner, opened, id) {
    const bar = document.createElement('div')
    bar.id = 'lm-list-tools-puzzle'
    bar.style.cssText = 'display: flex; gap: 6px;'
    const next = makeButton('Next', 'lm-list-tools-next')
    next.addEventListener('click', () => withStatus(next, 'Next', () => goToRandom(opened.url, id, null)))
    const ignore = makeButton('Ignore', 'lm-list-tools-ignore')
    ignore.addEventListener('click', () => withStatus(ignore, 'Ignore', async () => {
      await request(ignoreUrl(id))
      try {
        return await goToRandom(opened.url, id, id)
      } catch (error) {
        return `Ignored, but the next pick failed: ${error.message}`
      }
    }))
    bar.append(ignore, next)
    corner.prepend(bar)
  }

  function openedPuzzle () {
    if (!location.pathname.endsWith(`${PORTAL}${PUZZLE_PAGE}`)) return null
    const id = new URLSearchParams(location.search).get('id')
    const opened = JSON.parse(sessionStorage.getItem(OPENED_KEY) || 'null')
    return id && opened && opened.id === id ? { opened, id } : null
  }

  function addSaveLink () {
    const permalink = /** @type {HTMLAnchorElement | null} */ (document.querySelector('.rp_permalink a[href*="erweitert.php"]'))
    if (!permalink) return
    const save = document.createElement('a')
    save.href = '#'
    save.id = 'lm-list-tools-save'
    save.textContent = 'Save as random button'
    save.addEventListener('click', (event) => {
      event.preventDefault()
      const name = window.prompt('Name for this random button:')
      if (name === null) return
      const url = new URL(permalink.href, location.href)
      try {
        save.textContent = addRandom(localStorage, name, url.pathname + url.search) ? 'Saved as a random button' : 'Save as random button'
      } catch (error) {
        save.textContent = `Not saved: ${error.message}`
      }
    })
    permalink.parentElement.append(' | ', save)
  }

  function init () {
    const corner = addCornerMenu()
    const puzzle = openedPuzzle()
    if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id)
    addSaveLink()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
