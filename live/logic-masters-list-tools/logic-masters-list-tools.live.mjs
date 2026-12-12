// Every request the browser makes is answered by this file's own routes, or aborted: nothing reaches logic-masters.de, whose pages are
// other authors' work. The pages are synthetic, in the shapes docs/research/logic-masters-observation-list/observation-list-page.md records
// (the search page's permanent link and the overview's links).
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { launchPersistent } from '../session.mjs'

const SOURCE = readFileSync(new URL('../../logic-masters-list-tools.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const PORTAL = '/Raetselportal/'
const GAP_LINE = 'const UNOBSERVE_GAP_MS = 2000'
const TEST_GAP_MS = 60 // stands in for the script's 2 s, so a run takes a second; the script's own value is asserted below
const SEARCH = `${PORTAL}Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
const OBSERVATION_OVERVIEW = `${PORTAL}Statistik/uebersicht.php?suchliste=beobachtung`
const OBSERVATION_SEARCH = `${PORTAL}Suche/erweitert.php?suchliste=beobachtung`
const SCRIPT = SOURCE.replace(GAP_LINE, `const UNOBSERVE_GAP_MS = ${TEST_GAP_MS}`)
assert.ok(SOURCE.includes(GAP_LINE), `${GAP_LINE} is not in the script, so it is not shortened`)

const link = (kind, id) => `<a class="rp_uebersicht_${kind}" href="${PORTAL}Raetsel/zeigen.php?id=${id}" title="Puzzle ${id}">${id}</a>`
const overviewHtml = (links) => `<!doctype html><meta charset="utf-8"><body>${links.map(([kind, id]) => link(kind, id)).join(' ')}</body>`
const searchHtml = () => `<!doctype html><meta charset="utf-8"><body><div class="rp_navigation">Page 1</div><p class="rp_permalink"><a href="${SEARCH}">permanent link to this search</a></p></body>`
const puzzleHtml = (id) => `<!doctype html><meta charset="utf-8"><body><h1>Puzzle ${id}</h1></body>`
const plainHtml = '<!doctype html><meta charset="utf-8"><body>portal</body>'

const open = []

// One browser session. `overviews` maps an overview's path and query to its links as [[kind, id], ...], to a function of the request's index that
// returns them or null for a 404, or to LOGIN for an answer that comes from the login page; `answers` maps a listen.php request's query to its status;
// `actionDelay` holds each listen.php answer that long; `random` is what Math.random returns, so a pick is not left to chance.
const LOGIN = 'login'
async function session (profile, { overviews = {}, answers = {}, random = null, actionDelay = 0 } = {}) {
  const context = await launchPersistent(profile, { headless: true })
  open.push(context)
  const hits = { overviews: [], actions: [], aborted: [], times: [] }
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname !== HOST) { hits.aborted.push(url.href); return route.abort() }
    const html = (body) => route.fulfill({ contentType: 'text/html; charset=utf-8', body })
    if (url.pathname === `${PORTAL}Suche/erweitert.php`) return html(searchHtml())
    if (url.pathname === `${PORTAL}Statistik/uebersicht.php`) {
      hits.overviews.push(url.pathname + url.search)
      const entry = overviews[url.pathname + url.search]
      if (entry === LOGIN) return html(plainHtml)
      const links = typeof entry === 'function' ? entry(hits.overviews.length - 1) : entry
      return links ? html(overviewHtml(links)) : route.fulfill({ status: 404, body: '' })
    }
    if (url.pathname === `${PORTAL}Einstellungen/listen.php`) {
      if (!url.searchParams.has('aktion')) return html(plainHtml) // the list page itself, which changes nothing
      hits.actions.push(url.search)
      hits.times.push(Date.now())
      if (actionDelay) await sleep(actionDelay)
      return route.fulfill({ status: answers[url.search] || 200, contentType: 'text/html; charset=utf-8', body: 'ok' })
    }
    if (url.pathname === `${PORTAL}Raetsel/zeigen.php`) return html(puzzleHtml(url.searchParams.get('id')))
    if (url.pathname === PORTAL || url.pathname === `${PORTAL}Anmelden/login.php`) return html(plainHtml)
    return route.fulfill({ status: 404, body: '' })
  })
  // Playwright does not follow a redirect it fulfilled for a fetch, so the page's fetch of an overview reports the login page's address instead, as a followed redirect would.
  if (Object.values(overviews).includes(LOGIN)) {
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
  await context.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { ${SCRIPT} })` })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`https://${HOST}${PORTAL}`, { waitUntil: 'domcontentloaded' })
  return { context, page, hits, errors }
}

