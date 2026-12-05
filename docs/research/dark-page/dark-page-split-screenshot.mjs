// Takes dark-page-split.png, the homepage's picture of Dark Page (#1516): one crop of the recorded puzzle before and after the
// script, split down the middle, the left half light and the right half dark, with a white line on the split. The split runs down
// the middle of the buttons, so the same title and buttons are seen light and dark, the board's edge and the page beside them. Python's Pillow joins the halves (python3 with
// Pillow). Run from the repo root: node docs/research/dark-page/dark-page-split-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const script = readFileSync(new URL('../../../dark-page.user.js', import.meta.url), 'utf8')
const out = new URL('./dark-page-split.png', import.meta.url).pathname
// A window wider than the layout, so there is page to the right of the buttons.
const VIEWPORT = { width: 1700, height: 900 }
// Room above and below the title and the buttons, in page pixels.
const MARGIN = 14
const SPLIT = `
import sys
from PIL import Image, ImageDraw
before, after = Image.open(sys.argv[1]).convert('RGB'), Image.open(sys.argv[2]).convert('RGB')
middle = before.width // 2
before.paste(after.crop((middle, 0, after.width, after.height)), (middle, 0))
ImageDraw.Draw(before).rectangle([middle - 3, 0, middle + 2, before.height], fill='white', outline='#7a1fa2')
before.save(sys.stdout.buffer, 'PNG')
`

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { viewport: VIEWPORT, deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
const area = await p.evaluate(() => {
  const [header, buttons] = ['.puzzle-header', '.controls-buttons'].map((selector) => document.querySelector(selector).getBoundingClientRect())
  return { middle: buttons.x + buttons.width / 2, top: header.top, bottom: buttons.bottom }
})
const height = area.bottom - area.top + 2 * MARGIN
const width = height * LEAD[0] / LEAD[1]
const clip = { x: area.middle - width / 2, y: area.top - MARGIN, width, height }
if (clip.x < 0 || clip.x + width > VIEWPORT.width || clip.y + height > VIEWPORT.height) throw new Error(`the crop leaves the window: ${JSON.stringify(clip)}`)

const frames = mkdtempSync(join(tmpdir(), 'dark-split-'))
const [before, after] = ['before', 'after'].map((name) => join(frames, `${name}.png`))
await p.mouse.move(0, 0)
await p.screenshot({ path: before, clip })
await p.addScriptTag({ content: script })
await p.locator('#dark-page-style').waitFor({ state: 'attached' })
await p.waitForTimeout(500)
await p.screenshot({ path: after, clip })
const split = spawnSync('python3', ['-I', '-c', SPLIT, before, after], { maxBuffer: 64 * 1024 * 1024 })
if (split.status !== 0) throw new Error(`splitting failed: ${split.error ?? split.stderr}`)
writeLead(split.stdout, out)
rmSync(frames, { recursive: true })
await browser.close()
