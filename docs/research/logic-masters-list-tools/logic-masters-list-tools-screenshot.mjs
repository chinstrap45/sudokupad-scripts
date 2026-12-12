// Takes docs/research/logic-masters-list-tools/logic-masters-list-tools.png, the homepage's picture of Logic Masters List Tools: the observation list's
// search with "Save as random button" beside the permanent link, the corner menu open and "Unobserve all solveds" beside the Random button. Every request is answered by this file's own routes or
// aborted, so nothing reaches logic-masters.de (AGENTS.md): the results, titles and authors are made up here. 760 x 421 px, the
// homepage's picture frame. Run from the repo root:
// node docs/research/logic-masters-list-tools/logic-masters-list-tools-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const SCRIPT = readFileSync(new URL('../../../logic-masters-list-tools.user.js', import.meta.url), 'utf8')
const HOST = 'logic-masters.de'
const SEARCH = `https://${HOST}/Raetselportal/Suche/erweitert.php?suchliste=beobachtung`
const out = new URL('./logic-masters-list-tools.png', import.meta.url).pathname

const RESULTS = [
  ['Thermo Garden', 'Example Setter', 'unsolved'],
  ['Arrow Sums', 'Puzzle Person', 'solved'],
  ['German Whispers', 'Sample Author', 'unsolved'],
  ['Renban Lines', 'Test Constructor', 'unsolved']
]

const searchHtml = () => `<!doctype html><meta charset="utf-8"><title>Search</title>
<body style="margin:0;padding:16px 24px;font:15px/1.4 Verdana,sans-serif;background:#fafafa">
<h3 style="margin:0 0 4px">Extended search</h3>
<p style="margin:0 0 12px;color:#444">89 entries have been found.</p>
<table style="border-collapse:collapse;width:100%;background:#fff">${RESULTS.map(([title, author, state]) => `
<tr style="border-bottom:1px solid #ddd"><td style="padding:8px"><a href="#">${title}</a><br><small style="color:#666">by ${author}</small></td><td style="padding:8px;color:#666">${state}</td></tr>`).join('')}
</table>
<div class="rp_navigation" style="margin-top:8px">Page 1 <a href="#">Page 2</a> <a href="#">Page 3</a> ...</div>
<p class="rp_permalink" style="margin-top:8px"><a href="${new URL(SEARCH).pathname + new URL(SEARCH).search}">permanent link to this search</a></p></body>`

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 760, height: 421 } })
await context.route('**/*', (route) => {
  const url = new URL(route.request().url())
  if (url.hostname !== HOST) return route.abort()
  if (url.pathname.endsWith('/erweitert.php')) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: searchHtml() })
  return route.fulfill({ status: 404, body: '' })
})
await context.addInitScript({ content: `document.addEventListener('DOMContentLoaded', () => { ${SCRIPT} })` })
const page = await context.newPage()
// A saved random, so the menu shows what a person's own look like.
await page.addInitScript(() => localStorage.setItem('lm-list-tools:randoms', JSON.stringify([{ name: 'Unrated, played often', url: '/Raetselportal/Suche/erweitert.php?suchbewvergl=leer&suchazvergl=gr&suchaz=12' }])))
await page.goto(SEARCH, { waitUntil: 'domcontentloaded' })
await page.click('#lm-list-tools-button')
await page.screenshot({ path: out })
await browser.close()
console.log(`wrote ${out}`)
