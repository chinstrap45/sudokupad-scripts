// Not a check itself, so `live/**/*.live.mjs` skips it.
// The keys are typed out here, not imported from the script (docs/adr/0001-live-tests-type-storage-keys.md).

import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { reloadWith, openWith } from '../session.mjs'
import { CLASSIC_GRID } from '../puzzles.mjs'
import { COLOR_BY_DIGIT_BUTTON, COLOR_BY_DIGIT_CELL_MODE, COLOR_BY_DIGIT_DIALOG, COLOR_BY_DIGIT_MODE_KEY, COLOR_BY_DIGIT_MODE_STORAGE_KEY, group, labelOn, modeLabel, ODD_EVEN } from '../scripts.mjs'
import { POLL_MS, settle } from '../settle.mjs'
import { middleOf } from '../input.mjs'
import { closeDialogWith, savedState } from '../settings.mjs'
import { colorCell, selectCell } from '../board.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {{ key: string, digits: string[] }} Group */

// The puzzle's givens, row by row, 0 for empty. Must match the board built by puzzle-url.txt; the
// 'the board holds the givens' test in color-by-digit.live.mjs checks it.
export const GIVENS = CLASSIC_GRID
export const GIVEN_COUNT = [...GIVENS].filter((d) => d !== '0').length

// The group builder, the Odd/Even groups and the button's label readers are the shared record's (`live/scripts.mjs`); the suites take them from here.
export { group, labelOn, modeLabel, ODD_EVEN }

// Low/5/High as installs before #953 saved it (keys 1, 5, 9): the planted and legacy profiles.
export const LOW_FIVE_HIGH = [group('1', ['0', '1', '2', '3', '4']), group('5', ['5']), group('9', ['6', '7', '8', '9'])]
// Low/5/High as a fresh install preloads it since #953 (keys 6, 5, q).
export const PRELOADED_LOW_FIVE_HIGH = [group('6', ['0', '1', '2', '3', '4']), group('5', ['5']), group('q', ['6', '7', '8', '9'])]

