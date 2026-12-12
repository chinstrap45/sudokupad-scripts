// ==UserScript==
// @name         Logic Masters List Tools
// @namespace    http://tampermonkey.net/
// @version      1.1.0
// @description  One click opens a random unsolved puzzle from your default Logic Masters list; add and manage lists from its menu; take solved puzzles off your observation list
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
  const DEFAULT_KEY = 'lm-list-tools:default'
  const OPENED_KEY = 'lm-list-tools:opened'
  const OFFERED_KEY = 'lm-list-tools:offered:'
  const UNOBSERVE_GAP_MS = 2000 // from one "Stop observing" request to the next: the site answers 503 to a burst
  const REQUEST_TIMEOUT_MS = 20 * 1000 // a request that never answers would leave its button waiting for good
  const OBSERVATION_KEY = 'beobachtung' // the site's name for the observation list, in its addresses
  const OBSERVATION_LIST = { name: 'Observation list', url: `${PORTAL}Suche/erweitert.php?suchliste=${OBSERVATION_KEY}` }
  const SEARCH_PAGE = 'Suche/erweitert.php'
  const OVERVIEW_PAGE = 'Statistik/uebersicht.php'
  const PUZZLE_PAGE = 'Raetsel/zeigen.php'
  const LIST_PAGE = 'Einstellungen/listen.php'
  const UNOBSERVE_LABEL = 'Unobserve all solveds'
  const NOTHING_UNSOLVED = 'Nothing unsolved here'
  const ADD_LABEL = '+ Add this search'

  // ---- what the site's pages and links look like ----
  /** @param {string} id */
  const puzzleUrl = (id) => `${PORTAL}${PUZZLE_PAGE}?id=${encodeURIComponent(id)}`
  const listActionUrl = (list, id, action) => `${PORTAL}${LIST_PAGE}?list=${list}&id=${encodeURIComponent(id)}&aktion=${action}`
  /** @param {string} id */
  const ignoreUrl = (id) => listActionUrl('ignoriert', id, 'add')
  /** @param {string} id */
  const stopObservingUrl = (id) => listActionUrl(OBSERVATION_KEY, id, 'delete')
  const puzzles = (count) => `${count} solved puzzle${count === 1 ? '' : 's'}`

  // The observation list is shown by the search filtered to it, that search's overview and the list's own page.
  function isObservationPage ({ pathname, search }) {
    const params = new URLSearchParams(search)
    const shows = (page, name) => pathname === PORTAL + page && params.get(name) === OBSERVATION_KEY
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

  // ---- the lists ----
  /** @param {Pick<Storage, 'getItem'>} storage */
  const savedRandoms = (storage) => {
    const raw = storage.getItem(RANDOMS_KEY)
    return raw === null ? [] : JSON.parse(raw)
  }

  // The observation list is stored only once it has been renamed or moved, or another list added after it; until then it comes first.
  /** @param {Pick<Storage, 'getItem'>} storage */
  function allLists (storage) {
    const saved = savedRandoms(storage)
    return saved.some((list) => list.url === OBSERVATION_LIST.url) ? saved : [OBSERVATION_LIST, ...saved]
  }

  const saveLists = (storage, lists) => storage.setItem(RANDOMS_KEY, JSON.stringify(lists))

  // What a search finds: its sort order, result page and language change nothing about which puzzles a random picks from.
  /** @param {string} searchUrl */
  function searchKey (searchUrl) {
    const url = new URL(searchUrl, ORIGIN)
    for (const name of ['sort', 'start', 'lang']) url.searchParams.delete(name)
    url.searchParams.sort()
    return url.pathname + url.search
  }

  /**
   * @param {Pick<Storage, 'getItem'>} storage
   * @param {string} searchUrl
   */
  const savedAs = (storage, searchUrl) => allLists(storage).find((list) => searchKey(list.url) === searchKey(searchUrl))

  const cleanName = (lists, name) => {
    const clean = String(name).trim()
    if (!clean) throw new Error('Give the list a name')
    if (lists.some((list) => list.name === clean)) throw new Error(`A list is already named "${clean}"`)
    return clean
  }

  /**
   * @param {Pick<Storage, 'getItem' | 'setItem'>} storage
   * @param {string} name
   * @param {string} address a search's permanent link, whole or from the path on
   */
  function addList (storage, name, address) {
    const text = String(address).trim()
    if (!text) throw new Error('An empty link is not an extended search address')
    const url = new URL(text, ORIGIN)
    overviewUrl(url.href)
    const saved = savedAs(storage, url.pathname + url.search)
    if (saved) throw new Error(`Already saved as "${saved.name}"`)
    const lists = allLists(storage)
    saveLists(storage, [...lists, { name: cleanName(lists, name), url: url.pathname + url.search }])
  }

  const indexOfList = (lists, { name, url }) => {
    const at = lists.findIndex((list) => list.name === name && list.url === url)
    if (at < 0) throw new Error(`"${name}" is no longer saved`)
    return at
  }

  function renameList (storage, list, name) {
    const lists = allLists(storage)
    const at = indexOfList(lists, list)
    const clean = cleanName(lists.filter((_, i) => i !== at), name)
    saveLists(storage, lists.map((other, i) => (i === at ? { name: clean, url: other.url } : other)))
    return { name: clean, url: list.url }
  }

  /** @param {-1 | 1} step */
  function moveList (storage, list, step) {
    const lists = [...allLists(storage)]
    const at = indexOfList(lists, list)
    const to = at + step
    if (to < 0 || to >= lists.length) return
    ;[lists[at], lists[to]] = [lists[to], lists[at]]
    saveLists(storage, lists)
  }

  /** @param {Pick<Storage, 'getItem'>} storage */
  function defaultList (storage) {
    const lists = allLists(storage)
    const url = storage.getItem(DEFAULT_KEY)
    return lists.find((list) => list.url === url) || lists.find((list) => list.url === OBSERVATION_LIST.url)
  }

  const setDefault = (storage, url) => storage.setItem(DEFAULT_KEY, url)

  function removeList (storage, list) {
    if (list.url === OBSERVATION_LIST.url) throw new Error('The observation list cannot be removed')
    const lists = allLists(storage)
    const at = indexOfList(lists, list)
    if (storage.getItem(DEFAULT_KEY) === list.url) setDefault(storage, OBSERVATION_LIST.url)
    saveLists(storage, lists.filter((_, i) => i !== at))
  }

  const offeredIn = (storage, url) => JSON.parse(storage.getItem(OFFERED_KEY + url) || '[]')

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, allLists, savedAs, addList, renameList, moveList, removeList, defaultList, setDefault, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST }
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
  // The look of the site's own buttons and boxes (/css/base.css), on the script's own classes only, so nothing of the site's is restyled.
  // The lm-lt-* classes carry that look and lm-list-tools-* names say which control an element is; layout is set on the element itself.
  const CSS = `
    .lm-lt-button { box-sizing: border-box; margin: 0; font: bold 12px sans-serif; line-height: 16px; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; padding: 5px 10px; cursor: pointer; text-align: center; }
    .lm-lt-button.lm-lt-current { background: #ccf; }
    .lm-lt-button:hover:not(:disabled) { background: #88f; }
    .lm-lt-button:disabled { color: #888; cursor: default; }
    .lm-lt-shadow { box-shadow: 5px 5px 10px #000; }
    .lm-lt-row { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
    .lm-lt-box { box-sizing: border-box; display: flex; flex-direction: column; align-items: stretch; gap: 5px; padding: 8px 10px 10px; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 5px; box-shadow: 5px 5px 10px #000; overflow-y: auto; }
    .lm-lt-title { margin: 0 0 3px; padding: 0; font: bold 15px sans-serif; text-align: center; color: #000; }
    .lm-lt-separator { flex: none; border-top: 1px solid #000; margin: 3px 0; }
    .lm-lt-hint { font-size: 11px; font-style: italic; color: #555; text-align: center; }
    .lm-lt-input { box-sizing: border-box; min-width: 0; margin: 0; font: 12px sans-serif; color: #000; background: #fff; border: 1px solid #000; border-radius: 3px; padding: 4px 6px; }
  `

  function element (tag, properties = {}, ...children) {
    const made = Object.assign(document.createElement(tag), properties)
    made.append(...children)
    return made
  }

  function makeButton (label, id, extra = '') {
    const button = element('button', { type: 'button', textContent: label, className: `lm-lt-button ${extra}`.trim() })
    if (id) button.id = id
    return button
  }

  let running = 0 // random picks at work: the menu is not rebuilt under them, which would lose their status and let a second run start beside the first

  async function withStatus (button, label, work) {
    button.disabled = true
    let shown
    try {
      shown = await work((text) => { button.textContent = text })
    } catch (error) {
      shown = `${label}: ${error.message}`
    }
    button.textContent = shown === undefined ? label : shown
    button.disabled = false
  }

  // The lists as saved, or the observation list alone beside what went wrong, so a list that cannot be read is never written over.
  function readLists () {
    try {
      return { lists: allLists(localStorage), current: defaultList(localStorage) }
    } catch (error) {
      return { lists: [OBSERVATION_LIST], current: OBSERVATION_LIST, unreadable: `Saved lists unreadable: ${error.message}` }
    }
  }

  const permanentLink = () => /** @type {HTMLAnchorElement | null} */ (document.querySelector('.rp_permalink a[href*="erweitert.php"]'))

  function searchOnPage () {
    const link = permanentLink()
    if (!link) return null
    const url = new URL(link.href, location.href)
    return url.pathname + url.search
  }

  async function runRandom (button, label, url, skip = null) {
    running++
    await withStatus(button, label, () => goToRandom(url, null, skip))
    running--
  }

  const mainLabel = (list = readLists().current) => `Random: ${list.name}`

  function relabelMain () {
    const main = /** @type {HTMLButtonElement | null} */ (document.querySelector('#lm-list-tools-button'))
    if (main && !main.disabled) main.textContent = mainLabel()
  }

  function addSlot (menu) {
    const slot = element('div', { className: 'lm-list-tools-add' })
    slot.style.cssText = 'display: flex; flex-direction: column; gap: 4px;'
    const disabled = (label, hint) => {
      const button = makeButton(label)
      button.disabled = true
      slot.replaceChildren(button)
      if (hint) slot.append(element('div', { className: 'lm-lt-hint', textContent: hint }))
      return slot
    }
    const url = searchOnPage()
    if (url === null) return disabled(ADD_LABEL, 'Open a search to add it.')
    const { unreadable } = readLists()
    if (unreadable) return disabled(ADD_LABEL)
    const saved = savedAs(localStorage, url)
    if (saved) return disabled(`Saved as "${saved.name}"`)
    const add = makeButton(ADD_LABEL)
    add.addEventListener('click', () => {
      // The search page states none of its criteria (docs/research/logic-masters-observation-list), so there is no name to suggest.
      const name = element('input', { type: 'text', className: 'lm-lt-input', placeholder: 'Name' })
      name.setAttribute('aria-label', 'Name for this search')
      name.style.flex = '1'
      const save = makeButton('Save')
      const failure = element('div', { className: 'lm-lt-hint' })
      const submit = () => {
        try {
          addList(localStorage, name.value, url)
        } catch (error) {
          failure.textContent = error.message
          return
        }
        if (running === 0) fillMenu(menu)
        else slot.replaceWith(addSlot(menu))
      }
      save.addEventListener('click', submit)
      name.addEventListener('keydown', (event) => { if (event.key === 'Enter') submit() })
      slot.replaceChildren(element('div', { className: 'lm-lt-row' }, name, save), failure)
      name.focus()
    })
    slot.append(add)
    return slot
  }

  function fillMenu (menu) {
    const { lists, current, unreadable } = readLists()
    menu.replaceChildren(element('h3', { className: 'lm-lt-title', textContent: 'Random from' }))
    if (unreadable) menu.append(element('div', { className: 'lm-lt-hint', textContent: unreadable }))
    for (const list of lists) {
      const isCurrent = list.url === current.url
      const entry = makeButton(list.name, undefined, `lm-list-tools-random${isCurrent ? ' lm-lt-current' : ''}`)
      if (isCurrent) entry.setAttribute('aria-current', 'true')
      entry.addEventListener('click', () => {
        try {
          setDefault(localStorage, list.url)
        } catch (error) {
          entry.textContent = `${list.name}: not made the default: ${error.message}`
          return
        }
        relabelMain()
        for (const other of menu.querySelectorAll('.lm-list-tools-random')) {
          other.classList.toggle('lm-lt-current', other === entry)
          other.toggleAttribute('aria-current', other === entry)
        }
        runRandom(entry, list.name, list.url)
      })
      menu.append(entry)
    }
    const manage = makeButton('Manage lists...', undefined, 'lm-list-tools-manage')
    manage.disabled = Boolean(unreadable)
    manage.addEventListener('click', () => {
      menu.dispatchEvent(new Event('lm-close'))
      openManageDialog()
    })
    menu.append(element('div', { className: 'lm-lt-separator' }), addSlot(menu), manage)
  }

  function openManageDialog () {
    const backdrop = element('div', { id: 'lm-list-tools-dialog' })
    backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.4);'
    const rows = element('div')
    rows.style.cssText = 'display: flex; flex-direction: column; gap: 5px;'
    const failure = element('div', { className: 'lm-lt-hint', id: 'lm-list-tools-failure' })
    failure.setAttribute('role', 'alert')
    // Every change reads the saved lists afresh, so one made in another tab is kept.
    const attempt = (change) => {
      failure.textContent = ''
      try {
        change()
        relabelMain()
        return true
      } catch (error) {
        failure.textContent = error.message
        return false
      }
    }

    const fillRows = () => {
      const lists = allLists(localStorage)
      rows.replaceChildren(...lists.map((saved, i) => {
        let list = saved
        const name = element('input', { type: 'text', className: 'lm-lt-input', value: list.name })
        name.setAttribute('aria-label', 'Name')
        name.style.flex = '1'
        // A rename leaves the rows standing: rebuilding them here would swallow the click that moved the focus off the name.
        name.addEventListener('change', () => {
          if (!attempt(() => { list = renameList(localStorage, list, name.value) })) name.value = list.name
        })
        const act = (label, title, off, change) => {
          const button = makeButton(label)
          button.title = title
          button.setAttribute('aria-label', title)
          button.disabled = off
          button.addEventListener('click', () => { if (attempt(change)) fillRows() })
          return button
        }
        const row = element('div', { className: 'lm-lt-row lm-list-tools-row' }, name,
          act('↑', 'Move up', i === 0, () => moveList(localStorage, list, -1)),
          act('↓', 'Move down', i === lists.length - 1, () => moveList(localStorage, list, 1)),
          act('Remove', 'Remove', list.url === OBSERVATION_LIST.url, () => removeList(localStorage, list)))
        return row
      }))
    }

    const newName = element('input', { type: 'text', className: 'lm-lt-input', id: 'lm-list-tools-new-name', placeholder: 'Name' })
    newName.setAttribute('aria-label', 'New list name')
    newName.style.width = '130px'
    const onPage = searchOnPage()
    const newLink = element('input', { type: 'text', className: 'lm-lt-input', id: 'lm-list-tools-new-link', placeholder: 'Paste a search\'s permanent link', value: onPage === null ? '' : ORIGIN + onPage })
    newLink.setAttribute('aria-label', 'New list link')
    newLink.style.flex = '1'
    const add = makeButton('Add', 'lm-list-tools-new-add')
    const submit = () => {
      if (!attempt(() => addList(localStorage, newName.value, newLink.value))) return
      newName.value = newLink.value = ''
      fillRows()
    }
    add.addEventListener('click', submit)
    for (const input of [newName, newLink]) input.addEventListener('keydown', (event) => { if (event.key === 'Enter') submit() })

    const done = makeButton('Done', 'lm-list-tools-done')
    const box = element('div', { className: 'lm-lt-box' },
      element('h3', { className: 'lm-lt-title', textContent: 'Random buttons' }),
      rows,
      element('div', { className: 'lm-lt-separator' }),
      element('b', { textContent: 'Add' }),
      element('div', { className: 'lm-lt-row' }, newName, newLink, add),
      failure,
      element('div', { className: 'lm-lt-row' }, done))
    box.style.cssText = 'width: min(520px, calc(100vw - 24px)); max-height: calc(100vh - 24px);'
    box.tabIndex = -1
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-modal', 'true')
    box.setAttribute('aria-label', 'Random buttons')
    backdrop.append(box)

    const close = () => {
      const focused = /** @type {HTMLElement | null} */ (document.activeElement)
      if (focused && box.contains(focused)) focused.blur() // a name still being typed is saved by its change event
      window.removeEventListener('keydown', onKey, true)
      backdrop.remove()
    }
    const onKey = (event) => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKey, true)
    done.addEventListener('click', close)
    // A click on the backdrop, and not the end of a text selection dragged out of the box.
    let pressed = null
    backdrop.addEventListener('mousedown', (event) => { pressed = event.target })
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop && pressed === backdrop) close() })

    attempt(fillRows)
    document.body.append(backdrop)
    box.focus()
  }

  function withUnobserveBeside (split) {
    const row = element('div', { className: 'lm-lt-row' }, split)
    if (!isObservationPage(location)) return row
    const unobserve = makeButton(UNOBSERVE_LABEL, undefined, 'lm-list-tools-unobserve lm-lt-shadow')
    unobserve.style.color = '#c00'
    unobserve.addEventListener('click', () => withStatus(unobserve, UNOBSERVE_LABEL, unobserveSolved))
    row.prepend(unobserve)
    return row
  }

  function addCornerMenu () {
    const corner = element('div', { id: 'lm-list-tools' })
    corner.style.cssText = 'position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; display: flex; flex-direction: column; align-items: flex-end; gap: 10px;'
    const menu = element('div', { id: 'lm-list-tools-menu', className: 'lm-lt-box' })
    menu.style.cssText = 'width: 230px; max-height: calc(100vh - 110px);'

    const main = makeButton(mainLabel(), 'lm-list-tools-button')
    main.style.borderRadius = '5px 0 0 5px'
    // A status stays on the button until the menu is next opened.
    main.addEventListener('click', () => {
      const { current } = readLists()
      runRandom(main, mainLabel(current), current.url)
    })
    const caret = makeButton('▾', 'lm-list-tools-menu-button')
    caret.setAttribute('aria-label', 'Lists')
    caret.style.borderRadius = '0 5px 5px 0'
    caret.style.borderLeft = 'none'
    const split = element('div', { className: 'lm-lt-shadow' }, main, caret)
    split.style.cssText = 'display: flex; border-radius: 5px;'

    // The inline display overrides the hidden attribute, so both are set.
    const show = (open) => {
      menu.hidden = !open
      menu.style.display = open ? 'flex' : 'none'
      caret.setAttribute('aria-expanded', String(open))
    }
    show(false)
    caret.addEventListener('click', () => {
      // A pick still loading keeps a filled menu as it is; a menu never filled is filled all the same.
      if (menu.hidden && (running === 0 || !menu.childElementCount)) {
        fillMenu(menu)
        relabelMain() // the lists may have changed in another tab
      }
      show(menu.hidden)
    })
    menu.addEventListener('lm-close', () => show(false))
    // Both on the way down, so a page handler that stops the event does not keep the menu open.
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') show(false) }, true)
    document.addEventListener('click', (event) => {
      const target = /** @type {Node} */ (event.target)
      if (target !== caret && !menu.contains(target)) show(false)
    }, true)
    corner.append(menu, withUnobserveBeside(split))
    document.head.append(element('style', { textContent: CSS }))
    document.body.append(corner)
    return corner
  }

  function addPuzzleButtons (corner, opened, id) {
    const next = makeButton('Next', 'lm-list-tools-next', 'lm-lt-shadow')
    next.addEventListener('click', () => withStatus(next, 'Next', () => goToRandom(opened.url, id, null)))
    const ignore = makeButton('Ignore', 'lm-list-tools-ignore', 'lm-lt-shadow')
    ignore.addEventListener('click', () => withStatus(ignore, 'Ignore', async () => {
      await request(ignoreUrl(id))
      try {
        return await goToRandom(opened.url, id, id)
      } catch (error) {
        return `Ignored, but the next pick failed: ${error.message}`
      }
    }))
    corner.prepend(element('div', { id: 'lm-list-tools-puzzle', className: 'lm-lt-row' }, ignore, next))
  }

  function openedPuzzle () {
    if (!location.pathname.endsWith(`${PORTAL}${PUZZLE_PAGE}`)) return null
    const id = new URLSearchParams(location.search).get('id')
    const opened = JSON.parse(sessionStorage.getItem(OPENED_KEY) || 'null')
    return id && opened && opened.id === id ? { opened, id } : null
  }

  function addSearchRandom () {
    const url = searchOnPage()
    if (url === null) return
    const label = 'Random from this search'
    const button = makeButton(label, 'lm-list-tools-search')
    button.style.marginLeft = '8px'
    button.addEventListener('click', () => runRandom(button, label, url))
    permanentLink().after(button)
  }

  function init () {
    const corner = addCornerMenu()
    const puzzle = openedPuzzle()
    if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id)
    addSearchRandom()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
