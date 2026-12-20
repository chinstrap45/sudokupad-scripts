/* global Framework */
// #1474: a press that opens or closes a script's dialog lands on the dialog, yet SudokuPad puts its own board listeners back while that press is still on.
// Every cell but one holds the same entered digit, so a press that leaks selects them all (SudokuPad's long press and double click) or the one under the pointer.
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { boardState, pickTool, selectCell } from './board.mjs'
import { cellOutsideDialog, OFF_DIALOG } from './dialog-point.mjs'
import { restingMiddle } from './input.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT } from './page.mjs'
import { penEntries } from './pen.mjs'
import { loadInPlace, puzzleData, puzzleIdFor } from './puzzles.mjs'
import { COLOR_BY_DIGIT_BUTTON, GRID_LABELS_BUTTON, GRID_LABELS_MENU, scriptRecord, settingsScript, SETTINGS_SCRIPTS } from './scripts.mjs'
import { installAtIdle, openWith, useBrowser } from './session.mjs'
import { dialogButton, openSettings } from './settings.mjs'
import { settle } from './settle.mjs'

// The entry is the settings dialog's last, near the window's bottom: in a window this low that is over the board, also where a script makes the board smaller.
const VIEWPORT = { width: 1200, height: 800 }
const EMPTY = /** @type {[number, number]} */ ([8, 0])
const DIGIT = '4'
const TYPED = '7'
// SudokuPad's long press fires 500 ms after the press it saw; nothing shows that it will not, so a check that the board stayed put waits past that.
const LONG_PRESS_PAST_MS = 900

// The dialogs share their buttons' and overlay's code, so one script's gets every press on each of them.
const EVERY_PRESS_FILE = 'dark-page.user.js'
const PRESSES = {
  'an instant click': {},
  'a 90 ms press': { delay: 90 },
  'a 700 ms press': { delay: 700 },
  'a double click': { clickCount: 2, delay: 60 }
}

const openMenuOf = (button) => (p) => p.click(button, { button: 'right' })
// The ways into a dialog other than its settings entry. None lies over the board, so Cancel, which does, is pressed with the same tool current.
const OPENERS = {
  'pen-tool-extras.user.js': { what: 'settings button, in the pen tool', prepare: (p) => pickTool(p, 'pen'), button: '.pen-tool-extras-settings' },
  'text-anywhere.user.js': { what: 'settings button, in the text tool', prepare: (p) => pickTool(p, 'textanywhere'), button: '.text-anywhere-settings' },
  'auto-color-cells.user.js': { what: 'menu row', prepare: openMenuOf(COLOR_BY_DIGIT_BUTTON), button: '#color-by-digit-menu [data-act="edit"]' },
  'adjustable-grid-labels.user.js': { what: 'menu row', prepare: openMenuOf(GRID_LABELS_BUTTON), button: `${GRID_LABELS_MENU} .adjustable-grid-labels-more` }
}

const browser = useBrowser()

const selection = (p) => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => `r${c.row + 1}c${c.col + 1}`).join(' '))
const digits = (p) => p.evaluate(() => Framework.app.puzzle.cells.map((c) => c.propGet('normal') || '.').join(''))
const digitAt = (p, point) => p.evaluate(([x, y]) => {
  const { r, c } = Framework.app.xyToRC(x, y)
  return Framework.app.grid.getCell(r, c)?.propGet('normal')
}, point)
const board = async (p) => ({ selection: await selection(p), cells: await boardState(p), pen: await penEntries(p) })

async function openFilled (file) {
  const opened = await openWith(browser(), [file], {
    contextOptions: { viewport: VIEWPORT },
    afterStart: async (p) => { await loadInPlace(p, undefined, { source: await puzzleIdFor(p, puzzleData({ id: 'live-dialog-press' })) }) }
  })
  const { p } = opened
  await scriptRecord(file).ready(p)
  await p.click('#control-normal')
  return opened
}

async function fill (p) {
  await p.evaluate(([digit, [row, col]]) => {
    const { app } = Framework
    Framework.closeDialog()
    app.select(app.puzzle.cells)
    app.act({ type: 'clear', arg: 'normal' })
    app.deselect(app.grid.getCell(row, col))
    app.act({ type: 'value', arg: digit })
  }, [DIGIT, EMPTY])
  await selectCell(p, ...EMPTY)
  const want = Array.from({ length: 81 }, (_, i) => i === EMPTY[0] * 9 + EMPTY[1] ? '.' : DIGIT).join('')
  assert.equal(await settle(() => digits(p), want), want, 'the board is filled')
}

async function pressLeavesBoard (p, point, press) {
  const was = await board(p)
  assert.equal(was.selection, 'r9c1')
  await p.mouse.click(...point, press)
  await settle(async () => JSON.stringify(await board(p)) !== JSON.stringify(was), true, LONG_PRESS_PAST_MS)
  assert.deepEqual(await board(p), was)
}

const onDigit = async (p, point) => assert.equal(await digitAt(p, point), DIGIT, 'the press is over an entered digit')

