/* global Framework */
// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { openPenTool } from './pen.mjs'
import { clickUntil, settle, SETTLE_MS } from './settle.mjs'

/** @typedef {import('playwright').Page} Page */
// A cell, as [row, col]; and a point in cells from the grid's top left, as [row, col]. An array literal is a `number[]`, so both stay that.
/** @typedef {number[]} Cell */
/** @typedef {'left' | 'middle' | 'right'} MouseButton */

// Defined here since a shared module imports no script's fixtures.
export const TEXTS = '#text-anywhere-layer .text-anywhere-text:not(.text-anywhere-textbox)'
export const TEXT_BOX = '#text-anywhere-layer .text-anywhere-textbox'
export const SELECTED = '#text-anywhere-layer .text-anywhere-selected'

// Typed out here, not imported (docs/adr/0001-live-tests-type-storage-keys.md).
export const NOTES_PREFIX = 'TextAnywhere_notes_'
/** @type {(page: Page) => Promise<string>} */
export const puzzleKey = (page) => page.evaluate(() => String(Framework.app.puzzle.puzzleId || window.location.href))

// The progress is saved now, and no more is until the next reload: Text Anywhere writes the notes its page holds when SudokuPad saves the progress (`progresssaved`), which would write
// over notes that no tab saved, as a planted or forgotten set is.
export const muteProgressSaved = (/** @type {Page} */ page) => page.evaluate(() => {
  const puzzle = Framework.app.puzzle
  puzzle.saveProgress(true)
  puzzle.saveProgress = () => {}
})

// Takes effect on the next reload, which draws them.
/** @param {Page} page @param {unknown} entries */
export async function plantNotes (page, entries) {
  const key = NOTES_PREFIX + await puzzleKey(page)
  await muteProgressSaved(page)
  await page.evaluate(([k, value]) => Framework.setData(k, value), /** @type {[string, unknown]} */ ([key, entries]))
}

/** @type {(page: Page, text: string) => Promise<[number, number]>} */
export const noteStart = (page, text) => page.evaluate(([selector, want]) => {
  const range = document.createRange()
  range.selectNodeContents([...document.querySelectorAll(selector)].find((e) => e.textContent === want))
  const first = range.getClientRects()[0]
  return /** @type {[number, number]} */ ([first.left, (first.top + first.bottom) / 2])
}, [TEXTS, text])

/** @type {(page: Page) => Promise<string[]>} */
export const texts = (page) => page.evaluate((selector) => [...document.querySelectorAll(selector)].map((t) => t.textContent), TEXTS)

/** @type {(page: Page) => Promise<string>} */
export const currentTool = (page) => page.evaluate(() => Framework.app.tool)

// SudokuPad binds a new button's click a moment after it appears, so the click repeats until SudokuPad has the tool.
// The pen's button toggles its tool, so a pen tool already open (Pen Tool Extras' `ready` leaves it so) is left open.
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

/** @type {(page: Page, row: number, col: number) => Promise<void>} */
export const selectCell = (page, row, col) => page.evaluate(([r, c]) => { const a = Framework.app; a.deselect(); a.select(a.grid.getCell(r, c)) }, [row, col])

/** @param {Page} page @param {Cell} cell @param {string | number} color */
export async function colorCell (page, [row, col], color) {
  await selectCell(page, row, col)
  await page.evaluate((arg) => { Framework.app.act({ type: 'colour', arg }); Framework.app.deselect() }, String(color))
}

/** @type {(page: Page) => Promise<[number, number]>} */
export const emptyCell = (page) => page.evaluate(() => {
  const cell = Framework.app.puzzle.cells.find((c) => !c.given)
  return /** @type {[number, number]} */ ([cell.row, cell.col])
})

/** @type {(page: Page, cell: Cell) => Promise<string>} */
export const cellState = (page, [row, col]) => page.evaluate(([r, c]) => {
  const cell = Framework.app.puzzle.cells.find((x) => x.row === r && x.col === c)
  return JSON.stringify({ value: cell.value ?? null, marks: cell.pencilmarks, centre: cell.propGet('centre'), colours: cell.colours, pen: cell.pen })
}, [row, col])

// Without the selection that `cellsState` carries.
/** @type {(page: Page) => Promise<string>} */
export const boardState = (page) => page.evaluate(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.value ?? null, c.pencilmarks, c.colours])))

/** @type {(page: Page) => Promise<string>} */
export const cellProps = (page) => page.evaluate(() => JSON.stringify(Framework.app.puzzle.cells.map((c) => [c.propGet('normal'), c.propGet('corner'), c.propGet('centre'), c.propGet('colour')])))

/** @type {(page: Page, row: number, col: number, key: string) => Promise<void>} */
export const enter = async (page, row, col, key) => { await selectCell(page, row, col); await page.keyboard.press(key) }

/** @type {(page: Page, button: string, fn: () => unknown) => Promise<void>} */
export const markMode = async (page, button, fn) => { await page.click(button); try { await fn() } finally { await page.click('#control-normal') } }

