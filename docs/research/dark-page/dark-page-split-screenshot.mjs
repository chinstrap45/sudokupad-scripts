// Takes dark-page-split.png, the homepage's picture of Dark Page (#1516): the recorded puzzle's page under SudokuPad's top bar,
// with the script on, the whole board and the buttons on the dark page. One frame, no before half: the split down the board
// (Chris, 2026-12-06) read as a broken picture, since the board is white either way (Chris, 2026-12-11). The file keeps its name,
// which test/site.test.js pins. Python's Pillow centers the frame (python3 with Pillow).
// Run from the repo root: node docs/research/dark-page/dark-page-split-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const script = readFileSync(new URL('../../../dark-page.user.js', import.meta.url), 'utf8')
const out = new URL('./dark-page-split.png', import.meta.url).pathname
// The window leaves empty page right of the buttons, some of which the centering moves left of the board.
const VIEWPORT = { width: 1440, height: 900 }
const CENTER = `
import sys
from PIL import Image
after = Image.open(sys.argv[1]).convert('RGB')
shift = int(sys.argv[2])
# SudokuPad lays the board against the window's left edge: shift right, over more of the same blank page, to center it.
centered = Image.new('RGB', after.size, after.getpixel((0, 0)))
centered.paste(after, (shift, 0))
centered.save(sys.stdout.buffer, 'PNG')
`

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: VIEWPORT, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
const extent = await p.evaluate(() => {
  const [game, grid, buttons] = ['.game', '.cells', '.controls-buttons'].map((selector) => document.querySelector(selector).getBoundingClientRect())
  return { top: game.top, left: grid.x, right: Math.max(grid.right, buttons.right), bottom: Math.max(grid.bottom, buttons.bottom) }
})
const height = VIEWPORT.height - extent.top
const clip = { x: 0, y: extent.top, width: height * LEAD[0] / LEAD[1], height }
const shift = (clip.width - extent.left - extent.right) / 2
if (clip.width > VIEWPORT.width || shift < 0 || extent.bottom > VIEWPORT.height) throw new Error(`the crop loses the board or the buttons: ${JSON.stringify({ clip, extent })}`)

const frames = mkdtempSync(join(tmpdir(), 'dark-lead-'))
const after = join(frames, 'after.png')
await p.mouse.move(0, 0)
await p.addScriptTag({ content: script })
await p.locator('#dark-page-style').waitFor({ state: 'attached' })
await p.waitForTimeout(500)
await p.screenshot({ path: after, clip })
const centered = spawnSync('python3', ['-I', '-c', CENTER, after, String(Math.round(shift * LEAD_SCALE))], { maxBuffer: 64 * 1024 * 1024 })
if (centered.status !== 0) throw new Error(`centering failed: ${centered.error ?? centered.stderr}`)
writeLead(centered.stdout, out)
rmSync(frames, { recursive: true })
await browser.close()
