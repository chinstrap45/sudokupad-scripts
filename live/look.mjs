// `npm run look -- <flags>`: opens the recorded SudokuPad with chosen scripts and saved settings, selects a tool, runs a snippet file in
// the page and/or takes a screenshot, and prints every skip line and uncaught page error. For a one-off look (a probe of SudokuPad's
// internals, a picture for a design question) that would otherwise be a scratch script. Not a check, so `live/**/*.live.mjs` skips it,
// and `npm test` and `land.testcmd` never run it. live/README.md § Looking at SudokuPad has the flags.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { parseArgs as parseFlags } from 'node:util'
import { chromium } from 'playwright'
import { closeRouted, harPath } from './cache.mjs'
import { pickTool } from './board.mjs'
import { SCRIPTS } from './scripts.mjs'
import { pictureOf } from './page.mjs'
import { openWith, SCRIPT_FILES } from './session.mjs'

export const USAGE = `usage: npm run look -- [--scripts a,b] [--setting KEY=VALUE]... [--url PUZZLE_URL] [--tool NAME] [--eval FILE] [--screenshot PATH [--selector CSS] [--keep-dialog]]
  --scripts     scripts to install, by file name with or without .user.js (default: all)
  --setting     a saved setting planted before the page loads; KEY is the script's own key (PenColor_thickness), VALUE the text it is saved as
  --url         open this SudokuPad puzzle (https://sudokupad.app/<puzzle>) from the live site, not the recording: one page load, never in bulk
  --tool        the tool to select first, by its button's name: #control-<NAME> (default: normal)
  --eval        a file holding a function body, run in the page: \`return\` the result, which is printed as JSON
  --screenshot  write a picture of the page to PATH, taken with the picture options (live/README.md § The picture options); with --selector, of the first element CSS matches
  --keep-dialog leave the dialog the --eval snippet opened in the picture; without it the picture closes dialogs
at least one of --eval and --screenshot is required`

const PEN_SCRIPT = 'pen-tool-extras.user.js'
const STRING = /** @type {const} */ ({ type: 'string' })
const FLAGS = /** @satisfies {import('node:util').ParseArgsOptionsConfig} */ ({ scripts: STRING, setting: { ...STRING, multiple: true, default: [] }, url: STRING, tool: STRING, eval: STRING, screenshot: STRING, selector: STRING, 'keep-dialog': { type: 'boolean', default: false } })

const isPuzzleUrl = (text) => {
  try {
    const url = new URL(text)
    return url.protocol === 'https:' && url.host === 'sudokupad.app' && (url.pathname.length > 1 || url.searchParams.has('puzzleid'))
  } catch {
    return false
  }
}

const fail = (why) => { throw new Error(`${why}\n${USAGE}`) }

// The command's options from `argv`; `scriptFiles` are the file names `--scripts` may name. Throws an Error that ends with USAGE.
/** @param {string[]} argv @param {string[]} scriptFiles */
export function parseArgs (argv, scriptFiles) {
  let given
  try {
    given = parseFlags({ args: argv, options: FLAGS }).values
  } catch (e) {
    fail(e.message)
  }
  const settings = given.setting.map((value) => {
    const at = value.indexOf('=')
    if (at < 1) fail(`--setting wants KEY=VALUE, got ${value}`)
    return [value.slice(0, at), value.slice(at + 1)]
  })
  const keepDialog = given['keep-dialog']
  const names = given.scripts === undefined ? undefined : given.scripts.split(',')
  const wanted = names?.map((name) => {
    const file = name.endsWith('.user.js') ? name : `${name}.user.js`
    if (!scriptFiles.includes(file)) fail(`no script ${JSON.stringify(name)}; the scripts are ${scriptFiles.join(', ')}`)
    return file
  }) ?? scriptFiles
  if (given.eval === undefined && given.screenshot === undefined) fail('nothing to do')
  if (given.selector !== undefined && given.screenshot === undefined) fail('--selector crops a --screenshot')
  if (keepDialog && given.screenshot === undefined) fail('--keep-dialog changes a --screenshot')
  if (given.url !== undefined && !isPuzzleUrl(given.url)) fail(`--url wants a SudokuPad puzzle URL (https://sudokupad.app/<puzzle> or https://sudokupad.app/?puzzleid=<puzzle>), got ${given.url}`)
  const tool = given.tool ?? 'normal'
  if (tool === 'pen' && !wanted.includes(PEN_SCRIPT)) fail(`--tool pen needs ${PEN_SCRIPT}, which turns the pen tool on`)
  return {
    scripts: scriptFiles.filter((file) => wanted.includes(file)),
    settings,
    eval: given.eval,
    screenshot: given.screenshot,
    selector: given.selector,
    keepDialog,
    url: given.url,
    tool
  }
}