/** @type {(page: Page, ...cell: number[]) => Promise<void>} */
export const clickCell = (page, row, col) => clickAt(page, [row + 0.5, col + 0.5])

/** @type {(page: Page, ...cell: number[]) => Promise<[x: number, y: number, width: number]>} */
export const cellCentre = (page, row, col) => page.evaluate(([r, c]) => {
  const box = Framework.app.puzzle.cells.find((cell) => cell.row === r && cell.col === c).elem.getBoundingClientRect()
  return /** @type {[number, number, number]} */ ([box.x + box.width / 2, box.y + box.height / 2, box.width])
}, [row, col])

/** The screen x of the k-th column line of the grid. @type {(page: Page, k: number) => Promise<number>} */
export const columnLineX = async (page, k) => {
  const [x0, , size] = await cellCentre(page, 0, 0)
  return x0 - size / 2 + k * size
}

/** The selected cells as [row, col] pairs. @type {(page: Page) => Promise<[number, number][]>} */
export const selected = (page) => page.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))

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

// Text Anywhere's undo marks (docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md): one pen stroke in a pen value of their own on r1c1 for each finished change to the notes,
// drawing nothing; a second on the same cell erases the first. A check of the pen lines a player drew leaves them out.
/** @type {(entries: string[], pen: string) => string[]} */
export const withoutUndoMarks = (entries, pen) => entries.filter((entry) => !entry.slice(entry.indexOf(':') + 1).startsWith(pen))

/** @type {(page: Page) => Promise<number>} */
export const undoDepth = (page) => page.evaluate(() => Framework.app.puzzle.undoStack.length)

/** @type {(page: Page) => Promise<number>} */
export const redoDepth = (page) => page.evaluate(() => Framework.app.puzzle.redoStack.length)

/** @param {() => Promise<number>} depth @param {() => Promise<unknown>} press */
async function oneStep (depth, press) {
  const now = await depth()
  await press()
  assert.equal(await settle(async () => (await depth()) < now, true), true, 'the press took a step')
}
// The two ways a player presses Undo.
/** @type {Record<string, (page: Page) => Promise<void>>} */
export const UNDO_PRESSES = { button: (page) => page.click('#control-undo'), 'Ctrl+Z': (page) => page.keyboard.press('Control+z') }
/** @param {Page} page @param {string} [how] */
export const undoOnce = (page, how = 'button') => oneStep(() => undoDepth(page), () => UNDO_PRESSES[how](page))
/** @param {Page} page */
export const redoOnce = (page) => oneStep(() => redoDepth(page), () => page.click('#control-redo'))

// The first Undo after a Restart brings the board from before it back, which grows the stack. A press that changes nothing fails the step.
// An Undo with a note open finishes the note (`applyMarkedNotes` of Text Anywhere's saving.js) and takes that typing back, which leaves the stack as long as it was, so an open note is finished first, as a player undoing everything does.
/** @param {Page} page @param {() => Promise<unknown>} [press] */
export async function undoAll (page, press = () => page.click('#control-undo')) {
  for (;;) {
    if (await boxOpen(page)) await finishNote(page)
    const now = await undoDepth(page)
    if (now === 0) return
    await press()
    assert.equal(await settle(async () => (await undoDepth(page)) !== now, true), true, 'an undo changes the undo stack')
  }
}

/** @param {Page} page */
export async function redoAll (page) {
  const left = () => redoDepth(page)
  for (let now = await left(); now > 0; now = await left()) {
    await page.click('#control-redo')
    assert.equal(await settle(async () => (await left()) !== now, true), true, 'a redo changes the redo stack')
  }
}

/** @param {Page} page @param {{ keepTime?: boolean }} [options] */
export async function restart (page, { keepTime = false } = {}) {
  await page.click('#control-restart')
  const buttons = page.locator('.dialog button')
  await (keepTime ? buttons.filter({ hasText: /Keep Time/ }) : buttons.filter({ hasText: /Restart/ }).filter({ hasNotText: /Keep Time/ })).first().click()
  await page.locator('.dialog').waitFor({ state: 'detached' })
}

// Waits for the picture in SudokuPad's open Screenshot dialog.
/** @param {Page} page */
export const screenshotShown = (page) => page.waitForFunction(() => /** @type {HTMLImageElement | null} */ (document.querySelector('#screenshot_preview'))?.naturalWidth > 0)

// Opens SudokuPad's Screenshot dialog and gives its picture, a data URL. SudokuPad gives up after 3 s on a copy of the board that does not load as a picture, which throws here.
/** @param {Page} page */
export async function screenshotOf (page) {
  await page.evaluate(() => Framework.features.screenshot.handleOpenDialog())
  await screenshotShown(page)
  return page.evaluate(() => /** @type {HTMLImageElement} */ (document.querySelector('#screenshot_preview')).src)
}

// Two boxes at once is a bug, so it throws rather than read as closed.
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

// Takes all the text out of the open note and leaves it open.
/** @param {Page} page */
export async function emptyBox (page) {
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
}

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
