// Takes docs/research/site/site-homepage-desktop.png and checks site/index.html at desktop width (1280): no horizontal scroll and every
// image loaded. Run from the repo root: node docs/research/site/site-homepage-screenshot.mjs
import { chromium } from 'playwright'
const root = new URL('../../../', import.meta.url)
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
await page.goto(new URL('site/index.html', root).href, { waitUntil: 'load' })
const m = await page.evaluate(() => ({
  scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  broken: [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).length
}))
if (m.scroll > 0 || m.broken > 0) throw new Error(JSON.stringify(m))
await page.screenshot({ path: new URL('./site-homepage-desktop.png', import.meta.url).pathname, fullPage: true })
await browser.close()