const openMenu = async (page) => { await page.click('#lm-list-tools-button'); await page.waitForSelector('#lm-list-tools-menu button') }
const entry = (page, text) => page.locator('#lm-list-tools-menu button', { hasText: text })
const visit = (page, path) => page.goto(`https://${HOST}${path}`, { waitUntil: 'domcontentloaded' })
const unobserveButton = (page) => page.locator('#lm-list-tools .lm-list-tools-unobserve')
const menuLabels = (page) => page.$$eval('#lm-list-tools-menu button', (buttons) => buttons.map((b) => b.textContent))
// The page's own handler, which keeps the event from any listener further up.
const stopAtBody = (page, type) => page.evaluate((type) => document.body.addEventListener(type, (event) => event.stopPropagation()), type)
const currentId = (page) => new URL(page.url()).searchParams.get('id')

describe('Logic Masters List Tools', { timeout: 120000 }, () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'lm-list-tools-')) })
  afterEach(async () => { await Promise.all(open.splice(0).map((context) => context.close())) })
  after(() => { rmSync(dir, { recursive: true, force: true }) })

  it('a corner button on a portal page opens a menu with the observation list from the start', async () => {
    const { page, errors } = await session(join(dir, 'menu'))
    await openMenu(page)
    assert.deepEqual(await menuLabels(page), ['Observation list'])
    assert.equal(await unobserveButton(page).count(), 0)
    assert.deepEqual(errors, [])
  })

  for (const path of [
    OBSERVATION_SEARCH,
    `${PORTAL}Suche/erweitert.php?sort=zufall&suchliste=beobachtung&suchverhalt=geloest`,
    OBSERVATION_OVERVIEW,
    `${PORTAL}Einstellungen/listen.php?list=beobachtung`,
    `${PORTAL}Einstellungen/listen.php?start=20&list=beobachtung`
  ]) {
    it(`Unobserve all solveds is its own button beside Random, outside the menu, on ${path}`, async () => {
      const { page, errors } = await session(join(dir, `observe-${path.replace(/\W/g, '-')}`), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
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
      const { page } = await session(join(dir, `absent-${path.replace(/\W/g, '-')}`), { overviews: { [`${PORTAL}Statistik/uebersicht.php?suchliste=ignore`]: [] } })
      await visit(page, path)
      await openMenu(page)
      assert.equal(await unobserveButton(page).count(), 0)
      assert.equal(await entry(page, 'Unobserve all solveds').count(), 0)
    })
  }

  for (const [how, close] of /** @type {[how: string, close: (page: import('playwright').Page) => unknown][]} */ ([
    ['a second click', (page) => page.click('#lm-list-tools-button')],
    ['Escape', (page) => page.keyboard.press('Escape')],
    ['a click elsewhere', (page) => page.click('body', { position: { x: 5, y: 5 } })],
    ['a click on the empty strip beside the button', async (page) => {
      const { x, y, height } = await page.locator('#lm-list-tools-button').boundingBox()
      await page.mouse.click(x - 10, y + height / 2)
    }],
    ['Escape, on a page that stops the key,', async (page) => { await stopAtBody(page, 'keydown'); await page.keyboard.press('Escape') }],
    ['a click elsewhere, on a page that stops the click,', async (page) => { await stopAtBody(page, 'click'); await page.click('body', { position: { x: 5, y: 5 } }) }]
  ])) {
    it(`${how} closes the menu`, async () => {
      const { page } = await session(join(dir, `close-${how}`))
      await openMenu(page)
      await close(page)
      assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
    })
  }

  // Whichever end of the page's links the random number points at, the pick is the one unsolved link: none of the others is in the pool.
  for (const [random, links] of [
    [0, [['bewmiss', 'U1'], ['solved', 'S1'], ['notsolved', 'N1'], ['mine', 'M1']]],
    [0.999, [['notsolved', 'N1'], ['mine', 'M1'], ['solved', 'S1'], ['bewmiss', 'U1']]]
  ]) {
    it(`a random opens the unsolved puzzle of the search, and never a solved, unrated or own one (random ${random})`, async () => {
      const { page, hits } = await session(join(dir, `pick-${random}`), { overviews: { [OBSERVATION_OVERVIEW]: links }, random })
      await openMenu(page)
      await entry(page, 'Observation list').click()
      await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=N1`)
      assert.deepEqual(hits.overviews, [OBSERVATION_OVERVIEW])
    })
  }

  it('with nothing unsolved the entry says so and the page stays', async () => {
    const { page } = await session(join(dir, 'none'), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['mine', 'M1']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await entry(page, 'Nothing unsolved here').waitFor()
    assert.equal(new URL(page.url()).pathname, PORTAL)
  })

  it('a search page offers "Save as random button" beside the permanent link, and the saved random is in the menu and picks from that search', async () => {
    const overview = `${PORTAL}Statistik/uebersicht.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
    const { page, hits } = await session(join(dir, 'save'), { overviews: { [overview]: [['solved', 'S1'], ['notsolved', 'Q7']] } })
    await page.goto(`https://${HOST}${SEARCH}`, { waitUntil: 'domcontentloaded' })
    assert.equal(await page.locator('.rp_permalink #lm-list-tools-save').count(), 1)
    page.once('dialog', (dialog) => dialog.accept('Unrated and played'))
    await page.click('#lm-list-tools-save')
    await page.goto(`https://${HOST}${PORTAL}`, { waitUntil: 'domcontentloaded' })
    await openMenu(page)
    await entry(page, 'Unrated and played').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=Q7`)
    assert.deepEqual(hits.overviews, [overview])
  })

  it('a name left empty or a cancelled prompt saves nothing', async () => {
    const { page } = await session(join(dir, 'cancel'))
    await page.goto(`https://${HOST}${SEARCH}`, { waitUntil: 'domcontentloaded' })
    page.once('dialog', (dialog) => dialog.dismiss())
    await page.click('#lm-list-tools-save')
    page.once('dialog', (dialog) => dialog.accept('   '))
    await page.click('#lm-list-tools-save')
    await page.goto(`https://${HOST}${PORTAL}`, { waitUntil: 'domcontentloaded' })
    await openMenu(page)
    assert.equal(await page.locator('#lm-list-tools-menu button').count(), 1)
  })

  it('Next on a puzzle the script opened passes over what this tab was offered, until every one has been offered', async () => {
    const { page } = await session(join(dir, 'next'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A'], ['notsolved', 'B'], ['notsolved', 'C']] } })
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

  it('a puzzle the script did not open has no Next and no Ignore, even when it opened another one in this tab', async () => {
    const { page } = await session(join(dir, 'foreign'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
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
    const { page, hits } = await session(join(dir, 'ignore'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A'], ['notsolved', 'B']] } })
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
    const { page } = await session(join(dir, 'ignore-last'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'A']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=A`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Nothing unsolved here' }).waitFor()
    assert.equal(currentId(page), 'A')
  })

  it('a failed Ignore stays on the puzzle and says why', async () => {
    const { page } = await session(join(dir, 'ignore-fails'), {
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
    const { page, hits } = await session(join(dir, 'unobserve'), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['notsolved', 'N1'], ['bewmiss', 'U1'], ['mine', 'M1'], ['solved', 'S2']] } })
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
    const { page, hits } = await session(join(dir, 'decline'), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
    const asked = new Promise((resolve) => page.once('dialog', (dialog) => { dialog.dismiss(); resolve(dialog.message()) }))
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    assert.equal(await asked, 'Remove 1 solved puzzle from your observation list?')
    await page.waitForFunction(() => !(/** @type {HTMLButtonElement} */ (document.querySelector('.lm-list-tools-unobserve'))).disabled) // the run is over, and a request would have been answered before it
    assert.deepEqual(hits.actions, [])
  })

  it('Unobserve all solveds stops at the first answer that is not OK and says how many it removed', async () => {
    const { page, hits } = await session(join(dir, 'stop'), {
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
    const { page, hits } = await session(join(dir, 'no-solved'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'No solved puzzles to remove' }).waitFor()
    assert.deepEqual(hits.actions, [])
  })

  it('a search the site cannot answer shows the failure on the entry', async () => {
    const { page } = await session(join(dir, 'down'))
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await entry(page, 'Observation list: HTTP 404').waitFor()
  })

  it('an overview the site redirects to its login page is a failure, not an empty search', async () => {
    const { page } = await session(join(dir, 'login'), { overviews: { [OBSERVATION_OVERVIEW]: LOGIN } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.locator('#lm-list-tools-menu button', { hasText: 'logged in?' }).first().waitFor()
    assert.equal(await entry(page, 'Nothing unsolved here').count(), 0)
    assert.equal(new URL(page.url()).pathname, PORTAL)
  })

  it('an Ignore that worked, followed by an overview that fails, says the pick failed and not the Ignore', async () => {
    const { page } = await session(join(dir, 'ignore-then-fail'), { overviews: { [OBSERVATION_OVERVIEW]: (call) => (call === 0 ? [['notsolved', 'A'], ['notsolved', 'B']] : null) } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=*`)
    await page.click('#lm-list-tools-ignore')
    await page.locator('#lm-list-tools-ignore', { hasText: 'Ignored, but the next pick failed: HTTP 404' }).waitFor()
  })

  it('a menu opened during Unobserve all solveds has its entries, and the run keeps its status and starts no second one', async () => {
    const { page, hits } = await session(join(dir, 'reopen'), {
      overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2'], ['solved', 'S3']] },
      actionDelay: 300
    })
    page.once('dialog', (dialog) => dialog.accept())
    await visit(page, OBSERVATION_SEARCH)
    await unobserveButton(page).click()
    await openMenu(page) // the first opening, with the run already going
    assert.equal(await entry(page, 'Observation list').count(), 1)
    assert.equal(await unobserveButton(page).isDisabled(), true, 'the run cannot be started again')
    await unobserveButton(page).filter({ hasText: 'Removed 3 solved puzzles' }).waitFor()
    assert.equal(hits.actions.length, 3)
  })

  it('a click on Unobserve all solveds closes the open menu', async () => {
    const { page } = await session(join(dir, 'close-on-unobserve'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await visit(page, OBSERVATION_SEARCH)
    await openMenu(page)
    await unobserveButton(page).click()
    assert.equal(await page.isVisible('#lm-list-tools-menu'), false)
  })

  it('a random saved during Unobserve all solveds is in the menu at its next opening', async () => {
    const { page } = await session(join(dir, 'save-during-run'), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2']] }, actionDelay: 1500 })
    await visit(page, OBSERVATION_SEARCH)
    await openMenu(page)
    await page.click('#lm-list-tools-button')
    page.once('dialog', (dialog) => dialog.accept())
    await unobserveButton(page).click()
    await unobserveButton(page).filter({ hasText: 'Removing' }).waitFor()
    page.once('dialog', (dialog) => dialog.accept('Saved mid-run'))
    await page.click('#lm-list-tools-save')
    await openMenu(page)
    assert.deepEqual(await menuLabels(page), ['Observation list', 'Saved mid-run'])
    assert.equal(await unobserveButton(page).isDisabled(), true, 'the run is still going')
  })

  it('a Save link that cannot read the saved randoms says so', async () => {
    const { page } = await session(join(dir, 'save-unreadable'))
    await page.goto(`https://${HOST}${SEARCH}`, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => window.localStorage.setItem('lm-list-tools:randoms', '{not json'))
    page.once('dialog', (dialog) => dialog.accept('Name'))
    await page.click('#lm-list-tools-save')
    await page.locator('#lm-list-tools-save', { hasText: 'Not saved:' }).waitFor()
  })

  it('no request leaves logic-masters.de', async () => {
    const { page, hits } = await session(join(dir, 'host'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=N1`)
    assert.deepEqual(hits.aborted, [])
  })
})
