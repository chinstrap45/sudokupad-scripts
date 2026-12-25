// Takes the site's pictures of UI Tweaks (#1516, #1952): its options dialog, cut into four. The whole dialog is too small to read at the size
// the page shows a picture (24rem tall), so each piece is shown at about its own pixels. Mascot hidden.
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'
import { LEAD_SCALE, writePicture } from '../site/lead-picture.mjs'

// Each picture: its file, then its left, top, width and height in the dialog's own pixels (DIALOG_SIZE below).
const PICTURES = [
  ['ui-tweaks.png', 16, 72, 396, 420],
  ['ui-tweaks-board-text.png', 436, 72, 446, 480],
  ['ui-tweaks-minimap.png', 16, 494, 396, 244],
  ['ui-tweaks-color-pages.png', 436, 562, 446, 124]
]

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: { width: 1200, height: 1000 }, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
await p.addScriptTag({ content: readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8') })
await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
await p.mouse.move(0, 0)
const DIALOG_SIZE = [902, 860]
const dialog = await p.locator(UI_TWEAKS_DIALOG).locator('xpath=ancestor-or-self::*[contains(concat(" ", @class, " "), " dialog ")][1]').screenshot()
// The crops above are measured on this size: a dialog of another size would be cut in the wrong places.
const [shotWidth, shotHeight] = [dialog.readUInt32BE(16), dialog.readUInt32BE(20)]
if (shotWidth !== DIALOG_SIZE[0] * LEAD_SCALE || shotHeight !== DIALOG_SIZE[1] * LEAD_SCALE) throw new Error(`the dialog is ${shotWidth / LEAD_SCALE} x ${shotHeight / LEAD_SCALE}, the crops were measured on ${DIALOG_SIZE.join(' x ')}`)
for (const [file, left, top, width, height] of PICTURES) {
  const [l, t, w, h] = [left, top, width, height].map((n) => n * LEAD_SCALE)
  writePicture(dialog, new URL(`./${file}`, import.meta.url).pathname, [width, height], [l, t, l + w, t + h])
}
await browser.close()
