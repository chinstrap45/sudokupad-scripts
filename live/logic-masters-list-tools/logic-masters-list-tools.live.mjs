// Every request is answered by this file's own routes, or aborted: nothing reaches logic-masters.de, whose pages are other authors' work.
import { afterEach, describe, it as nodeIt } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PICTURE_CONTEXT } from '../page.mjs'
import { useBrowser } from '../session.mjs'
import { DEFAULT_KEY } from '../../src/logic-masters-list-tools/lists.js'

const SOURCE = readFileSync(new URL('../../logic-masters-list-tools.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const PORTAL = '/Raetselportal/'
const GAP_LINE = 'var UNOBSERVE_GAP_MS = 2e3' // esbuild spells const as var and 2000 as 2e3 (`npm run build`).
const TEST_GAP_MS = 60 // stands in for the script's 2 s
const SEARCH = `${PORTAL}Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
const EASY_SEARCH = `${PORTAL}Suche/erweitert.php?suchaz=9`
const OBSERVATION_OVERVIEW = `${PORTAL}Statistik/uebersicht.php?suchliste=beobachtung`
const OBSERVATION_SEARCH = `${PORTAL}Suche/erweitert.php?suchliste=beobachtung`
const SEARCH_OVERVIEW = `${PORTAL}Statistik/uebersicht.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
const REQUEST_TIMEOUT_MS = 20000 // the script's
const TIMEOUT_LINE = 'var REQUEST_TIMEOUT_MS = 20 * 1e3'
const scriptWithTimeout = (ms) => SOURCE.replace(GAP_LINE, `var UNOBSERVE_GAP_MS = ${TEST_GAP_MS}`).replace(TIMEOUT_LINE, `var REQUEST_TIMEOUT_MS = ${ms}`)
assert.ok(SOURCE.includes(GAP_LINE) && SOURCE.includes(TIMEOUT_LINE), `${GAP_LINE} or ${TIMEOUT_LINE} is not in the script, so it is not shortened`)

// A stuck test fails under its own name before the suite's limit cancels the tests after it (#2309). Over Playwright's own 30 s, so a wait that runs out names what it waited for.
const SUITE_LIMIT_MS = 360000
const TEST_LIMIT_MS = 60000
// Node's `it` has another name here: `live/changed-tests.mjs` finds the tests by the name `it`, and would read this wrapper as one.
/** @type {(name: string, run: () => Promise<void>) => void} */
const it = (name, run) => { nodeIt(name, { timeout: TEST_LIMIT_MS }, run) }

const link = (kind, id) => `<a class="rp_uebersicht_${kind}" href="${PORTAL}Raetsel/zeigen.php?id=${id}" title="Puzzle ${id}">${id}</a>`
const overviewHtml = (links) => `<!doctype html><meta charset="utf-8"><body>${links.map(([kind, id]) => link(kind, id)).join(' ')}</body>`
const searchHtml = () => `<!doctype html><meta charset="utf-8"><body><div class="rp_navigation">Page 1</div><p class="rp_permalink"><a href="${SEARCH}">permanent link to this search</a></p></body>`
const puzzleHtml = (id) => `<!doctype html><meta charset="utf-8"><body><h1>Puzzle ${id}</h1></body>`
const plainHtml = '<!doctype html><meta charset="utf-8"><body>portal</body>'
// What the site answers a logged-out request with, on the address asked (Chris, 2026-12-20): its message and the login box's password field.
const loggedOutHtml = '<!doctype html><meta charset="utf-8"><body>You are not logged in. <form><input type="text" name="login"><input type="password" name="pw"></form></body>'

const browser = useBrowser()
const open = []

/** @type {(index: number) => unknown} */
const answersAtOnce = () => null
const neverAnswers = () => new Promise(() => {})
// `overviews` maps an overview's path and query to its links as [[kind, id], ...], to a function of the request's index (null for a 404), to LOGIN for the logged-out answer or to REDIRECT for one that comes from the login page's address; `answers` maps a listen.php request's query to its status; `random` is what Math.random returns; an overview's answer waits for what `holdOverview` returns for the request's index, and a listen.php answer for what `holdAction` returns.
const LOGIN = 'login'
const REDIRECT = 'redirect'
async function session ({ overviews = {}, answers = {}, random = null, holdAction = answersAtOnce, holdOverview = answersAtOnce, loggedOut = false, requestTimeout = REQUEST_TIMEOUT_MS } = {}) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  open.push(context)
  const hits = { overviews: [], actions: [], aborted: [], times: [] }
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== HOST) { hits.aborted.push(url.href); return route.abort() }
    const html = (body) => route.fulfill({ contentType: 'text/html; charset=utf-8', body })
    if (url.pathname === `${PORTAL}Suche/erweitert.php`) return html(searchHtml())
    if (url.pathname === `${PORTAL}Statistik/uebersicht.php`) {
      hits.overviews.push(url.pathname + url.search)
      await holdOverview(hits.overviews.length - 1)
      const entry = overviews[url.pathname + url.search]
      if (entry === LOGIN) return html(loggedOutHtml)
      if (entry === REDIRECT) return html(plainHtml)
      const links = typeof entry === 'function' ? entry(hits.overviews.length - 1) : entry
      return links ? html(overviewHtml(links)) : route.fulfill({ status: 404, body: '' })
    }
    if (url.pathname === `${PORTAL}Einstellungen/listen.php`) {
      if (!url.searchParams.has('aktion')) return html(plainHtml)
      hits.actions.push(url.search)
      hits.times.push(Date.now())
      await holdAction(hits.actions.length - 1)
      if (loggedOut) return html(loggedOutHtml)
      return route.fulfill({ status: answers[url.search] || 200, contentType: 'text/html; charset=utf-8', body: 'ok' })
    }
    if (url.pathname === `${PORTAL}Raetsel/zeigen.php`) return html(puzzleHtml(url.searchParams.get('id')))
    if (url.pathname === PORTAL || url.pathname === `${PORTAL}Anmelden/login.php`) return html(plainHtml)
    return route.fulfill({ status: 404, body: '' })
  })
  // Playwright does not follow a redirect it fulfilled for a fetch, so the page's fetch of an overview reports the login page's address instead, as a followed redirect would.
  if (Object.values(overviews).includes(REDIRECT)) {
    const loginAddress = `${PORTAL}Anmelden/login.php`
    const stand = `(() => {
      const real = window.fetch
      window.fetch = async (...args) => {
        const response = await real(...args)
        if (String(args[0]).includes('uebersicht.php')) Object.defineProperty(response, 'url', { value: location.origin + '${loginAddress}' })
        return response
      }
    })()`
    await context.addInitScript({ content: stand })
  }
  if (random !== null) await context.addInitScript({ content: `Math.random = () => ${random}` })
  await context.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { ${scriptWithTimeout(requestTimeout)} })` })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`https://${HOST}${PORTAL}`, { waitUntil: 'domcontentloaded' })
  return { context, page, hits, errors }
}

