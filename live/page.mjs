// Not a check itself, so `live/**/*.live.mjs` skips it.
/* global Framework, Timer */
import assert from 'node:assert/strict'
import { WELCOME_BAR_SUFFIX } from '../lib/welcome-bar.js'
import { closeRouted, LOAD_MS, puzzleUrl, routeSudokuPad, routeStubs, START } from './cache.mjs'
import { guardIds, welcomeBarScripts } from '../script-registry.js'
import { BROWSER } from './run-browser.mjs'
import { withClockStopped } from './clock.mjs'
import { settle } from './settle.mjs'

export { START }

export const PUZZLE_URL = puzzleUrl()

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').BrowserContext} BrowserContext */

// The key the scripts' guard keeps the shared error log under, typed out: a storage key is, so a rename of it in `lib/sudokupad.js` fails a live test (ADR 0001).
export const ERROR_LOG_KEY = 'sudokupad-scripts-error-log'

// The injection times a check can ask for (`live/session.mjs` injects at them): a script that waits on SudokuPad's own startup behaves differently at each.
export const MODES = ['document-idle', 'before-start', 'after-start']

export const VIEWPORT = { width: 1200, height: 900 }

// The picture options: live/README.md § The picture options.
/** @type {{ viewport: typeof VIEWPORT, deviceScaleFactor: number, colorScheme: 'light' }} */
export const PICTURE_CONTEXT = { viewport: VIEWPORT, deviceScaleFactor: 1, colorScheme: 'light' }
export const PICTURE_SETTINGS = { hidesvenpeek: true }
const FRAMEWORK_MS = 30000

// A line a script logs when it turns a feature off (`<script>: <feature> skipped because SudokuPad has no <internal>` or `... changed:`, lib/sudokupad.js). The ids are the ones each script hands its guard, read from its source, so a new script is matched without an edit here.
const SKIP_LINE = new RegExp(`^(?:${guardIds().join('|')}): .* skipped because SudokuPad (?:has no|changed)`)
const isSkipLine = (text) => SKIP_LINE.test(text)

// Every skip line, of any console type, goes into `errors`, so a test that asserts `errors` is empty fails when a script lost a feature. A line an `expectedSkips` pattern matches is the suite's own planted break, which it checks itself.
/** @type {(page: Page, errors: string[], expectedSkips?: RegExp[]) => void} */
export const collectSkipLines = (page, errors, expectedSkips = []) => {
  page.on('console', (m) => {
    const text = m.text()
    if (isSkipLine(text) && !expectedSkips.some((re) => re.test(text))) errors.push(`console.${m.type() === 'warning' ? 'warn' : m.type()}: ${text}`)
  })
}

// The one warning capture of the live suites: a suite that checks a script warned, or warned once, reads `warned`. With no pattern, every warning.
/** @type {(page: Page, warned: string[], pattern?: RegExp) => void} */
export const collectWarnings = (page, warned, pattern = /(?:)/) => {
  page.on('console', (m) => { if (m.type() === 'warning' && pattern.test(m.text())) warned.push(m.text()) })
}

// Each uncaught page error goes in as its stack (which starts with the name and message), so a failing suite prints where it came from.
/** @type {(page: Page, errors: string[]) => void} */
export const collectPageErrors = (page, errors) => {
  page.on('pageerror', (e) => {
    const text = e?.stack || String(e)
    if (!CUT_BY_NAVIGATION.some((pattern) => pattern.test(text))) errors.push(text)
  })
}

