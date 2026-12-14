// Times each Board text choice of UI Tweaks on Sudokuvania 2: Lineage of Logic (#1650, #1652): the time from entering a digit until the page has painted
// (a screenshot of the board's part of the viewport returns), with the choice saved and every other choice off, less the same entry with every choice off.
// One page load from sudokupad.app, at device scale 2, in headless Chromium (software raster). Prints a JSON table.
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs [rounds] [label start]
import { chromium } from 'playwright'
import { openWith } from '../../../live/session.mjs'
import { closeRouted } from '../../../live/cache.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'
import { openScriptDialog, closeDialogWith } from '../../../live/settings.mjs'

const URL_ = 'https://sudokupad.app/sudokuvania/lineage-of-logic'
const ROUNDS = Number(process.argv[2] ?? 7)
// Times only the choices whose label starts with this, such as `Digit size`.
const ONLY = process.argv[3] ?? ''
const CHOICES = [
  ...[2, 4, 6, 8, 10].flatMap((size) => [70, 100].map((strength) => ({ option: 'markHalo', value: size, label: `Halo size ${size} px at ${strength}%`, strength }))),
  ...[105, 110, 115, 120].map((value) => ({ option: 'digitSize', value, label: `Digit size ${value}%` })),
  ...[110, 120, 130].map((value) => ({ option: 'centerMarkSize', value, label: `Center mark size ${value}%` })),
  ...[110, 120, 130].map((value) => ({ option: 'cornerMarkSize', value, label: `Corner mark size ${value}%` }))
]
const OFF = { markHalo: 0, digitSize: 100, centerMarkSize: 100, cornerMarkSize: 100, haloStrength: 70 }
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

const browser = await chromium.launch()
const { context, p } = await openWith(browser, ['ui-tweaks.user.js'], { url: URL_, contextOptions: { deviceScaleFactor: 2 } })
await p.locator('#svgrenderer #cell-givens text').first().waitFor()

// The empty cell nearest the middle of the viewport, and the board's part of the viewport, so the screenshot waits for every tile the entry redraws.
const cell = await p.evaluate(() => {
  const mid = [innerWidth / 2, innerHeight / 2]
  const visible = Framework.app.puzzle.cells.filter((c) => !c.given && c.value === undefined && c.elem)
    .map((c) => ({ c, b: c.elem.getBoundingClientRect() }))
    .filter(({ b }) => b.width > 0 && b.x >= 0 && b.y >= 0 && b.x + b.width <= innerWidth && b.y + b.height <= innerHeight)
  visible.sort((a, b) => Math.hypot(a.b.x - mid[0], a.b.y - mid[1]) - Math.hypot(b.b.x - mid[0], b.b.y - mid[1]))
  const { c } = visible[0]
  const board = document.querySelector('#svgrenderer').getBoundingClientRect()
  const [x, y] = [Math.max(0, board.x), Math.max(0, board.y)]
  return { row: c.row, col: c.col, clip: { x, y, width: Math.min(innerWidth, board.right) - x, height: Math.min(innerHeight, board.bottom) - y } }
})
console.error(await p.title(), cell, await p.evaluate(() => ({ givens: document.querySelectorAll('#svgrenderer #cell-givens text').length, texts: document.querySelectorAll('#svgrenderer text').length })))

// Saves `values` through the dialog and leaves the entered cell selected alone.
async function save (values) {
  await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
  for (const [option, value] of Object.entries(values)) await p.locator(`${UI_TWEAKS_DIALOG} select[data-option="${option}"]`).selectOption(String(value))
  await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
  await p.evaluate(([r, c]) => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(r, c)) }, [cell.row, cell.col])
  await p.screenshot({ clip: cell.clip, animations: 'allow' })
}

const value = () => p.evaluate(([r, c]) => Framework.app.puzzle.cells.find((x) => x.row === r && x.col === c).value, [cell.row, cell.col])

// The ms from a digit's key press until a screenshot of the board returns, which waits for a rastered frame; the digit is then cleared the same way.
async function entries () {
  const runs = []
  for (let i = 0; i < ROUNDS; i++) {
    const start = Date.now()
    await p.keyboard.press('5')
    await p.screenshot({ clip: cell.clip, animations: 'allow' })
    runs.push(Date.now() - start)
    if (String(await value()) !== '5') throw new Error(`the 5 did not reach r${cell.row + 1}c${cell.col + 1}`)
    await p.keyboard.press('Backspace')
    await p.screenshot({ clip: cell.clip, animations: 'allow' })
    if ((await value()) != null) throw new Error(`r${cell.row + 1}c${cell.col + 1} was not cleared`)
  }
  return median(runs)
}

const rows = []
const bases = []
for (const choice of CHOICES.filter((c) => c.label.startsWith(ONLY))) {
  await save(OFF)
  const base = await entries()
  bases.push(base)
  await save({ ...OFF, [choice.option]: choice.value, haloStrength: choice.strength ?? 70 })
  const ms = await entries()
  rows.push({ label: choice.label, option: choice.option, value: choice.value, strength: choice.strength, baseMs: base, choiceMs: ms, ms: ms - base })
}
await save(OFF)
console.log(JSON.stringify({ baselineMs: median(bases), rounds: ROUNDS, rows }, null, 2))
await closeRouted(context)
await browser.close()
