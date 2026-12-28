/* global Framework */
// Not a check itself, so `live/**/*.live.mjs` skips it.
// The keys are typed out here, not imported from the script (docs/adr/0001-live-tests-type-storage-keys.md).

import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { reloadWith, openWith } from '../session.mjs'
import { CLASSIC_GRID } from '../puzzles.mjs'
import { AUTO_COLOR_CELLS_BUTTON, AUTO_COLOR_CELLS_ON, AUTO_COLOR_CELLS_DIALOG, AUTO_COLOR_CELLS_MODE_KEY, AUTO_COLOR_CELLS_MODE_STORAGE_KEY, cellColorsOf, group, labelOn, ODD_EVEN, shownColorsOf } from '../scripts.mjs'
import { POLL_MS, settle } from '../settle.mjs'
import { middleOf } from '../input.mjs'
import { savedState } from '../settings.mjs'
import { colorCell, selectCell } from '../board.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {{ key: string, digits: string[] }} Group */

// Must match the board built by puzzle-url.txt; the 'the board holds the givens' test in auto-color-cells.live.mjs checks it.
export const GIVENS = CLASSIC_GRID
export const GIVEN_COUNT = [...GIVENS].filter((d) => d !== '0').length

export { group, labelOn, ODD_EVEN }

// Low/5/High as older installs saved it (keys 1, 5, 9).
export const LOW_FIVE_HIGH = [group('1', ['0', '1', '2', '3', '4']), group('5', ['5']), group('9', ['6', '7', '8', '9'])]
// As a fresh install preloads it now (keys 6, 5, q).
export const PRELOADED_LOW_FIVE_HIGH = [group('6', ['0', '1', '2', '3', '4']), group('5', ['5']), group('q', ['6', '7', '8', '9'])]