// Firefox alone reports what SudokuPad's own code is still loading when its page goes away (a reload, another puzzle) as uncaught
// errors, with no script installed; Chromium drops them. The message and SudokuPad's own frame both have to match, but for the first:
// Firefox gives it no stack, so a script's own unhandled Event rejection is dropped with it.
const CUT_BY_NAVIGATION = [
  // The same cut-off load with no stack, as a reload in the same test leaves it.
  /^uncaught exception: Event \{ isTrusted \}\s*$/,
  /^(TypeError: NetworkError when attempting to fetch resource\.|AbortError: The operation was aborted\.)\s+at F\.(getSudokuPadConfig|showAd) \(https:\/\/sudokupad\.app\/framework\.js/,
  /^uncaught exception: Event \{ isTrusted \}\s+at P\.attachElem \(https:\/\/sudokupad\.app\/feature-emoji\.js/
]

// Plants PICTURE_SETTINGS (peeking Sven off) on every later page of `target`: merged into the settings blob SudokuPad itself saves (`Framework.setData('settings')`, the `svencodes_settings` key) before the page's scripts run, so they hold on a load, a reload and a second page. Every other setting is what the context already holds (live/README.md § The picture options).
/** @param {Page | BrowserContext} target */
export const plantPictureSettings = (target) => target.addInitScript((picture) => {
  if (window.location.hostname !== 'sudokupad.app') return
  let settings = {}
  try { settings = JSON.parse(window.localStorage.getItem('svencodes_settings')) || {} } catch { /* an unreadable blob is replaced */ }
  window.localStorage.setItem('svencodes_settings', JSON.stringify({ ...settings, ...picture }))
}, PICTURE_SETTINGS)

// How long the page's animations and transitions get to finish before a picture; one that never ends (an infinite loop) or is paused is not waited for.
const QUIET_MS = 5000

// Holds SudokuPad's header timer at 00:00 until the next load or resume. `Timer.stop` would redraw the header button as paused, so only the redraw interval is cleared.
/** @param {Page} p */
export const holdTimer = (p) => p.evaluate(() => {
  const { timer } = Framework.app
  clearInterval(timer.intervalId)
  timer.getTimerElem().textContent = '00:00'
})

// Quiets a page for a picture: nothing selected, no focus, the mouse off every control (nothing hovered, no tooltip), every running animation and transition finished, and SudokuPad's header timer held at 00:00. Unless `keepDialog`, a dialog is closed with Escape and one that survives it throws.
/** @param {Page} p @param {{ keepDialog?: boolean }} [options] */
export async function readyForPicture (p, { keepDialog = false } = {}) {
  if (!keepDialog) await p.keyboard.press('Escape')
  await p.evaluate(() => {
    Framework.app.deselect()
    ;/** @type {HTMLElement | null} */ (document.activeElement)?.blur?.()
    // In December and January SudokuPad's snow button bounces 10 s after a load, once, later than QUIET_MS waits. A style, not a class taken off
    // the button, since the button may not be there yet.
    const still = document.createElement('style')
    still.textContent = '#seasonal-snowtoggle { animation: none !important; }'
    document.head.append(still)
  })
  await p.mouse.move(0, 0)
  await p.waitForFunction(() => Promise.all(document.getAnimations()
    .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity)
    .map((a) => a.finished.catch(() => {}))).then(() => true), null, { timeout: QUIET_MS })
  if (!keepDialog) assert.equal(await p.locator('.dialog').count(), 0, 'a dialog is still open: close it before the picture')
  // Last, since Escape on SudokuPad's pause dialog resumes the timer.
  await holdTimer(p)
}

// Taken once the page is quiet (`readyForPicture`); of the first element `selector` matches when given.
/** @param {Page} p @param {{ path: string, selector?: string, keepDialog?: boolean }} options */
export async function pictureOf (p, { path, selector, keepDialog }) {
  await readyForPicture(p, { keepDialog })
  await (selector === undefined ? p : p.locator(selector).first()).screenshot({ path, animations: 'disabled', caret: 'hide' })
}

// Every script that copies the bar in; a script's id is its file's name.
export const WELCOME_BAR_KEYS = welcomeBarScripts().map((file) => `svencodes_${file.replace('.user.js', '')}${WELCOME_BAR_SUFFIX}`)

// Plants each welcome bar as answered on every later load of `p`, so a check meets a settled install and no bar lies over the page.
/** @param {Page} p */
const plantAnsweredBars = (p) => p.addInitScript((keys) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const key of keys) window.localStorage.setItem(key, 'true')
}, WELCOME_BAR_KEYS)

// `firstRun` leaves the welcome bars unanswered, as on a new install.
// A `url` loads that puzzle from sudokupad.app itself, so only the stubs (`routeStubs`) are routed and no recording is served.
/**
 * @param {BrowserContext} context
 * @param {{ expectedSkips?: RegExp[], url?: string, firstRun?: boolean }} [options]
 */
