// The helpers for every SudokuPad script on one page: opening and reloading it with every script, and the crash signals the attacks check there.
// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { pickTool } from './board.mjs'
import { closeRouted } from './cache.mjs'
import { captureConsoleErrors } from './page.mjs'
import { seedColorByDigitOn, scriptRecord, SCRIPTS } from './scripts.mjs'
import { addScripts, openWith, reloadWith } from './session.mjs'

export const NOTICE_BAR = '#sudokupad-scripts-notices [data-script]'
export const NOTES = '#text-anywhere-layer .text-anywhere-text'
// The tool hotkey the attacks press mid-gesture, and the tool it switches to: the same for every script.
export const OTHER_TOOL_KEY = 'x'
export const OTHER_TOOL = 'corner'

const FILES = SCRIPTS.map((script) => script.file)

// Waits for each script to be up. Pen Tool Extras' `ready` leaves the pen tool current, so this ends on the normal tool, where
// a player starts. Picking Text Anywhere's tool first waits out the moment its button's click is dead.
async function allReady (p) {
  for (const script of SCRIPTS) await script.ready(p)
  await pickTool(p, 'textanywhere')
  await p.click('#control-normal')
}

/** @param {import('playwright').Page} p */
export async function loadScripts (p) {
  await addScripts(p, FILES)
  await allReady(p)
}

/** @param {import('playwright').Browser} browser @param {import('./session.mjs').OpenOptions} [options] */
export async function openWithAllScripts (browser, { seed, ...options } = {}) {
  const opened = await openWith(browser, FILES, {
    ...options,
    seed: async (p, errors) => { captureConsoleErrors(p, errors); await seedColorByDigitOn(p); if (seed) await seed(p, errors) }
  })
  await allReady(opened.p)
  return opened
}

/** @param {import('playwright').Page} p */
export const setLongRules = (p) => p.evaluate(() => {
  const rules = 'Normal sudoku rules apply. Digits along an arrow sum to the digit in its circle. Cells separated by a white dot contain consecutive digits. '
  Framework.app.showMetaInfoUI({ title: 'Rules', author: 'Tester', rules: rules.repeat(4) })
  Framework.app.resize()
})

/** @param {import('playwright').Page} p */
export const rulesWidth = (p) => p.evaluate(() => Math.round(document.querySelector('.puzzle-rules').getBoundingClientRect().width))
/** @param {import('playwright').Page} p */
export const rulesScroll = (p) => p.evaluate(() => { const r = document.querySelector('.puzzle-rules'); return r.scrollHeight > r.clientHeight })

// Reloads the page and puts all the scripts back, without `ready`, which would turn the settings it needs on again.
/** @param {import('playwright').Page} p */
export async function reloadWithScripts (p) {
  await reloadWith(p, FILES)
  await p.locator(scriptRecord('auto-color-cells.user.js').button).waitFor({ state: 'visible' })
}

/** @param {import('playwright').Page} p @param {string[]} errors */
export async function assertNoCrash (p, errors) {
  assert.deepEqual(errors, [])
  assert.equal(await p.locator(NOTICE_BAR).count(), 0, 'a script put up its notice bar')
}

// SudokuPad's state of every cell (givens, digits, marks, colors, pen), the string it saves and undoes.
/** @param {import('playwright').Page} p */
export const cellsState = (p) => p.evaluate(() => Framework.app.puzzle.createState().cells)

/** @param {import('playwright').Page} p */
export const noteCount = (p) => p.locator(NOTES).count()

/** @param {import('playwright').Browser} browser @param {(p: import('playwright').Page) => Promise<unknown>} body */
export async function attack (browser, body) {
  const { context, p, errors } = await openWithAllScripts(browser)
  try {
    await body(p)
    await assertNoCrash(p, errors)
  } finally {
    await closeRouted(context)
  }
}

/** @param {unknown[]} state */
export const emptyCells = (state) => state.flatMap((c, i) => c === '' ? [i] : [])

/** @type {(i: number) => [row: number, col: number]} */
export const rowCol = (i) => [Math.floor(i / 9), i % 9]

// Undo after Restart loads the progress SudokuPad saves a moment after an action; a player pauses that long, so the save is forced.
/** @param {import('playwright').Page} p */
export const flushSave = (p) => p.evaluate(() => Framework.app.puzzle.saveProgress(true))
