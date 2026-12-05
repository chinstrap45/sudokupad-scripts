// Takes text-anywhere-lead.png, the first picture of Text Anywhere's homepage card (#1516): the recorded puzzle with typed notes in
// colors of their own on a cell edge, above the grid and in the margin beside it, cropped round them at full frame, with the tool
// panel and buttons hidden. Run from the repo root:
// node docs/research/text-anywhere/text-anywhere-lead-screenshot.mjs
import { chromium } from 'playwright'
import { boardClip, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'
import { openTextAnywherePage } from './text-anywhere-screenshot-page.mjs'
import { gridPoint } from '../../../live/board.mjs'
import { slideTo } from '../../../live/slider.mjs'

const out = new URL('./text-anywhere-lead.png', import.meta.url).pathname
const CROP_AT = [-1.05, 3.4]
const CROP_COLS = 9
const NOTES = '#text-anywhere-layer .text-anywhere-text'
// Numbers of the colors a fresh install starts with (Darker page 1).
const [GREEN, BROWN, RED, BLUE] = [4, 6, 7, 9]

const browser = await chromium.launch()
const p = await openTextAnywherePage(browser, LEAD_SCALE)
const note = async (color, size, at, text) => {
  const before = await p.locator(NOTES).count()
  await p.click(`.controls-input button[data-key="${color}"]`)
  // The Size slider's position for a text size is (size - 8) / 2.
  await slideTo(p, '#text-anywhere-size', (size - 8) / 2)
  await p.mouse.click(...await gridPoint(p, at))
  for (const [i, line] of text.split('\n').entries()) {
    if (i) await p.keyboard.press('Enter')
    await p.keyboard.type(line)
  }
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  if (await p.locator(NOTES).count() !== before + 1) throw new Error(`the note ${text} did not land`)
}
await note(BLUE, 36, [-0.6, 4.3], 'X+Y=2Z')
await note(GREEN, 28, [-0.6, 7.4], 'r1: 4,6')
await note(BROWN, 34, [0.2, 9.5], 'A=B+5\nA+B=11\nB=3, A=8')
await note(RED, 30, [2.7, 9.5], '## X-wing\n- [x] box 3\n- [ ] box 9')
await p.click('.text-anywhere-background')
await note(RED, 30, [3.0, 5.3], '**A+B=11**')
await p.mouse.move(0, 0)
await p.addStyleTag({ content: '#controls { visibility: hidden !important }' })
await p.waitForTimeout(500)
writeLead(await p.screenshot({ clip: await boardClip(p, CROP_AT, CROP_COLS) }), out)
await browser.close()