export async function newPage (context, { expectedSkips, url, firstRun } = {}) {
  const errors = []
  const p = await context.newPage()
  await plantPictureSettings(p)
  if (!firstRun) await plantAnsweredBars(p)
  collectPageErrors(p, errors)
  collectSkipLines(p, errors, expectedSkips)
  // A persistent context has no `browser()`: it was launched with the run's browser.
  if ((context.browser?.()?.browserType().name() ?? BROWSER) === 'firefox') {
    await p.addInitScript(readableConsoleErrors)
    await p.addInitScript(dropOutsideWindowMoves)
    keepMouseInWindow(p)
  }
  await (url === undefined ? routeSudokuPad(p) : routeStubs(p))
  return { p, errors }
}

// Run in a Firefox page: its console text for an Error argument is `JSHandle@object`, where Chromium's is the error's own name,
// message and stack, so a skip line's error is turned to that text before it is logged.
const readableConsoleErrors = () => {
  const readable = (arg) => {
    if (arg instanceof window.DOMException) return `${arg.name}: ${arg.message}`
    return arg instanceof Error ? `${arg.name}: ${arg.message}\n${arg.stack}` : arg
  }
  for (const level of ['log', 'info', 'warn', 'error']) {
    const stock = window.console[level]
    window.console[level] = (...args) => stock.apply(window.console, args.map(readable))
  }
}

// Run in a Firefox page: Playwright's Firefox delivers every mouse move to a point outside the window as a move on the document at
// (0, -86) with no button held, which no pointer of a real one does. It is stopped before the page or a script hears it.
const dropOutsideWindowMoves = () => {
  for (const type of ['pointermove', 'mousemove']) {
    window.addEventListener(type, (event) => { if (event.isTrusted && event.target === window.document) event.stopImmediatePropagation() }, true)
  }
}

// `p.mouse.move` of a Firefox page ends a move to a point outside the window at the window's edge instead (see `dropOutsideWindowMoves`): a drag far past a limit still gets there, and a check that needs the pointer outside the window is Chromium only (live/README.md § Running in Firefox).
/** @param {Page} p */
export const keepMouseInWindow = (p) => {
  const stock = p.mouse.move.bind(p.mouse)
  p.mouse.move = (x, y, options) => {
    const { width, height } = p.viewportSize()
    const inside = (at, size) => Math.min(Math.max(at, 0), size - 1)
    return stock(inside(x, width), inside(y, height), options)
  }
}

/**
 * Ends a case: the page errors and skip lines collected on its page are none, and the context is closed even when they are not.
 * @param {{ context?: import('playwright').BrowserContext, errors: string[] }} opened
 * @param {string} [message]
 */
export async function closeClean ({ context, errors }, message = 'no page error or skip line') {
  try {
    assert.deepEqual(errors, [], message)
  } finally {
    await context?.close()
  }
}

// Collects into `errors` the page's `console.error` lines, leaving out a resource that failed to load, which a
// replay's aborted trackers print, and a skip line, which `newPage` collects whatever its console type. Fits a `seed` as it is.
/** @type {(page: Page, errors: string[]) => void} */
export const captureConsoleErrors = (page, errors) => {
  page.on('console', (m) => {
    const text = m.text()
    if (m.type() === 'error' && !/Failed to load resource/.test(text) && !isSkipLine(text)) errors.push(`console.error: ${text}`)
  })
}

/** @type {(p: Page, url?: string) => Promise<unknown>} */
export const gotoPuzzle = (p, url = PUZZLE_URL) => p.goto(url, { waitUntil: 'load', timeout: LOAD_MS })

// Playwright's Firefox rejects the clipboard permission names a Chromium context takes, so a Firefox context is asked for none: the
// prefs `useBrowser` launches it with give a page the same access (live/README.md § Running in Firefox).
/**
 * @param {string | undefined} browserName
 * @param {import('playwright').BrowserContextOptions} options
 */
export const contextOptionsFor = (browserName, { permissions, ...options }) => {
  const kept = browserName === 'firefox' ? permissions?.filter((name) => !name.startsWith('clipboard-')) : permissions
  return kept === undefined ? options : { ...options, permissions: kept }
}

