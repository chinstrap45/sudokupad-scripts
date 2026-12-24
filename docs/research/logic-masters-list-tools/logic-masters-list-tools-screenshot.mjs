// Takes docs/research/logic-masters-list-tools/logic-masters-list-tools.png, the site's picture of Logic Masters List Tools: the observation list's
// search with "Random from this search" beside the permanent link, the menu open and "Unobserve all solveds" beside the split button. Also three
// slides of its page, beside it: the corner closed, a search being added from the menu and the Manage lists dialog. Every request is answered by
// this file's own routes or aborted, so nothing reaches logic-masters.de (AGENTS.md): the results, titles and authors are made up here.
// A 760 x 475 px window at 2x, tall enough that the menu and the corner buttons stay clear of the results. Run from the repo root:
// node docs/research/logic-masters-list-tools/logic-masters-list-tools-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const SCRIPT = readFileSync(new URL('../../../logic-masters-list-tools.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const SEARCH = `https://${HOST}/Raetselportal/Suche/erweitert.php?suchliste=beobachtung`
const OTHER_SEARCH = `https://${HOST}/Raetselportal/Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12`
const out = (name) => new URL(`./${name}.png`, import.meta.url).pathname

const RESULTS = [
  ['Thermo Garden', 'Example Setter', 'unsolved'],
  ['Arrow Sums', 'Puzzle Person', 'solved'],
  ['German Whispers', 'Sample Author', 'unsolved'],
  ['Renban Lines', 'Test Constructor', 'unsolved']
]

const searchHtml = ({ pathname, search }) => `<!doctype html><meta charset="utf-8"><title>Search</title>
<body style="margin:0;padding:16px 24px;font:15px/1.4 Verdana,sans-serif;background:#fafafa">
<h3 style="margin:0 0 4px">Extended search</h3>
<p style="margin:0 0 12px;color:#444">89 entries have been found.</p>
<table style="border-collapse:collapse;width:100%;background:#fff">${RESULTS.map(([title, author, state]) => `
<tr style="border-bottom:1px solid #ddd"><td style="padding:8px;width:42%"><a href="#">${title}</a><br><small style="color:#666">by ${author}</small></td><td style="padding:8px;color:#666">${state}</td></tr>`).join('')}
</table>
<div class="rp_navigation" style="margin-top:8px">Page 1 <a href="#">Page 2</a> <a href="#">Page 3</a> ...</div>
<p class="rp_permalink" style="margin-top:8px"><a href="${pathname + search}">permanent link to this search</a></p></body>`

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 760, height: 475 }, deviceScaleFactor: 2 })
await context.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.hostname !== HOST) return route.abort()
  if (url.pathname.endsWith('/erweitert.php')) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: searchHtml(url) })
  return route.fulfill({ status: 404, body: '' })
})
await context.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { ${SCRIPT} })` })
const page = await context.newPage()
// Saved lists, so the menu shows what a person's own look like.
await page.addInitScript(() => localStorage.setItem('lm-list-tools:randoms', JSON.stringify([
  { name: 'Observation list', url: '/Raetselportal/Suche/erweitert.php?suchliste=beobachtung' },
  { name: 'Easy classics', url: '/Raetselportal/Suche/erweitert.php?sort=leicht' }
])))
const shot = async (name) => {
  await page.screenshot({ path: out(name) })
  console.log(`wrote ${out(name)}`)
}
await page.goto(SEARCH, { waitUntil: 'domcontentloaded' })
await shot('corner-closed')
await page.click('#lm-list-tools-menu-button')
await shot('logic-masters-list-tools')
await page.goto(OTHER_SEARCH, { waitUntil: 'domcontentloaded' })
await page.click('#lm-list-tools-menu-button')
await page.getByRole('button', { name: '+ Add this search' }).click()
await page.locator('#lm-list-tools-menu input').fill('Unrated, played often')
await shot('inline-add')
await page.locator('#lm-list-tools-menu input').press('Enter')
await page.click('#lm-list-tools-menu .lm-list-tools-manage')
await shot('manage-lists')
await browser.close()
