// Every request the browser makes is answered by this file's own routes, or aborted: nothing reaches logic-masters.de, whose pages are
// other authors' work. The pages are synthetic, in the shapes docs/research/logic-masters-observation-list/observation-list-page.md records.
import { after, afterEach, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launchPersistent } from '../session.mjs'

const SOURCE = readFileSync(new URL('../../logic-masters-list-tools.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const PORTAL = '/Raetselportal/'
const GAP_LINE = 'const UNOBSERVE_GAP_MS = 2000'
const TEST_GAP_MS = 60 // stands in for the script's 2 s, so a run takes a second; the script's own value is asserted below
const SEARCH = `${PORTAL}Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
const OBSERVATION_OVERVIEW = `${PORTAL}Statistik/uebersicht.php?suchliste=beobachtung`
const SCRIPT = SOURCE.replace(GAP_LINE, `const UNOBSERVE_GAP_MS = ${TEST_GAP_MS}`)
assert.ok(SOURCE.includes(GAP_LINE), `${GAP_LINE} is not in the script, so it is not shortened`)

const link = (kind, id) => `<a class="rp_uebersicht_${kind}" href="${PORTAL}Raetsel/zeigen.php?id=${id}" title="Puzzle ${id}">${id}</a>`
// `links` is [[kind, id], ...]
const overviewHtml = (links) => `<!doctype html><meta charset="utf-8"><body>${links.map(([kind, id]) => link(kind, id)).join(' ')}</body>`
const searchHtml = () => `<!doctype html><meta charset="utf-8"><body><div class="rp_navigation">Page 1</div><p class="rp_permalink"><a href="${SEARCH}">permanent link to this search</a></p></body>`
const puzzleHtml = (id) => `<!doctype html><meta charset="utf-8"><body><h1>Puzzle ${id}</h1></body>`
const plainHtml = '<!doctype html><meta charset="utf-8"><body>portal</body>'

const open = []

// One browser session. `overviews` maps an overview's path and query to its links; `answers` maps a listen.php request's query to its status.
// `random` is what Math.random returns, so a pick is not left to chance.
async function session (profile, { overviews = {}, answers = {}, random = null } = {}) {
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
      const links = overviews[url.pathname + url.search]
      return links ? html(overviewHtml(links)) : route.fulfill({ status: 404, body: '' })
    }
    if (url.pathname === `${PORTAL}Einstellungen/listen.php`) {
      hits.actions.push(url.search)
      hits.times.push(Date.now())
      return route.fulfill({ status: answers[url.search] || 200, contentType: 'text/html; charset=utf-8', body: 'ok' })
    }
    if (url.pathname === `${PORTAL}Raetsel/zeigen.php`) return html(puzzleHtml(url.searchParams.get('id')))
    if (url.pathname === PORTAL) return html(plainHtml)
    return route.fulfill({ status: 404, body: '' })
  })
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
const currentId = (page) => new URL(page.url()).searchParams.get('id')

describe('Logic Masters List Tools', { timeout: 120000 }, () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'lm-list-tools-')) })
  afterEach(async () => { await Promise.all(open.splice(0).map((context) => context.close())) })
  after(() => { rmSync(dir, { recursive: true, force: true }) })

  it('the script names a 2 s gap between its "Stop observing" requests', () => {
    assert.ok(SOURCE.includes(GAP_LINE), `${GAP_LINE} is not in the script`)
  })

  it('a corner button on a portal page opens a menu with the observation list from the start', async () => {
    const { page, errors } = await session(join(dir, 'menu'))
    await openMenu(page)
    assert.deepEqual(await page.$$eval('#lm-list-tools-menu button', (buttons) => buttons.map((b) => b.textContent)), ['Observation list', 'Unobserve all solveds'])
    assert.deepEqual(errors, [])
  })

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
    assert.equal(await page.locator('#lm-list-tools-menu button').count(), 2)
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

  it('a puzzle the script did not open has no Next and no Ignore', async () => {
    const { page } = await session(join(dir, 'foreign'))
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
    await openMenu(page)
    await entry(page, 'Unobserve all solveds').click()
    await entry(page, 'Removed 3 solved puzzles').waitFor()
    assert.equal(asked, 'Remove 3 solved puzzles from your observation list?')
    assert.deepEqual(hits.actions, ['S1', 'U1', 'S2'].map((id) => `?list=beobachtung&id=${id}&aktion=delete`))
    for (let i = 1; i < hits.times.length; i++) assert.ok(hits.times[i] - hits.times[i - 1] >= TEST_GAP_MS - 10, `request ${i} came ${hits.times[i] - hits.times[i - 1]} ms after the one before`)
  })

  it('Unobserve all solveds that is declined requests nothing', async () => {
    const { page, hits } = await session(join(dir, 'decline'), { overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1']] } })
    const asked = new Promise((resolve) => page.once('dialog', (dialog) => { dialog.dismiss(); resolve(dialog.message()) }))
    await openMenu(page)
    await entry(page, 'Unobserve all solveds').click()
    assert.equal(await asked, 'Remove 1 solved puzzle from your observation list?')
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0))) // the script has finished with the dismissed dialog; a request would be in hits by now
    assert.deepEqual(hits.actions, [])
    assert.equal(await entry(page, 'Unobserve all solveds').isEnabled(), true)
  })

  it('Unobserve all solveds stops at the first answer that is not OK and says how many it removed', async () => {
    const { page, hits } = await session(join(dir, 'stop'), {
      overviews: { [OBSERVATION_OVERVIEW]: [['solved', 'S1'], ['solved', 'S2'], ['solved', 'S3'], ['solved', 'S4']] },
      answers: { '?list=beobachtung&id=S3&aktion=delete': 503 }
    })
    page.once('dialog', (dialog) => dialog.accept())
    await openMenu(page)
    await entry(page, 'Unobserve all solveds').click()
    await entry(page, 'Removed 2 of 4, then stopped: HTTP 503').waitFor()
    assert.equal(hits.actions.length, 3)
  })

  it('with no solved puzzle on the list it asks nothing and removes nothing', async () => {
    const { page, hits } = await session(join(dir, 'no-solved'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await openMenu(page)
    await entry(page, 'Unobserve all solveds').click()
    await entry(page, 'No solved puzzles to remove').waitFor()
    assert.deepEqual(hits.actions, [])
  })

  it('a search the site cannot answer shows the failure on the entry', async () => {
    const { page } = await session(join(dir, 'down'))
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await entry(page, 'Observation list: HTTP 404').waitFor()
  })

  it('no request leaves logic-masters.de', async () => {
    const { page, hits } = await session(join(dir, 'host'), { overviews: { [OBSERVATION_OVERVIEW]: [['notsolved', 'N1']] } })
    await openMenu(page)
    await entry(page, 'Observation list').click()
    await page.waitForURL(`**${PORTAL}Raetsel/zeigen.php?id=N1`)
    assert.deepEqual(hits.aborted, [])
  })
})
