// Picks and runs live files, two ways:
//   node live/run-live.mjs --part <k>/<n>            CI (`ci.yml`): the k-th of n parts of every live file, a file that fails run once more
//   node live/run-live.mjs [--changed <ref>] [--list]  a worker: the live files the branch itself adds or edits since <ref> (default origin/dev, `landing-ref.js`); `--list` only prints them
import { execFileSync, spawnSync } from 'node:child_process'
import { globSync, readFileSync } from 'node:fs'
import { relative } from 'node:path'
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { landingRef } from '../landing-ref.js'
import { jobsFrom } from '../node-test.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const readJson = (path) => JSON.parse(readFileSync(`${ROOT}${path}`, 'utf8'))

export const liveFilesIn = () => globSync('live/**/*.live.mjs', { cwd: ROOT }).sort()

// Each file, longest first, goes to the part with the least time so far. A file with no entry counts as the longest: nothing says it is short.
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

// Added, edited and untracked, never deleted. Throws when git cannot answer.
/** @param {string} ref @param {string} [cwd] */
export function changedLiveFiles (ref, cwd = ROOT) {
  const git = (...args) => execFileSync('git', [...args, '--', 'live/*.live.mjs'], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
  return [...git('diff', '--merge-base', '--name-only', '--no-renames', '--diff-filter=d', ref), ...git('ls-files', '--others', '--exclude-standard')].sort()
}

// Runs the files in the order given (`node --test` sorts them) and resolves each file's seconds and the failed files with their failed checks. A file passes only
// when it reported success and nothing in it failed: one that cannot load reports no success, one that exits non-zero fails after it.
/** @param {string[]} files @returns {Promise<{ failed: Map<string, string[]>, seconds: Record<string, number> }>} */
export async function runFiles (files) {
  const timeout = Number(/--test-timeout=(\d+)/.exec(readJson('package.json').scripts['test:live:files'])[1])
  const failed = new Map(files.map((file) => [file, /** @type {string[]} */ ([])]))
  const passed = new Set(files)
  const reported = new Set()
  const seconds = {}
  const nameOf = (file) => relative(ROOT, file)
  const stream = run({ files: files.map((file) => `${ROOT}${file}`), concurrency: jobsFrom(process.env), timeout })
  stream.on('test:fail', ({ name, file, todo, details }) => {
    if (todo !== undefined && todo !== false) return
    passed.delete(nameOf(file))
    if (!['subtestsFailed', 'cancelledByParent'].includes(/** @type {{ failureType?: string }} */ (details.error).failureType)) failed.get(nameOf(file)).push(name)
  })
  stream.on('test:summary', ({ file, success, duration_ms: ms }) => {
    if (file === undefined) return
    if (success) reported.add(nameOf(file))
    seconds[nameOf(file)] = Math.round(ms / 1000)
  })
  for await (const text of stream.compose(new spec())) process.stdout.write(text) // eslint-disable-line new-cap
  for (const file of files) if (passed.has(file) && reported.has(file)) failed.delete(file)
  return { failed, seconds }
}

// A file that fails is run once more; true when each then passed. The nightly watch has no second run, so it still reports a flaky check.
/** @param {string[]} files @param {typeof runFiles} [runOnce] @param {(line: string) => void} [log] */
export async function runPart (files, runOnce = runFiles, log = console.log) {
  const first = await runOnce(files)
  log(`file seconds: ${JSON.stringify(first.seconds)}`)
  if (first.failed.size === 0) return true
  log(`running ${first.failed.size} failed file(s) once more`)
  const second = await runOnce([...first.failed.keys()])
  for (const [file, checks] of first.failed) {
    log(`${second.failed.has(file) ? 'failed twice' : 'needed a second run'}: ${file}: ${(second.failed.get(file) ?? checks).join('; ') || 'no check named'}`)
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
