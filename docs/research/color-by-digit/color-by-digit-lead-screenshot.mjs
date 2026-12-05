// Takes color-by-digit-lead.png, the first picture of Color by Digit's homepage card (#1516): a board of digits colored by digit in
// Cell mode, on the demo profile of color-by-digit-example.mjs, cropped to the grid's top rows at full frame. Run from the repo root:
// node docs/research/color-by-digit/color-by-digit-lead-screenshot.mjs
import { chromium } from 'playwright'
import { boardClip, writeLead } from '../site/lead-picture.mjs'
import { openExample, SETTLE_MS } from './color-by-digit-example.mjs'

const out = new URL('./color-by-digit-lead.png', import.meta.url).pathname
// A solved sudoku with about a third of its digits left out, in SudokuPad's compact classic format.
const GIVENS = '530678010' + '602195308' + '198040567' + '859060423' + '420803790' + '713924006' +
  '061537280' + '287419605' + '305086179'
// The grid's top left eight columns by five rows, whole cells.
const CROP_AT = [-0.05, -0.05]
const CROP_COLS = 8.1

const browser = await chromium.launch()
const p = await openExample(browser, { givens: GIVENS })
await p.mouse.move(0, 0)
await p.waitForTimeout(SETTLE_MS)
writeLead(await p.screenshot({ clip: await boardClip(p, CROP_AT, CROP_COLS) }), out)
await browser.close()