// A wide dialog centred in the window can have its buttons clear of the board, so it is moved left until the button lies over a digit.
const OVER_BOARD_X = 400
async function bringOverBoard (p, button) {
  const [x, y] = await restingMiddle(button)
  if (await digitAt(p, [x, y]) === DIGIT) return
  await p.locator('.dialog').evaluate((dialog, by) => { /** @type {HTMLElement} */ (dialog).style.marginLeft = `${by}px` }, OVER_BOARD_X - x)
}

async function typeLandsInTheEmptyCell (p) {
  const was = await digits(p)
  await p.keyboard.press(TYPED)
  const want = was.replace('.', TYPED)
  assert.equal(await settle(() => digits(p), want), want, 'only the selected cell takes the digit')
}

async function closeWithEscape (p, editor) {
  await p.keyboard.press('Escape')
  await p.locator(editor).waitFor({ state: 'detached' })
}

async function entryPoint (p, entry) {
  const group = await openSettings(p)
  return restingMiddle(group.locator('button').filter({ hasText: entry }).first())
}

for (const { file, entry, editor, open } of SETTINGS_SCRIPTS) {
  describe(`${entry}: a press that opens or closes its dialog over an entered digit`, { concurrency: false }, () => {
    let context, p, errors
    before(async () => { ({ context, p, errors } = await openFilled(file)) })
    after(async () => { await context?.close() })
    beforeEach(async () => { await fill(p) })

    const everyPress = file === EVERY_PRESS_FILE
    for (const name of everyPress ? Object.keys(PRESSES) : ['a 90 ms press', 'a double click']) {
      const press = PRESSES[name]
      it(`${name} on the settings entry opens the dialog and leaves the board and the selection`, async () => {
        const point = await entryPoint(p, entry)
        await onDigit(p, point)
        await pressLeavesBoard(p, point, press)
        assert.equal(await p.locator(editor).isVisible(), true, 'the dialog is open')
        await closeWithEscape(p, editor)
        await typeLandsInTheEmptyCell(p)
      })

      for (const label of everyPress ? ['Save', 'Cancel'] : ['Cancel']) {
        it(`${name} on ${label} closes the dialog and leaves the board and the selection`, async () => {
          await open(p)
          await bringOverBoard(p, dialogButton(p, label))
          const point = await restingMiddle(dialogButton(p, label))
          await onDigit(p, point)
          await pressLeavesBoard(p, point, press)
          assert.equal(await p.locator('.dialog').count(), 0, 'the dialog is closed')
          await typeLandsInTheEmptyCell(p)
        })
      }

      if (!everyPress) continue
      it(`${name} on the overlay, over a digit and off the board, closes the dialog and leaves the board and the selection`, async () => {
        for (const onBoard of [true, false]) {
          await open(p)
          const point = onBoard ? (await cellOutsideDialog(p, [[0, 0], [0, 8], [8, 8], [4, 0], [4, 8]])).slice(0, 2) : OFF_DIALOG
          if (onBoard) await onDigit(p, point)
          await pressLeavesBoard(p, point, press)
          assert.equal(await p.locator('.dialog').count(), 0, 'the dialog is closed')
        }
        await typeLandsInTheEmptyCell(p)
      })
    }

    const opener = OPENERS[file]
    if (opener) {
      describe(`its own ${opener.what}`, () => {
        for (const name of ['a 90 ms press', 'a 700 ms press', 'a double click']) {
          it(`${name} on it leaves the board and the selection, and so does one on Cancel`, async () => {
            await opener.prepare(p)
            const at = await restingMiddle(p.locator(opener.button))
            await pressLeavesBoard(p, at, PRESSES[name])
            // The second press of a double click here lands on the overlay of the dialog the first one opened, which closes it.
            if (await p.locator('.dialog').count() === 0) await open(p)
            const cancel = await restingMiddle(dialogButton(p, 'Cancel'))
            await onDigit(p, cancel)
            await pressLeavesBoard(p, cancel, PRESSES[name])
            assert.equal(await p.locator('.dialog').count(), 0, 'the dialog is closed')
            await p.click('#control-normal')
            await typeLandsInTheEmptyCell(p)
          })
        }
      })
    }

    it('no uncaught page errors', () => {
      assert.deepEqual(errors, [])
    })
  })
}

// SudokuPad runs the entry's handler itself then, with no press, as the puzzle starts.
it('a ?opensetting= link opens the dialog and the puzzle starts', async () => {
  const { editor } = settingsScript(EVERY_PRESS_FILE)
  const context = await browser().newContext(PICTURE_CONTEXT)
  try {
    const { p, errors } = await newPage(context)
    await p.addInitScript(() => {
      const url = new URL(window.location.href)
      url.searchParams.set('opensetting', 'darkpage')
      window.history.replaceState(null, '', url)
    })
    await installAtIdle(p, [EVERY_PRESS_FILE])
    await gotoPuzzle(p)
    await p.locator(editor).waitFor({ state: 'visible' })
    await closeWithEscape(p, editor)
    await p.locator('#control-undo').waitFor({ state: 'visible' })
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})
