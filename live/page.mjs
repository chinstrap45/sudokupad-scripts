// Not a check itself, so `live/**/*.live.mjs` skips it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LOAD_MS, puzzleUrl, routeSudokuPad, routeStubs, START } from './cache.mjs'
import { guardId } from '../sync-lib.js'
import { SCRIPT_FILES, scriptSource } from './session.mjs'
import { settle } from './settle.mjs'

export { START }

export const PUZZLE_URL = puzzleUrl()

// The key the scripts' guard keeps the shared error log under, read from the shared module so a test cannot drift from it.
export const ERROR_LOG_KEY = /const ERROR_LOG_KEY = '([^']+)'/.exec(readFileSync(new URL('../lib/sudokupad.js', import.meta.url), 'utf8'))[1]

// The injection times a check can ask for (`live/session.mjs` injects at them): a script that waits on SudokuPad's own startup behaves differently at each.
export const MODES = ['document-idle', 'before-start', 'after-start']

export const VIEWPORT = { width: 1200, height: 900 }

// The picture options (live/README.md § Looking at SudokuPad): the one set every visual check looks at a page with, so two looks at the same thing compare.
// `PICTURE_CONTEXT` is what every context the harness opens is made with (one viewport, a device scale of 1, the light color scheme, so SudokuPad's own dark mode is off);
// `PICTURE_SETTINGS` is the whole of SudokuPad's saved settings on a harness page (peeking Sven off, every other setting at its default); `readyForPicture` and `pictureOf` quiet a page before a picture.
export const PICTURE_CONTEXT = { viewport: VIEWPORT, deviceScaleFactor: 1, colorScheme: 'light' }
export const PICTURE_SETTINGS = { hidesvenpeek: true }
const FRAMEWORK_MS = 30000

// A line a script logs when it turns a feature off because SudokuPad has no internal it needs or changed
// (`<script>: <feature> skipped because SudokuPad has no <internal>` or `... changed:`, lib/sudokupad.js).
// The ids are the ones each script hands its guard, read from its source, so a new script is matched without an edit here.
// Built on first use: session.mjs imports this module, so SCRIPT_FILES is not yet set while this one loads.
let skipLine
const isSkipLine = (text) => {
  skipLine ??= new RegExp(`^(?:${SCRIPT_FILES.map((file) => guardId(scriptSource(file))).join('|')}): .* skipped because SudokuPad (?:has no|changed)`)
  return skipLine.test(text)
}

// Collects into `errors` every skip line a script logs, of any console type, so a test that asserts `errors`
// is empty fails when a script lost a feature. A line an `expectedSkips` pattern matches is the suite's own: it
// planted that break on purpose and checks the line itself.
export const collectSkipLines = (page, errors, expectedSkips = []) => {
  page.on('console', (m) => {
    const text = m.text()
    if (isSkipLine(text) && !expectedSkips.some((re) => re.test(text))) errors.push(`console.${m.type() === 'warning' ? 'warn' : m.type()}: ${text}`)
  })
}

// Collects into `warned` the text of every console warning the page logs that `pattern` matches (every warning, with no pattern). The one warning capture of the
// live suites: a suite that checks a script warned, or warned once, reads `warned`.
export const collectWarnings = (page, warned, pattern = /(?:)/) => {
  page.on('console', (m) => { if (m.type() === 'warning' && pattern.test(m.text())) warned.push(m.text()) })
}

// Collects into `errors` every uncaught page error as its stack (which starts with the name and message), so a suite that
// asserts `errors` is empty prints where the error came from when it fails.
export const collectPageErrors = (page, errors) => {
  page.on('pageerror', (e) => errors.push(e?.stack || String(e)))
}

// Plants PICTURE_SETTINGS on every later page of `target` (a page or a context): it merges them into the settings blob
// SudokuPad itself saves (`Framework.setData('settings')`, the `svencodes_settings` key), before the page's scripts run, so they are
// there on a load, a reload and a second page, as they are after a user ticks them. A visual check never carries the mascot (live/README.md § Peeking Sven).
export const hideSvenPeek = (target) => target.addInitScript((picture) => {
  if (window.location.hostname !== 'sudokupad.app') return
  let settings = {}
  try { settings = JSON.parse(window.localStorage.getItem('svencodes_settings')) || {} } catch { /* an unreadable blob is replaced */ }
  window.localStorage.setItem('svencodes_settings', JSON.stringify({ ...settings, ...picture }))
}, PICTURE_SETTINGS)

// How long the page's animations and transitions get to finish before a picture; one that never ends (an infinite loop) is not waited for.
const QUIET_MS = 5000

// Quiets a page for a picture: no dialog, nothing selected, no focus, the mouse off every control (so nothing is hovered and no tooltip shows),
// and every animation and transition finished. Throws when a dialog is still open after Escape.
export async function readyForPicture (p) {
  await p.keyboard.press('Escape')
  await p.evaluate(() => {
    Framework.app.deselect()
    document.activeElement?.blur?.()
  })
  await p.mouse.move(0, 0)
  await p.waitForFunction(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
    .map((a) => a.finished)).then(() => true), null, { timeout: QUIET_MS })
  assert.equal(await p.locator('.dialog').count(), 0, 'a dialog is still open: close it before the picture')
}

