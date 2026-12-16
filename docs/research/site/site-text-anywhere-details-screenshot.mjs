// Takes docs/research/site/site-text-anywhere-details.png (900 px wide):
// site/text-anywhere.html.
// Run from the repo root: node docs/research/site/site-text-anywhere-details-screenshot.mjs
import { chromium } from 'playwright'
const root = new URL('../../../', import.meta.url)
const browser = await chromium.launch()
for (const [width, file] of [[900, 'site-text-anywhere-details.png']]) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage()
  await page.goto(new URL('site/text-anywhere.html', root).href, { waitUntil: 'load' })
  await page.screenshot({ path: new URL('docs/research/site/' + file, root).pathname, fullPage: true })
  await page.close()
}
await browser.close()
