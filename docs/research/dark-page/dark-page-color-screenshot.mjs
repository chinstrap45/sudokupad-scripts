// Takes docs/research/dark-page/dark-page-color.png: Dark Page's dialog with its six swatches and Custom…, Plum picked, over the page
// in that color (the only preview), and dark-page-color-dialog.png, the dialog alone. Opens the page through the live harness
// (live/README.md § The picture options). Run from the repo root:
// node docs/research/dark-page/dark-page-color-screenshot.mjs
import { chromium } from 'playwright'
import { openWith } from '../../../live/session.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { pictureOf } from '../../../live/page.mjs'

const folder = new URL('.', import.meta.url).pathname
const browser = await chromium.launch()
try {
  const { p } = await openWith(browser, ['dark-page.user.js'])
  await openScriptDialog(p, /^\s*Dark Page\s*$/, '.dark-page-custom')
  await p.locator('.dark-page-swatch[aria-label=Plum]').click()
  await pictureOf(p, { path: `${folder}dark-page-color.png`, keepDialog: true })
  await pictureOf(p, { path: `${folder}dark-page-color-dialog.png`, selector: '.dialog', keepDialog: true })
} finally {
  await browser.close()
}