export const PLANTED_PROFILES = { profiles: [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Low/5/High', groups: LOW_FIVE_HIGH }], active: 0 }

// The keys the script saves under, and the ones Framework.setData stores them at (the site's own prefix in front).
const storedAt = (key) => `svencodes_${key}`
export const PROFILES_KEY = 'ColorByDigit_profiles'
export const PROFILES_STORAGE_KEY = storedAt(PROFILES_KEY)
export const LEGACY_STORAGE_KEY = storedAt('ColorByDigit_groups')
export const ADDED_PRELOADS_STORAGE_KEY = storedAt('ColorByDigit_addedPreloads')
const ADDED_EACH_DIGIT_STORAGE_KEY = storedAt('ColorByDigit_addedEachDigit')
// Saved profiles with the one-time adds (Entropic and Modular, then Each digit) already done, so a test sees exactly the profiles it planted.
/** @type {(state: unknown) => Record<string, unknown>} */
export const savedProfiles = (state) => ({ [PROFILES_STORAGE_KEY]: state, [ADDED_PRELOADS_STORAGE_KEY]: true, [ADDED_EACH_DIGIT_STORAGE_KEY]: true })
// The mode: coloring on or off, and the Cell and Digit ticks.
export const MODE_KEY = COLOR_BY_DIGIT_MODE_KEY
export const MODE_STORAGE_KEY = COLOR_BY_DIGIT_MODE_STORAGE_KEY
// The mode as the script saves it, by the word the button shows for it; Off with Cell ticked, as a fresh install turned off has it.
export const SAVED_MODE = {
  Cell: COLOR_BY_DIGIT_CELL_MODE,
  Digit: { on: true, cell: false, digit: true },
  Both: { on: true, cell: true, digit: true },
  Off: { on: false, cell: true, digit: false }
}
// The same by the mode's lower-case name, as the suites that loop over the modes name them.
/** @type {(name: string) => { on: boolean, cell: boolean, digit: boolean }} */
export const savedModeOf = (name) => SAVED_MODE[name[0].toUpperCase() + name.slice(1)]
// The mode word saved before the ticks, and auto mode's on/off from before that: read for the starting mode when no mode is saved.
export const MODE_WORD_KEY = 'ColorByDigit_mode'
export const MODE_WORD_STORAGE_KEY = storedAt(MODE_WORD_KEY)
export const AUTO_KEY = 'ColorByDigit_auto'
export const AUTO_STORAGE_KEY = storedAt(AUTO_KEY)
// PLANTED_PROFILES's profiles with the mode saved Off, so nothing is colored until a test says so.
export const PLANTED_OFF = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.Off }

export const BUTTON = COLOR_BY_DIGIT_BUTTON
export const EDITOR = COLOR_BY_DIGIT_DIALOG.editor
export const ARROW = `${BUTTON} [data-role="menu"]`
export const MENU = '#color-by-digit-menu'

// Opens Color by Digit's settings dialog and the button's pulldown menu.
/** @type {(p: Page) => Promise<void>} */
export const openEditorOn = (p) => COLOR_BY_DIGIT_DIALOG.open(p)
/** @param {Page} p */
export async function openMenuOn (p) {
  await p.click(ARROW)
  await p.locator(MENU).waitFor({ state: 'visible' })
}

// What the suites read off one page, bound to it: the session's page `p` in, its shared readers out. A suite adds its own on top.
/** @param {Page} p */
export const tools = (p) => ({
  read: (fn, arg) => p.evaluate(fn, arg),
  label: () => labelOn(p),
  cellsState: () => cellsStateOn(p),
  coloredCount: () => coloredCountOn(p),
  getState: async () => savedState(await p.evaluate((key) => Framework.getData(key), PROFILES_KEY)),
  undo: () => p.click('#control-undo'),
  // The dialog's profile rows, by name in order, and which one is selected.
  rowNames: () => p.$$eval(PROFILE_ROWS, (rows) => rows.map((r) => r.getAttribute('aria-label'))),
  selectedRow: () => p.$$eval(PROFILE_ROWS, (es) => es.findIndex((e) => e.getAttribute('aria-checked') === 'true'))
})

// '' for a digit in no group.
/** @type {(p: Page) => Promise<Record<string, string>>} */
export const paintedKeys = (p) => p.$$eval(`${EDITOR} button[data-act=digit]`, (es) => Object.fromEntries(es.map((/** @type {HTMLElement} */ e) => [e.dataset.digit, e.dataset.key])))

/** @param {Page} p */
export async function groupCountOn (p) {
  return new Set(Object.values(await paintedKeys(p)).filter(Boolean)).size
}

// How long a "nothing happened" check watches. A fixed sleep is correct only here.
const QUIET_MS = 500

/**
 * @template T
 * @param {() => T | Promise<T>} read
 * @returns {Promise<T[]>}
 */
export async function watch (read) {
  const seen = [JSON.stringify(await read())]
  const deadline = Date.now() + QUIET_MS
  while (Date.now() < deadline) {
    await sleep(POLL_MS)
    const now = JSON.stringify(await read())
    if (now !== seen[seen.length - 1]) seen.push(now)
  }
  return seen.map((s) => JSON.parse(s))
}

// A page with `script` injected at `mode` (live/session.mjs decides when). `saved` maps a localStorage key to a JSON value, written before
// the page's own scripts run and only while the key is absent, so a reload keeps what was saved. `force` is written every load.
// `also` is the text of other scripts, injected after it. With neither, the page starts with PLANTED_PROFILES saved as the profiles and the mode saved Off. Returns once the script's button shows;
// a script without the button (`buttonExpected` false: SudokuPad lacks what adds it) waits for nothing of its own.
/**
 * @param {import('playwright').Browser} browser
 * @param {string} script
 * @param {{ saved?: Record<string, unknown>, force?: Record<string, unknown>, contextOptions?: import('playwright').BrowserContextOptions, mode?: string, buttonExpected?: boolean, seed?: (p: Page, errors: string[]) => unknown, expectedSkips?: RegExp[], also?: string[] }} [options]
 */
export async function openSession (browser, script, { saved = PLANTED_OFF, force = {}, contextOptions = {}, mode = 'after-start', buttonExpected = true, seed = async () => {}, expectedSkips, also = [] } = {}) {
  const entries = (/** @type {Record<string, unknown>} */ object) => Object.entries(object).map(([key, value]) => [key, JSON.stringify(value)])
  const opened = await openWith(browser, [script, ...also].map((code) => ({ code })), {
    contextOptions,
    expectedSkips,
    mode,
    seed: async (page, errors) => {
      await seed(page, errors)
      await page.addInitScript((list) => {
        list.forEach(([key, value]) => { if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value) })
      }, entries(saved))
      await page.addInitScript((list) => list.forEach(([key, value]) => window.localStorage.setItem(key, value)), entries(force))
    }
  })
  if (buttonExpected) await opened.p.locator(BUTTON).waitFor({ state: 'visible' })
  return opened
}

