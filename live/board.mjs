/* global Framework */
// Shared by the live checks: where a cell is on the screen, the cell actions (select, type, mark, colour, click), the reads of the board, the current tool, a click and a drag there with the real mouse,
// Undo back to the start, Restart, and a Text Anywhere note placed. Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { openPenTool } from './pen.mjs'
import { clickUntil, settle, SETTLE_MS } from './settle.mjs'

/** @typedef {import('playwright').Page} Page */
// A cell, as [row, col]; and a point in cells from the grid's top left, as [row, col]. An array literal is a `number[]`, so both stay that.
/** @typedef {number[]} Cell */
/** @typedef {'left' | 'middle' | 'right'} MouseButton */

// Text Anywhere's notes as the board shows them, defined here since a note helper below reads them and a shared module imports no script's fixtures.
// The notes drawn, leaving out the one open for typing, which is its own element in the layer while it is open.
export const TEXTS = '#text-anywhere-layer .text-anywhere-text:not(.text-anywhere-textbox)'
export const TEXT_BOX = '#text-anywhere-layer .text-anywhere-textbox'
export const SELECTED = '#text-anywhere-layer .text-anywhere-selected'

// The key Text Anywhere saves a puzzle's notes under, typed out here (docs/adr/0001-live-tests-type-storage-keys.md), and the puzzle's key as it keys them:
// its id, or the page URL when it has none, as the recorded puzzle does.
export const NOTES_PREFIX = 'TextAnywhere_notes_'
/** @type {(page: Page) => Promise<string>} */
export const puzzleKey = (page) => page.evaluate(() => String(Framework.app.puzzle.puzzleId || window.location.href))

// Saves `entries` (notes, and whatever else a check plants among them) as the puzzle's saved notes, ahead of a reload that draws them.
/** @param {Page} page @param {unknown} entries */
export async function plantNotes (page, entries) {
  const key = NOTES_PREFIX + await puzzleKey(page)
  await page.evaluate(([k, value]) => Framework.setData(k, value), /** @type {[string, unknown]} */ ([key, entries]))
}

// Where the note that reads `text` starts, on the screen: the left edge of its text and the middle of its first line, where it was clicked.
/** @type {(page: Page, text: string) => Promise<[number, number]>} */
export const noteStart = (page, text) => page.evaluate(([selector, want]) => {
  const range = document.createRange()
  range.selectNodeContents([...document.querySelectorAll(selector)].find((e) => e.textContent === want))
  const first = range.getClientRects()[0]
  return /** @type {[number, number]} */ ([first.left, (first.top + first.bottom) / 2])
}, [TEXTS, text])

// The text of each note drawn, in document order.
/** @type {(page: Page) => Promise<string[]>} */
export const texts = (page) => page.evaluate((selector) => [...document.querySelectorAll(selector)].map((t) => t.textContent), TEXTS)

// The tool SudokuPad has current.
/** @type {(page: Page) => Promise<string>} */
export const currentTool = (page) => page.evaluate(() => Framework.app.tool)

// Picks the tool named `name` by its button and returns once SudokuPad has it: SudokuPad binds a new button's click a moment after it appears, so the click repeats.
// The pen's button toggles its tool, so a pen tool already open (Pen Tool Extras' `ready` leaves it so) is left open rather than clicked shut.
/** @param {Page} page @param {string} name */
export async function pickTool (page, name) {
  if (name === 'pen') {
    assert.equal(await openPenTool(page), true, 'the pen tool opened')
    return name
  }
  const tool = await clickUntil(() => page.click(`#control-${name}`), () => currentTool(page), name, SETTLE_MS)
  assert.equal(tool, name, `${name} is the current tool`)
  return tool
}

// Selects the cell at (`row`, `col`) the way SudokuPad's own click does, with nothing else selected.
/** @type {(page: Page, row: number, col: number) => Promise<void>} */
export const selectCell = (page, row, col) => page.evaluate(([r, c]) => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(r, c)) }, [row, col])

// Gives the cell at [row, col] the colour `color` through SudokuPad's own colour action, then clears the selection.
/** @param {Page} page @param {Cell} cell @param {string | number} color */
export async function colorCell (page, [row, col], color) {
  await selectCell(page, row, col)
  await page.evaluate((arg) => { Framework.app.act({ type: 'colour', arg }); Framework.app.deselect() }, String(color))
}

// The first cell with no given, as [row, col].
/** @type {(page: Page) => Promise<[number, number]>} */
export const emptyCell = (page) => page.evaluate(() => {
  const cell = Framework.app.puzzle.cells.find((c) => !c.given)
  return /** @type {[number, number]} */ ([cell.row, cell.col])
})

// One cell's value, marks, colours and pen, as one string.
/** @type {(page: Page, cell: Cell) => Promise<string>} */
export const cellState = (page, [row, col]) => page.evaluate(([r, c]) => {
  const cell = Framework.app.puzzle.cells.find((x) => x.row === r && x.col === c)
  return JSON.stringify({ value: cell.value ?? null, marks: cell.pencilmarks, colours: cell.colours, pen: cell.pen })
}, [row, col])

// The cells' values, marks and colours as one string, without the selection that `cellsState` carries: a Ctrl+A changes the selection and nothing else.
/** @type {(page: Page) => Promise<string>} */
export const boardState = (page) => page.evaluate(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours])))