// Opens a context (the picture options, 1200x900 unless `contextOptions` say otherwise) with one page on the puzzle, served from the
// recording, and no script. `seed(p, errors)` runs before the page loads, for init scripts and listeners that must see the load.
// `expectedSkips` (patterns) declares the skip lines a suite plants on purpose; any other skip line lands in `errors`.
/**
 * @param {import('playwright').Browser} browser
 * @param {{ contextOptions?: import('playwright').BrowserContextOptions, seed?: (p: Page, errors: string[]) => unknown, expectedSkips?: RegExp[], firstRun?: boolean }} [options]
 */
export async function openPage (browser, { contextOptions = {}, seed, expectedSkips, firstRun } = {}) {
  const context = await browser.newContext(contextOptionsFor(contextOptions.permissions && browser.browserType().name(), { ...PICTURE_CONTEXT, ...contextOptions }))
  try {
    const { p, errors } = await newPage(context, { expectedSkips, firstRun })
    if (seed) await seed(p, errors)
    await gotoPuzzle(p)
    return { context, p, errors }
  } catch (error) {
    // The caller never gets this context, so nothing else would close it.
    await closeRouted(context)
    throw error
  }
}

// The `nth` write of the text of what `selector` finds, a script's stylesheet, throws once, as if the page refused it.
/** @param {Page} p @param {string} selector @param {number} [nth] */
export const refuseStyleWrite = (p, selector, nth = 1) => p.locator(selector).evaluate((style, refused) => {
  const own = Object.getOwnPropertyDescriptor(window.Node.prototype, 'textContent')
  let writes = 0
  Object.defineProperty(style, 'textContent', {
    configurable: true,
    get () { return own.get.call(this) },
    set (value) {
      writes++
      if (writes === refused) throw new Error('style refused')
      own.set.call(this, value)
    }
  })
}, nth)

/** @param {Page} p @param {number} [timeout] */
const waitForFramework = (p, timeout = FRAMEWORK_MS) => p.waitForFunction(() => typeof Framework !== 'undefined' && Framework.app && Framework.app.puzzle && Framework.app.puzzle.cells && Framework.app.puzzle.cells.length, null, { timeout })

// What SudokuPad logs with console.error when it cannot read or fetch the puzzle: a cut `scl` link, or an id it cannot fetch.
const LOAD_ERROR = /^(?:saveJsonUnzip:|Error in handleDOMContentLoaded > )/
// A logged load error is believed once the board has stayed empty this long, so one SudokuPad recovers from fails nothing.
const LOAD_ERROR_GRACE_MS = 2000

// `gotoPuzzle` for a puzzle from sudokupad.app itself (`--url`), returning once its board has cells. A link that loads none throws
// one line naming the link and what was seen, as soon as that is known.
/** @param {Page} p @param {string} url @param {{ frameworkMs?: number }} [options] */
export async function gotoLivePuzzle (p, url, { frameworkMs = FRAMEWORK_MS } = {}) {
  const noPuzzle = (seen) => new Error(`${url} (${url.length} characters) loaded no puzzle: ${seen}; a cut or mistyped scl link loads nothing, so check it is whole, or use the puzzle's short link`)
  let status, logged
  // Firefox never fires `load` for an empty error page, so an error status ends the wait itself.
  const refused = new Promise((resolve) => p.on('response', (response) => {
    if (!response.request().isNavigationRequest() || response.frame() !== p.mainFrame()) return
    status = response.status()
    if (status >= 400) resolve(undefined)
  }))
  const loadError = new Promise((resolve) => p.on('console', (m) => {
    if (m.type() !== 'error' || !LOAD_ERROR.test(m.text())) return
    logged ??= m.text().split('\n')[0]
    resolve(undefined)
  }))
  // An error status says more than the navigation's own failure does (Chromium fails some of them outright).
  const failed = await Promise.race([refused, gotoPuzzle(p, url).then(() => undefined, (error) => `the page did not load (${String(error.message).split('\n')[0]})`)])
  if (status !== undefined && status !== 200) throw noPuzzle(`the page answered HTTP ${status}`)
  if (failed) throw noPuzzle(failed)
  const hasCells = (timeout) => waitForFramework(p, timeout).then(() => true, (error) => {
    if (error.name !== 'TimeoutError') throw error
    return false
  })
  const loaded = await Promise.race([hasCells(frameworkMs), loadError.then(() => hasCells(LOAD_ERROR_GRACE_MS))])
  if (!loaded) throw noPuzzle(logged === undefined ? 'an empty board' : `SudokuPad logged "${logged}"`)
}

