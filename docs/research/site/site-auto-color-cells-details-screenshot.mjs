// Takes docs/research/site/site-auto-color-cells-details.png (900 px wide):
// site/auto-color-cells.html.
// Run from the repo root: node docs/research/site/site-auto-color-cells-details-screenshot.mjs
import { chromium } from 'playwright'
const root = new URL('../../../', import.meta.url)
const browser = await chromium.launch()
for (const [width, file] of [[900, 'site-auto-color-cells-details.png']]) {
  const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage()
  await page.goto(new URL('site/auto-color-cells.html', root).href, { waitUntil: 'load' })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (overflow > 0) throw new Error(`the page overflows by ${overflow}px at ${width}px`)
  await page.screenshot({ path: new URL('docs/research/site/' + file, root).pathname, fullPage: true })
  await page.close()
}
await browser.close()