// The picture of `p`, or of the first element `selector` matches, written to `path`, once the page is quiet (`readyForPicture`).
export async function pictureOf (p, { path, selector }) {
  await readyForPicture(p)
  await (selector === undefined ? p : p.locator(selector).first()).screenshot({ path, animations: 'disabled', caret: 'hide' })
}

// A `url` loads that puzzle from sudokupad.app itself, so only the trackers and the solve counter are stubbed and no recording is served.
export async function newPage (context, { expectedSkips, url } = {}) {
  const errors = []
  const p = await context.newPage()
  await hideSvenPeek(p)
  collectPageErrors(p, errors)
  collectSkipLines(p, errors, expectedSkips)
  await (url === undefined ? routeSudokuPad(p) : routeStubs(p))
  return { p, errors }
}

// Collects into `errors` the page's `console.error` lines, leaving out a resource that failed to load, which a
// replay's aborted trackers print, and a skip line, which `newPage` collects whatever its console type. Fits a `seed` as it is.
export const captureConsoleErrors = (page, errors) => {
  page.on('console', (m) => {
    const text = m.text()
    if (m.type() === 'error' && !/Failed to load resource/.test(text) && !isSkipLine(text)) errors.push(`console.error: ${text}`)
  })
}

export const gotoPuzzle = (p, url = PUZZLE_URL) => p.goto(url, { waitUntil: 'load', timeout: LOAD_MS })

// Opens a context (the picture options, 1200x900 unless `contextOptions` say otherwise) with one page on the puzzle, served from the
// recording, and no script. `seed(p, errors)` runs before the page loads, for init scripts and listeners that must see the load.
// `expectedSkips` (patterns) declares the skip lines a suite plants on purpose; any other skip line lands in `errors`.
export async function openPage (browser, { contextOptions = {}, seed, expectedSkips } = {}) {
  const context = await browser.newContext({ ...PICTURE_CONTEXT, ...contextOptions })
  const { p, errors } = await newPage(context, { expectedSkips })
  if (seed) await seed(p, errors)
  await gotoPuzzle(p)
  return { context, p, errors }
}

const waitForFramework = (p) => p.waitForFunction(() => typeof Framework !== 'undefined' && Framework.app && Framework.app.puzzle && Framework.app.puzzle.cells && Framework.app.puzzle.cells.length, null, { timeout: FRAMEWORK_MS })

// Waits for the puzzle, clicks Start Puzzle once it shows and returns once the controls exist. `beforeStart()`
// runs while the button still shows.
export async function startPuzzle (p, { beforeStart } = {}) {
  await waitForFramework(p)
  const start = p.getByRole('button', { name: START }).first()
  await start.waitFor({ state: 'visible' })
  if (beforeStart) await beforeStart()
  await start.click()
  await start.waitFor({ state: 'hidden' })
  await p.locator('#control-undo').waitFor({ state: 'visible' })
}

// The scale of a computed `transform` (a `matrix(s, 0, 0, s, 0, 0)` or `none`): pen-tool-extras grows edge and corner marks
// by a CSS scale, so a mark's width on screen is its stroke width times this.
export const scaleOf = (transform) => transform === 'none' ? 1 : parseFloat(/matrix\(([\d.]+)/.exec(transform)[1])

const scaleNow = async (page, selector) => scaleOf(await page.evaluate((s) => window.getComputedStyle(document.querySelector(s)).transform, selector))

// How long a held button gets to show its press before the read gives up: far inside the 1000 ms hold that opens edit mode on a color button.
const PRESS_READ_MS = 500

// The scale a panel button has while the real mouse holds it down, read until it is `expected` or PRESS_READ_MS passes (for `expected` 1, every reading in PRESS_READ_MS must be 1); the mouse then lets go away from the button.
async function scaleWhilePressed (page, selector, expected) {
  const box = await page.locator(selector).boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  const read = () => scaleNow(page, selector)
  try {
    if (expected !== 1) return await settle(read, expected, PRESS_READ_MS, PRESS_READ_MS)
    // A button that keeps its size has nothing to wait for: settle would return on the first full-size reading, before a shrink that is still transitioning in.
    // So this is a "nothing happened in PRESS_READ_MS" window, and the first reading that is not full size is the answer.
    const until = Date.now() + PRESS_READ_MS
    while (Date.now() < until) {
      const scale = await read()
      if (scale !== 1) return scale
    }
    return 1
  } finally {
    await page.mouse.move(2, 2)
    await page.mouse.up()
  }
}

// The panel button's press state: held, it is at `expected` (0.97, or 1 under reduced motion), and let go it is full size again.
export async function assertPressState (page, selector, expected) {
  assert.equal(await scaleWhilePressed(page, selector, expected), expected, `${selector} held`)
  assert.equal(await settle(() => scaleNow(page, selector), 1), 1, `${selector} let go`)
}

// Empties the puzzle's replay and undo stack. Every earlier check in a file grows the replay, and `loadReplay` plays one back
// at about 13 ms an action, so a check that loads a replay restarts first and holds only its own actions.
export const restartPuzzle = (page) => page.evaluate(() => Framework.app.restartPuzzle())