// For `beforeStart`: the page seems to have waited 1.5 s for Start Puzzle, which SudokuPad's timer counts as a pause.
/** @param {Page} p */
export const waitedForStart = (p) => p.evaluate(() => { Framework.app.timer.lastPauseTime -= 1500 })

// Returns once the controls exist. `beforeStart()` runs while the Start Puzzle button still shows.
// SudokuPad logs the end of a pause of 1 s or more, a slow start and a page out of focus included, and its `Replay.fixReplay` then cuts a single move made after it from the progress a reload loads.
// So whether a test's one move survives would hang on the machine's speed: no pause is logged unless `logPauses`.
/** @param {Page} p @param {{ beforeStart?: () => unknown, logPauses?: boolean, frameworkMs?: number }} [options] frameworkMs: how long the board may take to appear, for a large board loaded again */
export async function startPuzzle (p, { beforeStart, logPauses = false, frameworkMs = FRAMEWORK_MS } = {}) {
  await waitForFramework(p, frameworkMs)
  if (!logPauses) await p.evaluate(() => { Timer.MinPauseDurationMs = Infinity })
  const start = p.getByRole('button', { name: START }).first()
  await start.waitFor({ state: 'visible' })
  if (beforeStart) await beforeStart()
  await start.click()
  await start.waitFor({ state: 'hidden' })
  await p.locator('#control-undo').waitFor({ state: 'visible' })
}

// The scale of a computed `transform` (a `matrix(s, 0, 0, s, 0, 0)` or `none`): pen-tool-extras grows edge and corner marks
// by a CSS scale, so a mark's width on screen is its stroke width times this.
/** @type {(transform: string) => number} */
export const scaleOf = (transform) => transform === 'none' ? 1 : parseFloat(/matrix\(([\d.]+)/.exec(transform)[1])

// Firefox rounds a computed font size to 10 significant bits, so 19.2px reads 19.1875px there and 57.6px reads 57.625px.
/** @type {(px: string) => string} */
export const toTenth = (px) => `${Math.round(parseFloat(px) * 10) / 10}px`

/** @param {Page} page @param {string} selector */
const scaleNow = async (page, selector) => scaleOf(await page.evaluate((s) => window.getComputedStyle(document.querySelector(s)).transform, selector))

// How long a held button gets to show its press before the read gives up.
const PRESS_READ_MS = 500

/** @param {Page} page @param {string} selector @param {number} expected */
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
// The clock stands still while it is held, so the 1000 ms hold that opens edit mode on a color button does not end.
/** @param {Page} page @param {string} selector @param {number} expected */
export async function assertPressState (page, selector, expected) {
  assert.equal(await withClockStopped(page, () => scaleWhilePressed(page, selector, expected)), expected, `${selector} held`)
  assert.equal(await settle(() => scaleNow(page, selector), 1), 1, `${selector} let go`)
}

// Empties the puzzle's replay and undo stack. Every earlier check in a file grows the replay, and `loadReplay` plays one back
// at about 13 ms an action, so a check that loads a replay restarts first and holds only its own actions.
/** @param {Page} page */
// Forces SudokuPad's settings save before a reload: `Framework.setSetting` saves 500 ms after the last change, and a reload sooner loses it; a lost pen tool setting also replays every saved pen stroke in color 1. The save writes this tab's whole settings, over any another tab saved.
/** @param {import('playwright').Page} p */
export const saveSettings = (p) => p.evaluate(() => Framework.saveSettings())
export const restartPuzzle = (page) => page.evaluate(() => Framework.app.restartPuzzle())

// Counts, from now on, each `aria-hidden` set on an element already under `selector`: one set before its element is added makes no record.
/** @param {import('playwright').Page} p @param {string} selector @returns {Promise<() => Promise<number>>} */
export async function lateHides (p, selector) {
  const seen = await p.evaluateHandle((selector) => {
    /** @type {MutationRecord[]} */
    const records = []
    new window.MutationObserver((list) => records.push(...list)).observe(/** @type {Element} */ (document.querySelector(selector)), { subtree: true, attributes: true, attributeFilter: ['aria-hidden'] })
    return records
  }, selector)
  return () => seen.evaluate((records) => records.length)
}
