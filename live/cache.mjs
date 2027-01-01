// SudokuPad served from a recording (a HAR) instead of sudokupad.app. Not a check, so `live/**/*.live.mjs` skips it.
// The one recording, for this repo and for a renderer in a sibling checkout, which loads this file with `require()`: no top-level `await` here.
// A refresh merges into the file and never replaces it, so an entry only the renderer asked for survives. Puzzle data (`/api/puzzle/`) is never written.
// A recording older than 24 hours is checked against SudokuPad's version (`?v=`, docs/research/sudokupad-version-signal.md); a failed check replays and warns.
// It is SudokuPad's own code, so it lives outside the repo: `${XDG_CACHE_HOME:-~/.cache}/sudokupad-scripts/live/`.
//   LIVE_REFRESH=1  refresh now, whatever the recording's age
//   SUDOKUPAD_HAR   the recording's path, instead of the cache folder's (the renderer's own name for it)
//   LIVE_OFFLINE=1  never touch the network: fail with no recording; a request the recording lacks is aborted and the process exits 1 naming it
// A recording must hold fabric.js (Text Anywhere's live check needs it): a fresh one without it fails the run, and an existing one is recorded again at once.
// Snags this works around: docs/research/2026-10-04-offline-render-har.md of sudokupad-art, which records the same app the same way.

