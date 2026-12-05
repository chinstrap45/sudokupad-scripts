// Takes pen-tool-extras-lead.png, the first picture of Pen Tool Extras' homepage card (#1516): a blank grid with a solid, a dashed
// and an arrow line in different colors, and marks in cells, on edges and on corners, every one a real drag or click on the real
// script, cropped to the grid's top rows at full frame. Run from the repo root:
// node docs/research/pen-tool-extras/pen-tool-extras-lead-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { cellCentre, gridPoint, mouseDrag } from '../../../live/board.mjs'
import { openPenTool, PAGE_BUTTON } from '../../../live/pen.mjs'
import { boardClip, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const script = readFileSync(new URL('../../../pen-tool-extras.user.js', import.meta.url), 'utf8')
const out = new URL('./pen-tool-extras-lead.png', import.meta.url).pathname
// The crop: the grid's top left eight columns by five rows, whole cells, with a little room round them.
const CROP_AT = [-0.05, -0.05]
const CROP_COLS = 8.1
// Pen keys of SudokuPad's color buttons.
const [GREEN, PURPLE, ORANGE, RED, BLUE] = [4, 5, 6, 7, 9]
const EDGE_INSET_PX = 2

const browser = await chromium.launch()
const { p } = await openPage(browser, { contextOptions: { deviceScaleFactor: LEAD_SCALE } })
await startPuzzle(p)
await p.evaluate(() => Framework.app.loadCompactClassicSudoku('0'.repeat(81)))
await p.waitForFunction(() => Framework.app.puzzle.cells.every((c) => !c.given))
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
await p.addScriptTag({ content: script })
await p.locator('style#pen-tool-extras-style').waitFor({ state: 'attached' })
await p.evaluate(() => Framework.setSetting('toolpen', true))
await p.locator('#control-pen').waitFor({ state: 'visible' })
await openPenTool(p)
await p.locator(PAGE_BUTTON).waitFor({ state: 'visible' })
await p.evaluate(() => { ToolPen.tool.lineMode = 'both' })

const penCount = () => p.evaluate(() => Framework.app.puzzle.cells.reduce((n, c) => n + c.pen.length, 0))
// Throws when `act` leaves the grid with no more pen values than before it, so a line or mark that missed fails the run.
const landing = async (what, act) => {
  const before = await penCount()
  await act()
  if (await penCount() <= before) throw new Error(`${what} did not land`)
}
const park = () => p.mouse.move(5, 5)
const pick = (key) => p.locator(`.tool-pen button[data-key="${key}"]`).click()
const line = async (key, points) => { await pick(key); await landing(`the line from ${points[0]}`, () => mouseDrag(p, points)); await park() }
const click = async (what, point, times) => {
  await landing(what, async () => { for (let i = 0; i < times; i++) { await p.mouse.click(...point); await park() } })
}
const turnPage = async () => { await p.locator(PAGE_BUTTON).click(); await park() }

// A solid line on the first page of pens, a dashed one on the second, an arrow line on the third.
await line(BLUE, [[0.5, 0.5], [0.5, 2.5], [1.5, 2.5], [1.5, 1.5], [3.5, 1.5]])
await line(GREEN, [[4.5, 0.5], [2.5, 2.5], [2.5, 3.5], [4.5, 3.5]])
await turnPage()
await line(RED, [[0.5, 3.5], [0.5, 7.5], [2.5, 7.5], [2.5, 5.5]])
await turnPage()
await line(PURPLE, [[4.5, 4.5], [3.5, 4.5], [3.5, 7.5], [4.5, 7.5]])
await turnPage()

// Cell centers: a circle, a cross and a dot.
await pick(ORANGE)
for (const [col, times] of [[4.5, 1], [5.5, 2], [6.5, 3]]) await click(`the mark in column ${col}`, await gridPoint(p, [1.5, col]), times)
// Cell edges: an X and a circle.
await pick(BLUE)
for (const [col, times] of [[1, 1], [2, 2]]) {
  const [x, y, width] = await cellCentre(p, 3, col)
  await click(`the edge mark of column ${col}`, [x, y + width / 2 - EDGE_INSET_PX], times)
}
// Grid corners: a circle and an X.
await pick(RED)
for (const [at, times] of [[[3, 5], 2], [[3, 6], 1]]) await click(`the corner mark ${at}`, await gridPoint(p, at), times)

await p.waitForTimeout(500)
writeLead(await p.screenshot({ clip: await boardClip(p, CROP_AT, CROP_COLS) }), out)
await browser.close()
