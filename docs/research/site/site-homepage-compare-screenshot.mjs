// Takes the two pictures the homepage's divider compares, 1440 x 940: one made-up puzzle in mid-solve in SudokuPad with no script
// (docs/research/site/site-homepage-without.png), then the same board with five scripts on (site-homepage-with.png): Auto Color Cells,
// Adjustable Grid Labels, Dark Page, Pen Tool Extras (its panel open) and Text Anywhere. The grid sits at the same place in both, so the
// board stands still under the divider. Resized with Python's Pillow (python3 with Pillow).
// Run from the repo root: node docs/research/site/site-homepage-compare-screenshot.mjs
/* global Framework, ToolPen */
import { chromium } from 'playwright'
import { spawnSync } from 'node:child_process'
import { savedProfiles } from '../../../live/auto-color-cells/auto-color-cells-fixtures.mjs'
import { enter, markMode, pickTool, placeNote } from '../../../live/board.mjs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { drag, openPenTool, PAGE_BUTTON } from '../../../live/pen.mjs'
import { CLASSIC_SOLUTION, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { addScripts } from '../../../live/session.mjs'
import { slideTo } from '../../../live/slider.mjs'
import { DEVICE_SCALE, SETTLE_MS, showMode } from '../auto-color-cells/auto-color-cells-example.mjs'

const SIZE = [1440, 940]
// The grid's left, top and width in both pictures. The left leaves room for the row numbers.
const [GRID_LEFT, GRID_TOP, GRID_WIDTH] = [46, 62, 846]
// SudokuPad's burst for a finished row, column or box runs this long.
const BURST_MS = 7000

const digit = (row, col) => Number(CLASSIC_SOLUTION[row * 9 + col])
const LINE = '#CFCFCF'
// Each rises from its first cell, the bulb.
const THERMOS = [
  [[5, 0], [5, 1], [6, 0], [7, 0], [7, 1]],
  [[1, 3], [2, 3], [1, 4], [0, 3], [0, 4]],
  [[3, 6], [3, 5], [2, 6], [2, 7], [3, 7]],
  [[8, 1], [8, 2], [7, 2], [6, 3]]
]
const CAGES = [[[0, 7], [0, 8], [1, 8]], [[7, 7], [8, 7], [8, 8]], [[4, 4], [4, 5], [5, 4]], [[0, 0], [0, 1], [1, 0]]]
const GIVENS = [[2, 4], [4, 0], [6, 8], [8, 4]]
// The open cells: each holds two corner marks, but the three the note lies on.
const MARKED = [[0, 4], [0, 5], [1, 6], [1, 7], [2, 7], [2, 0], [2, 1], [3, 1], [3, 3], [3, 4], [4, 2], [4, 3], [5, 7], [5, 8], [6, 7], [7, 1], [8, 6]]
const NOTE_CELLS = [[7, 3], [7, 4], [7, 5]]
const PROFILE = { name: 'Low, middle, high', groups: [{ key: '5', digits: ['1', '2', '3'] }, { key: '8', digits: ['4', '5', '6'] }, { key: '4', digits: ['7', '8', '9'] }] }

for (const cells of THERMOS) cells.slice(1).forEach((cell, i) => { if (digit(...cell) <= digit(...cells[i])) throw new Error(`the thermometer from ${cells[0]} does not rise at ${cell}`) })
const center = ([row, col]) => [row + 0.5, col + 0.5]
const puzzle = puzzleData({
  id: 'homepage-compare',
  metadata: { title: 'Example Sudoku', author: 'ChinStrap' },
  givens: GIVENS.map(([row, col]) => [row, col, digit(row, col)]),
  lines: THERMOS.map((cells) => ({ wayPoints: cells.map(center), color: LINE, thickness: 20 })),
  underlays: THERMOS.map(([bulb]) => ({ center: center(bulb), width: 0.8, height: 0.8, rounded: true, backgroundColor: LINE, borderColor: LINE })),
  cages: CAGES.map((cells) => ({ cells, value: String(cells.reduce((sum, cell) => sum + digit(...cell), 0)) }))
})

const browser = await chromium.launch()
const { p } = await openPage(browser, {
  contextOptions: { deviceScaleFactor: DEVICE_SCALE },
  seed: (page) => page.addInitScript((saved) => Object.entries(saved).forEach(([key, value]) => window.localStorage.setItem(key, JSON.stringify(value))), savedProfiles({ profiles: [PROFILE], active: 0 }))
})
await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, puzzle)}`)
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
// The marks stand for a solve in progress: SudokuPad would turn those the finished digits rule out red.
await p.evaluate(() => Framework.setSetting('checkpencilmarks', false))
await markMode(p, '#control-corner', async () => {
  for (const [row, col] of MARKED) {
    const value = digit(row, col)
    const other = value % 3 === 0 ? value - 1 : value + 1
    for (const key of [value, other].sort()) await enter(p, row, col, String(key))
  }
})
const open = new Set([...MARKED, ...NOTE_CELLS, ...GIVENS].map(String))
for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) if (!open.has(String([row, col]))) await enter(p, row, col, String(digit(row, col)))
await p.waitForTimeout(BURST_MS)

// `writePicture` (lead-picture.mjs) crops inside the screenshot; this crop, placed by the grid, may reach past its edge, which is filled with the page's color.
const CROP = `
import io, sys
from PIL import Image
page = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
size, (left, top, right, bottom) = [tuple(map(int, a.split(','))) for a in sys.argv[2:]]
crop = Image.new('RGB', (right - left, bottom - top), page.getpixel((2, 2)))
crop.paste(page, (-left, -top))
crop.resize(size, Image.Resampling.LANCZOS).save(sys.argv[1])
`
const shoot = async (name) => {
  await p.evaluate(() => Framework.app.deselect())
  await p.mouse.move(2, 2)
  await p.waitForTimeout(SETTLE_MS)
  const [left, top, width] = await p.evaluate(() => {
    const rect = (row, col) => Framework.app.puzzle.cells.find((c) => c.row === row && c.col === col).elem.getBoundingClientRect()
    return [rect(0, 0).left, rect(0, 0).top, rect(8, 8).right - rect(0, 0).left]
  })
  const scale = width * DEVICE_SCALE / GRID_WIDTH
  const [x, y] = [left * DEVICE_SCALE - GRID_LEFT * scale, top * DEVICE_SCALE - GRID_TOP * scale]
  const crop = [x, y, x + SIZE[0] * scale, y + SIZE[1] * scale].map(Math.round)
  const out = new URL(`./site-homepage-${name}.png`, import.meta.url).pathname
  const cropped = spawnSync('python3', ['-I', '-c', CROP, out, SIZE.join(), crop.join()], { input: await p.screenshot() })
  if (cropped.status !== 0) throw new Error(`cropping ${out} failed: ${cropped.error ?? cropped.stderr}`)
  console.log(`wrote ${out}`)
}
await shoot('without')

const add = async (name, ready) => {
  await addScripts(p, [`${name}.user.js`])
  await p.locator(ready).first().waitFor({ state: 'attached' })
}
await add('auto-color-cells', '#control-colorbydigit')
await showMode(p, 'On')
await add('adjustable-grid-labels', '#adjustable-grid-labels text')
await add('dark-page', '#dark-page-style')
await p.evaluate(() => Framework.setSetting('toolpen', true))
await add('pen-tool-extras', 'style#pen-tool-extras-style')
await p.locator('#control-pen').waitFor({ state: 'visible' })
await openPenTool(p)
await p.locator(PAGE_BUTTON).waitFor({ state: 'visible' })
await p.evaluate(() => { ToolPen.tool.lineMode = 'both' })
const pen = (key) => p.locator(`.tool-pen button[data-key="${key}"]`).click()
const line = async (key, points) => { await pen(key); await drag(p, points) }
// Page 2, dashed: around the box the note is about.
await p.click(PAGE_BUTTON)
await line(9, [[6, 3], [6, 6], [9, 6], [9, 3], [6, 3]])
// Page 3, arrows: through open cells only, so none lies over a digit.
await p.click(PAGE_BUTTON)
await line(7, [[4.5, 2.5], [4.5, 3.5], [3.5, 3.5], [3.5, 4.5]])
await line(6, [[1.5, 6.5], [1.5, 7.5], [2.5, 7.5]])
await line(5, [[2.5, 0.5], [2.5, 1.5], [3.5, 1.5]])
await p.click(PAGE_BUTTON)

await add('text-anywhere', '#control-textanywhere')
await pickTool(p, 'textanywhere')
await p.click('.controls-input button[data-key="7"]')
await slideTo(p, '#text-anywhere-size', 9)
await placeNote(p, [7.5, 3.15], '**3 of each color**')
await openPenTool(p)
await pen(7)
await shoot('with')
await browser.close()