import { chromium } from 'playwright'
import { mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { openSettingsDialog } from './settings.mjs'

/** @typedef {{ route: (url: string | RegExp | ((url: URL) => boolean), handler: (route: import('playwright').Route) => unknown) => Promise<unknown>, routeFromHAR: (har: string, options?: { notFound?: 'abort' | 'fallback' }) => Promise<unknown> }} Routable the part of a page or a context that routes requests: both have it, and a test's stand-in has only it */
/** @typedef {{ request: { method: string, url: string, postData?: { text?: string }, [field: string]: unknown }, response: { status: number, content: { mimeType?: string, encoding?: string, text?: string, [field: string]: unknown }, [field: string]: unknown }, [field: string]: unknown }} HarEntry */
/** @typedef {{ log: { version?: string, entries: HarEntry[] } }} Har a HAR recording, as far as this module reads one */
/** @typedef {{ status: number, statusText?: string, headers: Array<{ name: string, value: string }>, body: Buffer }} Answer what the network said to a GET */

export const MAX_AGE_MS = 24 * 60 * 60 * 1000
export const LOCK_STALE_MS = 10 * 60 * 1000
const LOCK_WAIT_MS = 15 * 60 * 1000
// A miss waits less: a page is waiting for its answer. Past this the answer is served and the entry is not kept: another process's
// refresh can hold the lock for minutes.
const MISS_LOCK_WAIT_MS = 10 * 1000
// How long a run marker (below) names its runner: a full run takes minutes, so an older one is another run's.
const RUN_MARKER_MAX_AGE_MS = 60 * 60 * 1000
export const LOAD_MS = 60000

export const SUDOKUPAD_ORIGIN = 'https://sudokupad.app'
const TRACKERS = /cookiebot|googletagmanager|plausible/
// The solve counter's URL is named after the puzzle, so it cannot be replayed. It is answered, never aborted: an aborted fetch rejects, and SudokuPad
// logs that as a console error the fuzz reads as a crash. Answering it also keeps a test's solve out of SudokuPad's counts.
const SOLVE_COUNTER = /api\.sudokupad\.com\/counter/
const answerSolveCounter = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
// The recorder never solves a puzzle, so the recording lacks this list SudokuPad fetches on a solve; the server's own answer is the empty list.
const REPLAY_TEST_LIST = /^https:\/\/sudokupad\.app\/assets\/replaytest\.config\.json(\?|$)/
const answerReplayTestList = (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"puzzleids":[]}' })
// The home screen icon, which Firefox asks for and Chromium does not. The site has none (404), an error answer is not kept in the recording, and so
// every Firefox test file needed the network for it.
const TOUCH_ICON = /^https:\/\/sudokupad\.app\/apple-touch-icon(-precomposed)?\.png(\?|$)/
const answerNoTouchIcon = (route) => route.fulfill({ status: 404, contentType: 'text/plain', body: '' })
// The requests `routeStubs` answers or aborts, which no refresh fetches.
const STUBBED = [TRACKERS, SOLVE_COUNTER, REPLAY_TEST_LIST, TOUCH_ICON]
// What the recorder and the replay both route, so a stub added to one is added to the other. A page that loads from the live site routes only these.
/** @param {Routable} target */
export const routeStubs = async (target) => {
  await target.route(TRACKERS, (r) => r.abort())
  await target.route(SOLVE_COUNTER, answerSolveCounter)
  await target.route(REPLAY_TEST_LIST, answerReplayTestList)
  await target.route(TOUCH_ICON, answerNoTouchIcon)
}
// SudokuPad serves its fonts as text/html, which Playwright would store as UTF-8 text and so corrupt.
const FONT_FILE = /^https:\/\/sudokupad\.app\/.*\.(ttf|otf|woff2?)(\?|$)/
export const START = /Start Puzzle|Continue|Resume/i

export const puzzleUrl = () => readFileSync(new URL('./puzzle-url.txt', import.meta.url), 'utf8').trim()

/** @param {Record<string, string | undefined>} env @param {string} home */
export const cacheHome = (env, home) => env.XDG_CACHE_HOME || join(home, '.cache')

/** @param {Record<string, string | undefined>} env @param {string} home */
export const harPath = (env, home) => env.SUDOKUPAD_HAR || join(cacheHome(env, home), 'sudokupad-scripts', 'live', 'sudokupad.har')

// Returns 'record', 'replay', 'restamp' (replay, after stamping the recording with the time now) or 'needs-check' (stale, and `versionCheck` not known yet).
// `versionCheck` is 'same', 'changed' or 'failed'. `incomplete` (a recording that lacks a file a check needs, see `hasFabric`) records at once, once per run,
// whatever its age or version, since a restamp or a replay would keep the gap. LIVE_REFRESH=1 records once per run, so a run that has already refreshed replays.
// LIVE_OFFLINE=1 never records and never checks, so it throws when there is nothing to replay.
/**
 * @param {{ env: Record<string, string | undefined>, exists: boolean, mtimeMs: number, now: number, refreshedThisRun?: boolean, versionCheck?: string, incomplete?: boolean }} state
 * @returns {string}
 */
export function modeFor ({ env, exists, mtimeMs, now, refreshedThisRun, versionCheck, incomplete = false }) {
  if (env.LIVE_OFFLINE === '1') {
    if (env.LIVE_REFRESH === '1') throw new Error('LIVE_OFFLINE=1 and LIVE_REFRESH=1 contradict: one never touches the network, the other records from it')
    if (!exists) throw new Error('LIVE_OFFLINE=1 but there is no recording to replay: run once without it to record')
    return 'replay'
  }
  if (((env.LIVE_REFRESH === '1' || incomplete) && !refreshedThisRun) || !exists) return 'record'
  if (now - mtimeMs <= MAX_AGE_MS) return 'replay'
  if (versionCheck === undefined) return 'needs-check'
  return { same: 'restamp', changed: 'record', failed: 'replay' }[versionCheck]
}

const VERSION = /\?v=(\d+(?:\.\d+)+)/

/** @param {string} html @returns {string | null} */
export const pageVersion = (html) => VERSION.exec(html)?.[1] ?? null

const fetchPuzzlePage = async () => {
  const response = await fetch(puzzleUrl(), { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(`${puzzleUrl()} answered ${response.status}`)
  return response.text()
}

// Null when the recording has no page, names no version or cannot be read. Null is an answer here and not a swallowed failure: a recording that
// cannot say what it holds is one to replace, and recording again replaces it.
const recordedVersion = (file) => {
  try {
    const page = recordedPage(JSON.parse(readFileSync(file, 'utf8')))
    return page === undefined ? null : pageVersion(String(page))
  } catch {
    return null
  }
}

// Throws when the page cannot be fetched or names no version, so the caller sees a failed read and not a guess.
/** @param {() => Promise<string>} [fetchHtml] */
export async function liveVersion (fetchHtml = fetchPuzzlePage) {
  const version = pageVersion(await fetchHtml())
  if (version === null) throw new Error('the live puzzle page names no version')
  return version
}

// A recording that names no version or cannot be read counts as changed.
/** @param {string} file @param {() => Promise<string>} [fetchHtml] */
export async function checkVersion (file, fetchHtml = fetchPuzzlePage) {
  return recordedVersion(file) === await liveVersion(fetchHtml) ? 'same' : 'changed'
}

// Puzzle data is answered live every time, so the recording is never a puzzle cache: the app's own `/api/puzzle/` and its two fallbacks
// (`sudokupad.svencodes.com/ctclegacy/`, Firebase storage).
const PUZZLE_DATA = /^https?:\/\/([^/]+\/api\/puzzle\/|sudokupad\.svencodes\.com\/ctclegacy\/|firebasestorage\.googleapis\.com\/)/
const isPageEntry = (e) => e.request.method === 'GET' && /^text\/html/.test(e.response.content.mimeType ?? '') && Boolean(e.response.content.text) && !FONT_FILE.test(e.request.url)
const requestKey = (e) => `${e.request.method} ${e.request.url} ${e.request.postData?.text ?? ''}`
const keptBytes = (e) => e.response.content.encoding === 'base64'
// The HTML document's own content: every puzzle path gets the same document, so one held under another URL is the same page.
const pageKey = (e) => isPageEntry(e) ? `page ${e.response.content.text}` : requestKey(e)

// `har` with `fresh` entries added as the newest: one entry per request, the newer replacing the older and moving to the end.
// Left out: a request the recorder aborted (status -1) and puzzle data. Of two entries for a request the one that kept its bytes (base64) wins, else the newer:
// the recorder logs a re-served font twice, once as the app was served and once as fetched. A page of HTML is its own content, so a
// document already held under another URL is not kept twice.
/** @param {Har} har @param {HarEntry[]} [fresh] @returns {Har} */
export function cleanHar (har, fresh = []) {
  const keeps = (/** @type {HarEntry} */ e) => e.response.status > 0 && !PUZZLE_DATA.test(e.request.url)
  const newest = (/** @type {Map<string, HarEntry>} */ map, /** @type {string} */ key, /** @type {HarEntry} */ e) => { map.delete(key); map.set(key, e) }
  const byRequest = new Map()
  for (const e of [...har.log.entries, ...fresh].filter(keeps)) {
    const held = byRequest.get(requestKey(e))
    if (!(held && keptBytes(held) && !keptBytes(e))) newest(byRequest, requestKey(e), e)
  }
  const byPage = new Map()
  for (const e of byRequest.values()) newest(byPage, pageKey(e), e)
  return { ...har, log: { ...har.log, entries: [...byPage.values()] } }
}

/** @param {string} file @returns {Har | null} null when there is no file */
export function readHar (file) {
  try { return JSON.parse(readFileSync(file, 'utf8')) } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
}

const APP_HOST = new URL(SUDOKUPAD_ORIGIN).hostname
/** @param {Har} har @param {(e: HarEntry) => boolean} matches @returns {HarEntry | undefined} */
const newestEntry = (har, matches) => har.log.entries
  .filter((e) => e.request.method === 'GET' && new URL(e.request.url).hostname === APP_HOST && e.response.content.text && matches(e)).pop()
/** @param {HarEntry | undefined} e */
const bodyOf = (e) => e && (keptBytes(e) ? Buffer.from(e.response.content.text ?? '', 'base64') : e.response.content.text)

// One document serves every puzzle path.
/** @param {Har} har */
export const recordedPage = (har) => bodyOf(newestEntry(har, isPageEntry))
/** @param {Har} har */
export const recordedPageUrl = (har) => newestEntry(har, isPageEntry)?.request.url ?? puzzleUrl()
/** @param {Har} har @param {string} path */
export const recordedFile = (har, path) => bodyOf(newestEntry(har, (e) => new URL(e.request.url).pathname === `/${path.replace(/^\//, '')}`))

// Every status is returned: the caller decides what counts as a failure.
/** @param {string} url @returns {Promise<Answer>} */
export async function fetchAnswer (url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  return { status: response.status, statusText: response.statusText, headers: [...response.headers].map(([name, value]) => ({ name, value })), body: Buffer.from(await response.arrayBuffer()) }
}

const BODY_AS_TEXT = /^(text\/|application\/([^;]*\+)?(json|javascript|x-javascript|xml)|image\/svg)/i
// What the response's own length and encoding say is about the bytes on the wire, not the body stored here.
const WIRE_HEADER = /^(content-encoding|content-length|transfer-encoding|connection)$/i
/** @param {Answer['headers']} headers */
export const withoutWireHeaders = (headers) => headers.filter((h) => !WIRE_HEADER.test(h.name))
/** @param {string} url @param {Answer} answer @returns {HarEntry} */
export function entryFor (url, { status, statusText = '', headers, body }) {
  const font = FONT_FILE.test(url)
  const type = font ? 'application/octet-stream' : headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? ''
  const asText = !font && BODY_AS_TEXT.test(type)
  return {
    startedDateTime: new Date().toISOString(),
    time: 0,
    request: { method: 'GET', url, httpVersion: 'HTTP/1.1', cookies: [], headers: [], queryString: [...new URL(url).searchParams].map(([name, value]) => ({ name, value })), headersSize: -1, bodySize: -1 },
    response: {
      status,
      statusText,
      httpVersion: 'HTTP/1.1',
      cookies: [],
      headers: withoutWireHeaders(headers).map((h) => font && h.name.toLowerCase() === 'content-type' ? { name: h.name, value: type } : h),
      content: { size: -1, mimeType: type, text: body.toString(asText ? 'utf8' : 'base64'), ...(asText ? {} : { encoding: 'base64' }) },
      headersSize: -1,
      bodySize: -1,
      redirectURL: ''
    },
    cache: {},
    timings: { send: -1, wait: -1, receive: 0 }
  }
}

// fabric.js, which SudokuPad loads only when Test Markup is turned on, so a plain visit does not fetch it and
// `record` turns Test Markup on. Text Anywhere's live check needs it, and a replay that lacks it leaves that check
// unrun with no failing assertion.
const FABRIC = /^https:\/\/sudokupad\.app\/fabric[^/?]*\.js(\?|$)/
export const MARKUP_CANVAS = '.fabcan canvas'

/** @param {Har} har */
export const hasFabric = (har) => har.log.entries.some((e) => FABRIC.test(e.request.url))

export const writeAtomic = (file, text) => {
  const tmp = `${file}.${process.pid}.tmp`
  try { writeFileSync(tmp, text); renameSync(tmp, file) } catch (e) { rmSync(tmp, { force: true }); throw e }
}

const REFETCH_WIDTH = 6
// Whether a request is one the stubs answer (`routeStubs`): re-fetching it would hit a tracker or SudokuPad's counts.
const isStubbed = (url) => STUBBED.some((pattern) => pattern.test(url))

// Merges the fresh recording at `tmp` into `file`, but only when it holds fabric.js: one without it is refused and `file` is left as it was, so the next run records again.
// The merge is the refresh: every GET URL `file` holds that the fresh load did not fetch is fetched again by `fetchUrl`, and an entry whose fetch fails is dropped;
// entries nobody asked for in this load (a renderer's) survive and are current. Entries of another SudokuPad version (`?v=`) are dropped unfetched. The caller holds the lock.
/** @param {string} tmp @param {string} file @param {{ fetchUrl?: (url: string) => Promise<Answer> }} [options] */
export async function writeRecording (tmp, file, { fetchUrl = fetchAnswer } = {}) {
  const fresh = cleanHar(JSON.parse(readFileSync(tmp, 'utf8')))
  if (!hasFabric(fresh)) throw new Error('the recording lacks fabric.js, which Text Anywhere\'s live check needs; nothing was written')
  const freshUrls = new Set(fresh.log.entries.map((e) => e.request.url))
  // The version the fresh page names: an older `?v=` asset URL is another release's file, which the server still answers, so it would
  // be fetched again for ever and the file would grow by a release's files every time. A recording that cannot be read is replaced.
  const current = pageVersion(String(recordedPage(fresh) ?? ''))
  const heldBack = (/** @type {string} */ url) => {
    const version = VERSION.exec(url)?.[1]
    return current !== null && version !== undefined && version !== current && new URL(url).hostname === APP_HOST
  }
  const held = (() => {
    try { return cleanHar(readHar(file) ?? { log: { entries: [] } }).log.entries.filter((e) => !heldBack(e.request.url)) } catch { return [] }
  })()
  const toFetch = [...new Set(held.filter((e) => e.request.method === 'GET' && !freshUrls.has(e.request.url) && !isStubbed(e.request.url)).map((e) => e.request.url))]
  /** @type {Map<string, HarEntry>} */
  const fetched = new Map()
  const failed = new Set()
  const queue = [...toFetch]
  await Promise.all(Array.from({ length: Math.min(REFETCH_WIDTH, queue.length) }, async () => {
    for (let url = queue.shift(); url !== undefined; url = queue.shift()) {
      try {
        const answer = await fetchUrl(url)
        if (answer.status >= 400) throw new Error(`answered ${answer.status}`)
        fetched.set(url, entryFor(url, answer))
      } catch { failed.add(url) } // a URL that now fails is dropped
    }
  }))
  const kept = held.filter((e) => e.request.method !== 'GET' || !failed.has(e.request.url))
  const har = cleanHar({ ...fresh, log: { ...fresh.log, entries: kept } }, [...fetched.values(), ...fresh.log.entries])
  mkdirSync(dirname(file), { recursive: true })
  writeAtomic(file, JSON.stringify(har))
}

// Merges `entries` into the recording at `file` under its lock, and leaves the file's time as it was: a miss adds to the
// recording and does not make it newer, so the 24 hour version check stays due.
/** @param {string} file @param {HarEntry[]} entries */
export async function addToRecording (file, entries) {
  await withLock(file, () => {
    const har = readHar(file)
    if (!har) throw new Error(`no recording at ${file} to add to`)
    const { atimeMs, mtimeMs } = statSync(file)
    writeAtomic(file, JSON.stringify(cleanHar(har, entries)))
    utimesSync(file, atimeMs / 1000, mtimeMs / 1000)
  }, MISS_LOCK_WAIT_MS)
}

// A recording that cannot be read counts as incomplete.
const isComplete = (file) => {
  try { return hasFabric(JSON.parse(readFileSync(file, 'utf8'))) } catch { return false }
}

const recordingState = (file) => {
  try { return { exists: true, mtimeMs: statSync(file).mtimeMs } } catch (e) {
    if (e.code === 'ENOENT') return { exists: false, mtimeMs: 0 }
    throw e
  }
}

// Removes a stale lock, once at a time: of several processes that saw it stale, the one holding `<lock>.takeover` (made with mkdir, which fails when it exists)
// looks again, and removes the lock only if it is still stale, so a lock another process has just made is never removed. Returns false when another process holds
// the takeover, and the caller waits. A takeover guard older than LOCK_STALE_MS belongs to a process that died and is dropped.
/** @param {string} lock */
function takeOver (lock) {
  const guard = `${lock}.takeover`
  try { mkdirSync(guard) } catch (e) {
    if (e.code !== 'EEXIST') throw e
    try {
      if (Date.now() - statSync(guard).mtimeMs > LOCK_STALE_MS) rmSync(guard, { recursive: true, force: true })
    } catch (err) {
      if (err.code !== 'ENOENT') throw err // released while we looked
    }
    return false
  }
  try {
    if (Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) rmSync(lock, { recursive: true, force: true })
  } catch (e) {
    if (e.code !== 'ENOENT') throw e // released while we looked
  } finally {
    rmSync(guard, { recursive: true, force: true })
  }
  return true
}

// Holds `<file>.lock` (a directory, since mkdir fails when it exists) while `fn` runs, so test files started
// together record once. A lock older than LOCK_STALE_MS belongs to a recorder that was killed and is taken over.
export async function withLock (file, fn, waitMs = LOCK_WAIT_MS) {
  const lock = `${file}.lock`
  const until = Date.now() + waitMs
  for (;;) {
    try { mkdirSync(lock); break } catch (e) {
      if (e.code !== 'EEXIST') throw e
      let age
      try { age = Date.now() - statSync(lock).mtimeMs } catch (err) {
        if (err.code === 'ENOENT') continue // released while we looked
        throw err
      }
      if (age > LOCK_STALE_MS && takeOver(lock)) continue
      if (Date.now() > until) throw new Error(`${lock} is held by another recorder; delete it if none is running`)
      await sleep(250)
    }
  }
  try { return await fn() } finally { rmSync(lock, { recursive: true, force: true }) }
}

// Loads every font file a Google Fonts stylesheet names. Each is split by unicode range and loads only when the page draws a glyph in its range,
// so a visit records the subsets it happened to draw and a replay would lack the rest. The stylesheet is the page's own response:
// a request made outside the page is answered in another format, with other font URLs.
async function loadEveryWebFont (p, stylesheet) {
  const css = await (await stylesheet).text()
  const urls = [...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1])
  await p.evaluate((list) => Promise.all(list.map((u) => new window.FontFace('recorded', `url(${u})`).load())), urls)
}

// Loads the puzzle the way a player does, with Test Markup on, and merges what it recorded into `file` (`writeRecording`).
// The page's recording is written when the context closes.
async function record (file) {
  const tmp = `${file}.${process.pid}.recording`
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext()
    await context.routeFromHAR(tmp, { update: true, updateContent: 'embed', notFound: 'fallback' })
    await context.route(FONT_FILE, async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, headers: { ...response.headers(), 'content-type': 'application/octet-stream' } })
    })
    await routeStubs(context)
    const p = await context.newPage()
    const stylesheet = p.waitForResponse(/fonts\.googleapis\.com\/css/)
    await p.goto(puzzleUrl(), { waitUntil: 'load', timeout: LOAD_MS })
    const start = p.getByRole('button', { name: START }).first()
    await start.waitFor({ state: 'visible' })
    await start.click()
    await p.locator('#control-undo').waitFor({ state: 'visible' })
    await openSettingsDialog(p)
    await p.evaluate(() => Framework.setSetting('markup', true))
    // Idle can come before the load has started, so wait for what the loaded file builds.
    await p.locator(MARKUP_CANVAS).first().waitFor({ state: 'attached', timeout: LOAD_MS })
    await p.waitForLoadState('networkidle')
    await loadEveryWebFont(p, stylesheet)
    await context.close()
    await writeRecording(tmp, file)
  } finally {
    await browser.close()
    rmSync(tmp, { force: true })
  }
}