export const PLANTED_PROFILES = { profiles: [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Low/5/High', groups: LOW_FIVE_HIGH }], active: 0 }

// Framework.setData stores a key with the site's own prefix in front.
const storedAt = (key) => `svencodes_${key}`
export const PROFILES_KEY = 'ColorByDigit_profiles'
export const PROFILES_STORAGE_KEY = storedAt(PROFILES_KEY)
export const LEGACY_STORAGE_KEY = storedAt('ColorByDigit_groups')
export const ADDED_PRELOADS_STORAGE_KEY = storedAt('ColorByDigit_addedPreloads')
const ADDED_EACH_DIGIT_STORAGE_KEY = storedAt('ColorByDigit_addedEachDigit')
// Saved profiles with the one-time adds (Entropic and Modular, then Each digit) already done, so a test sees exactly the profiles it planted.
/** @type {(state: unknown) => Record<string, unknown>} */
export const savedProfiles = (state) => ({ [PROFILES_STORAGE_KEY]: state, [ADDED_PRELOADS_STORAGE_KEY]: true, [ADDED_EACH_DIGIT_STORAGE_KEY]: true })
export const MODE_KEY = AUTO_COLOR_CELLS_MODE_KEY
export const MODE_STORAGE_KEY = AUTO_COLOR_CELLS_MODE_STORAGE_KEY
export const SAVED_MODE = { On: AUTO_COLOR_CELLS_ON, Off: { on: false } }
/** @type {(name: string) => { on: boolean }} */
export const savedModeOf = (name) => SAVED_MODE[name[0].toUpperCase() + name.slice(1)]
// The ticks saved with only Digit ticked, while the script also colored digits: they read as off.
export const OLD_DIGIT_TICKS = { on: true, cell: false, digit: true }
// Auto mode's on/off, from before the mode word and the ticks.
export const AUTO_KEY = 'ColorByDigit_auto'
export const AUTO_STORAGE_KEY = storedAt(AUTO_KEY)
export const PLANTED_OFF = { ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.Off }

export const BUTTON = AUTO_COLOR_CELLS_BUTTON
export const EDITOR = AUTO_COLOR_CELLS_DIALOG.editor
export const ARROW = `${BUTTON} [data-role="menu"]`
export const MENU = '#color-by-digit-menu'

/** @type {(p: Page) => Promise<void>} */
export const openEditorOn = (p) => AUTO_COLOR_CELLS_DIALOG.open(p)
/** @param {Page} p */
export async function openMenuOn (p) {
  await p.click(ARROW)
  await p.locator(MENU).waitFor({ state: 'visible' })
}
/** @param {Page} p */
export async function closeMenuOn (p) {
  await p.keyboard.press('Escape')
  await p.locator(MENU).waitFor({ state: 'detached' })
}
/** @param {Page} p @param {number} index */
export async function pickProfileOn (p, index) {
  await openMenuOn(p)
  await p.click(`${MENU} [data-act=pick][data-index="${index}"]`)
  await p.locator(MENU).waitFor({ state: 'detached' })
}

/** @param {Page} p */
export const tools = (p) => ({
  read: (fn, arg) => p.evaluate(fn, arg),
  label: () => labelOn(p),
  cellsState: () => cellsStateOn(p),
  coloredCount: () => coloredCountOn(p),
  getState: async () => savedState(await p.evaluate((key) => Framework.getData(key), PROFILES_KEY)),
  undo: () => p.click('#control-undo'),
  rowNames: () => p.$$eval(PROFILE_ROWS, (rows) => rows.map((r) => r.getAttribute('aria-label'))),
  selectedRow: () => p.$$eval(PROFILE_ROWS, (es) => es.findIndex((e) => e.getAttribute('aria-checked') === 'true'))
})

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

// `saved` is written before the page's own scripts run and only while a key is absent, so a reload keeps what was saved; `force` is written every load.
// With neither, the page starts with PLANTED_PROFILES and the mode saved Off. Returns once the script's button shows, unless `buttonExpected` is false.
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

// A script injected at document-idle stays registered through the reload, so that mode names none.
/** @param {Page} p @param {string} script @param {string} [mode] */
export async function reloadSession (p, script, mode = 'after-start') {
  await reloadWith(p, mode === 'document-idle' ? [] : [{ code: script }], { mode })
  await p.locator(BUTTON).waitFor({ state: 'visible' })
}

// A row's left edge, clear of its drag handle and below its rounded corner, which Firefox hit-tests at a whole pixel.
export const ROW_CORNER = { position: { x: 2, y: 8 } }

/** @type {(p: Page) => Promise<{ cells: string[][], outline: string, outlineFill: string }>} */
export const chipLookOn = (p) => p.locator(`${BUTTON} svg[data-role="chips"]`).evaluate((run) => {
  const outline = window.getComputedStyle(run.querySelector(':scope > rect[fill="none"]'))
  return {
    cells: [...run.querySelectorAll('[data-role="chip"]')].map((g) => [window.getComputedStyle(g.querySelector('rect:not([data-role="chip-base"])')).fill, window.getComputedStyle(g.querySelector('text')).fill]),
    outline: outline.stroke,
    outlineFill: outline.fill
  }
})

/** @param {Page} p */
export async function buttonPoint (p) {
  const box = await p.locator(BUTTON).boundingBox()
  return { x: box.x + box.width * 0.3, y: box.y + box.height * 0.6 }
}

/** @param {Page} p @param {string} want */
export async function pressTo (p, want) {
  const { x, y } = await buttonPoint(p)
  await p.mouse.click(x, y)
  assert.equal(await settle(() => labelOn(p), want), want)
}

export const NOTHING_TO_PASTE = 'Nothing to paste: the text holds none of this script\'s settings.'

/** @param {Page} p @param {string} word */
export async function modeTo (p, word) {
  if (await labelOn(p) !== word) await pressTo(p, word)
}

/** @type {(p: Page) => Promise<number>} */
export const coloredCountOn = async (p) => (await shownColorsOf(p)).filter((colours) => colours.length).length
/** @type {(p: Page) => Promise<number>} */
export const givensColoredOn = async (p) => (await cellsStateOn(p)).filter((c) => c.given && c.colours.length).length
/** @type {(p: Page, index: number, keys: string[]) => Promise<void>} */
export const toggleColorsOn = (p, index, keys) => p.evaluate(({ at, list }) => {
  const a = Framework.app
  a.deselect()
  a.select([[].concat(a.puzzle.cells).flat(Infinity)[at]])
  list.forEach((key) => a.act({ type: 'colour', arg: key }))
  a.deselect()
}, { at: index, list: keys })

// What the board shows on each cell, and of that what the player put there, which SudokuPad saves and undoes.
export const cellColorsOn = shownColorsOf
/** @type {(p: Page) => Promise<string[][]>} */
export const playerColorsOn = async (p) => (await cellColorsOf(p)).player
/** @type {(p: Page) => Promise<string | null>} */
export const r1c3DigitOn = (p) => p.evaluate(() => Framework.app.grid.getCell(0, 2).propGet('normal') ?? null)
/** @type {(p: Page) => Promise<any>} */
export const savedModeOn = (p) => p.evaluate((key) => Framework.getData(key), MODE_KEY)

/** @param {Page} p */
export async function paintByHandOn (p) {
  await selectCell(p, 0, 2); await p.keyboard.press('4')
  assert.equal(await settle(() => p.evaluate(() => String(Framework.app.grid.getCell(0, 2).value)), '4'), '4')
  await colorCell(p, [0, 0], '2')
  await colorCell(p, [0, 2], '2')
  await colorCell(p, [1, 1], '1')
  const painted = await playerColorsOn(p)
  assert.equal(painted.filter((c) => c.length).length, 3)
  return painted
}

// SudokuPad's own color for an entered digit or a mark, read off the page with no script installed.
export const DEFAULT_FILL = 'rgb(29, 106, 229)'

/** @type {(p: Page, key: string | number) => Promise<string>} */
export const paletteColorOn = (p, key) => p.evaluate((key) => {
  const probe = document.createElement('span')
  probe.style.color = window.getComputedStyle(document.documentElement).getPropertyValue(`--cell-color-${key}`).trim()
  document.body.appendChild(probe)
  const color = window.getComputedStyle(probe).color
  probe.remove()
  return color
}, key)
// `conflict` picks marks in SudokuPad's conflict state; entered digits never get one.
/** @type {(p: Page, property: string, place: string, digit: string, conflict?: boolean) => Promise<string[]>} */
const styleOn = (p, property, place, digit, conflict = false) => p.evaluate(([property, place, digit, conflict]) => {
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
const DROP_PAST_MIDDLE_PX = 8

// A row's × shows only while its row is hovered or selected, so the pointer goes onto the row first.
/** @type {(p: Page, n: number) => Promise<void>} */
export const deleteProfileRow = async (p, n) => {
  await p.hover(`${PROFILE_ROWS}:nth-child(${n})`, ROW_CORNER)
  await p.click(`${PROFILE_ROWS}:nth-child(${n}) button[data-act=delete]`)
}

/** @type {(groups: Group[], digit: string | number) => string} */
const keyOf = (groups, digit) => (groups.find((g) => g.digits.includes(String(digit))) || {}).key

// `colours` is what the cell shows (`cellColorsOn`).
/** @type {(p: Page) => Promise<{ r: number, c: number, given: any, value: any, colours: string[], corner: string[] }[]>} */
export const cellsStateOn = async (p) => {
  const cells = await p.evaluate(() => Framework.app.puzzle.cells.map((c) => ({ r: c.row, c: c.col, given: c.given, value: c.value, corner: [...(c.pencilmarks || [])] })))
  const colors = await cellColorsOn(p)
  return cells.map((cell, i) => ({ ...cell, colours: colors[i] }))
}

/** @param {Page} p @param {(cell: { r: number, c: number, given: any, value: any, colours: string[], corner: string[] }) => unknown} expected */
export async function wrongColorCountOn (p, expected) {
  return (await cellsStateOn(p)).filter((x) => JSON.stringify(x.colours) !== JSON.stringify(expected(x))).length
}

/** @type {(p: Page, groups: Group[]) => Promise<number>} */
export const wrongCountOn = (p, groups) => wrongColorCountOn(p, (x) => {
  const key = keyOf(groups, String(x.given || x.value || ''))
  return key === undefined ? [] : [key]
})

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

export const MAX_PROFILES = 20
export const PROFILE_LIST = `${EDITOR} [data-role=profile-list]`
const PAST_EDGE_PX = 20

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

// Real key presses: SudokuPad listens for keys on the page, and a digit or letter must reach the field.
/** @param {Page} p @param {string} text */
export async function typeProfileName (p, text) {
  await p.locator(PROFILE_NAME_FIELD).press('Control+a')
  if (text === '') await p.locator(PROFILE_NAME_FIELD).press('Backspace')
  else await p.locator(PROFILE_NAME_FIELD).pressSequentially(text)
}

/** @type {(p: Page) => Promise<unknown>} */
export const plantOddEvenCells = (p) => {
  const entries = Object.entries({ ...savedProfiles(PLANTED_PROFILES), [MODE_STORAGE_KEY]: SAVED_MODE.On }).map(([k, v]) => [k, JSON.stringify(v)])
  return p.addInitScript((list) => list.forEach(([k, v]) => window.localStorage.setItem(k, v)), entries)
}