// Every cell's digit, corner and centre marks and colour as one string, so a key that reached SudokuPad shows as a change.
/** @type {(page: Page) => Promise<string>} */
export const cellProps = (page) => page.evaluate(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.propGet('normal'), c.propGet('corner'), c.propGet('centre'), c.propGet('colour')])))

// Types `key` into the cell at (`row`, `col`), selected alone.
/** @type {(page: Page, row: number, col: number, key: string) => Promise<void>} */
export const enter = async (page, row, col, key) => { await selectCell(page, row, col); await page.keyboard.press(key) }

// Runs `fn` with the mark tool whose button is `button` picked, then picks the Normal tool again.
/** @type {(page: Page, button: string, fn: () => unknown) => Promise<void>} */
export const markMode = async (page, button, fn) => { await page.click(button); try { await fn() } finally { await page.click('#control-normal') } }

// A real click at the centre of the cell at (`row`, `col`).
/** @type {(page: Page, ...cell: number[]) => Promise<void>} */
export const clickCell = (page, row, col) => clickAt(page, [row + 0.5, col + 0.5])

/** @type {(page: Page, ...cell: number[]) => Promise<[x: number, y: number, width: number]>} */
export const cellCentre = (page, row, col) => page.evaluate(([r, c]) => {
  const box = Framework.app.puzzle.cells.find((cell) => cell.row === r && cell.col === c).elem.getBoundingClientRect()
  return /** @type {[number, number, number]} */ ([box.x + box.width / 2, box.y + box.height / 2, box.width])
}, [row, col])

// A point [row, col] in cells from the grid's top left (a cell's middle is at .5), as page pixels.
/** @type {(page: Page, at: Cell) => Promise<[number, number]>} */
export const gridPoint = async (page, [r, c]) => {
  const [x0, y0, size] = await cellCentre(page, 0, 0)
  return [x0 + (c - 0.5) * size, y0 + (r - 0.5) * size]
}

/** @type {(page: Page, at: Cell, options?: Parameters<Page['mouse']['click']>[2]) => Promise<void>} */
export const clickAt = async (page, at, options) => page.mouse.click(...await gridPoint(page, at), options)

/** @param {Page} page @param {Cell[]} points @param {{ button?: MouseButton }} [options] */
export async function mouseDrag (page, points, { button = 'left' } = {}) {
  await page.mouse.move(...await gridPoint(page, points[0]))
  await page.mouse.down({ button })
  for (const point of points.slice(1)) await page.mouse.move(...await gridPoint(page, point), { steps: 8 })
  await page.mouse.up({ button })
}

// Text Anywhere's undo marks (#1572, docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md): one pen stroke in a pen value of their own, `pen` (the fixtures'
// UNDO_MARK_PEN), on r1c1 for each finished change to the notes, drawing nothing, and a second one on the same cell erases the first. A check of the pen lines a player drew
// leaves them out of the entries `penEntries` (`r,c:ß1`) or `penStrings` (`ß1`) read.
/** @type {(entries: string[], pen: string) => string[]} */
export const withoutUndoMarks = (entries, pen) => entries.filter((entry) => !entry.slice(entry.indexOf(':') + 1).startsWith(pen))

/** @type {(page: Page) => Promise<number>} */
export const undoDepth = (page) => page.evaluate(() => Framework.app.puzzle.undoStack.length)

// Presses Undo until the undo stack is empty, each press changing its depth. The first Undo after a Restart brings the board from before it back, which grows the stack.
// `press` makes one press (by default a click on the button); a press that changes nothing fails the step.
/** @param {Page} page @param {() => Promise<unknown>} [press] */
export async function undoAll (page, press = () => page.click('#control-undo')) {
  for (let now = await undoDepth(page); now > 0; now = await undoDepth(page)) {
    await press()
    assert.equal(await settle(async () => (await undoDepth(page)) !== now, true), true, 'an undo changes the undo stack')
  }
}

// Restart through the confirm dialog, as a player does: its Restart button, not Restart (Keep Time).
/** @param {Page} page */
export async function restart (page) {
  await page.click('#control-restart')
  await page.locator('.dialog button').filter({ hasText: /Restart/ }).filter({ hasNotText: /Keep Time/ }).first().click()
  await page.locator('.dialog').waitFor({ state: 'detached' })
}

// Whether a note's text box is open: two boxes at once is a bug, so it throws rather than read as closed.
/** @param {Page} page */
export async function boxOpen (page) {
  const open = await page.locator(TEXT_BOX).count()
  assert.ok(open <= 1, `${open} text boxes are open at once`)
  return open === 1
}

// Escape finishes the open note and leaves it selected; a second Escape ends that selection, so the next click on empty space opens a note again.
/** @param {Page} page */
export async function finishNote (page) {
  await page.keyboard.press('Escape')
  if (await page.locator(SELECTED).count() > 0) await page.keyboard.press('Escape')
}

// With Text Anywhere current, a click at `at` (in cells from the grid's top left) opens a note, `text` is typed into it and it is finished.
/** @param {Page} page @param {Cell} at @param {string} text */
export async function typeText (page, at, text) {
  await clickAt(page, at)
  await page.locator(TEXT_BOX).waitFor({ state: 'attached' })
  await page.keyboard.type(text)
  await finishNote(page)
}

/** @param {Page} page @param {Cell} at @param {string} text */
export async function placeNote (page, at, text) {
  const count = () => page.locator(TEXTS).count()
  const before = await count()
  await pickTool(page, 'textanywhere')
  await typeText(page, at, text)
  assert.equal(await settle(count, before + 1), before + 1, 'the note was placed')
}
