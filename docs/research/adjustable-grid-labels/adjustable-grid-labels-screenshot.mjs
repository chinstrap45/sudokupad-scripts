// Takes the site's five slides of Adjustable Grid Labels, and the first picture of its homepage card:
// - adjustable-grid-labels-lead.png: slide 1's board at full frame (#1516), its top rows with the labels, in the 16:10 of the site's slide frame;
// - adjustable-grid-labels-slide-1-plain.png: the classic 9x9 with the cell r3c5 selected, so the bands behind row 3 and column 5 show the selection
//   highlight (the 2 sides choice saved for the menu slide stays on, so only the top and left bands show), and Name selected cells in the top-left corner on, so the corner of the bands reads r3c5;
// - adjustable-grid-labels-slide-2-menu.png: the button's menu open over the 9x9, the 2 sides chip chosen so the board shows the bottom and right gone;
//   the crop is the board's right part and the number pad, with the button and its menu, which is not the board alone;
// - adjustable-grid-labels-slide-3-pick.png: an 11x11 whose regions cover the inner 9x9, with a ring of clue cells, in pick mode with the pointer on the
//   cell two rows and two columns into the sudoku: the cell is filled, label 1 is on it, the numbers before it read 0, -1 and so on, and pick mode's line sits on the board;
// - adjustable-grid-labels-slide-4-dark.png: the 9x9 with Dark Page on, the numbers white on one dark frame in Dark Page's page color;
// - adjustable-grid-labels-slide-5-letters.png: the same ring with the letters option on and a labelled range that leaves the ring's far row and column unlabelled.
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
import { boardClip, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const slide = (name) => new URL(`./adjustable-grid-labels-slide-${name}.png`, import.meta.url).pathname
// A few givens in the sudoku, and clue digits in the ring, as a puzzle with an outer ring has.
const RING_GIVENS = { '1,1': 5, '2,4': 3, '3,8': 7, '5,2': 1, '5,6': 9, '7,3': 4, '8,9': 2, '9,7': 6, '0,3': 8, '0,7': 2, '4,0': 6, '10,5': 1, '6,10': 3 }
const PLAIN = puzzleData({ id: 'labels-picture-plain', givens: CLASSIC_GIVENS, metadata: { title: 'labels picture plain' } })
const RING_PUZZLE = {
  ...RING,
  id: 'labels-picture-ring',
  cells: RING.cells.map((row, r) => row.map((cell, c) => (RING_GIVENS[`${r},${c}`] ? { value: RING_GIVENS[`${r},${c}`] } : cell)))
}

const SIDE = 680
// One square of SIDE pixels centred on the board, so every slide is one size though the 9x9's board is narrower; `top` moves it up to take in what is above the board.
async function shoot (p, name, top = Infinity) {
  const box = await p.locator('#svgrenderer').boundingBox()
  await p.screenshot({ path: slide(name), clip: { x: box.x + box.width / 2 - SIDE / 2, y: Math.min(top, box.y + box.height / 2 - SIDE / 2), width: SIDE, height: SIDE } })
}

// A square of SIDE pixels ending a little past the bottom-row button and at the viewport's foot: the board's right part, the number pad, the button and the
// menu above it. The board and the button do not fit one square.
async function shootMenu (p, name) {
  const button = await p.locator(BUTTON).boundingBox()
  const x = Math.min(VIEWPORT.width - SIDE, button.x + button.width + 30 - SIDE)
  await p.screenshot({ path: slide(name), clip: { x, y: VIEWPORT.height - SIDE, width: SIDE, height: SIDE } })
}

// Opens a puzzle on a page whose script is installed: starts it, waits for the labels, turns Sven's peek off and deselects.
async function openPuzzle (p, data) {
  await p.goto('https://sudokupad.app/' + await puzzleIdFor(p, data), { waitUntil: 'load' })
  await startPuzzle(p)
  await p.locator(LABELS).first().waitFor({ state: 'visible' })
  await p.evaluate(() => { Framework.setSetting('hidesvenpeek', true); Framework.app.deselect() })
}

// Turns Name selected cells on and selects r3c5, so the bands shade its row and column and the corner names it.
async function nameAndSelect (p) {
  await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
  await p.locator(`${DIALOG} [data-setting="nameSelected"]`).check()
  await closeDialogWith(p, 'Save', DIALOG)
  await p.mouse.click(...await gridPoint(p, [2.5, 4.5]))
  await p.waitForFunction(() => document.querySelector('#adjustable-grid-labels text.adjustable-grid-labels-name')?.textContent === 'r3c5')
  await p.mouse.move(0, 0)
}

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: VIEWPORT })
  const { p, errors } = await newPage(context)
  // SudokuPad loads Tag Manager again on a second puzzle in a tab, and the recording's abort of it is a page error (live/puzzles.mjs installAll).
  await p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await installAtIdle(p, ['adjustable-grid-labels.user.js'])
  await gotoPuzzle(p)
  // The 9x9 with the menu open and 2 sides chosen. Sven's peek is off, so he is not in the crop.
  await openPuzzle(p, PLAIN)
  await openMenu(p)
  await p.locator(`${MENU} [data-sides="2"]`).click()
  await p.waitForFunction(() => document.querySelectorAll('#adjustable-grid-labels text').length === 18)
  await p.mouse.move(0, 0)
  await shootMenu(p, '2-menu')
  await p.keyboard.press('Escape')
  await p.locator(MENU).waitFor({ state: 'detached' })
  // The ring in pick mode, the pointer on the cell, then the press that picks it.
  await openPuzzle(p, RING_PUZZLE)
  await openMenu(p)
  await p.locator(`${MENU} [data-act="pick"]`).click()
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'visible' })
  const cell = await gridPoint(p, [2.5, 3.5])
  await p.mouse.move(...cell)
  await p.locator('.adjustable-grid-labels-shade').waitFor({ state: 'attached' })
  await shoot(p, '3-pick', (await p.locator('#adjustable-grid-labels-pick-line').boundingBox()).y - 2)
  await p.mouse.click(...cell)
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'detached' })
  await p.waitForFunction(() => document.getElementById('adjustable-grid-labels').getAttribute('data-r1c1-row') === '2')
  // The letters option on and a range from the ring's first cell to the cell before its far row and column.
  await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
  await p.locator(`${DIALOG} [data-setting="letters"]`).check()
  await closeDialogWith(p, 'Save', DIALOG)
  await openMenu(p)
  await p.locator(`${MENU} [data-act="pick-range"]`).click()
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'visible' })
  await p.mouse.click(...await gridPoint(p, [0.5, 0.5]))
  await p.mouse.click(...await gridPoint(p, [9.5, 9.5]))
  await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'detached' })
  await p.waitForFunction(() => document.querySelectorAll('#adjustable-grid-labels text').length === 20)
  await p.mouse.move(0, 0)
  await shoot(p, '5-letters')
  // The plain 9x9 with the corner name on and r3c5 selected: the bands behind row 3 and column 5 show the highlight.
  await openPuzzle(p, PLAIN)
  await nameAndSelect(p)
  await shoot(p, '1-plain')
  // The lead: the same state in a page of its own, shot denser.
  const leadContext = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: LEAD_SCALE })
  const lead = await newPage(leadContext)
  await lead.p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await installAtIdle(lead.p, ['adjustable-grid-labels.user.js'])
  await gotoPuzzle(lead.p)
  await openPuzzle(lead.p, PLAIN)
  await openMenu(lead.p)
  await lead.p.locator(`${MENU} [data-sides="2"]`).click()
  await lead.p.keyboard.press('Escape')
  await lead.p.locator(MENU).waitFor({ state: 'detached' })
  await nameAndSelect(lead.p)
  // The label bands and the grid's top six rows, the nine columns centred.
  writeLead(await lead.p.screenshot({ clip: await boardClip(lead.p, [-0.9, -1.38], 11) }), new URL('./adjustable-grid-labels-lead.png', import.meta.url).pathname)
  errors.push(...lead.errors)
  // Dark Page on: a page of its own, since the frame follows it.
  const darkContext = await browser.newContext({ viewport: VIEWPORT })
  const dark = await newPage(darkContext)
  await dark.p.route(/googletagmanager/, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '' }))
  await installAtIdle(dark.p, ['adjustable-grid-labels.user.js', 'dark-page.user.js'])
  await gotoPuzzle(dark.p)
  await openPuzzle(dark.p, PLAIN)
  await dark.p.waitForFunction(() => getComputedStyle(document.querySelector('#adjustable-grid-labels text')).fill === 'rgb(243, 244, 246)')
  await dark.p.mouse.move(0, 0)
  await shoot(dark.p, '4-dark')
  errors.push(...dark.errors)
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser.close()
}