// Plants each setting under the key SudokuPad's own storage gives it, before the page's scripts run, and hands back the page's
// `errors` (the skip lines and uncaught page errors `openWith` collects) the moment it exists, so a run that fails still prints them.
const plantSettings = (settings, onErrors) => async (p, errors) => {
  onErrors(errors)
  await p.addInitScript((entries) => {
    for (const [key, value] of entries) window.localStorage.setItem('svencodes_' + key, value)
  }, settings)
}

// What `look` hands `openWith`: the settings it plants, and the puzzle URL when one is given.
/** @param {{ settings: string[][], url?: string }} options @param {(errors: string[]) => void} onErrors */
export const openOptions = (options, onErrors) => ({ seed: plantSettings(options.settings, onErrors), url: options.url })

// Replaying is `look`'s whole job when no URL is given, so it asks for LIVE_OFFLINE=1 and drops LIVE_REFRESH: the watch
// sets LIVE_REFRESH=1 for every live file and a child inherits it, which `modeFor` reads as a contradiction (#1315).
/** @param {NodeJS.ProcessEnv} env */
export const useReplayEnv = (env) => {
  delete env.LIVE_REFRESH
  env.LIVE_OFFLINE = '1'
  return env
}

async function look (options, onErrors) {
  if (options.url === undefined && !existsSync(harPath(process.env, homedir()))) {
    throw new Error('there is no recording of SudokuPad to replay: record it once with `npm run test:live:files -- live/startup.live.mjs`')
  }
  // Read before the browser opens, so a wrong path fails at once and not after the page has loaded.
  const snippet = options.eval === undefined ? undefined : readFileSync(options.eval, 'utf8')
  // Replaying never touches the network: a recording past a day old is used as it is, not checked.
  if (options.url === undefined) useReplayEnv(process.env)
  const browser = await chromium.launch()
  let context
  try {
    const opened = await openWith(browser, options.scripts, openOptions(options, onErrors))
    context = opened.context
    const { p } = opened
    for (const script of SCRIPTS.filter((s) => options.scripts.includes(s.file))) await script.ready(p)
    try {
      await pickTool(p, options.tool)
    } catch (e) {
      throw new Error(`could not select the ${options.tool} tool (#control-${options.tool}): ${e.message}`)
    }
    if (snippet !== undefined) {
      const result = await p.evaluate(`(async () => {\n${snippet}\n})()`)
      console.log(JSON.stringify(result ?? null, null, 2))
    }
    if (options.screenshot !== undefined) {
      await pictureOf(p, { path: options.screenshot, selector: options.selector, keepDialog: options.keepDialog })
      console.log(`screenshot: ${options.screenshot}`)
    }
  } finally {
    if (context) await closeRouted(context)
    await browser.close()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let collected = []
  let failed = false
  try {
    await look(parseArgs(process.argv.slice(2), SCRIPT_FILES), (errors) => { collected = errors })
  } catch (e) {
    console.error(e.message)
    failed = true
  }
  for (const line of collected) console.error(`skip or page error: ${line}`)
  if (failed) process.exit(1)
}