const openMenu = async (page) => { await page.click('#lm-list-tools-menu-button'); await page.waitForSelector('#lm-list-tools-menu button') }
const entry = (page, text) => page.locator('#lm-list-tools-menu .lm-list-tools-random', { hasText: text })
const main = (page) => page.locator('#lm-list-tools-button')
const addItem = (page) => page.locator('#lm-list-tools-menu .lm-list-tools-add')
const nameSearch = async (page, name) => {
  await openMenu(page)
  await addItem(page).locator('button', { hasText: '+ Add this search' }).click()
  await addItem(page).locator('input').fill(name)
}
const saveSearch = async (page, name) => {
  await nameSearch(page, name)
  await addItem(page).locator('input').press('Enter')
}
const openManage = async (page) => { await openMenu(page); await page.click('#lm-list-tools-menu .lm-list-tools-manage') }
const rows = (page) => page.locator('#lm-list-tools-dialog .lm-list-tools-row')
const rowNames = (page) => page.$$eval('#lm-list-tools-dialog .lm-list-tools-row input', (inputs) => inputs.map((input) => /** @type {HTMLInputElement} */ (input).value))
const addByLink = async (page, name, address) => {
  await page.fill('#lm-list-tools-new-name', name)
  await page.fill('#lm-list-tools-new-link', address)
  await page.click('#lm-list-tools-new-add')
}
const visit = (page, path) => page.goto(`https://${HOST}${path}`, { waitUntil: 'domcontentloaded' })
const unobserveButton = (page) => page.locator('#lm-list-tools .lm-list-tools-unobserve')
const menuLabels = (page) => page.$$eval('#lm-list-tools-menu .lm-list-tools-random', (buttons) => buttons.map((b) => b.textContent))
const stopAtBody = (page, type) => page.evaluate((type) => document.body.addEventListener(type, (event) => event.stopPropagation()), type)
const TAB_PRESSES = 12
const inDialogOrBody = () => document.activeElement === document.body || Boolean(document.activeElement && document.activeElement.closest('#lm-list-tools-dialog'))
const currentId = (page) => new URL(page.url()).searchParams.get('id')