// Reloads the page opened by `openSession` and returns once the script's button shows again. A script injected at document-idle
// stays registered through the reload, so that mode names none.
/** @param {Page} p @param {string} script @param {string} [mode] */
export async function reloadSession (p, script, mode = 'after-start') {
  await reloadWith(p, mode === 'document-idle' ? [] : [{ code: script }], { mode })
  await p.locator(BUTTON).waitFor({ state: 'visible' })
}

/** @type {(p: Page) => Promise<string>} */
export const wordOn = (p) => p.locator(`${BUTTON} [data-role="mode"]`).textContent()
/** @type {(p: Page) => Promise<Record<'word' | 'chips' | 'arrow', { left: number, right: number, top: number, bottom: number }>>} */
export const buttonBoxesOn = (p) => p.locator(BUTTON).evaluate((button) => {
  const box = (selector) => { const r = button.querySelector(selector).getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
  return { word: box('[data-role="mode"]'), chips: box('svg[data-role="chips"]'), arrow: box('[data-role="menu"]') }
})

// A profile row's top-left corner in the dialog, clear of its drag handle.
export const ROW_CORNER = { position: { x: 2, y: 2 } }

/** @type {(p: Page) => Promise<{ cells: string[][], outline: string }>} */
export const chipLookOn = (p) => p.locator(`${BUTTON} svg[data-role="chips"]`).evaluate((run) => ({
  cells: [...run.querySelectorAll('[data-role="chip"]')].map((g) => [window.getComputedStyle(g.querySelector('rect:not([data-role="chip-base"])')).fill, window.getComputedStyle(g.querySelector('text')).fill]),
  outline: window.getComputedStyle(run.querySelector(':scope > rect[fill="none"]')).stroke
}))

// Where every press on the button lands: on the button proper, left of and above the arrow box.
/** @param {Page} p */
export async function buttonPoint (p) {
  const box = await p.locator(BUTTON).boundingBox()
  return { x: box.x + box.width * 0.3, y: box.y + box.height * 0.6 }
}

// One press on the button, which turns coloring on or off, and the word it should then show.
/** @param {Page} p @param {string} want */
export async function pressTo (p, want) {
  const { x, y } = await buttonPoint(p)
  await p.mouse.click(x, y)
  assert.equal(await settle(() => labelOn(p), want), want)
}

// The settings dialog's mode checkboxes: On, Cell and Digit.
/** @type {(box: string) => string} */
export const modeTick = (box) => `${EDITOR} input[data-role="mode-tick"][data-box="${box}"]`
/** @type {(p: Page) => Promise<Record<string, boolean>>} */
export const modeTicksOn = (p) => p.$$eval(`${EDITOR} input[data-role="mode-tick"]`, (es) => Object.fromEntries(es.map((/** @type {HTMLInputElement} */ e) => [e.dataset.box, e.checked])))

// Ticks the open dialog's checkboxes as SAVED_MODE's `word` has them. Ticks go on before any comes off, since the last ticked box refuses to untick.
/** @param {Page} p @param {string} word */
export async function tickMode (p, word) {
  const want = SAVED_MODE[word]
  for (const box of ['cell', 'digit', 'on'].sort((a, b) => Number(want[b]) - Number(want[a]))) await p.locator(modeTick(box)).setChecked(want[box])
}

// The profile menu's Cell and Digit checkboxes, each read from its aria-checked and its box, which must agree.
/** @type {(box: string) => string} */
export const menuTick = (box) => `${MENU} [data-act="tick"][data-box="${box}"]`
/** @type {(p: Page) => Promise<Record<string, boolean>>} */
export const menuTicksOn = (p) => p.$$eval(`${MENU} [data-act="tick"]`, (es) => Object.fromEntries(es.map((/** @type {HTMLElement} */ e) => {
  const ticked = e.getAttribute('aria-checked') === 'true'
  if (ticked !== /** @type {HTMLInputElement} */ (e.querySelector('input[type=checkbox]')).checked) throw new Error(`${e.dataset.box}: aria-checked and the box disagree`)
  return [e.dataset.box, ticked]
})))

// A click on the open menu's `box` checkbox; the menu stays open, ticked as `want` (`{ cell, digit }`) after it.
/** @param {Page} p @param {string} box @param {Record<string, boolean>} want */
export async function tickMenuOn (p, box, want) {
  await p.click(menuTick(box))
  assert.deepEqual(await settle(() => menuTicksOn(p), want), want)
  assert.equal(await p.locator(MENU).isVisible(), true, 'the menu stays open after a tick')
}

// Sets the mode to the one the button shows as `word` through the dialog's checkboxes and Save, the way a press cannot reach every mode.
/** @param {Page} p @param {string} word */
export async function modeTo (p, word) {
  await openEditorOn(p)
  await tickMode(p, word)
  await closeDialogWith(p, 'Save', EDITOR)
  assert.equal(await settle(() => labelOn(p), word), word)
}

/** @type {(p: Page) => Promise<number>} */
export const coloredCountOn = (p) => p.evaluate(() => [].concat(Framework.app.puzzle.cells).flat(Infinity).filter((c) => (c.colours || []).length).length)
/** @type {(p: Page) => Promise<number>} */
export const givensColoredOn = (p) => p.evaluate(() => [].concat(Framework.app.puzzle.cells).flat(Infinity).filter((c) => c.given && (c.colours || []).length).length)
/** @type {(p: Page) => Promise<string[][]>} */
export const cellColorsOn = (p) => p.evaluate(() => [].concat(Framework.app.puzzle.cells).flat(Infinity).map((c) => [...(c.colours || [])]))
// The digit in r1c3, the empty cell the suites type in.
/** @type {(p: Page) => Promise<string | null>} */
export const r1c3DigitOn = (p) => p.evaluate(() => Framework.app.grid.getCell(0, 2).propGet('normal') ?? null)
/** @type {(p: Page) => Promise<any>} */
export const savedModeOn = (p) => p.evaluate((key) => Framework.getData(key), MODE_KEY)

// The solver's own colors: a 4 entered at r1c3, then Odd/Even's keys 1 and 2 by hand on a given, on that 4 (its own group's color)
// and on an empty cell. Returns every cell's colors.
/** @param {Page} p */
export async function paintByHandOn (p) {
  await selectCell(p, 0, 2); await p.keyboard.press('4')
  assert.equal(await settle(() => p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), '4'), '4')
  await colorCell(p, [0, 0], '2')
  await colorCell(p, [0, 2], '2')
  await colorCell(p, [1, 1], '1')
  const painted = await cellColorsOn(p)
  assert.equal(painted.filter((c) => c.length).length, 3)
  return painted
}

