// Takes the site's pictures of UI Tweaks (#1516, #1952): its options dialog, with every option and the line under each, as it opens from
// SudokuPad's settings on the default settings. The whole dialog is too small to read at the size the page shows a picture (24rem tall), so
// it is cut into four, each shown at about its own size: ui-tweaks.png (Keys and buttons), ui-tweaks-board-text.png (Board text) and
// ui-tweaks-minimap.png (Minimap) and ui-tweaks-color-pages.png (Color pages). Shot at 3x and shrunk to the dialog's own pixels, so none is
// stretched. Mascot hidden. Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'
import { LEAD_SCALE, writePicture } from '../site/lead-picture.mjs'

// Each picture: its file, then its left, top, width and height in the dialog's own pixels (dialog 902 x 859 at 1200 x 1000).
const PICTURES = [
  ['ui-tweaks.png', 16, 72, 396, 420],
  ['ui-tweaks-board-text.png', 436, 72, 446, 408],
  ['ui-tweaks-minimap.png', 16, 494, 396, 244],
  ['ui-tweaks-color-pages.png', 436, 488, 446, 104]
]

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: { width: 1200, height: 1000 }, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
await p.addScriptTag({ content: readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8') })
await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
await p.mouse.move(0, 0)
const dialog = await p.locator(UI_TWEAKS_DIALOG).locator('xpath=ancestor-or-self::*[contains(concat(" ", @class, " "), " dialog ")][1]').screenshot()
for (const [file, left, top, width, height] of PICTURES) {
  const [l, t, w, h] = [left, top, width, height].map((n) => n * LEAD_SCALE)
  writePicture(dialog, new URL(`./${file}`, import.meta.url).pathname, [width, height], [l, t, l + w, t + h])
}
await browser.close()