// The runner a test file belongs to, or null outside `node --test`: its files run as children of one runner
// process, which is what makes them one run.
const runnerKey = (env, ppid) => env.NODE_TEST_CONTEXT ? String(ppid) : null

function markedBy (marker, key) {
  if (key === null) return false
  try {
    return Date.now() - statSync(marker).mtimeMs < RUN_MARKER_MAX_AGE_MS && readFileSync(marker, 'utf8') === key
  } catch (e) {
    if (e.code === 'ENOENT') return false
    throw e
  }
}

// A record happens under the lock, after re-reading the mode there: another process may have recorded or restamped meanwhile. A `checkVersion` rejection replays and goes to `warn`.
// Two run markers stop a later test file of the same run repeating the work: `<file>.refresh-run` (it recorded) and `<file>.check-failed-run` (its check failed).
// Another app's recording (live/sudokumaker-cache.mjs) passes `file`, `complete` (what makes its recording whole) and `name` and `origin` (what to call the app in a message).
/** @param {{ env: Record<string, string | undefined>, home: string, ppid: number, record: (file: string) => Promise<void>, checkVersion: (file: string) => Promise<string>, warn: (message: string) => void, file?: string, complete?: (file: string) => boolean, name?: string, origin?: string }} options */
export async function ensureRecording ({ env, home, ppid, record, checkVersion, warn, file = harPath(env, home), complete = isComplete, name = 'SudokuPad', origin = SUDOKUPAD_ORIGIN }) {
  const key = runnerKey(env, ppid)
  const refreshMarker = `${file}.refresh-run`
  const failedCheckMarker = `${file}.check-failed-run`
  const mode = (versionCheck = markedBy(failedCheckMarker, key) ? 'failed' : undefined) => {
    const state = recordingState(file)
    return modeFor({ env, ...state, incomplete: state.exists && !complete(file), now: Date.now(), refreshedThisRun: markedBy(refreshMarker, key), versionCheck })
  }
  if (mode() === 'replay') return file
  mkdirSync(dirname(file), { recursive: true })
  await withLock(file, async () => {
    let next = mode()
    if (next === 'needs-check') {
      let outcome
      try { outcome = await checkVersion(file) } catch (e) {
        outcome = 'failed'
        warn(`live cache: could not check ${name}'s version (${e.message}); replaying the recording in ${file}`)
        if (key !== null) writeAtomic(failedCheckMarker, key)
      }
      next = mode(outcome)
    }
    if (next === 'restamp') {
      const t = new Date()
      utimesSync(file, t, t)
      return
    }
    if (next === 'replay') return
    console.error(`live cache: recording ${name}'s app from ${origin} into ${file}`)
    await record(file)
    if (key !== null) writeAtomic(refreshMarker, key)
  })
  return file
}

