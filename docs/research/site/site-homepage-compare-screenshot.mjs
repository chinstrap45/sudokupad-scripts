// Takes the two pictures the homepage's divider compares, 1440 x 940: one made-up board in SudokuPad with no script
// (docs/research/site/site-homepage-without.png), then the same board with five scripts on (site-homepage-with.png): Auto Color Cells,
// Adjustable Grid Labels, Dark Page, Pen Tool Extras and Text Anywhere. Resized with Python's Pillow (python3 with Pillow).
// Run from the repo root: node docs/research/site/site-homepage-compare-screenshot.mjs
/* global Framework, ToolPen */
import { chromium } from 'playwright'
import { pickTool, placeNote } from '../../../live/board.mjs'
import { drag, openPenTool, PAGE_BUTTON } from '../../../live/pen.mjs'
import { addScripts } from '../../../live/session.mjs'
import { slideTo } from '../../../live/slider.mjs'
import { BUTTON, openExample, SETTLE_MS, showMode } from '../auto-color-cells/auto-color-cells-example.mjs'
import { writePicture } from './lead-picture.mjs'

// The part of the page both pictures show, in the pixels of the 2x screenshot: the board and the buttons.
const CROP = [24, 230, 2184, 1640]
const SIZE = [1440, 940]
const GIVENS = '501804706' + '004103008' + '900506300' + '400302107' + '007409600' + '103705004' + '005901002' + '800207400' + '302608509'

const browser = await chromium.launch()
const p = await openExample(browser, { givens: GIVENS })
// A puzzle loaded in place keeps the banner text of the one before it, so the board gets a title of its own.
await p.locator('.puzzle-title').evaluate((el) => { el.textContent = 'Example Sudoku' })

const shoot = async (name) => {
  await p.mouse.move(2, 2)
  await p.waitForTimeout(SETTLE_MS)
  const out = new URL(`./site-homepage-${name}.png`, import.meta.url).pathname
  writePicture(await p.screenshot(), out, SIZE, CROP)
}
const add = async (name, ready) => {
  await addScripts(p, [`${name}.user.js`])
  await p.locator(ready).first().waitFor({ state: 'attached' })
}

// openExample installs Auto Color Cells: off, and its button hidden, is the board with no script.
await showMode(p, 'Off')
const hidden = await p.addStyleTag({ content: `${BUTTON} { display: none !important }` })
await shoot('without')
await hidden.evaluate((el) => el.remove())
await showMode(p, 'On')

await p.evaluate(() => Framework.setSetting('toolpen', true))
await add('adjustable-grid-labels', '#adjustable-grid-labels text')
await add('dark-page', '#dark-page-style')
await add('pen-tool-extras', 'style#pen-tool-extras-style')
await p.locator('#control-pen').waitFor({ state: 'visible' })
await openPenTool(p)
await p.locator(PAGE_BUTTON).waitFor({ state: 'visible' })
await p.evaluate(() => { ToolPen.tool.lineMode = 'both' })
const line = async (key, points) => {
  await p.locator(`.tool-pen button[data-key="${key}"]`).click()
  await drag(p, points)
}
await line(9, [[2.5, 1.5], [7.5, 1.5], [7.5, 2.5]])
await p.click(PAGE_BUTTON)
await line(7, [[0.5, 7.5], [2.5, 7.5], [2.5, 8.5]])

await add('text-anywhere', '#control-textanywhere')
await pickTool(p, 'textanywhere')
await p.click('.controls-input button[data-key="7"]')
await slideTo(p, '#text-anywhere-size', 9)
await placeNote(p, [4.5, 7.15], '**A+B=11**')
await p.click('#control-normal')
await p.evaluate(() => Framework.app.deselect())
await shoot('with')
await browser.close()
