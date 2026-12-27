// `node live/large-puzzle-timing/run.mjs --screen-is-free` times SudokuPad on a very large puzzle with four sets of this checkout's scripts, in a visible Chrome on Windows, and
// prints a Markdown table and what does not pass. When to run it and how to read it: docs/agents/large-puzzle-timing.md. A measurement tool, not a check: `npm test` runs only its pure parts.
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { cacheHome, START } from '../cache.mjs'
import { COMBINED_SCRIPTS, HANDOVERS, OTHER_SITE_SCRIPTS } from '../../script-registry.js'
import { WELCOME_BAR_KEYS } from '../page.mjs'
import { SCRIPT_FILES, scriptSource, withGmStorage } from '../session.mjs'
import { madeUpBoard } from './board.mjs'
import { labelOf, optionsFrom, runsFor, SETS, STAGES, USAGE } from './options.mjs'
import { leftOut, problemsOf, summaryOf } from './summary.mjs'

/** @typedef {import('./options.mjs').Options} Options */

const WINDOWS_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const FOLDER_PREFIX = 'large-puzzle-timing-'
const COPIED = ['measure.mjs', 'chrome.mjs', 'limits.mjs', 'steps.mjs', 'progress.mjs', 'awake.ps1']
// Before a script's name in the plan: the one of the --compare folder.
const COMPARED = 'compared/'
const MADE_UP_ADDRESS = 'https://sudokupad.app/large-puzzle-timing'
const PAGE_SETTINGS = { 'setting-hidesvenpeek': '1', 'setting-largepuzzle': '1' }
// The UI Tweaks sizes and halo of the profile in docs/research/script-costs/README.md: the halo is off by default, and it is the costliest part on a large board.
const SCRIPT_SETTINGS = { UiTweaks_markHalo: 8, UiTweaks_haloStrength: 70, UiTweaks_digitSize: 120, UiTweaks_centerMarkSize: 120, UiTweaks_cornerMarkSize: 110 }

// A script's text as a page runs it: at document-start when its header asks for that, else at DOMContentLoaded, as a userscript manager does.
/** @param {string} file @param {string} source */
function pageSource (file, source) {
  // Named, so the profile says which script a function is of.
  const code = `${withGmStorage(source)}\n//# sourceURL=${file}`
  const run = /^\/\/ @run-at\s+document-start$/m.test(code)
    ? code
    : `document.addEventListener('DOMContentLoaded', () => {
  const script = document.createElement('script')
  script.textContent = ${JSON.stringify(code)}
  document.documentElement.appendChild(script)
})`
  return `if (window.top === window && window.location.hostname === 'sudokupad.app') {\n${run}\n}`
}

const NOT_TIMED = [...COMBINED_SCRIPTS, ...OTHER_SITE_SCRIPTS, ...Object.keys(HANDOVERS)]
// The folder's own list, not this checkout's: an older one has fewer scripts.
/** @param {string} folder */
function comparedFiles (folder) {
  const files = readdirSync(folder).filter((file) => file.endsWith('.user.js') && !NOT_TIMED.includes(file)).sort()
  if (files.length === 0) throw new Error(`--compare: ${folder} holds no *.user.js of a SudokuPad script`)
  return files
}

/** @param {Options} options @returns {import('./measure.mjs').Plan} */
function planFor (options) {
  const { compare } = options
  const compared = compare === undefined ? [] : comparedFiles(compare)
  const url = new URL(options.url ?? MADE_UP_ADDRESS)
  for (const [key, value] of Object.entries(PAGE_SETTINGS)) url.searchParams.set(key, value)
  return {
    chromePath: options.headless ? chromium.executablePath() : WINDOWS_CHROME,
    headless: options.headless,
    url: url.href,
    // The board is answered in the browser when the page asks for it, so nothing of it goes to SudokuPad and no link has to hold it.
    answers: options.url === undefined ? JSON.stringify(madeUpBoard()) : undefined,
    startButton: START.source,
    settings: Object.fromEntries([
      ...Object.entries(SCRIPT_SETTINGS).map(([key, value]) => [`svencodes_${key}`, JSON.stringify(value)]),
      ...WELCOME_BAR_KEYS.map((key) => [key, 'true'])
    ]),
    scripts: Object.fromEntries([
      ...SCRIPT_FILES.map((file) => [file, pageSource(file, scriptSource(file))]),
      ...compared.map((file) => [COMPARED + file, pageSource(file, readFileSync(join(compare, file), 'utf8'))])
    ]),
    openOnly: options.openOnly,
    // Its speed fixes make the saved progress in seconds, not minutes.
    seedScripts: SCRIPT_FILES.filter(SETS['only-large-puzzle-tools'].holds),
    runs: runsFor(options).map((run) => {
      const { holds } = SETS[run.set]
      return { ...run, files: run.compared ? compared.filter(holds).map((file) => COMPARED + file) : SCRIPT_FILES.filter(holds) }
    })
  }
}

