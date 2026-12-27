// Takes docs/research/large-puzzle-tools/large-puzzle-tools.png, the site's picture of Large Puzzle Tools: a made-up board of 45 by 45 cells (2,025), partly
// filled in and colored, zoomed in, with the minimap in its corner. Opens the page through the live harness (live/README.md § The picture options).
// Run from the repo root: node docs/research/large-puzzle-tools/large-puzzle-tools-screenshot.mjs
/* global Framework */
import { chromium } from 'playwright'
import { openWith } from '../../../live/session.mjs'
import { openPuzzleStarted, puzzleData } from '../../../live/puzzles.mjs'
import { pictureOf } from '../../../live/page.mjs'
import { readFileSync } from 'node:fs'

const folder = new URL('.', import.meta.url).pathname
const SIDE = 45
const TINTS = ['#ffb3ba', '#b5ead7', '#ffd6a5', '#a9c4ff', '#e2d5c0', '#d0b3f5', '#fff3a3', '#9fe0dc', '#ffc2e8']
// A valid sudoku in every 9 by 9 block, its rows, columns and digits out of counting order.
const ORDER = [4, 7, 1, 5, 2, 8, 0, 6, 3]
const DIGITS = [5, 9, 2, 7, 1, 6, 3, 8, 4]
const digitAt = (r, c) => DIGITS[(ORDER[r % 9] * 3 + Math.floor(ORDER[r % 9] / 3) + ORDER[c % 9]) % 9]
const mixed = (r, c) => (r * 73 + c * 151 + r * c * 31) % 100
const cells = Array.from({ length: SIDE * SIDE }, (_, i) => [Math.floor(i / SIDE), i % SIDE])
const blocks = Array.from({ length: 25 }, (_, i) => [Math.floor(i / 5), i % 5])
const PUZZLE = puzzleData({
  id: 'large-puzzle-tools-picture',
  rows: SIDE,
  cols: SIDE,
  metadata: { title: 'Patchwork' },
  givens: cells.filter(([r, c]) => mixed(r, c) < 26).map(([r, c]) => [r, c, digitAt(r, c)]),
  // Each 9 by 9 block has a tint of its own, as a board sewn from several puzzles has.
  underlays: blocks.map(([r, c]) => ({ center: [r * 9 + 4.5, c * 9 + 4.5], width: 9, height: 9, backgroundColor: TINTS[(r * 2 + c * 5) % 9] }))
})
// The cells entered so far: more to the top left, as a solve moves across the board.
const ENTERED = cells.filter(([r, c]) => mixed(r, c) >= 26 && mixed(r, c) < 85 - r - c / 2).map(([r, c]) => [r, c, String(digitAt(r, c))])

const browser = await chromium.launch()
try {
  const { p } = await openWith(browser, [])
  await openPuzzleStarted(p, PUZZLE)
  await p.evaluate(() => Framework.setData('LargePuzzleTools_minimapSize', 300))
  await p.addScriptTag({ content: readFileSync(new URL('../../../large-puzzle-tools.user.js', import.meta.url), 'utf8') })
  await p.evaluate(() => Framework.setSetting('largepuzzle', true))
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  await p.evaluate((entered) => {
    const a = Framework.app
    for (const digit of '123456789') {
      a.deselect()
      for (const [r, c, value] of entered) if (value === digit) a.select(a.grid.getCell(r, c))
      a.act({ type: 'value', arg: digit })
    }
    a.deselect()
  }, ENTERED)
  const box = await p.locator('#board').boundingBox()
  await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.45)
  for (let i = 0; i < 12; i++) await p.mouse.wheel(0, -100)
  await p.locator('#large-puzzle-tools-minimap canvas, [id*="minimap"] canvas').first().waitFor({ state: 'visible' })
  await p.waitForTimeout(2500)
  await pictureOf(p, { path: `${folder}large-puzzle-tools.png` })
} finally {
  await browser.close()
}
