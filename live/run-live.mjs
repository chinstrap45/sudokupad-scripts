//   node live/run-live.mjs --part <k>/<n>              one of n parts of every live file; a file that fails is run once more
//   node live/run-live.mjs [--changed <ref>] [--list]  the live files the branch adds or edits since <ref>, default origin/dev
// The rule: live/README.md § The live gate.
import { execFileSync, spawnSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { landingRef } from '../landing-ref.js'
import { jobsFrom } from '../node-test.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const readJson = (path) => JSON.parse(readFileSync(`${ROOT}${path}`, 'utf8'))

export const liveFilesIn = () => globSync('live/**/*.live.mjs', { cwd: ROOT }).sort()

// A file with no entry counts as the longest: nothing says it is short.
/** @param {string[]} files @param {Record<string, number>} seconds @param {number} k from 1 @param {number} n */
export function partOf (files, seconds, k, n) {
  const longest = Math.max(1, ...Object.values(seconds))
  const time = (file) => seconds[file] ?? longest
  const parts = Array.from({ length: n }, () => ({ total: 0, files: /** @type {string[]} */ ([]) }))
  for (const file of [...files].sort((a, b) => time(b) - time(a))) {
    const part = parts.reduce((least, p) => p.total < least.total ? p : least)
    part.total += time(file)
    part.files.push(file)
  }
  return parts[k - 1].files
}

// Throws when git cannot answer: an empty list would read as nothing changed.
/** @param {string} ref @param {string} [cwd] */
export function changedLiveFiles (ref, cwd = ROOT) {
  const git = (...args) => execFileSync('git', [...args, '--', 'live/*.live.mjs'], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
  return [...git('diff', '--merge-base', '--name-only', '--no-renames', '--diff-filter=d', ref), ...git('ls-files', '--others', '--exclude-standard')].sort()
}

// `run()` keeps the order given, which `node --test` sorts away. A file passes only when it reported success and did not itself fail: one that cannot
// load reports nothing, and one that exits non-zero fails after its report.
/** @param {string[]} files @returns {Promise<{ failed: Map<string, string[]>, seconds: Record<string, number> }>} */
export async function runFiles (files) {
  const timeout = Number(/--test-timeout=(\d+)/.exec(readJson('package.json').scripts['test:live:files'])[1])
  const failed = new Map(files.map((file) => [file, /** @type {string[]} */ ([])]))
  const passed = new Set()
  const seconds = {}
  // A failed check names the file it is written in, which may be a helper. Node reports file by file, so the checks before a file's own report are its own.
  let checks = []
  const giveChecksTo = (file) => { failed.get(file).push(...checks); checks = [] }
  const stream = run({ files: files.map((file) => `${ROOT}${file}`), concurrency: jobsFrom(process.env), timeout })
  stream.on('test:fail', ({ name, file, todo, details }) => {
    if (todo !== undefined && todo !== false) return
    if (resolve(name) === file) {
      const path = relative(ROOT, file)
      checks.push(path)
      giveChecksTo(path)
      passed.delete(path)
    } else if (!['subtestsFailed', 'cancelledByParent'].includes(/** @type {{ failureType?: string }} */ (details.error).failureType)) checks.push(name)
  })
  stream.on('test:summary', ({ file, success, duration_ms: ms }) => {
    if (file === undefined) return
    const path = relative(ROOT, file)
    giveChecksTo(path)
    if (success) passed.add(path)
    seconds[path] = Math.round(ms / 1000)
  })
  for await (const text of stream.compose(new spec())) process.stdout.write(text) // eslint-disable-line new-cap
  for (const file of passed) failed.delete(file)
  return { failed, seconds }
}

// True when every file passed, on its first run or its second.
/** @param {string[]} files @param {typeof runFiles} [runOnce] @param {(line: string) => void} [log] */
export async function runPart (files, runOnce = runFiles, log = console.log) {
  const first = await runOnce(files)
  log(`file seconds: ${JSON.stringify(first.seconds)}`)
  if (first.failed.size === 0) return true
  log(`running ${first.failed.size} failed file(s) once more`)
  const second = await runOnce([...first.failed.keys()])
  for (const [file, checks] of first.failed) {
    const named = `${file}: ${(second.failed.get(file) ?? checks).join('; ') || 'no check named'}`
    log(`${second.failed.has(file) ? 'failed twice' : 'needed a second run'}: ${named}`)
    // A GitHub annotation, so a green run's page says which file needed it (#2119).
    if (!second.failed.has(file)) log(`::warning title=Needed a second run::${named.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`)
  }
  return second.failed.size === 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { part: { type: 'string' }, changed: { type: 'string', default: landingRef(ROOT) }, list: { type: 'boolean' } } })
  if (values.part !== undefined) {
    const [k, n] = values.part.split('/').map(Number)
    if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n)) throw new Error(`--part takes <k>/<n>, 1 <= k <= n: ${values.part}`)
    const files = partOf(liveFilesIn(), readJson('live/file-seconds.json'), k, n)
    console.log(`part ${k} of ${n}: ${files.length} live files`)
    process.exitCode = await runPart(files) ? 0 : 1
  } else {
    const files = changedLiveFiles(values.changed)
    if (values.list) files.forEach((file) => console.log(file))
    else if (files.length === 0) console.log(`no live file added or edited since ${values.changed}`)
    else process.exitCode = spawnSync('npm', ['run', 'test:live:files', '--', ...files], { cwd: ROOT, stdio: 'inherit' }).status ?? 1
  }
}