/** @param {string} file @param {string[]} args */
const windows = (file, args) => execFileSync(file, args, { encoding: 'utf8', cwd: '/mnt/c', stdio: ['ignore', 'pipe', 'inherit'] }).trim()

/** @param {boolean} headless */
function newFolder (headless) {
  if (headless) return mkdtempSync(join(tmpdir(), FOLDER_PREFIX))
  const temp = windows('powershell.exe', ['-NoProfile', '-Command', '[IO.Path]::GetTempPath()'])
  return mkdtempSync(join(execFileSync('wslpath', ['-u', temp], { encoding: 'utf8' }).trim(), FOLDER_PREFIX))
}

// Stops a Chrome that outlived measure.mjs. The folder's name is this run's own, so only its Chrome has it in its command line.
/** @param {string} folder */
const stopLeftovers = (folder) => windows('powershell.exe', ['-NoProfile', '-Command',
  `Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${basename(folder)}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`])

/** @param {string} folder @param {Options} options @param {(line: string) => void} onRow */
async function measureIn (folder, { headless }, onRow) {
  const script = join(folder, 'measure.mjs')
  // A group of its own: Ctrl-C reaches this process alone, which then closes the other's input, and that one closes Chrome.
  const child = headless
    ? spawn(process.execPath, [script], { detached: true, stdio: ['pipe', 'pipe', 'inherit'] })
    : spawn('node.exe', [execFileSync('wslpath', ['-w', script], { encoding: 'utf8' }).trim()], { detached: true, cwd: '/mnt/c', stdio: ['pipe', 'pipe', 'inherit'] })
  const stop = () => {
    console.error('stopping: closing Chrome')
    child.stdin.end()
  }
  for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])) process.on(signal, stop)
  const ended = new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('close', resolve)
  })
  createInterface({ input: child.stdout }).on('line', onRow)
  if (await ended !== 0) process.exitCode = 1
}

/** @param {Options} options */
async function main (options) {
  const kept = join(cacheHome(process.env, homedir()), 'sudokupad-scripts', 'large-puzzle-timing', `${new Date().toISOString().replaceAll(':', '-')}.jsonl`)
  mkdirSync(dirname(kept), { recursive: true })
  /** @type {import('./summary.mjs').Row[]} */
  const rows = []
  const plan = planFor(options)
  const folder = newFolder(options.headless)
  try {
    for (const file of COPIED) copyFileSync(new URL(file, import.meta.url), join(folder, file))
    writeFileSync(join(folder, 'plan.json'), JSON.stringify(plan))
    await measureIn(folder, options, (line) => {
      const row = JSON.parse(line)
      rows.push(row)
      appendFileSync(kept, line + '\n')
      console.error(`${row.at} ${row.extra ? 'extra' : `${rows.length}/${plan.runs.length}`} ${STAGES[row.stage]}, ${labelOf(row)}, round ${row.round + 1}: ${row.failed ?? 'timed'}`)
    })
  } finally {
    // Caught, so a folder that stays behind does not cost the table of a two-hour run.
    try {
      if (!options.headless) stopLeftovers(folder)
      // Windows holds a closed Chrome's files a moment longer.
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
    } catch (error) {
      console.error(`could not clean up, so remove ${folder} by hand: ${error.message}`)
      process.exitCode = 1
    }
  }
  const missing = leftOut(plan.runs, rows)
  const problems = problemsOf(rows)
  if (rows.length === 0) console.error('nothing was timed')
  else console.log([summaryOf(rows), ...missing, ...(problems.length > 0 ? ['### Not passed: find the cause', '', ...problems, ''] : []), `The rows: ${kept}`].join('\n'))
  if (missing.length > 0 || problems.length > 0 || rows.some((row) => row.failed)) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  /** @type {Options | undefined} */
  let options
  try { options = optionsFrom(process.argv.slice(2)) } catch (error) {
    console.error(`${error.message}\n\n${USAGE}`)
    process.exitCode = 2
  }
  if (options) await main(options)
}
