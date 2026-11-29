// Takes the site's six slides of Adjustable Grid Labels:
// - adjustable-grid-labels-slide-1-plain.png: the classic 9x9, numbered 1 to 9 on all four sides;
// - adjustable-grid-labels-slide-2-ring.png: an 11x11 whose regions cover the inner 9x9, so label 1 is on the sudoku's first row and
//   column, as SudokuPad's own labels put it, and the ring reads 0 and 10;
// - adjustable-grid-labels-slide-3-menu.png: the button's menu open over the 9x9, the 2 sides chip chosen so the board shows the bottom and right gone;
//   the crop is the board's right part and the number pad, with the button and its menu, which is not the board alone;
// - adjustable-grid-labels-slide-4-pick.png: the ring after a pick of the cell two rows and two columns into the sudoku, so label 1 is on it and the
//   numbers before it read 0, -1 and so on;
// - adjustable-grid-labels-slide-5-look.png: the settings dialog over the 9x9, the font size 120%, a blue color, Bold and the corner name, saved, with a cell selected, so the board behind it shows them;
// - adjustable-grid-labels-slide-6-dark.png: the 9x9 with Dark Page on, the numbers white on one dark frame in Dark Page's page color.
// Served from the live suite's recording (live/README.md § The recording), so it costs no request to sudokupad.app.
// Run from the repo root: node docs/research/adjustable-grid-labels/adjustable-grid-labels-screenshot.mjs
/* global Framework */
import { chromium } from 'playwright'
import { gotoPuzzle, newPage, startPuzzle, VIEWPORT } from '../../../live/page.mjs'
import { installAtIdle } from '../../../live/session.mjs'
import { CLASSIC_GIVENS, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { BUTTON, DIALOG, MENU, openMenu, RING, LABELS } from '../../../live/adjustable-grid-labels/adjustable-grid-labels-fixtures.mjs'
import { gridPoint } from '../../../live/board.mjs'
import { closeDialogWith, openScriptDialog } from '../../../live/settings.mjs'

const slide = (name) => new URL(`./adjustable-grid-labels-slide-${name}.png`, import.meta.url).pathname
// A few givens in the sudoku, and clue digits in the ring, as a puzzle with an outer ring has.
const RING_GIVENS = { '1,1': 5, '2,4': 3, '3,8': 7, '5,2': 1, '5,6': 9, '7,3': 4, '8,9': 2, '9,7': 6, '0,3': 8, '0,7': 2, '4,0': 6, '10,5': 1, '6,10': 3 }
const PICTURED = [
  ['1-plain', puzzleData({ id: 'labels-picture-plain', givens: CLASSIC_GIVENS, metadata: { title: 'labels picture plain' } })],
  ['2-ring', {
    ...RING,
    id: 'labels-picture-ring',
    cells: RING.cells.map((row, r) => row.map((cell, c) => (RING_GIVENS[`${r},${c}`] ? { value: RING_GIVENS[`${r},${c}`] } : cell)))
  }]
]

const SIDE = 680
// One square of SIDE pixels centred on the board, so every slide is one size though the 9x9's board is narrower.
async function shoot (p, name) {
  const box = await p.locator('#svgrenderer').boundingBox()
  await p.screenshot({ path: slide(name), clip: { x: box.x + box.width / 2 - SIDE / 2, y: box.y + box.height / 2 - SIDE / 2, width: SIDE, height: SIDE } })
}

// A square of SIDE pixels ending a little past the bottom-row button and at the viewport's foot: the board's right part, the number pad, the button and the
// menu above it. The board and the button do not fit one square.
async function shootMenu (p, name) {
  const button = await p.locator(BUTTON).boundingBox()
  const x = Math.min(VIEWPORT.width - SIDE, button.x + button.width + 30 - SIDE)
  await p.screenshot({ path: slide(name), clip: { x, y: VIEWPORT.height - SIDE, width: SIDE, height: SIDE } })
}

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: VIEWPORT })
  const { p, errors } = await newPage(context)
  // SudokuPad loads Tag Manager again on a second puzzle in a tab, and the recording's abort of it is a page error (live/puzzles.mjs installAll).
  await p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await installAtIdle(p, ['adjustable-grid-labels.user.js'])
  await gotoPuzzle(p)
  for (const [name, data] of PICTURED) {
    await p.goto('https://sudokupad.app/' + await puzzleIdFor(p, data), { waitUntil: 'load' })
    await startPuzzle(p)
    await p.locator(LABELS).first().waitFor({ state: 'visible' })
    await p.evaluate(() => Framework.app.deselect())
    await shoot(p, name)
  }
  // The 9x9 with the menu open and 2 sides chosen. Sven's peek is off, so he is not in the crop.
  await p.goto('https://sudokupad.app/' + await puzzleIdFor(p, PICTURED[0][1]), { waitUntil: 'load' })
  await startPuzzle(p)
  await p.locator(LABELS).first().waitFor({ state: 'visible' })
  await p.evaluate(() => { Framework.setSetting('hidesvenpeek', true); Framework.app.deselect() })
  await openMenu(p)
  await p.locator(`${MENU} [data-sides="2"]`).click()
  await p.waitForFunction(() => document.querySelectorAll('#adjustable-grid-labels text').length === 18)
  await p.mouse.move(0, 0)
  await shootMenu(p, '3-menu')
  // The look in the dialog, saved first so the board shows it.
  await p.keyboard.press('Escape')
  await p.locator(MENU).waitFor({ state: 'detached' })
  await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
  await p.locator(`${DIALOG} [data-setting="size"]`).fill('120')
  await p.locator(`${DIALOG} [data-setting="color"]`).fill('#1565c0')
  await p.locator(`${DIALOG} [data-setting="bold"]`).check()
  await p.locator(`${DIALOG} [data-setting="nameSelected"]`).check()
  await closeDialogWith(p, 'Save', DIALOG)
  await p.waitForFunction(() => window.getComputedStyle(document.querySelector('#adjustable-grid-labels text')).fontSize === '38.4px')
  await p.mouse.click(...await gridPoint(p, [2.5, 3.5]))
  await p.waitForFunction(() => document.querySelector('#adjustable-grid-labels text.adjustable-grid-labels-name'))
  await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
  await p.mouse.move(0, 0)
  await shoot(p, '5-look')
  await closeDialogWith(p, 'Cancel', DIALOG)
  // The ring after a pick: Pick in the menu, then a press on the cell.
  await p.goto('https://sudokupad.app/' + await puzzleIdFor(p, PICTURED[1][1]), { waitUntil: 'load' })
  await startPuzzle(p)
  await p.locator(LABELS).first().waitFor({ state: 'visible' })
  await p.evaluate(() => { Framework.setSetting('hidesvenpeek', true); Framework.app.deselect() })
  await openMenu(p)
  await p.locator(`${MENU} [data-act="pick"]`).click()
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'visible' })
  await p.mouse.click(...await gridPoint(p, [2.5, 3.5]))
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'detached' })
  await p.waitForFunction(() => document.getElementById('adjustable-grid-labels').getAttribute('data-r1c1-row') === '2')
  await p.mouse.move(0, 0)
  await shoot(p, '4-pick')
  // Dark Page on: a page of its own, since the frame follows it.
  const darkContext = await browser.newContext({ viewport: VIEWPORT })
  const dark = await newPage(darkContext)
  await dark.p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await installAtIdle(dark.p, ['adjustable-grid-labels.user.js', 'dark-page.user.js'])
  await gotoPuzzle(dark.p)
  await dark.p.goto('https://sudokupad.app/' + await puzzleIdFor(dark.p, PICTURED[0][1]), { waitUntil: 'load' })
  await startPuzzle(dark.p)
  await dark.p.locator(LABELS).first().waitFor({ state: 'visible' })
  await dark.p.evaluate(() => { Framework.setSetting('hidesvenpeek', true); Framework.app.deselect() })
  await dark.p.waitForFunction(() => getComputedStyle(document.querySelector('#adjustable-grid-labels text')).fill === 'rgb(243, 244, 246)')
  await dark.p.mouse.move(0, 0)
  await shoot(dark.p, '6-dark')
  errors.push(...dark.errors)
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser.close()
}
