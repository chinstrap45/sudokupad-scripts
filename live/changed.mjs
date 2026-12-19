// `npm run test:live:changed` (#1026): runs the live files a change touches, not the whole suite, which the nightly watch (`live/watch.mjs`) runs on GitHub.
//   node live/changed.mjs [--changed <ref>] [--list] [--whole-scripts]
// `--whole-scripts` selects every live file of each script the diff touches, and for that script nothing else.
// `--changed <ref>` (default origin/dev, where work lands; `landing-ref.js`) is the base: the paths the branch committed since it, plus what is edited or untracked. `--list` prints the
// selected files, one per line, and runs nothing. Otherwise it first waits for the 1-minute load to fall under 8, up to 15 minutes (`live/load-wait.mjs`, #1332), then runs them with `npm run test:live:files`, so they get the time limit and the width cap.
// What a path selects, and which paths widen the run to every live file: `live/README.md` § The live gate. The last line says `(narrowed: ...)` or
// `(widened: <path> ...)` (on stderr under `--list`); an empty selection says "no live file touched".
import { execFileSync, spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { createRequire } from 'node:module'
import { landingRef } from '../landing-ref.js'
import { busyNote, loadNote, waitForLoad } from './load-wait.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SITE_CHECK = 'live/site-slideshow.live.mjs'
// What runs every live file, so a change to it runs one live file through it.
const RUNNER_FILES = ['package.json', 'node-test.js']
const RUNNER_CHECK = 'live/startup.live.mjs'
// The tables of every script, loaded by nearly every suite: a change to one selects the top-level live files, which load every script through it, and no folder of its
// own (#1276). A row changes in the same diff as its script, whose own change selects the script's folder.
const SCRIPT_TABLES = ['live/scripts.mjs', 'live/all-scripts.mjs']
export const NO_LIVE_DIRS = ['docs', 'test', 'hooks', '.github', 'lib', 'types']
export const NO_LIVE_FILES = ['LICENSE', '.gitignore', 'build.js', 'sync-slides.js', 'site-pages.js', 'landing-ref.js', 'build-site.js', 'perf-baseline.json', 'typecheck.js', 'tsconfig.json', 'tsconfig.tools.json']
const NO_LIVE_EFFECT = [(path) => NO_LIVE_DIRS.some((dir) => path.startsWith(`${dir}/`)), (path) => path.endsWith('.md') || path.startsWith('live/'), (path) => NO_LIVE_FILES.includes(path)]
const sorted = (files) => [...new Set(files)].sort()

// Every relative path written as a string, and every bare `*.user.js` name (a suite that injects another script loads it from the repo root by that name).
// A template with `${` is not one: its path is not known.
/** @param {string} source */
export const referencesOf = (source) => [...source.matchAll(/['"`](\.{1,2}\/[^'"`\s$]+|[\w-]+\.user\.js)['"`]/g)].map((m) => m[1])

// A new `*.live.mjs` is found by being here, so a new suite needs no edit.
export const liveFilesIn = () => sorted(/** @type {string[]} */ (readdirSync(`${ROOT}live`, { recursive: true })).filter((f) => f.endsWith('.live.mjs')).map((f) => `live/${f}`))

// Only "no such file" is absent. A read that fails any other way (no permission, too many open files) throws: a reference dropped for it would narrow the selection with nothing said.
/** @param {{ code?: string }} e */
export const isAbsent = (e) => ['ENOENT', 'ENOTDIR', 'EISDIR'].includes(e.code)
const readOrNull = (path) => {
  try { return readFileSync(`${ROOT}${path}`, 'utf8') } catch (e) {
    if (isAbsent(e)) return null
    throw e
  }
}

// What each live file reaches: itself, the repo files it names by a relative path, and what those files name in turn. Only `.js` and `.mjs` files are read
// further: a `*.user.js` is a leaf (its strings are the script's, not the test's), and so is any other file.
/** @param {string[]} liveFiles @param {(path: string) => string | null} [read] @returns {Map<string, Set<string>>} */
export function reachOf (liveFiles, read = readOrNull) {
  const reach = new Map()
  for (const root of liveFiles) {
    const seen = new Set([root])
    const folder = root.match(/^live\/[^/]+\//)?.[0]
    const queue = [root]
    while (queue.length) {
      const file = queue.pop()
      const source = /\.m?js$/.test(file) && !file.endsWith('.user.js') ? read(file) : null
      for (const ref of source === null ? [] : referencesOf(source)) {
        const bare = !ref.includes('/')
        // A bare script name counts only where the test itself names a script: in its own file, or in a helper inside its own `live/<script>/` folder (#1356). Shared code
        // (script-registry.js, lib/, live/*.mjs, another script's folder) lists every script, so a name there would make every suite reach every script. Its relative imports still count.
        if (bare && file !== root && !(folder && file.startsWith(folder))) continue
        const target = bare ? ref : posix.normalize(posix.join(posix.dirname(file), ref))
        if (seen.has(target) || target.startsWith('..') || read(target) === null) continue
        seen.add(target)
        queue.push(target)
        // A script's own module stands for the script, as a changed path under src/ does (`selectLiveFiles`).
        const script = /^src\/([^/]+)\//.exec(target)
        if (script) seen.add(`${script[1]}.user.js`)
      }
    }
    reach.set(root, seen)
  }
  return reach
}

// Which live files install every SudokuPad script (#1356). Read from the code, not from a list of helper names:
//   - a helper installs every script when it reads the whole list: `SCRIPT_FILES`, `scriptFiles()`, `SCRIPTS.map((s) => s.file)`, or a module constant bound to one of those
//     (`const FILES = SCRIPTS.map(...)` in all-scripts.mjs), or when it calls another such helper;
//   - a live file installs every script when it calls such a helper, in its own file or in any file it reaches.
// `SCRIPT_FILES.map` and `.includes` only read it as names. A helper's own definition is not a use of it, so a file that merely imports another export of a module that
// defines one (puzzles.mjs, all-scripts.mjs) installs nothing. Statements are cut at a line that starts in column 0; names are matched across files, a clash is counted.
const chunksOf = (source) => source.split('\n').filter((line) => !/^\s*\/\//.test(line)).join('\n').split(/^(?=[^\s})\]])/m).filter((chunk) => !/^import\b/.test(chunk))
const FUNCTION_DEFINITION = /^(?:export\s+)?(?:async\s+)?function\s+(\w+)|^(?:export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>/
const CONSTANT_DEFINITION = /^(?:export\s+)?const\s+(\w+)\s*=/
const ALL_SCRIPT_FILES = [/\bSCRIPT_FILES\b(?!\s*=[^=]|\.map\b|\.includes\b)/, /\bscriptFiles\s*\(/, /\bSCRIPTS\s*\.map\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1\.file\b/]
const functionNameOf = (chunk) => { const m = FUNCTION_DEFINITION.exec(chunk); return m && (m[1] ?? m[2]) }
const mentions = (chunk, name) => new RegExp(`(?<![\\w.])${name}\\b(?!\\.map\\b|\\.includes\\b)`).test(chunk)
const calls = (chunk, name) => new RegExp(`(?<![\\w.])(?<!function )${name}\\s*\\(`).test(chunk)

/** @param {string[]} liveFiles @param {Map<string, Set<string>>} reach @param {(path: string) => string | null} [read] @returns {Set<string>} */
export function installersOf (liveFiles, reach, read = readOrNull) {
  const files = new Map()
  for (const file of new Set(liveFiles.flatMap((root) => [...reach.get(root)]))) {
    // Only the harness under live/: script-registry.js defines `scriptFiles()` and is not a helper that installs.
    if (!/^live\/.*\.mjs$/.test(file)) continue
    const chunks = chunksOf(read(file) ?? '')
    // The module constants bound to the whole list, closed over each other, never counted as a use: `export const SCRIPT_FILES = scriptFiles()` is the list itself.
    const aliases = new Set()
    const listed = (chunk) => ALL_SCRIPT_FILES.some((re) => re.test(chunk)) || [...aliases].some((name) => mentions(chunk, name))
    for (let grown = true; grown;) {
      grown = false
      for (const chunk of chunks) {
        const name = functionNameOf(chunk) ? null : CONSTANT_DEFINITION.exec(chunk)?.[1]
        if (name && !aliases.has(name) && listed(chunk)) { aliases.add(name); grown = true }
      }
    }
    files.set(file, { chunks, aliases, listed })
  }
  const helpers = new Set()
  for (let grown = true; grown;) {
    grown = false
    for (const { chunks, listed } of files.values()) {
      for (const chunk of chunks) {
        const name = functionNameOf(chunk)
        if (name && !helpers.has(name) && (listed(chunk) || [...helpers].some((h) => calls(chunk, h)))) { helpers.add(name); grown = true }
      }
    }
  }
  const installs = ({ chunks, aliases, listed }) => chunks.some((chunk) => {
    if (functionNameOf(chunk)) return false
    const constant = CONSTANT_DEFINITION.exec(chunk)?.[1]
    if (constant && aliases.has(constant)) return false
    return listed(chunk) || [...helpers].some((h) => calls(chunk, h))
  })
  return new Set(liveFiles.filter((root) => [...reach.get(root)].some((file) => files.has(file) && installs(files.get(file)))))
}

// The shared modules a script built from src/ imports, as `lib/<name>.js` to the root files of the scripts that import it, directly or through another module (#1701).
// `sources`: a script's root file to its source folder (`SOURCE_FOLDERS` of `script-registry.js`). A module is imported by a relative path ending in `.js`.
/** @param {Record<string, string>} sources @param {(path: string) => string | null} [read] @param {(folder: string) => string[]} [filesIn] @returns {Map<string, string[]>} */
export function libImportersOf (sources, read = readOrNull, filesIn = (folder) => /** @type {string[]} */ (readdirSync(`${ROOT}${folder}`, { recursive: true })).filter((f) => f.endsWith('.js')).map((f) => `${folder}/${f}`)) {
  const importers = new Map()
  for (const [script, folder] of Object.entries(sources)) {
    const seen = new Set()
    const queue = filesIn(folder)
    while (queue.length) {
      const file = queue.pop()
      for (const [, ref] of (read(file) ?? '').matchAll(/\bfrom '(\.{1,2}\/[^']+\.js)'/g)) {
        const target = posix.normalize(posix.join(posix.dirname(file), ref))
        if (!target.startsWith('lib/') || seen.has(target)) continue
        seen.add(target)
        queue.push(target)
      }
    }
    for (const lib of seen) importers.set(lib, [...(importers.get(lib) ?? []), script])
  }
  return importers
}

// `scripts`: the root `*.user.js` of the scripts that run on SudokuPad (`scriptFiles()` of `script-registry.js`). `libImporters`: `libImportersOf`'s answer.
// A path under `src/<script name>/` counts as that script's root file, and a `lib/<name>.js` as the root file of each script that imports it.
// `wholeScripts`: a changed script selects its own folder only, without the top-level files, the installers or the suites that name it. Every other path selects,
// and widens, as without it.
/** @param {{ changed: string[], liveFiles: string[], reach: Map<string, Set<string>>, scripts: string[], installers?: Set<string>, libImporters?: Map<string, string[]>, wholeScripts?: boolean }} selection */
export function selectLiveFiles ({ changed, liveFiles, reach, scripts, installers = new Set(), libImporters = new Map(), wholeScripts = false }) {
  const picked = new Set()
  let widenedBy = null
  const placedAs = (path) => {
    const source = /^src\/([^/]+)\//.exec(path)
    if (source) return [`${source[1]}.user.js`]
    const importers = libImporters.get(path) ?? []
    return wholeScripts && importers.length ? importers : [path, ...importers]
  }
  for (const path of changed.flatMap(placedAs)) {
    let placed = NO_LIVE_EFFECT.some((rule) => rule(path))
    if (liveFiles.includes(path)) picked.add(path)
    if (RUNNER_FILES.includes(path)) {
      if (liveFiles.includes(RUNNER_CHECK)) picked.add(RUNNER_CHECK)
      placed = true
    }
    if (/^[^/]+\.user\.js$/.test(path)) {
      const folder = `live/${path.replace(/\.user\.js$/, '')}/`
      const loadsIt = (file) => !wholeScripts && scripts.includes(path) && (posix.dirname(file) === 'live' || installers.has(file))
      for (const file of liveFiles) if (file.startsWith(folder) || loadsIt(file)) picked.add(file)
      placed = true
      if (wholeScripts) continue
    }
    if (SCRIPT_TABLES.includes(path)) {
      for (const file of liveFiles) if (posix.dirname(file) === 'live') picked.add(file)
      // Skips the reach below, which every live file passes through a table: it would select them all.
      continue
    }
    if (path.startsWith('site/')) {
      if (liveFiles.includes(SITE_CHECK)) picked.add(SITE_CHECK)
      placed = true
    }
    for (const [file, reached] of reach) {
      if (reached.has(path)) {
        picked.add(file)
        placed = true
      }
    }
    if (!placed && widenedBy === null) widenedBy = path
  }
  return { files: widenedBy === null ? sorted(picked) : sorted(liveFiles), widenedBy }
}

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean)

// What a worker has changed: committed since `ref`, edited, and untracked. `--no-renames` names a rename's old path too. Throws when git cannot answer (a ref that
// does not exist): an empty list would read as "nothing changed".
/** @param {string} ref @param {string} [cwd] */
export function changedPaths (ref, cwd = ROOT) {
  return sorted([
    ...git(cwd, ['diff', '--name-only', '--no-renames', `${ref}...HEAD`]),
    ...git(cwd, ['diff', '--name-only', '--no-renames', 'HEAD']),
    ...git(cwd, ['ls-files', '--others', '--exclude-standard'])
  ])
}

/** @param {{ changed: string[], wholeScripts?: boolean }} change */
export function plan ({ changed, wholeScripts }) {
  const liveFiles = liveFilesIn()
  const { scriptFiles, SOURCE_FOLDERS } = createRequire(import.meta.url)('../script-registry.js')
  const reach = reachOf(liveFiles)
  return { ...selectLiveFiles({ changed, liveFiles, reach, scripts: scriptFiles(), installers: installersOf(liveFiles, reach), libImporters: libImportersOf(SOURCE_FOLDERS), wholeScripts }), total: liveFiles.length }
}

// `args`: the command line after the file's name. `changed`: the paths changed since a ref.
/** @param {string[]} args @param {(ref: string) => string[]} [changed] */
export function planFor (args, changed = changedPaths) {
  const { values } = parseArgs({ args, options: { changed: { type: 'string', default: landingRef(ROOT) }, list: { type: 'boolean' }, 'whole-scripts': { type: 'boolean' } } })
  return { ...plan({ changed: changed(values.changed), wholeScripts: values['whole-scripts'] }), list: values.list }
}

// Waits for the load (#1332), then runs the files through `npm run test:live:files`; resolves the exit status. `wait` and `run` are the seams a test replaces.
/**
 * @param {string[]} files
 * @param {{ wait?: () => Promise<Parameters<typeof loadNote>[0]>, run?: (args: string[]) => { status: number | null }, log?: (line: string) => void }} [seams]
 */
export async function runLiveFiles (files, {
  wait = () => waitForLoad({ onBusy: (load) => console.log(busyNote(load)) }),
  run = (args) => spawnSync('npm', args, { cwd: ROOT, stdio: 'inherit' }),
  log = console.log
} = {}) {
  log(loadNote(await wait()))
  return run(['run', 'test:live:files', '--', ...files]).status ?? 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { files, widenedBy, total, list } = planFor(process.argv.slice(2))
  const note = widenedBy === null ? `(narrowed: ${files.length} of ${total} live files)` : `(widened: ${widenedBy} is not a path it can place, so every live file)`
  if (list) {
    files.forEach((f) => console.log(f))
    console.error(note)
  } else if (files.length === 0) {
    console.log(`no live file touched ${note}`)
  } else {
    console.log(note)
    process.exitCode = await runLiveFiles(files)
  }
}
