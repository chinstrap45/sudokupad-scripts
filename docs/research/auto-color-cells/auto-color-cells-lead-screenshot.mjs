// Takes auto-color-cells-lead.png, the first picture of Color by Digit's homepage card (#1516): a board of digits colored by digit with
// coloring on, on the demo profile of auto-color-cells-example.mjs, cropped to the grid's top rows at full frame. Run from the repo root:
// node docs/research/auto-color-cells/auto-color-cells-lead-screenshot.mjs
import { chromium } from 'playwright'
import { boardClip, GRID_CROP, writeLead } from '../site/lead-picture.mjs'
import { openExample, SETTLE_MS } from './auto-color-cells-example.mjs'

const out = new URL('./auto-color-cells-lead.png', import.meta.url).pathname
// A solved sudoku with about a third of its digits left out, in SudokuPad's compact classic format.
const GIVENS = '530678010' + '602195308' + '198040567' + '859060423' + '420803790' + '713924006' +
  '061537280' + '287419605' + '305086179'

const browser = await chromium.launch()
const p = await openExample(browser, { givens: GIVENS })
await p.mouse.move(0, 0)
await p.waitForTimeout(SETTLE_MS)
writeLead(await p.screenshot({ clip: await boardClip(p, ...GRID_CROP) }), out)
await browser.close()