// Every URL a replay aborted for want of an answer. The process exits 1 naming them, so a recording with gaps fails the run instead of showing a page with a font or an image missing.
export const misses = new Set()
process.on('exit', () => {
  if (misses.size === 0) return
  console.error(`live cache: ${misses.size} request(s) not in the recording and not fetched (no network, or LIVE_OFFLINE=1):\n  ${[...misses].join('\n  ')}`)
  process.exitCode = 1
})

// So a page that asks twice does not fetch twice: a miss is kept in the file, but a page's HAR route reads the file once, when it is registered.
/** @type {Map<string, Promise<Answer>>} */
const answered = new Map()

/** @param {string} file */
export const answerMiss = (file, isLive = (/** @type {string} */ url) => PUZZLE_DATA.test(url)) => async (/** @type {import('playwright').Route} */ route) => {
  const url = route.request().url()
  if (process.env.LIVE_OFFLINE === '1' || route.request().method() !== 'GET') {
    misses.add(url)
    return route.abort()
  }
  const live = isLive(url)
  let answer
  try {
    if (live) answer = await fetchAnswer(url)
    else {
      if (!answered.has(url)) {
        answered.set(url, fetchAnswer(url).then(async (a) => {
          if (a.status < 400) await addToRecording(file, [entryFor(url, a)]).catch((e) => console.error(`live cache: could not keep ${url} in the recording (${e.message})`))
          return a
        }))
      }
      answer = await /** @type {Promise<Answer>} */ (answered.get(url))
    }
  } catch {
    answered.delete(url)
    misses.add(url)
    return route.abort()
  }
  return route.fulfill({ status: answer.status, headers: Object.fromEntries(withoutWireHeaders(answer.headers).map((h) => [h.name, h.value])), body: answer.body })
}

