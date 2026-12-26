/* global Framework */
// What one digit costs the page, as the count of elements the browser works the styles out for again: the standing guard against a rule of any script that makes a huge
// board slow (Chris, 2026-12-25). The scripts come from the registry, so a new one is covered.
import { before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { enter, selectCell } from './board.mjs'
import { readyForPicture } from './page.mjs'
import { loadInPlace, puzzleData, puzzleIdFor } from './puzzles.mjs'
import { PUZZLE_HISTORY_DIALOG, seedAutoColorCellsOn, SETTINGS_SCRIPTS } from './scripts.mjs'
import { chromiumOnly, openWith, SCRIPT_FILES, useBrowser } from './session.mjs'
import { closeLeftoverDialog, openScriptDialog } from './settings.mjs'
import { settle, stable } from './settle.mjs'
import { WELCOME_BAR } from './welcome-bar.mjs'

/** @typedef {import('playwright').Page} Page */

const browser = useBrowser()
const SIDE = 40
const MARKS = SIDE * SIDE / 2

/** @param {string[]} scripts @param {import('./session.mjs').OpenOptions} [options] */
async function openMarked (scripts, options) {
  const opened = await openWith(browser(), scripts, {
    ...options,
    afterStart: async (page) => { await loadInPlace(page, undefined, { source: await puzzleIdFor(page, puzzleData({ id: 'digit-restyle', rows: SIDE, cols: SIDE, boxRows: 5, boxCols: 8 })) }) }
  })
  // A mark in every other cell, as a player part way through has them.
  const marked = await opened.p.evaluate(() => {
    const { app } = Framework
    app.deselect()
    app.select(app.puzzle.cells.filter((cell) => (cell.row + cell.col) % 2 === 1))
    app.act({ type: 'pencilmarks', arg: '1' })
    return app.puzzle.cells.filter((cell) => cell.propGet('corner')?.length).length
  })
  assert.equal(marked, MARKS, 'half the cells are marked')
  return opened
}

/** @param {Page} p */
async function restyledByADigit (p) {
  // SudokuPad writes its clock four times a second, and with a rule on `body:has()` on the page each write restyles every button (37 elements): a tick in the trace is not the digit's.
  await readyForPicture(p)
  await selectCell(p, 4, 4)
  await stable(() => p.evaluate(() => document.querySelectorAll('*').length))
  await browser().startTracing(p, { categories: ['devtools.timeline'] })
  await enter(p, 4, 4, '5')
  await p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))))
  const { traceEvents } = JSON.parse((await browser().stopTracing()).toString())
  return traceEvents.filter(({ name }) => name === 'UpdateLayoutTree').reduce((sum, { args }) => sum + (args.elementCount ?? 0), 0)
}

/** @param {Page} p */
const openPuzzleHistory = (p) => openScriptDialog(p, 'Puzzle History', PUZZLE_HISTORY_DIALOG)

// A dialog's styles reach the page when it first opens, and stay.
/** @param {Page} p */
async function throughEveryDialog (p) {
  // Puzzle History's dialog saves no setting, so it is not among the settings scripts.
  const dialogs = [...SETTINGS_SCRIPTS, { file: 'puzzle-history.user.js', open: openPuzzleHistory }]
  assert.deepEqual(dialogs.map(({ file }) => file).sort(), [...SCRIPT_FILES].sort(), 'every script\'s dialog is opened')
  for (const { open } of dialogs) {
    await open(p)
    await closeLeftoverDialog(p)
  }
}

// Auto Color Cells and the halo are off until switched on.
/** @param {Page} p */
const seedAll = async (p) => {
  await seedAutoColorCellsOn(p)
  await p.addInitScript(() => window.localStorage.setItem('svencodes_UiTweaks_markHalo', '8'))
}

// Measured 9: Auto Color Cells' cell color 3, Adjustable Grid Labels' selection bands 2, 2 more with those two together, and UI Tweaks' halo copy of the digit 2. The rest is room for a frame that falls differently.
const SCRIPTS_OWN = 12

// One rule on `:has()` can cost nothing until a second one is on the page, and then both cost: with the scripts alone, a bad rule in one of them would pass until
// the next came. So each case plants the partner of one kind; an older copy of a script, or somebody else's, can bring one too.
/** @type {{ name: string, rule: string, dialogs: boolean }[]} */
const CASES = [
  // It costs only where the element it styles is on the page, so it styles the bar. No dialog here: the shared rule for a checkbox's label (lib/settings-dialog.js) and Pen Tool Extras'
  // for a row under a checkbox name an attribute or `:checked` in `:has()`, and beside this one each restyles 200 elements more.
  { name: 'beside a rule on `body:has()`', rule: `body:has(.dialog-overlay) ${WELCOME_BAR}`, dialogs: false },
  { name: 'with every script\'s dialog opened once, beside a rule on a hovered button in `:has()`', rule: '.planted:has(button:not(:disabled):hover)', dialogs: true }
]

describe('what one digit restyles on a large board, with every script on and the welcome bar up', { concurrency: false, ...chromiumOnly('the count is read from a Chromium trace') }, () => {
  /** @type {number} */
  let without
  before(async () => {
    const { context, p } = await openMarked([])
    without = await restyledByADigit(p)
    await context.close()
    assert.ok(without > 0, 'the trace counts the restyled elements')
  })

  for (const { name, rule, dialogs } of CASES) {
    it(`is about as much of the page as with no script, ${name} (#2085, #2094)`, async () => {
      const { context, p } = await openMarked(SCRIPT_FILES, { firstRun: true, seed: seedAll })
      try {
        if (dialogs) await throughEveryDialog(p)
        await p.addStyleTag({ content: `${rule} { color: inherit; }` })
        await p.locator(WELCOME_BAR).waitFor({ state: 'visible' })
        const halos = () => p.locator('#large-puzzle-tools-tiles .large-puzzle-tools-mark-halo').count()
        assert.equal(await settle(halos, MARKS), MARKS, 'the halo is on: each mark has its halo, which Large Puzzle Tools draws on a board this size')
        const withAll = await restyledByADigit(p)
        assert.ok(withAll <= without + SCRIPTS_OWN, `${withAll} elements restyled with every script, ${without} with none`)
      } finally {
        await context.close()
      }
    })
  }
})
