// The part of the run beside the browser, started by run.mjs: under Windows' node for a visible Chrome, so it uses Node's own modules only. It does what `plan.json` in its
// folder says and prints one JSON line for each measurement. It stops when its input closes, which is also what the end of run.mjs does to it.
/* global Framework */
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { FREEZE_BINDING, sleep, startChrome } from './chrome.mjs'
import { extraRuns, watchedOf } from './limits.mjs'
import { playStage, preparePage } from './progress.mjs'
import { emptyCells, timeSteps } from './steps.mjs'

/** @typedef {import('./chrome.mjs').Tab} Tab */
/** @typedef {import('./chrome.mjs').Chrome} Chrome */
/** @typedef {import('./summary.mjs').Row} Row */
/** @typedef {import('./limits.mjs').Watched} Watched */
/** @typedef {{ store: Record<string, string>, marked: number }} Saved */
/**
 * `answers` is a made-up board's data, `settings` what is saved on top of the played progress, `scripts` each script's text as it is added to a page.
 * @typedef {{ chromePath: string, headless: boolean, url: string, answers?: string, startButton: string, settings: Record<string, string>, scripts: Record<string, string>,
 *   openOnly: boolean, seedScripts: string[], runs: (import('./options.mjs').Run & { files: string[] })[] }} Plan
 */

const FOLDER = import.meta.dirname
// A set of scripts that takes longer than this is hung: the slowest that ended took about 10 minutes.
const GIVE_UP_MINUTES = 45
const HALF_SOLVED_MARKS = 1500
// After the opening or a change of tab, so what the scripts still do for it is not counted to what comes next.
const SETTLE_MS = 4000
// Past the scripts' timers of a minute: Puzzle History's first picture of the board came at 61 s.
const QUIET_MS = 90000
const HIDE_MS = 10000
const HIDDEN_MS = 2000
const PRESS_ANSWER_MS = 60000

/** @type {Plan} */
const plan = JSON.parse(readFileSync(join(FOLDER, 'plan.json'), 'utf8'))
/** @type {Chrome | undefined} */
let chrome
let stopped = false
// Why the start screen could not be read last time, for a set given up on.
let unread = ''

class GaveUp extends Error {}

/** @param {Tab} tab */
const startScreen = (tab) => tab.run((source) => {
  const shown = (/** @type {HTMLElement} */ element) => element.offsetParent !== null
  const button = [...document.querySelectorAll('button')].find((b) => new RegExp(source, 'i').test(b.textContent) && shown(b))
  if (button) {
    const { x, y, width, height } = button.getBoundingClientRect()
    return { x: x + width / 2, y: y + height / 2 }
  }
  /** @type {HTMLElement | null} */
  const undo = document.querySelector('#control-undo')
  /** @type {NodeListOf<HTMLElement>} */
  const dialogs = document.querySelectorAll('.dialog')
  return { open: undo !== null && shown(undo) && ![...dialogs].some(shown) && Framework.app.puzzle.cells.length > 0 }
}, plan.startButton)

// Opens the puzzle past Start Puzzle, with `files` running from the start as a userscript manager runs them. Resolves to the milliseconds until Start Puzzle could be pressed.
/** @param {Tab} tab @param {string[]} files @param {Saved} saved @param {() => void} [onNavigate] */
async function openPuzzle (tab, files, saved, onNavigate) {
  if (plan.answers) await tab.answer('*/api/puzzle/*', plan.answers)
  await tab.atStart(`(${preparePage})(${JSON.stringify({ ...saved, freezeBinding: FREEZE_BINDING })})`)
  for (const file of files) await tab.atStart(plan.scripts[file])
  onNavigate?.()
  await tab.goto(plan.url)
  const start = Date.now()
  let ready
  for (;; await sleep(150)) {
    // While the page has no SudokuPad yet the read throws; the give-up time ends a page that never gets one. A closed Chrome ends it at once.
    const at = await startScreen(tab).catch((error) => {
      if (stopped || /Chrome closed/.test(error.message)) throw error
      unread = `; the start screen could not be read: ${error.message}`
    })
    if (at) unread = ''
    if (at && 'open' in at && at.open && ready !== undefined) return ready
    if (at && 'x' in at) {
      ready ??= Date.now() - start
      await tab.click(at.x, at.y)
    }
  }
}

/** @template T @param {(tab: Tab) => Promise<T>} use @returns {Promise<T>} */
async function inTab (use) {
  // A Chrome that crashed fails its own set only: the next one gets a new Chrome.
  if (chrome?.closed()) {
    await chrome.stop()
    chrome = undefined
  }
  unread = ''
  chrome ??= await startChrome({ path: plan.chromePath, profile: join(FOLDER, 'profile'), headless: plan.headless })
  const tab = await chrome.openTab()
  /** @type {NodeJS.Timeout | undefined} */
  let timer
  const limit = new Promise((_resolve, reject) => { timer = setTimeout(() => reject(new GaveUp(`given up after ${GIVE_UP_MINUTES} minutes${unread}`)), GIVE_UP_MINUTES * 60000) })
  const used = use(tab)
  try {
    return await Promise.race([used, limit])
  } catch (error) {
    if (error instanceof GaveUp) {
      used.catch(() => {}) // it fails as Chrome closes
      await chrome.stop()
      chrome = undefined
    }
    throw error
  } finally {
    clearTimeout(timer)
    if (chrome) await tab.close().catch(() => {}) // Chrome closed first
  }
}

