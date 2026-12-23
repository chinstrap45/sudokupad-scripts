// Takes auto-color-cells-lead.png, the first picture of Color by Digit's homepage card (#1516): a board of digits colored by digit with
// coloring on, on the demo profile of auto-color-cells-example.mjs, cropped to the grid's top rows at full frame. Run from the repo root:
// node docs/research/auto-color-cells/auto-color-cells-lead-screenshot.mjs
import { chromium } from 'playwright'
import { boardClip, GRID_CROP, writeLead } from '../site/lead-picture.mjs'
import { openExample, SETTLE_MS } from './auto-color-cells-example.mjs'

const out = new URL('./auto-color-cells-lead.png', import.meta.url).pathname
// A generated solved sudoku with a third of its digits left out, in SudokuPad's compact classic format.
const GIVENS = '501804706' + '604103908' + '908506301' + '409302107' + '207409605' + '103705204' +
  '705901802' + '806207403' + '302608509'

const browser = await chromium.launch()
const p = await openExample(browser, { givens: GIVENS })
await p.mouse.move(0, 0)
await p.waitForTimeout(SETTLE_MS)
writeLead(await p.screenshot({ clip: await boardClip(p, ...GRID_CROP) }), out)
await browser.close()