describe('Logic Masters List Tools', { timeout: SUITE_LIMIT_MS }, () => {
  afterEach(async () => { await Promise.all(open.splice(0).map((context) => context.close())) })

  it('a corner button on a portal page opens a menu with the observation list from the start', async () => {
    const { page, errors } = await session()
    await openMenu(page)
    assert.deepEqual(await menuLabels(page), ['Observation list'])
    assert.equal(await unobserveButton(page).count(), 0)
    assert.equal(await page.locator('#lm-list-tools-search').count(), 0, 'no "Random from this search" off a search page')
    assert.deepEqual(errors, [])
  })

  for (const path of [
    `${PORTAL}Suche/erweitert.php?sort=zufall&suchliste=beobachtung&suchverhalt=geloest`,
    OBSERVATION_OVERVIEW,
    `${PORTAL}Einstellungen/listen.php?start=20&list=beobachtung`
  ]) {
    it(`Unobserve all solveds is its own button beside Random, outside the menu, on ${path}`, async () => {
      const { page, errors } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
      await visit(page, path)
      const button = unobserveButton(page)
      assert.equal(await button.textContent(), 'Unobserve all solveds')
      const beside = await button.boundingBox()
      const random = await page.locator('#lm-list-tools-button').boundingBox()
      assert.ok(beside.x + beside.width <= random.x && Math.abs(beside.y - random.y) < 2, `${JSON.stringify(beside)} is not beside ${JSON.stringify(random)}`)
      await openMenu(page)
      assert.deepEqual(await menuLabels(page), ['Observation list'])
      assert.deepEqual(errors, [])
    })
  }

  for (const path of [
    SEARCH,
    `${PORTAL}Suche/erweitert.php?suchliste=favorit`,
    `${PORTAL}Statistik/uebersicht.php?suchliste=ignore`,
    `${PORTAL}Einstellungen/listen.php?list=ignoriert`,
    `${PORTAL}Raetsel/zeigen.php?id=ZZ&suchliste=beobachtung`
  ]) {
    it(`there is no Unobserve all solveds button on ${path}`, async () => {
      const { page } = await session({ overviews: { [`${PORTAL}Statistik/uebersicht.php?suchliste=ignore`]: [] } })
      await visit(page, path)
      await openMenu(page)
      assert.equal(await unobserveButton(page).count(), 0)
      assert.equal(await entry(page, 'Unobserve all solveds').count(), 0)
    })
  }

  for (const [how, close] of /** @type {[how: string, close: (page: import('playwright').Page) => unknown][]} */ ([
    ['a second click', (page) => page.click('#lm-list-tools-menu-button')],
    ['Escape, on a page that stops the key,', async (page) => { await stopAtBody(page, 'keydown'); await page.keyboard.press('Escape') }],
    ['a click elsewhere, on a page that stops the click,', async (page) => { await stopAtBody(page, 'click'); await page.click('body', { position: { x: 5, y: 5 } }) }]
  ])) {
    it(`${how} closes the menu`, async () => {
      const { page } = await session()
      await openMenu(page)
      await close(page)
      assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
    })
  }

  for (const [random, links] of [
    [0, [['bewmiss', 'U1'], ['solved', 'S1'], ['notsolved', 'N1'], ['mine', 'M1']]],
    [0.999, [['notsolved', 'N1'], ['mine', 'M1'], ['solved', 'S1'], ['bewmiss', 'U1']]]
  ]) {
    it(`a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random ${random})`, async () => {
      const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: links }, random })
      await openMenu(page)
      await entry(page, 'Observation list').click()
      await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=N1`)
      assert.deepEqual(hits.overviews, [OBSERVATION_OVERVIEW])
    })
  }

  it('after a pick exactly one entry has aria-current="true"', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']], [SEARCH_OVERVIEW]: [['solved', 'S1'], ['mine', 'M1']] } })
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    await entry(page, 'Played').click()
    await entry(page, 'Nothing unsolved here').waitFor()
    assert.deepEqual(await page.locator('#lm-list-tools-menu [aria-current]').evaluateAll((all) => all.map((one) => one.getAttribute('aria-current'))), ['true'])
    assert.equal(await main(page).textContent(), 'Random: Played')
  })

  it('"+ Add this search" takes a name in an empty field, and then the search reads as saved', async () => {
    const { page, errors } = await session()
    await visit(page, SEARCH)
    await openMenu(page)
    await addItem(page).locator('button', { hasText: '+ Add this search' }).click()
    assert.equal(await addItem(page).locator('input').inputValue(), '')
    await addItem(page).locator('button', { hasText: 'Save' }).click()
    await addItem(page).getByText('Give the list a name').waitFor()
    await addItem(page).locator('input').fill('Unrated and played')
    await addItem(page).locator('button', { hasText: 'Save' }).click()
    assert.equal(await addItem(page).locator('button').textContent(), 'Saved as "Unrated and played"')
    assert.equal(await addItem(page).locator('button').isDisabled(), true)
    assert.deepEqual(await menuLabels(page), ['Observation list', 'Unrated and played'])
    assert.equal(await page.isVisible('#lm-list-tools-menu'), true)
    assert.deepEqual(errors, [])
  })

  it('off a search page "+ Add this search" is disabled and says why', async () => {
    const { page } = await session()
    await openMenu(page)
    assert.equal(await addItem(page).locator('button').isDisabled(), true)
    assert.match(await addItem(page).textContent(), /Open a search to add it\./)
  })

  it('picking a list in the menu opens a random from it and makes it the default, which survives a reload', async () => {
    const { page, hits } = await session({ overviews: { [SEARCH_OVERVIEW]: [['solved', 'S1'], ['notsolved', 'Q7']] } })
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    assert.equal(await main(page).textContent(), 'Random: Observation list', 'adding a list does not make it the default')
    await entry(page, 'Played').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    await visit(page, PORTAL)
    assert.equal(await main(page).textContent(), 'Random: Played')
    await openMenu(page)
    assert.equal(await page.locator('#lm-list-tools-menu [aria-current]').textContent(), 'Played')
    await main(page).click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    assert.deepEqual(hits.overviews, [SEARCH_OVERVIEW, SEARCH_OVERVIEW])
  })

  it('a list that cannot be made the default says so, opens nothing and is not marked', async () => {
    const { page, hits } = await session()
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    await page.evaluate(() => {
      const real = window.Storage.prototype.setItem
      window.Storage.prototype.setItem = function (key, value) {
        if (key === 'lm-list-tools:default') throw new Error('storage full')
        real.call(this, key, value)
      }
    })
    await entry(page, 'Played').click()
    await entry(page, 'Played: not made the default: storage full').waitFor()
    assert.equal(await page.locator('#lm-list-tools-menu [aria-current]').textContent(), 'Observation list')
    assert.equal(await main(page).textContent(), 'Random: Observation list')
    assert.deepEqual(hits.overviews, [])
  })

  it('"Random from this search" beside the permanent link opens a random from the search and saves nothing', async () => {
    const { page, hits } = await session({ overviews: { [SEARCH_OVERVIEW]: [['solved', 'S1'], ['notsolved', 'Q7']] } })
    await visit(page, SEARCH)
    assert.equal(await page.locator('.rp_permalink #lm-list-tools-search').textContent(), 'Random from this search')
    await page.click('#lm-list-tools-search')
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    await page.waitForSelector('#lm-list-tools-next')
    assert.equal(await page.evaluate(() => window.localStorage.getItem('lm-list-tools:randoms')), null)
    assert.equal(await page.evaluate((key) => window.localStorage.getItem(key), DEFAULT_KEY), null)
    assert.equal(await main(page).textContent(), 'Random: Observation list')
    await page.click('#lm-list-tools-next')
    await page.waitForFunction(() => { const next = /** @type {HTMLButtonElement} */ (document.querySelector('#lm-list-tools-next')); return !next.disabled && next.textContent !== 'Next' })
    assert.deepEqual(hits.overviews, [SEARCH_OVERVIEW, SEARCH_OVERVIEW], 'Next asks the search, not the default list')
  })

  it('the Manage dialog renames, reorders and removes, keeps the observation list, and follows the default', async () => {
    const { page, errors } = await session({ overviews: { [SEARCH_OVERVIEW]: [['notsolved', 'Q7']] } })
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    await entry(page, 'Played').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    await openManage(page)
    assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
    assert.deepEqual(await rowNames(page), ['Observation list', 'Played'])
    assert.equal(await rows(page).nth(0).locator('button', { hasText: 'Remove' }).isDisabled(), true)
    await rows(page).nth(1).locator('input').fill('Often played')
    await rows(page).nth(1).locator('button[title="Move up"]').click()
    assert.deepEqual(await rowNames(page), ['Often played', 'Observation list'])
    assert.equal(await main(page).textContent(), 'Random: Often played')
    await rows(page).nth(0).locator('input').fill('Observation list')
    await rows(page).nth(0).locator('input').press('Tab')
    await page.getByText('A list is already named "Observation list"').waitFor()
    assert.deepEqual(await rowNames(page), ['Often played', 'Observation list'])
    await rows(page).nth(0).locator('button', { hasText: 'Remove' }).click()
    assert.deepEqual(await rowNames(page), ['Observation list'])
    assert.equal(await main(page).textContent(), 'Random: Observation list')
    assert.deepEqual(errors, [])
  })

  it('the Add row refuses a link that is not an extended search, and adds one that is', async () => {
    const { page } = await session()
    await openManage(page)
    assert.equal(await page.inputValue('#lm-list-tools-new-link'), '')
    await addByLink(page, 'A puzzle', `https://${HOST}${PORTAL}Raetsel/zeigen.php?id=1`)
    await page.getByText('is not an extended search address').waitFor()
    assert.equal(await rows(page).count(), 1)
    await addByLink(page, 'Pasted', `https://${HOST}${SEARCH}`)
    assert.deepEqual(await rowNames(page), ['Observation list', 'Pasted'])
    assert.equal(await page.inputValue('#lm-list-tools-new-name'), '')
    assert.equal(await page.textContent('#lm-list-tools-failure'), '', 'the refusal goes once an add works')
  })

  it('the Manage dialog is titled and labelled "Manage lists", with its own link hint', async () => {
    const { page } = await session()
    await openManage(page)
    const box = page.getByRole('dialog', { name: 'Manage lists' })
    assert.equal(await box.locator('h3').textContent(), 'Manage lists')
    assert.equal(await page.getAttribute('#lm-list-tools-new-link', 'placeholder'), 'Paste permanent link to search')
  })

  it('the Manage dialog has a light border, a soft shadow and a larger radius, and primary Add and Done; the menu keeps its look', async () => {
    const { page } = await session()
    const look = (selector) => page.$eval(selector, (el) => {
      const { borderTopColor, borderTopLeftRadius, boxShadow, backgroundColor, color } = window.getComputedStyle(el)
      return { borderTopColor, borderTopLeftRadius, boxShadow, backgroundColor, color }
    })
    await openMenu(page)
    const menu = await look('#lm-list-tools-menu')
    assert.deepEqual([menu.borderTopColor, menu.borderTopLeftRadius, menu.boxShadow], ['rgb(0, 0, 0)', '5px', 'rgb(0, 0, 0) 5px 5px 10px 0px'])
    await page.click('#lm-list-tools-menu .lm-list-tools-manage')
    const box = await look('#lm-list-tools-dialog')
    assert.deepEqual([box.borderTopColor, box.borderTopLeftRadius, box.boxShadow], ['rgb(204, 204, 204)', '8px', 'rgba(0, 0, 0, 0.25) 0px 8px 30px 0px'])
    for (const id of ['#lm-list-tools-new-add', '#lm-list-tools-done']) {
      const primary = await look(id)
      assert.deepEqual([primary.backgroundColor, primary.color], ['rgb(53, 87, 183)', 'rgb(255, 255, 255)'], id)
      await page.hover(id)
      assert.equal((await look(id)).backgroundColor, 'rgb(42, 69, 150)', `${id} under the pointer`)
    }
  })

  const focused = (page) => page.evaluate(() => document.activeElement.closest('#lm-list-tools-menu') && document.activeElement.textContent)
  it('Enter on the Lists button focuses the first item, and ArrowDown, ArrowUp and Tab move between items', async () => {
    const { page, errors } = await session()
    await visit(page, SEARCH)
    await page.focus('#lm-list-tools-menu-button')
    await page.keyboard.press('Enter')
    assert.equal(await focused(page), 'Observation list')
    const walk = []
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'Tab']) {
      await page.keyboard.press(key)
      walk.push(await focused(page))
    }
    assert.deepEqual(walk, ['+ Add this search', 'Manage lists...', 'Observation list', 'Manage lists...', '+ Add this search', 'Observation list', '+ Add this search'])
    assert.deepEqual(errors, [])
  })

  it('the arrows pass over a disabled item and are kept from scrolling the page', async () => {
    const { page } = await session()
    await page.evaluate(() => window.addEventListener('keydown', (event) => { if (event.key === 'ArrowDown') document.body.dataset.kept = String(event.defaultPrevented) }))
    await page.focus('#lm-list-tools-menu-button')
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowDown')
    assert.equal(await focused(page), 'Manage lists...')
    assert.equal(await page.getAttribute('body', 'data-kept'), 'true')
  })

  it('the arrows stay the name field\'s own while a search is being added', async () => {
    const { page } = await session()
    await visit(page, SEARCH)
    await openMenu(page)
    await addItem(page).locator('button', { hasText: '+ Add this search' }).click()
    for (const key of ['ArrowUp', 'ArrowDown']) {
      await page.keyboard.press(key)
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Name for this search', key)
    }
  })

  it('Escape on a menu holding the focus closes it and gives the focus back to the Lists button', async () => {
    const { page } = await session()
    await page.focus('#lm-list-tools-menu-button')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Escape')
    assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'lm-list-tools-menu-button')
  })

  it('a menu opened by the pointer takes no focus', async () => {
    const { page } = await session()
    await openMenu(page)
    assert.equal(await focused(page), null)
  })

  it('on a search page the Add row holds this search', async () => {
    const { page } = await session()
    await visit(page, SEARCH)
    await openManage(page)
    assert.equal(await page.inputValue('#lm-list-tools-new-link'), `https://${HOST}${SEARCH}`)
  })

  for (const [how, close] of /** @type {[how: string, close: (page: import('playwright').Page) => unknown][]} */ ([
    ['Done', (page) => page.click('#lm-list-tools-done')],
    ['Escape', (page) => page.keyboard.press('Escape')],
    ['a click on the backdrop', (page) => page.mouse.click(5, 5)]
  ])) {
    it(`${how} closes the Manage dialog, keeping a name still being typed`, async () => {
      const { page } = await session()
      await openManage(page)
      await rows(page).nth(0).locator('input').fill('Watched')
      // Stands in for a browser that sends no change when a focused box is removed, which Chromium does.
      await page.$eval('#lm-list-tools-dialog', (dialog) => {
        dialog.remove = () => {
          window.addEventListener('change', (event) => event.stopImmediatePropagation(), true)
          window.Element.prototype.remove.call(dialog)
        }
      })
      await close(page)
      assert.equal(await page.locator('#lm-list-tools-dialog').count(), 0)
      assert.equal(await main(page).textContent(), 'Random: Watched')
    })
  }

  it('Next on a puzzle the script opened passes over what this tab was offered, until every one has been offered', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A'], ['notsolved', 'B'], ['notsolved', 'C']] }, random: 0 })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    const seen = [currentId(page)]
    for (let i = 0; i < 2; i++) {
      await page.click('#lm-list-tools-next')
      await page.waitForURL((url) => !seen.includes(url.searchParams.get('id')))
      seen.push(currentId(page))
    }
    assert.deepEqual([...seen].sort(), ['A', 'B', 'C'])
    await page.click('#lm-list-tools-next')
    await page.waitForURL((url) => url.searchParams.get('id') !== seen[2])
    assert.ok(seen.includes(currentId(page)))
  })

  it('Next and Ignore are still on a puzzle the script opened, when the page is loaded again after Back', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A'], ['notsolved', 'B']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    const first = currentId(page)
    await page.evaluate(() => { /** @type {any} */ (globalThis).stayed = true })
    await page.click('#lm-list-tools-next')
    await page.waitForURL((url) => url.searchParams.get('id') !== first)
    await page.goBack({ waitUntil: 'domcontentloaded' })
    assert.equal(currentId(page), first)
    assert.equal(await page.evaluate(() => /** @type {any} */ (globalThis).stayed), undefined, 'the page was loaded again, not restored from memory')
    await page.waitForSelector('#lm-list-tools-next')
    assert.equal(await page.locator('#lm-list-tools-ignore').count(), 1)
  })

  it('the Random button follows a default list changed in another tab', async () => {
    const { page, context } = await session({ overviews: { [SEARCH_OVERVIEW]: [['notsolved', 'Q7']] } })
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    await page.click('#lm-list-tools-menu-button') // closes the menu
    const other = await context.newPage()
    await visit(other, PORTAL)
    await openMenu(other)
    await entry(other, 'Played').click()
    await other.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    await page.locator('#lm-list-tools-button', { hasText: 'Random: Played' }).waitFor()
  })

  it('Next with the open puzzle the only one left stays and says so', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.click('#lm-list-tools-next')
    await page.locator('#lm-list-tools-next', { hasText: 'This is the only one left' }).waitFor()
    assert.equal(currentId(page), 'A')
  })

  it('the keyboard keeps its place: in the menu after adding a search, and on the arrow after a move', async () => {
    const { page } = await session()
    await visit(page, SEARCH)
    await saveSearch(page, 'Played')
    await page.waitForFunction(() => document.activeElement?.closest('#lm-list-tools-menu'))
    await page.keyboard.press('ArrowDown')
    assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('#lm-list-tools-menu'))), true)
    await page.click('#lm-list-tools-menu .lm-list-tools-manage')
    const focused = () => page.evaluate(() => {
      const row = document.activeElement?.closest('.lm-list-tools-row')
      return row ? [[...row.parentElement.children].indexOf(row), document.activeElement.getAttribute('aria-label')] : null
    })
    await rows(page).nth(1).locator('button[title="Move up"]').focus()
    await page.keyboard.press('Enter')
    assert.deepEqual(await rowNames(page), ['Played', 'Observation list'])
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Move down')
    assert.deepEqual(await focused(), [0, 'Move down'], 'the moved row\'s Move up is disabled, so its Move down has the focus')
    await page.keyboard.press('Enter')
    assert.deepEqual(await rowNames(page), ['Observation list', 'Played'])
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Move up')
    assert.deepEqual(await focused(), [1, 'Move up'])
    await addByLink(page, 'Third', EASY_SEARCH)
    await rows(page).nth(0).locator('button[title="Move down"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Move down' && document.activeElement.closest('.lm-list-tools-row')?.previousElementSibling)
    assert.deepEqual(await focused(), [1, 'Move down'], 'a row moved into the middle keeps the focus on the same arrow, and Move up is not the first enabled')
  })

  // A pick writes the default list and asks for its overview within the key press, so what it did shows as soon as the press is over.
  // A focus the script moves in a timer has landed once this returns: a player's next press comes later than that.
  const afterTimers = (page) => page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 0) }))
  const holdEnter = async (page) => {
    for (let press = 0; press < 4; press++) {
      await page.keyboard.down('Enter') // Playwright sends every one after the first as a repeat
      await afterTimers(page)
    }
    await page.keyboard.up('Enter')
  }
  const saveThenPress = async (page, key) => {
    await saveSearch(page, 'Played')
    await afterTimers(page)
    await page.keyboard.press(key)
  }
  for (const [how, press] of /** @type {[how: string, press: (page: import('playwright').Page) => Promise<unknown>][]} */ ([
    ['a second Enter after a search is saved', (page) => saveThenPress(page, 'Enter')],
    ['Space after a search is saved', (page) => saveThenPress(page, 'Space')],
    ['Enter held on the name field', async (page) => { await nameSearch(page, 'Played'); await holdEnter(page) }],
    ['Enter held on the Lists button', async (page) => { await page.focus('#lm-list-tools-menu-button'); await holdEnter(page) }],
    ['Enter held on Done', async (page) => { await openManage(page); await page.focus('#lm-list-tools-done'); await holdEnter(page) }]
  ])) {
    it(`${how} opens no puzzle and leaves the default list alone`, async () => {
      const { page, hits, errors } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
      await visit(page, SEARCH)
      await press(page)
      assert.equal(await page.evaluate((key) => window.localStorage.getItem(key), DEFAULT_KEY), null)
      assert.deepEqual(hits.overviews, [])
      assert.equal(new URL(page.url()).pathname, `${PORTAL}Suche/erweitert.php`)
      assert.equal(await page.isVisible('#lm-list-tools-menu'), true)
      assert.deepEqual(errors, [])
    })
  }

  it('Enter held on "+ Add this search" opens the name field and submits nothing', async () => {
    const { page } = await session()
    await visit(page, SEARCH)
    await openMenu(page)
    await addItem(page).locator('button').focus()
    await holdEnter(page)
    assert.equal(await addItem(page).locator('input').count(), 1)
    assert.equal(await addItem(page).locator('.lm-lt-hint').textContent(), '')
  })

  it('Enter held in the Manage dialog adds a list once, from a field or from Add, and moves a row once', async () => {
    const { page } = await session()
    await openManage(page)
    const failure = page.locator('#lm-list-tools-failure')
    for (const [name, address, held] of [['Field', EASY_SEARCH, '#lm-list-tools-new-link'], ['Button', `${EASY_SEARCH}0`, '#lm-list-tools-new-add']]) {
      await page.fill('#lm-list-tools-new-name', name)
      await page.fill('#lm-list-tools-new-link', `https://${HOST}${address}`)
      await page.focus(held)
      await holdEnter(page)
      assert.equal(await failure.textContent(), '', name)
    }
    assert.deepEqual(await rowNames(page), ['Observation list', 'Field', 'Button'])
    await rows(page).nth(1).locator('button[title="Move up"]').focus()
    await holdEnter(page)
    assert.deepEqual(await rowNames(page), ['Field', 'Observation list', 'Button'])
  })

  it('after a search is saved, ArrowDown goes to the first item, ArrowUp to the last, and Escape closes the menu', async () => {
    const { page } = await session()
    // Each save needs a search of its own: one already saved cannot be added.
    const saveThen = async (key, search) => {
      await visit(page, SEARCH)
      await page.evaluate((href) => document.querySelector('.rp_permalink a').setAttribute('href', href), search)
      await saveSearch(page, key)
      await page.keyboard.press(key)
    }
    await saveThen('ArrowDown', SEARCH)
    assert.equal(await focused(page), 'Observation list')
    await saveThen('ArrowUp', EASY_SEARCH)
    assert.equal(await focused(page), 'Manage lists...')
    await saveThen('Escape', `${EASY_SEARCH}0`)
    assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
    assert.equal(await page.evaluate(() => document.activeElement.id), 'lm-list-tools-menu-button')
  })

  it('a puzzle the script did not open has no Next and no Ignore, even when it opened another one in this tab', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
    await page.goto(`https://${HOST}${PORTAL}Raetsel/zeigen.php?id=ZZ`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#lm-list-tools-button')
    assert.equal(await page.locator('#lm-list-tools-next, #lm-list-tools-ignore').count(), 0)
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.waitForSelector('#lm-list-tools-ignore')
    await page.goto(`https://${HOST}${PORTAL}Raetsel/zeigen.php?id=ZZ`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#lm-list-tools-button')
    assert.equal(await page.locator('#lm-list-tools-next, #lm-list-tools-ignore').count(), 0)
  })

  it('Ignore requests the site\'s own Ignore link for the puzzle, then opens another and never the ignored one', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A'], ['notsolved', 'B']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    const first = currentId(page)
    await page.click('#lm-list-tools-ignore')
    await page.waitForURL((url) => url.searchParams.get('id') !== first)
    assert.deepEqual(hits.actions, [`?list=ignoriert&id=${first}&aktion=add`])
    assert.equal(currentId(page), first === 'A' ? 'B' : 'A')
  })

  it('Ignore on the only unsolved puzzle leaves nothing to open, and the puzzle stays', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Nothing unsolved here' }).waitFor()
    assert.equal(currentId(page), 'A')
  })

  it('a failed Ignore stays on the puzzle and says why', async () => {
    const { page } = await session({
      overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] },
      answers: { '?list=ignoriert&id=A&aktion=add': 503 }
    })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Ignore: HTTP 503' }).waitFor()
    assert.equal(currentId(page), 'A')
  })

  it('Unobserve all solveds asks first, then removes each solved and solved-and-unrated puzzle and nothing else, with a gap between', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['notsolved', 'N1'], ['bewmiss', 'U1'], ['mine', 'M1'], ['solved', 'S2']] } })
    let asked
    page.once('dialog', (dialog) => { asked = dialog.message(); return dialog.accept() })
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'Removed 3 solved puzzles' }).waitFor()
    assert.equal(asked, 'Remove 3 solved puzzles from your observation list?')
    assert.deepEqual(hits.actions, ['S1', 'U1', 'S2'].map((id) => `?list=beobachtung&id=${id}&aktion=delete`))
    for (let i = 1; i < hits.times.length; i++) assert.ok(hits.times[i] - hits.times[i - 1] >= TEST_GAP_MS - 10, `request ${i} came ${hits.times[i] - hits.times[i - 1]} ms after the one before`)
  })

  it('Unobserve all solveds that is declined requests nothing', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
    const asked = new Promise((resolve) => page.once('dialog', (dialog) => { dialog.dismiss(); resolve(dialog.message()) }))
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    assert.equal(await asked, 'Remove 1 solved puzzle from your observation list?')
    await page.waitForFunction(() => !(/** @type {HTMLButtonElement} */ (document.querySelector('.lm-list-tools-unobserve'))).disabled) // the run is over, and a request would have been answered before it
    assert.deepEqual(hits.actions, [])
  })

  it('Unobserve all solveds stops at the first answer that is not OK and says how many it removed', async () => {
    const { page, hits } = await session({
      overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2'], ['solved', 'S3'], ['solved', 'S4']] },
      answers: { '?list=beobachtung&id=S3&aktion=delete': 503 }
    })
    page.once('dialog', (dialog) => dialog.accept())
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'Removed 2 of 4, then stopped: HTTP 503' }).waitFor()
    assert.equal(hits.actions.length, 3)
  })

  it('with no solved puzzle on the list it asks nothing and removes nothing', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'No solved puzzles to remove' }).waitFor()
    assert.deepEqual(hits.actions, [])
  })

  it('a search the site cannot answer shows the failure on the entry', async () => {
    const { page } = await session()
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await entry(page, 'Observation list: HTTP 404').waitFor()
    assert.equal(await entry(page, 'Observation list').isEnabled(), true, 'it can be pressed again')
    await main(page).click()
    await main(page).filter({ hasText: 'Random: Observation list: HTTP 404' }).waitFor()
  })

  it('an overview the site answers with its login box on the address asked is a failure, not an empty search', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: LOGIN } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.locator('#lm-list-tools-menu button', { hasText: 'logged in?' }).first().waitFor()
    assert.equal(await entry(page, 'Nothing unsolved here').count(), 0)
  })

  it('an Ignore the site answers with its login box fails and stays on the puzzle', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] }, loggedOut: true })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Ignore: the site shows its login box (logged in?)' }).waitFor()
    assert.equal(currentId(page), 'A')
  })

  it('Unobserve all solveds stops at the first answer holding the login box', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2']] }, loggedOut: true })
    page.once('dialog', (dialog) => dialog.accept())
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'Removed 0 of 2, then stopped: the site shows its login box (logged in?)' }).waitFor()
    assert.equal(hits.actions.length, 1)
  })

  it('an overview the site redirects to its login page is a failure, not an empty search', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: REDIRECT } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.locator('#lm-list-tools-menu button', { hasText: 'logged in?' }).first().waitFor()
    assert.equal(await entry(page, 'Nothing unsolved here').count(), 0)
    assert.equal(new URL(page.url()).pathname, PORTAL)
  })

  it('an Ignore that worked, followed by an overview that fails, says the pick failed and not the Ignore', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: (call) => (call === 0 ? [['notsolved', 'A'], ['notsolved', 'B']] : null) } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Ignored, but the next pick failed: HTTP 404' }).waitFor()
  })

  it('a menu opened during Unobserve all solveds has its entries, and the run keeps its status and starts no second one', async () => {
    let answer
    const answered = new Promise((resolve) => { answer = resolve })
    const { page, hits } = await session({
      overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2'], ['solved', 'S3']] },
      holdAction: () => answered
    })
    page.once('dialog', (dialog) => dialog.accept())
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await openMenu(page)
    assert.equal(await entry(page, 'Observation list').count(), 1)
    assert.equal(await unobserveButton(page).isDisabled(), true, 'the run cannot be started again')
    answer()
    await unobserveButton(page).filter({ hasText: 'Removed 3 solved puzzles' }).waitFor()
    assert.equal(hits.actions.length, 3)
  })

  it('a click on Unobserve all solveds closes the open menu', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await visit(page, OBSERVATION_SEARCH)
    await openMenu(page)
    await unobserveButton(page).click()
    assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
  })

  it('a search added during Unobserve all solveds is in the menu at once, and the run goes on', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2']] }, holdAction: (index) => index === 0 ? null : neverAnswers() })
    await visit(page, OBSERVATION_SEARCH)
    page.once('dialog', (dialog) => dialog.accept())
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'Removing' }).waitFor()
    await saveSearch(page, 'Saved mid-run')
    assert.deepEqual(await menuLabels(page), ['Observation list', 'Saved mid-run'])
    assert.equal(await unobserveButton(page).isDisabled(), true, 'the run is still going')
  })

  it('a pick from the main button does not freeze the menu: a search added meanwhile is in it', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] }, holdOverview: neverAnswers })
    await visit(page, SEARCH)
    await main(page).click()
    await main(page).filter({ hasText: 'Random: Observation list' }).waitFor({ state: 'attached' })
    await saveSearch(page, 'Mine')
    assert.deepEqual(await menuLabels(page), ['Observation list', 'Mine'])
  })

  it('a pick from the search button does not freeze the menu either', async () => {
    const { page } = await session({ overviews: { [SEARCH_OVERVIEW]: [['notsolved', 'A']] }, holdOverview: neverAnswers })
    await visit(page, SEARCH)
    await page.click('#lm-list-tools-search')
    await saveSearch(page, 'Mine')
    assert.deepEqual(await menuLabels(page), ['Observation list', 'Mine'])
  })

  it('a dialog the browser closes itself is gone, and Manage opens again', async () => {
    const { page } = await session()
    await openManage(page)
    await page.$eval('#lm-list-tools-dialog', (d) => /** @type {HTMLDialogElement} */ (d).close())
    await page.locator('#lm-list-tools-dialog').waitFor({ state: 'detached' })
    await openManage(page)
    assert.equal(await page.locator('#lm-list-tools-dialog').count(), 1)
  })

  it('a refusal shown before Done is pressed does not hold the dialog: Done closes it', async () => {
    const { page } = await session()
    await openManage(page)
    await addByLink(page, 'Pasted', `https://${HOST}${SEARCH}`)
    await rows(page).nth(1).locator('input').fill('Observation list')
    await page.keyboard.press('Tab')
    assert.match(await page.textContent('#lm-list-tools-failure'), /\S/)
    await page.click('#lm-list-tools-done')
    assert.equal(await page.locator('#lm-list-tools-dialog').count(), 0)
  })

  it('the Manage dialog is a modal: Tab stays inside, a second open does not stack, and closing gives the focus back', async () => {
    const { page } = await session()
    await openManage(page)
    assert.equal(await page.$eval('#lm-list-tools-dialog', (d) => /** @type {HTMLDialogElement} */ (d).matches(':modal')), true)
    // Past its last control a native modal hands the Tab to the browser's own chrome, never to the page behind it.
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < TAB_PRESSES; i++) {
        await page.keyboard.press(key)
        assert.equal(await page.evaluate(inDialogOrBody), true, `${key} ${i + 1}`)
      }
    }
    await page.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('#lm-list-tools-menu .lm-list-tools-manage')).click())
    assert.equal(await page.locator('#lm-list-tools-dialog').count(), 1)
    await page.click('#lm-list-tools-done')
    assert.equal(await page.locator('#lm-list-tools-dialog').count(), 0)
    assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.id), 'lm-list-tools-menu-button')
  })

  for (const [how, close] of /** @type {[how: string, close: (page: import('playwright').Page) => unknown][]} */ ([
    ['Done', (page) => page.click('#lm-list-tools-done')],
    ['Escape', (page) => page.keyboard.press('Escape')]
  ])) {
    it(`a rename the site refuses keeps the Manage dialog open on its error at the first ${how}, and the next ${how} closes it`, async () => {
      const { page } = await session()
      await openManage(page)
      await addByLink(page, 'Pasted', `https://${HOST}${SEARCH}`)
      await rows(page).nth(1).locator('input').fill('Observation list')
      await close(page)
      assert.equal(await page.locator('#lm-list-tools-dialog').count(), 1)
      assert.match(await page.textContent('#lm-list-tools-failure'), /\S/)
      await close(page)
      assert.equal(await page.locator('#lm-list-tools-dialog').count(), 0)
    })
  }

  it('saved lists that cannot be read are reported and not written over', async () => {
    const { page } = await session()
    await page.evaluate(() => window.localStorage.setItem('lm-list-tools:randoms', '{not json'))
    await visit(page, SEARCH)
    await openMenu(page)
    await page.locator('#lm-list-tools-menu', { hasText: 'Saved lists unreadable:' }).waitFor()
    assert.deepEqual(await menuLabels(page), ['Observation list'])
    assert.equal(await addItem(page).locator('button').isDisabled(), true)
    assert.equal(await page.locator('#lm-list-tools-menu .lm-list-tools-manage').isDisabled(), true)
    assert.equal(await page.evaluate(() => window.localStorage.getItem('lm-list-tools:randoms')), '{not json')
  })

  it('a request that never answers ends as a failure on its button', async () => {
    const { page } = await session({ holdOverview: neverAnswers, requestTimeout: 300 })
    await main(page).click()
    await main(page).filter({ hasText: 'Random: Observation list: ' }).waitFor()
    assert.equal(await main(page).isEnabled(), true)
  })

  it('a list that cannot be saved says so and is not in the menu', async () => {
    const { page } = await session()
    await visit(page, SEARCH)
    await page.evaluate(() => { window.Storage.prototype.setItem = () => { throw new Error('storage full') } })
    await saveSearch(page, 'Played')
    assert.equal(await addItem(page).locator('.lm-lt-hint').textContent(), 'storage full')
    assert.deepEqual(await menuLabels(page), ['Observation list'])
  })

  it('a puzzle offered from one list is still offered from another', async () => {
    const links = [['notsolved', 'A'], ['notsolved', 'B']]
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: links, [SEARCH_OVERVIEW]: links }, random: 0 })
    await main(page).click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await visit(page, SEARCH)
    await page.click('#lm-list-tools-search')
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    assert.equal(currentId(page), 'A')
  })

  it('a text selection dragged out of the Manage dialog leaves it open', async () => {
    const { page } = await session()
    await openManage(page)
    await page.fill('#lm-list-tools-new-link', 'some text')
    const { x, y, height } = await page.locator('#lm-list-tools-new-link').boundingBox()
    await page.mouse.move(x + 40, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(5, 5)
    await page.mouse.up()
    assert.equal(await page.locator('#lm-list-tools-dialog').count(), 1)
  })

  it('the Random button follows a list renamed in another tab', async () => {
    const { page, context } = await session()
    const other = await context.newPage()
    await visit(other, PORTAL)
    await openManage(other)
    await rows(other).nth(0).locator('input').fill('Watched')
    await other.click('#lm-list-tools-done')
    await page.locator('#lm-list-tools-button', { hasText: 'Random: Watched' }).waitFor()
  })

  it('a menu opened again shows the lists as they are now', async () => {
    const { page } = await session()
    await openManage(page)
    await rows(page).nth(0).locator('input').fill('Watched')
    await page.click('#lm-list-tools-done')
    await openMenu(page)
    assert.deepEqual(await menuLabels(page), ['Watched'])
  })

  it('a menu closed and opened during a pick from it keeps the entry at work, so no second pick starts', async () => {
    const { page, hits } = await session({ holdOverview: neverAnswers })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.click('#lm-list-tools-menu-button')
    await openMenu(page)
    assert.equal(await entry(page, 'Observation list').isDisabled(), true)
    assert.equal(hits.overviews.length, 1)
  })

  it('opening the menu puts the list name back on a Random button that shows a status', async () => {
    const { page } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
    await main(page).click()
    await main(page).filter({ hasText: 'Nothing unsolved here' }).waitFor()
    await openMenu(page)
    assert.equal(await main(page).textContent(), 'Random: Observation list')
  })

  it('no request leaves logic-masters.de', async () => {
    const { page, hits } = await session({ overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=N1`)
    assert.deepEqual(hits.aborted, [])
  })
})
