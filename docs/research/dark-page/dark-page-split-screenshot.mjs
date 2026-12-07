// Takes dark-page-split.png, the homepage's picture of Dark Page (#1516): the recorded puzzle's page under SudokuPad's top bar,
// before and after the script, split down the middle of the grid, left light and right dark. No line is drawn on the split,
// which would cross the middle column's digits. The whole board and the buttons are in the frame (Chris, 2026-12-06). Python's
// Pillow joins the halves (python3 with Pillow). Run from the repo root: node docs/research/dark-page/dark-page-split-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const script = readFileSync(new URL('../../../dark-page.user.js', import.meta.url), 'utf8')
const out = new URL('./dark-page-split.png', import.meta.url).pathname
// The window leaves empty page right of the buttons, some of which the join moves left of the board.
const VIEWPORT = { width: 1440, height: 900 }
const SPLIT = `
import sys
from PIL import Image
before, after = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB')
middle, shift = int(sys.argv[3]), int(sys.argv[4])
# SudokuPad lays the board against the window's left edge: shift right, over more of the same blank page, to center it.
joined = Image.new('RGB', before.size, before.getpixel((0, 0)))
joined.paste(before, (shift, 0))
joined.paste(after.crop((middle, 0, after.width, after.height)), (middle + shift, 0))
joined.save(sys.stdout.buffer, 'PNG')
`

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: VIEWPORT, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
const extent = await p.evaluate(() => {
  const [game, grid, buttons] = ['.game', '.cells', '.controls-buttons'].map((selector) => document.querySelector(selector).getBoundingClientRect())
  return { top: game.top, left: grid.x, gridMiddle: grid.x + grid.width / 2, right: Math.max(grid.right, buttons.right), bottom: Math.max(grid.bottom, buttons.bottom) }
})
const height = VIEWPORT.height - extent.top
const clip = { x: 0, y: extent.top, width: height * LEAD[0] / LEAD[1], height }
const shift = (clip.width - extent.left - extent.right) / 2
if (clip.width > VIEWPORT.width || shift < 0 || extent.bottom > VIEWPORT.height) throw new Error(`the crop loses the board or the buttons: ${JSON.stringify({ clip, extent })}`)

const frames = mkdtempSync(join(tmpdir(), 'dark-split-'))
const [before, after] = ['before', 'after'].map((name) => join(frames, `${name}.png`))
await p.mouse.move(0, 0)
await p.screenshot({ path: before, clip })
await p.addScriptTag({ content: script })
await p.locator('#dark-page-style').waitFor({ state: 'attached' })
await p.waitForTimeout(500)
await p.screenshot({ path: after, clip })
const split = spawnSync('python3', ['-I', '-c', SPLIT, before, after, ...[extent.gridMiddle, shift].map((x) => String(Math.round(x * LEAD_SCALE)))], { maxBuffer: 64 * 1024 * 1024 })
if (split.status !== 0) throw new Error(`splitting failed: ${split.error ?? split.stderr}`)
writeLead(split.stdout, out)
rmSync(frames, { recursive: true })
await browser.close()