let ready
// The 2 MB HAR is parsed once per version of the file (`mtimeMs` and size).
const pageUrls = new Map()
/** @param {string} file */
function pageUrlOf (file) {
  const { mtimeMs, size } = statSync(file)
  const held = pageUrls.get(file)
  if (held && held.mtimeMs === mtimeMs && held.size === size) return held.url
  const url = recordedPageUrl(readHar(file) ?? { log: { entries: [] } })
  pageUrls.set(file, { mtimeMs, size, url })
  return url
}
// Playwright runs the most recently registered matching route first, so the order below is the reverse of the order a request meets them: the stubs, then any
// sudokupad.app document rewritten to the recorded page's URL (one document serves every path), then the recording, then the network (`answerMiss`).
/** @param {Routable} target */
export async function routeSudokuPad (target) {
  ready ??= ensureRecording({ env: process.env, home: homedir(), ppid: process.ppid, record, checkVersion, warn: console.error })
  const file = await ready
  const pageUrl = pageUrlOf(file)
  await target.route('**/*', answerMiss(file))
  await target.routeFromHAR(file, { notFound: 'fallback' })
  await target.route((u) => u.origin === SUDOKUPAD_ORIGIN, (route) => route.request().resourceType() === 'document'
    ? route.fallback({ url: pageUrl })
    : route.fallback())
  await routeStubs(target)
}

// Closes a context whose routes may still be in flight. A route callback that asks a closed page for something (Playwright's recording router reads the
// request's headers) rejects with nobody waiting, which ends the process, so the routes are dropped first, their later errors ignored. Offline
// before that: a request whose route is dropped would otherwise go out to the live site.
/** @param {import('playwright').BrowserContext} context */
export async function closeRouted (context) {
  try {
    await context.setOffline(true)
    await Promise.all([context, ...context.pages()].map((target) => target.unrouteAll({ behavior: 'ignoreErrors' })))
  } catch (e) {
    // A crashed page rejects both (`Target crashed`); closing the context is still what ends it.
    console.warn(`live cache: could not drop the routes before closing (${e.message})`)
  } finally {
    await context.close()
  }
}