/** @param {string} stage @returns {Promise<Saved>} */
const seed = (stage) => inTab(async (tab) => {
  await openPuzzle(tab, plan.seedScripts, { store: plan.settings, marked: 0 })
  await sleep(SETTLE_MS)
  const saved = await tab.run(playStage, { stage, marks: HALF_SOLVED_MARKS })
  return { ...saved, store: { ...saved.store, ...plan.settings } }
})

/** @param {Tab} tab @param {() => boolean} holds run in the page @param {number} limitMs @param {string} otherwise */
async function until (tab, holds, limitMs, otherwise) {
  for (const start = Date.now(); !await tab.run(holds); await sleep(50)) {
    if (Date.now() - start > limitMs) throw new Error(`${otherwise} in ${limitMs / 1000} s`)
  }
}

// One press on an empty cell, waited for until the board shows it selected two frames later: a page that shows its board may still not take a press.
/** @param {Tab} tab */
async function pressBoard (tab) {
  const [cell] = await tab.run(emptyCells, 1)
  if (!cell) throw new Error('no empty cell in sight to press')
  await tab.click(cell.x, cell.y)
  await until(tab, () => Framework.app.puzzle.selectedCells.length > 0, PRESS_ANSWER_MS, 'the board did not answer a press')
  await tab.run(() => window.__twoFrames())
}

// What a script does when its tab is hidden, and when it is shown again.
/** @param {Tab} tab */
async function hideOnce (tab) {
  await tab.hidden(async () => {
    await until(tab, () => document.hidden, HIDE_MS, 'the tab did not hide behind another one')
    await sleep(HIDDEN_MS)
  })
  await sleep(SETTLE_MS)
}

/** @param {Plan['runs'][number]} run @param {Saved} saved @param {Row} row filled in as it goes @param {Watched} watched filled in as it goes */
const measure = ({ files, extra }, saved, row, watched) => inTab(async (tab) => {
  row.errors = tab.errors
  watched.freezes = tab.freezes
  const startPart = (/** @type {string} */ name) => { watched.parts.push({ name, at: Date.now() }) }
  await tab.startProfile()
  try {
    const started = await openPuzzle(tab, files, saved, () => startPart('opening'))
    let restored
    while (!(restored = await tab.run(() => window.__restored))) await sleep(100)
    row.opening = Math.round(Math.max(started, restored))
    await pressBoard(tab)
    row.playable = Date.now() - watched.parts[0].at
    const { settings, ...counts } = await tab.run((keys) => ({
      cells: Framework.app.puzzle.cells.length,
      marked: window.__marked(),
      digits: Framework.app.puzzle.cells.filter((cell) => !cell.given && cell.value !== undefined).length,
      settings: keys.map((key) => window.localStorage.getItem(key))
    }), Object.keys(plan.settings))
    Object.assign(row, counts)
    if (settings.join() !== Object.values(plan.settings).join()) throw new Error('the page did not keep the settings planted for the run')
    // So the first step selects its cell anew.
    await tab.run(() => { Framework.app.deselect() })
    if (extra) return
    startPart('quiet wait')
    await sleep(QUIET_MS)
    startPart('hidden tab')
    await hideOnce(tab)
    if (!plan.openOnly) await timeSteps(tab, row.waits, startPart)
  } finally {
    // Also after a failed step, which a freeze may have caused, and whose own message then stands. The last beat tells of a freeze still going on.
    try {
      await tab.run(() => window.__beat())
      watched.stoppedAt = Date.now()
      watched.profile = await tab.stopProfile()
    } catch (error) { row.failed = `not watched to its end: ${error.message}` }
  }
})

async function main () {
  /** @type {Record<string, Saved>} */
  const saved = {}
  /** @type {Row[]} */
  const rows = []
  /** @param {Plan['runs'][number]} run */
  const time = async (run) => {
    const { files, ...named } = run
    /** @type {Row} */
    const row = { ...named, waits: {} }
    /** @type {Watched} */
    const watched = { freezes: [], parts: [] }
    try {
      saved[run.stage] ??= await seed(run.stage)
      await measure(run, saved[run.stage], row, watched)
    } catch (error) {
      row.failed = error.message
    }
    if (stopped) return
    Object.assign(row, watchedOf(watched, row.playable))
    rows.push(row)
    console.log(JSON.stringify({ at: new Date().toISOString(), chrome: chrome?.product, ...row }))
  }
  for (let runs = plan.runs; runs.length > 0; runs = extraRuns(plan.runs, rows)) {
    for (const run of runs) {
      await time(run)
      if (stopped) return
    }
  }
}

process.stdin.resume()
process.stdin.once('end', async () => {
  stopped = true
  await chrome?.stop()
  process.exit(1)
})
if (!plan.headless) {
  spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(FOLDER, 'awake.ps1'), '-Id', String(process.pid)], { stdio: 'ignore', windowsHide: true }).unref()
  // The displays take a while to wake.
  await sleep(6000)
}
try { await main() } finally { await chrome?.stop() }
process.exit(0)
