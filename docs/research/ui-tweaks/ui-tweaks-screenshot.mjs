// Takes docs/research/ui-tweaks/ui-tweaks.png, the homepage's picture of UI Tweaks (#1516): its options dialog, with every option
// and the line under each, as it opens from SudokuPad's settings on the default settings (Chris, 2026-12-11; before that, the
// controls side by side with and without the script). The dialog is centered on white in a frame of LEAD's shape. Mascot hidden.
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const out = new URL('./ui-tweaks.png', import.meta.url).pathname
// Room round the dialog in the frame, in frame pixels.
const PAD = 16

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: { width: 1200, height: 1000 }, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
await p.addScriptTag({ content: readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8') })
await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
await p.mouse.move(0, 0)
const dialog = await p.locator(UI_TWEAKS_DIALOG).locator('xpath=ancestor-or-self::*[contains(concat(" ", @class, " "), " dialog ")][1]').screenshot()

const compose = await (await browser.newContext({ viewport: { width: LEAD[0], height: LEAD[1] }, deviceScaleFactor: LEAD_SCALE })).newPage()
await compose.setContent(`<body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;height:${LEAD[1]}px">` +
  `<img src="data:image/png;base64,${dialog.toString('base64')}" style="max-width:${LEAD[0] - 2 * PAD}px;max-height:${LEAD[1] - 2 * PAD}px"></body>`)
writeLead(await compose.screenshot(), out)
await browser.close()
