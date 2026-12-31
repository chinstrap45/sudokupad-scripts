//   node live/run-live.mjs --part <k>/<n>              one of n parts of every live file; a file that fails is run once more
//   node live/run-live.mjs [--changed <ref>] [--list]  the live files the branch adds or edits since <ref>, default origin/dev
// The rule: live/README.md § The live gate.
import { execFileSync, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { run } from 'node:test'
import { spec } from 'node:test/reporters'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'
import { landingRef } from '../landing-ref.js'
import { jobsFrom } from '../node-test.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const readJson = (path) => JSON.parse(readFileSync(`${ROOT}${path}`, 'utf8'))

export const liveFilesIn = () => globSync('live/**/*.live.mjs', { cwd: ROOT }).sort()

// A file with no entry counts as the longest: nothing says it is short.
/** @param {string} file @param {Record<string, number>} seconds */
export const secondsOf = (file, seconds) => seconds[file] ?? Math.max(1, ...Object.values(seconds))

/** @param {string[]} files @param {Record<string, number>} seconds @param {number} k from 1 @param {number} n */
export function partOf (files, seconds, k, n) {
  const time = (file) => secondsOf(file, seconds)
  const parts = Array.from({ length: n }, () => ({ total: 0, files: /** @type {string[]} */ ([]) }))
  for (const file of [...files].sort((a, b) => time(b) - time(a))) {
    const part = parts.reduce((least, p) => p.total < least.total ? p : least)
    part.total += time(file)
    part.files.push(file)
  }
  return parts[k - 1].files
}

/** @param {string} part `<k>/<n>` */
export function filesOfPart (part) {
  const [k, n] = part.split('/').map(Number)
  if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n)) throw new Error(`--part takes <k>/<n>, 1 <= k <= n: ${part}`)
  const files = partOf(liveFilesIn(), readJson('live/file-seconds.json'), k, n)
  console.log(`part ${k} of ${n}: ${files.length} live files`)
  return files
}

// Throws when git cannot answer: an empty list would read as nothing changed.
/** @param {string} ref @param {string} [cwd] */
export function changedLiveFiles (ref, cwd = ROOT) {
  const git = (...args) => execFileSync('git', [...args, '--', 'live/*.live.mjs'], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
  return [...git('diff', '--merge-base', '--name-only', '--no-renames', '--diff-filter=d', ref), ...git('ls-files', '--others', '--exclude-standard')].sort()
}

// `check`: it ran and failed or hit the test time limit. `unrun`: a file that failed to load, ended non-zero or reported nothing, and a suite whose `before` hook
// threw, which is how a missing browser or a failed recording shows. `other`: a type of failure this does not know, so a new Node's is read and not dropped (#1959).
/** @typedef {{ name: string, path: string, kind: 'check' | 'unrun' | 'other', error: string }} Failure `path`: the name behind those of its suites */
/** @typedef {{ name: string, suite: boolean, reason: string }} Skip */
/** @typedef {{ failed: Map<string, Failure[]>, seconds: Record<string, number>, tests: string[], skipped: Skip[] }} FilesResult `tests`: the path of each test that reported */

/** @param {{ message: string, cause?: any }} error */
const messageOf = (error) => stripVTControlCharacters(String(error.cause?.message ?? error.cause ?? error.message)).replace(/\s+/g, ' ').trim().slice(0, 300)

// What a failure of the type Node gives says, or null for a suite that failed only because something inside it did and for a test cancelled with its parent.
/** @param {{ name: string, type: string | undefined, of: 'file' | 'suite' | 'test' }} event @returns {{ kind: Failure['kind'], name: string } | null} */
export function failureOf ({ name, type, of }) {
  if (type === 'testTimeoutFailure') return { kind: 'check', name }
  if (of === 'file' || type === 'hookFailed') return { kind: 'unrun', name }
  if (type === 'testCodeFailure' || (type === 'subtestsFailed' && of === 'test')) return { kind: 'check', name }
  return type === 'subtestsFailed' || type === 'cancelledByParent' ? null : { kind: 'other', name: `${name} (${type ?? 'no failure type'})` }
}

export const testTimeoutMs = () => Number(/--test-timeout=(\d+)/.exec(readJson('package.json').scripts['test:live:files'])[1])

// Ends the processes with `mark` among their arguments and all they started. By SIGKILL: Playwright answers a SIGTERM itself, which a test file that never yields cannot do.
/** @param {string} mark */
function killMarked (mark) {
  const processes = execFileSync('ps', ['-ww', '-eo', 'pid=,ppid=,args='], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').map((line) => {
    const [, pid, parent, args] = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? []
    return { pid: Number(pid), parent: Number(parent), args }
  })
  const found = processes.filter(({ args }) => args?.includes(mark))
  for (const { pid } of found) found.push(...processes.filter(({ parent }) => parent === pid))
  for (const { pid } of found) {
    try { process.kill(pid, 'SIGKILL') } catch (error) {
      // Gone since the listing.
      if (error.code !== 'ESRCH') throw error
    }
  }
}

