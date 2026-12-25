// Takes docs/research/large-puzzle-tools/large-puzzle-tools.png, the site's picture of Large Puzzle Tools: its dialog, over the recorded puzzle, saying that
// SudokuPad's Test Large Puzzle UI is off (turned off after the script's first run, which turned it on), above the Speed fixes switch, the minimap's switch, corner and size. Opens the page through the live harness
// (live/README.md § The picture options). Run from the repo root:
// node docs/research/large-puzzle-tools/large-puzzle-tools-screenshot.mjs
import { chromium } from 'playwright'
import { openWith } from '../../../live/session.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { pictureOf } from '../../../live/page.mjs'

const folder = new URL('.', import.meta.url).pathname
const browser = await chromium.launch()
try {
  const { p } = await openWith(browser, ['large-puzzle-tools.user.js'])
  await p.evaluate(() => Framework.setSetting('largepuzzle', false))
  await openScriptDialog(p, /^\s*Large Puzzle Tools\s*$/, '#large-puzzle-tools-dialog')
  await pictureOf(p, { path: `${folder}large-puzzle-tools.png`, keepDialog: true })
} finally {
  await browser.close()
}