// SudokuPad's own color for an entered digit or a mark, read off the page with no script installed.
export const DEFAULT_FILL = 'rgb(29, 106, 229)'

const rgbOf = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`

/** @type {(p: Page, key: string | number) => Promise<string>} */
export const paletteColorOn = (p, key) => p.evaluate((key) => {
  const probe = document.createElement('span')
  probe.style.color = window.getComputedStyle(document.documentElement).getPropertyValue(`--cell-color-${key}`).trim()
  document.body.appendChild(probe)
  const color = window.getComputedStyle(probe).color
  probe.remove()
  return color
}, key)
// The shade a digit of a group on a color shows (`shadeOf`), on palette key `key` (`shadeOn`), and in Both on a cell of palette key
// `cellKey` (`shadeInCell`). The shade's math is the unit tests'; the caller passes the script's own exports, since these fixtures
// import nothing from the script (ADR 0001).
/** @param {{ darkenColor: (rgb: any) => string, parseColor: (color: string) => any, shadeOnCell?: (shade: string, under: any) => string }} script */
export function shadeReaders ({ darkenColor, parseColor, shadeOnCell }) {
  const shadeOf = (color) => rgbOf(darkenColor(parseColor(color)))
  return {
    shadeOf,
    shadeOn: async (p, key) => shadeOf(await paletteColorOn(p, key)),
    shadeInCell: async (p, key, cellKey) => rgbOf(shadeOnCell(darkenColor(parseColor(await paletteColorOn(p, key))), parseColor(await paletteColorOn(p, cellKey))))
  }
}

// `conflict` picks marks in SudokuPad's conflict state; entered digits never get one.
/** @type {(p: Page, property: string, place: string, digit: string, conflict?: boolean) => Promise<string[]>} */
export const styleOn = (p, property, place, digit, conflict = false) => p.evaluate(([property, place, digit, conflict]) => {
  const sel = {
    given: '#cell-givens text.cell-given',
    entered: '#cell-values text.cell-value',
    corner: '#cell-pencilmarks text.cell-pencilmark',
    centre: '#cell-candidates tspan'
  }[place]
  return [...document.querySelectorAll(sel)]
    .filter((e) => (place === 'given' || place === 'entered' ? e.textContent.trim() : e.dataset.val) === digit)
    .filter((e) => e.classList.contains('conflict') === conflict)
    .map((e) => window.getComputedStyle(e)[property])
}, /** @type {[property: string, place: string, digit: string, conflict: boolean]} */ ([property, place, digit, conflict]))
/** @type {(p: Page, place: string, digit: string, conflict?: boolean) => () => Promise<string[]>} */
export const allFillsOn = (p, place, digit, conflict) => async () => [...new Set(await styleOn(p, 'fill', place, digit, conflict))]

export const PROFILE_ROWS = `${EDITOR} [data-role=profile-row]`
export const PROFILE_NAME_FIELD = `${EDITOR} [data-role=profile-name]`
// How far past a row's middle a drag ends to land beyond it.
const DROP_PAST_MIDDLE_PX = 8

// A row's × shows only while its row is hovered or selected, so the pointer goes onto the row first.
/** @type {(p: Page, n: number) => Promise<void>} */
export const deleteProfileRow = async (p, n) => {
  await p.hover(`${PROFILE_ROWS}:nth-child(${n})`, ROW_CORNER)
  await p.click(`${PROFILE_ROWS}:nth-child(${n}) button[data-act=delete]`)
}

/** @type {(groups: Group[], digit: string | number) => string} */
export const keyOf = (groups, digit) => (groups.find((g) => g.digits.includes(String(digit))) || {}).key

/** @type {(p: Page) => Promise<{ r: number, c: number, given: any, value: any, colours: string[], corner: string[] }[]>} */
export const cellsStateOn = (p) => p.evaluate(() => [].concat(Framework.app.puzzle.cells).flat(Infinity).map((c) => ({ r: c.row, c: c.col, given: c.given, value: c.value, colours: [...(c.colours || [])], corner: [...(c.pencilmarks || [])] })))

/** @param {Page} p @param {(cell: { r: number, c: number, given: any, value: any, colours: string[], corner: string[] }) => unknown} expected */
export async function wrongColorCountOn (p, expected) {
  return (await cellsStateOn(p)).filter((x) => JSON.stringify(x.colours) !== JSON.stringify(expected(x))).length
}

// How many cells hold a color other than their digit's group color in `groups`: a given or an entered digit takes its group's key, an empty cell none.
/** @type {(p: Page, groups: Group[]) => Promise<number>} */
export const wrongCountOn = (p, groups) => wrongColorCountOn(p, (x) => {
  const digit = String(x.given || x.value || '')
  return digit === '' ? [] : [keyOf(groups, digit)]
})

// Where a drag of the handle of row `from` starts and ends, each as [x, y]: the end is just past the middle of row `to`, where the dragged row lands beyond it.
/** @param {Page} p @param {number} from @param {number} to @returns {Promise<{ start: [number, number], end: [number, number] }>} */
export async function profileDragPoints (p, from, to) {
  await p.locator(PROFILE_ROWS).first().scrollIntoViewIfNeeded()
  const start = middleOf(await p.locator(`${PROFILE_ROWS} [data-role=handle]`).nth(from).boundingBox())
  const [x, y] = middleOf(await p.locator(PROFILE_ROWS).nth(to).boundingBox())
  return { start, end: [x, y + (to > from ? DROP_PAST_MIDDLE_PX : -DROP_PAST_MIDDLE_PX)] }
}

/** @param {Page} p @param {number} from @param {number} to */
export async function dragProfileRow (p, from, to) {
  const { start: [x, startY], end: [, target] } = await profileDragPoints(p, from, to)
  // A list longer than its area is first scrolled to the row dragged, and once the row is held, to the place it goes.
  const handle = p.locator(`${PROFILE_ROWS} [data-role=handle]`).nth(from)
  await handle.scrollIntoViewIfNeeded()
  const [, y] = middleOf(await handle.boundingBox())
  await p.mouse.move(x, y)
  await p.mouse.down()
  const scrolled = await p.locator(PROFILE_LIST).evaluate((list, wanted) => {
    const before = list.scrollTop
    const outer = list.getBoundingClientRect()
    if (wanted < outer.top || wanted > outer.bottom) list.scrollTop += wanted - (outer.top + outer.bottom) / 2
    return list.scrollTop - before
  }, target + y - startY)
  const endY = target + y - startY - scrolled
  await p.mouse.move(x, (y + endY) / 2, { steps: 4 })
  await p.mouse.move(x, endY, { steps: 4 })
  await p.mouse.up()
}

// The most profiles Color by Digit holds.
export const MAX_PROFILES = 20
export const PROFILE_LIST = `${EDITOR} [data-role=profile-list]`
// Past the list's edge, where a held drag scrolls it.
const PAST_EDGE_PX = 20

// Drags row `from` by its handle to the list's first or last place: the pointer is held past that edge until the list has scrolled all the way, then let go.
/** @param {Page} p @param {number} from @param {'top' | 'bottom'} end @param {{ release?: boolean }} [options] */
export async function dragProfileRowToEnd (p, from, end, { release = true } = {}) {
  const handle = p.locator(`${PROFILE_ROWS} [data-role=handle]`).nth(from)
  await handle.scrollIntoViewIfNeeded()
  const [x, y] = middleOf(await handle.boundingBox())
  const list = await p.locator(PROFILE_LIST).boundingBox()
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x, end === 'top' ? list.y - PAST_EDGE_PX : list.y + list.height + PAST_EDGE_PX, { steps: 4 })
  await p.waitForFunction(([selector, top]) => {
    const el = document.querySelector(selector)
    return top ? el.scrollTop === 0 : el.scrollTop >= el.scrollHeight - el.clientHeight - 1
  }, /** @type {const} */ ([PROFILE_LIST, end === 'top']))
  if (release) await p.mouse.up()
}

// Types `text` over the selected profile's name with real key presses (an empty `text` deletes it): SudokuPad listens for keys on the page, and a digit or letter must reach the field.
/** @param {Page} p @param {string} text */
export async function typeProfileName (p, text) {
  await p.locator(PROFILE_NAME_FIELD).press('Control+a')
  if (text === '') await p.locator(PROFILE_NAME_FIELD).press('Backspace')
  else await p.locator(PROFILE_NAME_FIELD).pressSequentially(text)
}

// Saves the Odd/Even profile in Cell mode before the page loads, so odd digits take one color and even digits another.
/** @type {(p: Page) => Promise<unknown>} */
export const plantOddEvenCells = (p) => {
  const entries = Object.entries({ ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.Cell }).map(([k, v]) => [k, JSON.stringify(v)])
  return p.addInitScript((list) => list.forEach(([k, v]) => window.localStorage.setItem(k, v)), entries)
}