// `run()` keeps the order given, which `node --test` sorts away. A file passes only when it reported success and did not itself fail: one that cannot
// load reports nothing, and one that exits non-zero fails after its report. `only`: run just the tests whose path matches one of these. `signal` stops the files with their browsers: `run()`'s own signal sends a SIGTERM.
/** @param {string[]} files @param {{ only?: string[] | null, write?: (text: string) => unknown, signal?: AbortSignal }} [options] @returns {Promise<FilesResult>} */
export async function runFiles (files, { only = null, write = (text) => process.stdout.write(text), signal } = {}) {
  const mark = `--run=${randomUUID()}`
  signal?.addEventListener('abort', () => killMarked(mark))
  const failed = new Map(files.map((file) => [file, /** @type {Failure[]} */ ([])]))
  const passed = new Set()
  const seconds = {}
  const tests = []
  const skipped = []
  // A failed check names the file it is written in, which may be a helper. Node reports file by file, so the checks before a file's own report are its own.
  let failures = /** @type {Failure[]} */ ([])
  const giveFailuresTo = (file) => { failed.get(file).push(...failures); failures = [] }
  const stream = run({ files: files.map((file) => `${ROOT}${file}`), concurrency: jobsFrom(process.env), timeout: testTimeoutMs(), argv: [mark], ...(only && { testNamePatterns: only.map((pattern) => new RegExp(pattern)) }) })
  // A test starts after the suites it is in, so the names above it are the last ones started.
  const names = []
  stream.on('test:start', ({ name, nesting }) => { names.length = nesting; names.push(name) })
  const pathAt = (nesting) => names.slice(0, nesting + 1).join(' ')
  /** @param {{ name: string, file?: string }} event */
  const isFile = ({ name, file }) => resolve(name) === file
  stream.on('test:pass', (event) => {
    const { name, nesting, skip, details } = event
    if (isFile(event)) return
    const suite = details.type === 'suite'
    if (!suite) tests.push(pathAt(nesting))
    if (skip !== undefined) skipped.push({ name, suite, reason: typeof skip === 'string' ? skip : '' })
  })
  stream.on('test:fail', (event) => {
    const { name, file, nesting, todo, details } = event
    if (!isFile(event) && details.type !== 'suite') tests.push(pathAt(nesting))
    if (todo !== undefined && todo !== false) return
    const type = /** @type {{ failureType?: string }} */ (details.error).failureType
    const path = isFile(event) ? relative(ROOT, file) : pathAt(nesting)
    const failure = failureOf({ type, name: isFile(event) ? path : name, of: isFile(event) ? 'file' : details.type === 'suite' ? 'suite' : 'test' })
    if (failure) failures.push({ ...failure, path, error: messageOf(details.error) })
    if (isFile(event)) {
      giveFailuresTo(path)
      passed.delete(path)
    }
  })
  stream.on('test:summary', ({ file, success, duration_ms: ms }) => {
    if (file === undefined) return
    const path = relative(ROOT, file)
    giveFailuresTo(path)
    if (success) passed.add(path)
    seconds[path] = Math.round(ms / 1000)
  })
  for await (const text of stream.compose(new spec())) write(text) // eslint-disable-line new-cap
  for (const file of passed) failed.delete(file)
  for (const [file, found] of failed) if (found.length === 0) found.push({ kind: 'unrun', name: file, path: file, error: 'the file reported no result' })
  return { failed, seconds, tests, skipped }
}

/** @param {'warning' | 'error'} level @param {string} title @param {string} text */
export const annotation = (level, title, text) => `::${level} title=${title}::${text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`

// `failed`: what is still red, by file: what failed the last time its file ran, and a check that failed the first time and did not run again. `slipped`: what failed once and then passed.
/**
 * @param {string[]} files
 * @param {{ runOnce?: (files: string[]) => Promise<FilesResult>, log?: (line: string) => void, again?: (failures: Failure[], file: string) => boolean }} [options]
 * @returns {Promise<{ first: FilesResult, failed: Map<string, Failure[]>, slipped: (Failure & { file: string })[] }>}
 */
export async function runPart (files, { runOnce = runFiles, log = console.log, again = () => true } = {}) {
  const first = await runOnce(files)
  log(`file seconds: ${JSON.stringify(first.seconds)}`)
  const failed = new Map(first.failed)
  const retried = [...first.failed].filter(([file, failures]) => again(failures, file))
  if (retried.length === 0) return { first, failed, slipped: [] }
  log(`running ${retried.length} failed file(s) once more`)
  const second = await runOnce(retried.map(([file]) => file))
  const slipped = []
  for (const [file, failures] of retried) {
    const still = second.failed.get(file)
    const gone = failures.filter((f) => !still?.some((s) => s.path === f.path))
    const passed = gone.filter((f) => !still || second.tests.includes(f.path))
    slipped.push(...passed.map((f) => ({ ...f, file })))
    if (still) failed.set(file, [...still, ...gone.filter((f) => !passed.includes(f))])
    else failed.delete(file)
    const named = `${file}: ${(still ?? failures).map((f) => f.name).join('; ')}`
    log(`${still ? 'failed twice' : 'needed a second run'}: ${named}`)
    // So a green run's page says which file needed it (#2119).
    if (!still) log(annotation('warning', 'Needed a second run', named))
  }
  return { first, failed, slipped }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { part: { type: 'string' }, changed: { type: 'string', default: landingRef(ROOT) }, list: { type: 'boolean' } } })
  if (values.part !== undefined) {
    process.exitCode = (await runPart(filesOfPart(values.part))).failed.size === 0 ? 0 : 1
  } else {
    const files = changedLiveFiles(values.changed)
    if (values.list) files.forEach((file) => console.log(file))
    else if (files.length === 0) console.log(`no live file added or edited since ${values.changed}`)
    else process.exitCode = spawnSync('npm', ['run', 'test:live:files', '--', ...files], { cwd: ROOT, stdio: 'inherit' }).status ?? 1
  }
}
