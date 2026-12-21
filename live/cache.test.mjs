// live/cache.mjs: where the recording lives, whether a run records or replays it, how a recording is cleaned, merged on a refresh
// and added to on a miss, and how a replay answers. Network-free (fetch is stubbed), so it runs in `npm test`; the browser's
// recording and replay themselves are what `npm run test:live` exercises.
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { addToRecording, checkVersion, cleanHar, ensureRecording, hasFabric, writeRecording, harPath, LOCK_STALE_MS, MAX_AGE_MS, misses, modeFor, pageVersion, puzzleUrl, recordedFile, recordedPage, recordedPageUrl, routeSudokuPad, closeRouted } from './cache.mjs'

const HOUR = 60 * 60 * 1000

describe('harPath', () => {
  it('is under XDG_CACHE_HOME when set', () => {
    assert.equal(harPath({ XDG_CACHE_HOME: '/x/cache' }, '/home/u'), '/x/cache/sudokupad-scripts/live/sudokupad.har')
  })

  it('falls back to ~/.cache when XDG_CACHE_HOME is unset or empty', () => {
    assert.equal(harPath({}, '/home/u'), '/home/u/.cache/sudokupad-scripts/live/sudokupad.har')
    assert.equal(harPath({ XDG_CACHE_HOME: '' }, '/home/u'), '/home/u/.cache/sudokupad-scripts/live/sudokupad.har')
  })
})

describe('modeFor', () => {
  const now = 1e12
  const fresh = { exists: true, mtimeMs: now - 23 * HOUR, now }

  it('replays a recording younger than 24 hours', () => {
    assert.equal(modeFor({ env: {}, ...fresh }), 'replay')
  })

  it('records when there is no recording', () => {
    assert.equal(modeFor({ env: {}, exists: false, mtimeMs: 0, now }), 'record')
  })

  const stale = { exists: true, mtimeMs: now - 25 * HOUR, now }

  it('asks for the version check when the recording is older than 24 hours and none has run', () => {
    assert.equal(MAX_AGE_MS, 24 * HOUR)
    assert.equal(modeFor({ env: {}, ...stale }), 'needs-check')
  })

  it('restamps a stale recording when the check found the same version', () => {
    assert.equal(modeFor({ env: {}, ...stale, versionCheck: 'same' }), 'restamp')
  })

  it('records a stale recording when the check found a new version', () => {
    assert.equal(modeFor({ env: {}, ...stale, versionCheck: 'changed' }), 'record')
  })

  it('replays a stale recording when the check failed', () => {
    assert.equal(modeFor({ env: {}, ...stale, versionCheck: 'failed' }), 'replay')
  })

  it('records with no recording whatever the check says', () => {
    assert.equal(modeFor({ env: {}, exists: false, mtimeMs: 0, now, versionCheck: 'same' }), 'record')
  })

  it('LIVE_REFRESH=1 records a stale recording without a check', () => {
    assert.equal(modeFor({ env: { LIVE_REFRESH: '1' }, ...stale }), 'record')
  })

  it('LIVE_REFRESH=1 records over a fresh recording', () => {
    assert.equal(modeFor({ env: { LIVE_REFRESH: '1' }, ...fresh }), 'record')
  })

  it('records a fresh recording that lacks a file a check needs, once per run', () => {
    assert.equal(modeFor({ env: {}, ...fresh, incomplete: true }), 'record')
    assert.equal(modeFor({ env: {}, ...fresh, incomplete: true, refreshedThisRun: true }), 'replay')
  })

  it('records an incomplete stale recording whatever the version check says', () => {
    assert.equal(modeFor({ env: {}, ...stale, incomplete: true, versionCheck: 'same' }), 'record')
  })

  it('LIVE_OFFLINE=1 replays an incomplete recording', () => {
    assert.equal(modeFor({ env: { LIVE_OFFLINE: '1' }, ...fresh, incomplete: true }), 'replay')
  })

  it('LIVE_OFFLINE=1 replays a stale recording', () => {
    assert.equal(modeFor({ env: { LIVE_OFFLINE: '1' }, exists: true, mtimeMs: now - 99 * HOUR, now }), 'replay')
  })

  it('LIVE_REFRESH=1 replays a recording this run already refreshed', () => {
    assert.equal(modeFor({ env: { LIVE_REFRESH: '1' }, ...fresh, refreshedThisRun: true }), 'replay')
  })

  it('LIVE_OFFLINE=1 with no recording is an error naming the variable', () => {
    assert.throws(() => modeFor({ env: { LIVE_OFFLINE: '1' }, exists: false, mtimeMs: 0, now }), /LIVE_OFFLINE=1.*no recording/)
  })

  it('LIVE_OFFLINE=1 together with LIVE_REFRESH=1 is an error', () => {
    assert.throws(() => modeFor({ env: { LIVE_OFFLINE: '1', LIVE_REFRESH: '1' }, ...fresh }), /LIVE_OFFLINE=1.*LIVE_REFRESH=1/)
  })
})

describe('pageVersion', () => {
  it('reads the version off the first asset reference', () => {
    assert.equal(pageVersion('<link href="/style.css?v=0.611.0"><script src="/a.js?v=0.611.0">'), '0.611.0')
  })

  it('is null when the page names no version', () => {
    assert.equal(pageVersion('<html>puzzle list</html>'), null)
  })
})

describe('checkVersion', () => {
  let dir
  const page = (v) => `<script src="/framework.js?v=${v}"></script>`
  const entry = (url, html) => ({ request: { method: 'GET', url }, response: { status: 200, content: { mimeType: 'text/html; charset=utf-8', text: html } } })
  const har = (...entries) => JSON.stringify({ log: { entries } })
  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'cache-check-'))
    writeFileSync(join(dir, 'a.har'), har(entry(puzzleUrl(), page('0.611.0'))))
    writeFileSync(join(dir, 'blank.har'), har(entry(puzzleUrl(), '<html></html>')))
    writeFileSync(join(dir, 'crowded.har'), har(entry('https://sudokupad.app/other', page('0.1.0')), entry(puzzleUrl(), page('0.611.0')), entry('https://sudokupad.app/late', page('0.2.0'))))
    writeFileSync(join(dir, 'no-page.har'), har(entry('https://sudokupad.app/other', page('0.611.0'))))
    writeFileSync(join(dir, 'no-html.har'), har({ request: { method: 'GET', url: 'https://sudokupad.app/a.js' }, response: { status: 200, content: { mimeType: 'text/javascript', text: page('0.611.0') } } }))
    writeFileSync(join(dir, 'not-json.har'), '{"log":')
    writeFileSync(join(dir, 'wrong-shape.har'), '{"log":{}}')
  })
  after(() => rmSync(dir, { recursive: true, force: true }))

  it('is same when the live page names the recorded version', async () => {
    assert.equal(await checkVersion(join(dir, 'a.har'), async () => page('0.611.0')), 'same')
  })

  it('is changed when the live page names another version', async () => {
    assert.equal(await checkVersion(join(dir, 'a.har'), async () => page('0.612.0')), 'changed')
  })

  it('is changed when the recording names no version', async () => {
    assert.equal(await checkVersion(join(dir, 'blank.har'), async () => page('0.611.0')), 'changed')
  })

  it('reads the recorded version off the newest page, among older ones that name others', async () => {
    assert.equal(await checkVersion(join(dir, 'crowded.har'), async () => page('0.2.0')), 'same')
    assert.equal(await checkVersion(join(dir, 'crowded.har'), async () => page('0.611.0')), 'changed')
  })

  it('reads the page under any URL, since one document serves every puzzle path', async () => {
    assert.equal(await checkVersion(join(dir, 'no-page.har'), async () => page('0.611.0')), 'same')
  })

  it('is changed when the recording holds no page at all', async () => {
    assert.equal(await checkVersion(join(dir, 'no-html.har'), async () => page('0.611.0')), 'changed')
  })

  it('is changed when the recording cannot be read', async () => {
    assert.equal(await checkVersion(join(dir, 'not-json.har'), async () => page('0.611.0')), 'changed')
    assert.equal(await checkVersion(join(dir, 'wrong-shape.har'), async () => page('0.611.0')), 'changed')
    assert.equal(await checkVersion(join(dir, 'gone.har'), async () => page('0.611.0')), 'changed')
  })

  it('still fails on a failed live read when the recording cannot be read either', async () => {
    await assert.rejects(checkVersion(join(dir, 'not-json.har'), async () => { throw new Error('offline') }), /offline/)
  })

  it('refuses an error status by default, though the error page names a version', async () => {
    const realFetch = globalThis.fetch
    globalThis.fetch = async () => new Response(page('0.611.0'), { status: 500 })
    try {
      await assert.rejects(checkVersion(join(dir, 'a.har')), /answered 500/)
    } finally {
      globalThis.fetch = realFetch
    }
  })

  it('throws when the live page names no version', async () => {
    await assert.rejects(checkVersion(join(dir, 'a.har'), async () => '<html></html>'), /names no version/)
  })

  it('lets a failed request through', async () => {
    await assert.rejects(checkVersion(join(dir, 'a.har'), async () => { throw new Error('offline') }), /offline/)
  })
})

/** @param {string[]} urls @returns {any} */
const harWith = (...urls) => ({ log: { entries: urls.map((url) => ({ request: { method: 'GET', url }, response: { status: 200, content: {} } })) } })
const FABRIC_URL = 'https://sudokupad.app/fabric-5.3.1.min.js'

describe('hasFabric', () => {
  it('is false for a recording of the page without the file Test Markup loads on demand', () => {
    assert.equal(hasFabric(harWith('https://sudokupad.app/', 'https://sudokupad.app/main.js')), false)
  })

  it('is true when the recording holds it, whatever version of fabric.js SudokuPad ships and with or without a ?v= tag', () => {
    for (const url of [FABRIC_URL, 'https://sudokupad.app/fabric-6.0.0.min.js', `${FABRIC_URL}?v=0.611.0`]) assert.equal(hasFabric(harWith(url)), true, url)
  })

  it('does not count a fabric file from another host, or a source map', () => {
    assert.equal(hasFabric(harWith('https://cdn.example/fabric-5.3.1.min.js')), false)
    assert.equal(hasFabric(harWith(`${FABRIC_URL}.map`)), false)
  })
})

describe('writeRecording', () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'write-recording-')) })
  after(() => rmSync(dir, { recursive: true, force: true }))
  const fresh = (har) => { const tmp = join(dir, 'fresh.recording'); writeFileSync(tmp, JSON.stringify(har)); return tmp }
  const urlsIn = (file) => JSON.parse(readFileSync(file, 'utf8')).log.entries.map((e) => e.request.url)
  /** @returns {any} */
  const bodyIn = (file, url) => JSON.parse(readFileSync(file, 'utf8')).log.entries.find((e) => e.request.url === url).response.content
  const answer = (/** @type {string} */ body, /** @type {object} */ extra = {}) => ({ status: 200, statusText: 'OK', headers: [{ name: 'content-type', value: 'text/css' }], body: Buffer.from(body), ...extra })
  const noFetch = async () => { throw new Error('fetched') }

  it('writes the cleaned recording when it holds fabric.js', async () => {
    const file = join(dir, 'ok', 'sudokupad.har')
    await writeRecording(fresh(harWith(FABRIC_URL)), file, { fetchUrl: noFetch })
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).log.entries.length, 1)
  })

  it('refuses a recording without it and leaves the file as it was', async () => {
    const file = join(dir, 'kept.har')
    writeFileSync(file, 'old')
    await assert.rejects(writeRecording(fresh(harWith('https://sudokupad.app/')), file, { fetchUrl: noFetch }), /lacks fabric\.js/)
    assert.equal(readFileSync(file, 'utf8'), 'old')
  })

  it('refuses a recording whose only fabric request was aborted (status -1)', async () => {
    const har = harWith(FABRIC_URL)
    har.log.entries[0].response.status = -1
    await assert.rejects(writeRecording(fresh(har), join(dir, 'aborted.har'), { fetchUrl: noFetch }), /lacks fabric\.js/)
  })

  it('keeps an app URL the fresh load did not request, with the newly fetched body', async () => {
    const file = join(dir, 'extra.har')
    const old = harWith(FABRIC_URL, 'https://sudokupad.app/only-the-renderer.css')
    old.log.entries[1].response.content = { mimeType: 'text/css', text: 'old body' }
    writeFileSync(file, JSON.stringify(old))
    const asked = []
    await writeRecording(fresh(harWith(FABRIC_URL)), file, { fetchUrl: async (url) => { asked.push(url); return answer('new body') } })
    assert.deepEqual(asked, ['https://sudokupad.app/only-the-renderer.css'])
    assert.equal(bodyIn(file, 'https://sudokupad.app/only-the-renderer.css').text, 'new body')
    assert.equal(urlsIn(file).includes(FABRIC_URL), true)
  })

  it('drops a recorded URL whose re-fetch fails, by a thrown error or an error status', async () => {
    const file = join(dir, 'drop.har')
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, 'https://sudokupad.app/gone.css', 'https://sudokupad.app/moved.css', 'https://sudokupad.app/fine.css')))
    await writeRecording(fresh(harWith(FABRIC_URL)), file, {
      fetchUrl: async (url) => {
        if (url.endsWith('gone.css')) throw new Error('offline')
        return answer('x', url.endsWith('moved.css') ? { status: 404 } : {})
      }
    })
    assert.deepEqual(urlsIn(file).sort(), [FABRIC_URL, 'https://sudokupad.app/fine.css'])
  })

  it('does not re-fetch what the fresh load fetched, and its entry wins', async () => {
    const file = join(dir, 'fresh-wins.har')
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL)))
    const har = harWith(FABRIC_URL)
    har.log.entries[0].response.content = { mimeType: 'text/javascript', text: 'from the page' }
    await writeRecording(fresh(har), file, { fetchUrl: noFetch })
    assert.equal(bodyIn(file, FABRIC_URL).text, 'from the page')
  })

  it('never re-fetches a request the stubs answer, and keeps its entry', async () => {
    const file = join(dir, 'stubbed.har')
    const counter = 'https://api.sudokupad.com/counter/unknown-livecheck'
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, counter)))
    const asked = []
    await writeRecording(fresh(harWith(FABRIC_URL)), file, { fetchUrl: async (url) => { asked.push(url); return answer('x') } })
    assert.deepEqual(urlsIn(file).sort(), [FABRIC_URL, counter].sort())
    assert.deepEqual(asked, [])
  })

  it('keeps a binary body as bytes (base64) and a font served as text/html as bytes', async () => {
    const file = join(dir, 'bytes.har')
    const font = 'https://sudokupad.app/assets/fonts/SevenSegment.ttf'
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, 'https://sudokupad.app/a.png', font)))
    await writeRecording(fresh(harWith(FABRIC_URL)), file, {
      fetchUrl: async (url) => answer('\u0001\u0002', { headers: [{ name: 'content-type', value: url === font ? 'text/html' : 'image/png' }] })
    })
    for (const url of ['https://sudokupad.app/a.png', font]) {
      assert.equal(bodyIn(file, url).encoding, 'base64', url)
      assert.equal(Buffer.from(bodyIn(file, url).text, 'base64').toString(), '\u0001\u0002')
    }
    const stored = JSON.parse(readFileSync(file, 'utf8')).log.entries.find((e) => e.request.url === font).response
    assert.equal(stored.content.mimeType, 'application/octet-stream')
    assert.deepEqual(stored.headers.filter((h) => h.name === 'content-type').map((h) => h.value), ['application/octet-stream'])
  })

  it('writes no puzzle data, whether the load or the old recording held it: /api/puzzle/ and the places the app falls back to', async () => {
    const file = join(dir, 'puzzle-data.har')
    const data = ['https://sudokupad.app/api/puzzle/abc', 'https://sudokupad.svencodes.com/ctclegacy/abc.json', 'https://firebasestorage.googleapis.com/v0/b/x/o/abc']
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, data[0])))
    await writeRecording(fresh(harWith(FABRIC_URL, 'https://sudokupad.app/api/puzzle/def', ...data.slice(1))), file, { fetchUrl: noFetch })
    assert.deepEqual(urlsIn(file), [FABRIC_URL])
  })

  it('replaces an old recording that parses but is no HAR, whatever its shape', async () => {
    for (const [name, old] of [['object', '{}'], ['array', '[]'], ['no-entries', '{"log":{}}'], ['null', 'null']]) {
      const file = join(dir, `shape-${name}.har`)
      writeFileSync(file, old)
      await writeRecording(fresh(harWith(FABRIC_URL)), file, { fetchUrl: noFetch })
      assert.deepEqual(urlsIn(file), [FABRIC_URL], name)
    }
  })

  it('drops an entry of another SudokuPad version unfetched, so the file does not grow with every release', async () => {
    const file = join(dir, 'versions.har')
    const old = 'https://sudokupad.app/framework.js?v=0.1.0'
    const keeps = 'https://sudokupad.app/renderer-only.js'
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, old, keeps)))
    const page = harWith(FABRIC_URL, 'https://sudokupad.app/')
    page.log.entries[1].response.content = { mimeType: 'text/html', text: '<script src="/framework.js?v=0.2.0"></script>' }
    const asked = []
    await writeRecording(fresh(page), file, { fetchUrl: async (url) => { asked.push(url); return answer('x') } })
    assert.deepEqual(asked, [keeps])
    assert.equal(urlsIn(file).includes(old), false)
  })

  it('merges with the file, not over it, when the fresh load is a new recording of fewer URLs', async () => {
    const file = join(dir, 'merge.har')
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL, 'https://sudokupad.app/a.css', 'https://sudokupad.app/b.css')))
    await writeRecording(fresh(harWith(FABRIC_URL, 'https://sudokupad.app/a.css')), file, { fetchUrl: async () => answer('b') })
    assert.deepEqual(urlsIn(file).sort(), [FABRIC_URL, 'https://sudokupad.app/a.css', 'https://sudokupad.app/b.css'].sort())
  })
})

describe('addToRecording', () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'add-recording-')) })
  after(() => rmSync(dir, { recursive: true, force: true }))
  const textEntry = (url, text) => ({ request: { method: 'GET', url }, response: { status: 200, content: { mimeType: 'text/css', text } } })
  const read = (file) => JSON.parse(readFileSync(file, 'utf8')).log.entries
  const start = (name, ...urls) => { const file = join(dir, name); writeFileSync(file, JSON.stringify(harWith(...urls))); return file }

  it('adds an entry and keeps the others', async () => {
    const file = start('add.har', FABRIC_URL)
    await addToRecording(file, [textEntry('https://sudokupad.app/new.css', 'n')])
    assert.deepEqual(read(file).map((e) => e.request.url), [FABRIC_URL, 'https://sudokupad.app/new.css'])
  })

  it('waits for a lock another recorder holds, and adds its entry once that is released', async () => {
    const file = start('held.har', FABRIC_URL)
    mkdirSync(`${file}.lock`)
    const added = addToRecording(file, [textEntry('https://sudokupad.app/waited.css', 'w')])
    await sleep(600)
    assert.deepEqual(read(file).map((e) => e.request.url), [FABRIC_URL])
    rmSync(`${file}.lock`, { recursive: true })
    await added
    assert.deepEqual(read(file).map((e) => e.request.url), [FABRIC_URL, 'https://sudokupad.app/waited.css'])
  })

  it('two writers finishing together lose neither one\'s entries', async () => {
    const file = start('two.har', FABRIC_URL)
    await Promise.all(['a', 'b', 'c', 'd'].map((n) => addToRecording(file, [textEntry(`https://sudokupad.app/${n}.css`, n)])))
    assert.deepEqual(read(file).map((e) => e.request.url).sort(), [FABRIC_URL, ...['a', 'b', 'c', 'd'].map((n) => `https://sudokupad.app/${n}.css`)].sort())
  })

  it('leaves the recording\'s age alone, so the 24 hour check is not postponed by a miss', async () => {
    const file = start('age.har', FABRIC_URL)
    const old = (Date.now() - 5 * HOUR) / 1000
    utimesSync(file, old, old)
    await addToRecording(file, [textEntry('https://sudokupad.app/new.css', 'n')])
    assert.ok(Math.abs(statSync(file).mtimeMs / 1000 - old) < 1)
  })

  it('writes no /api/puzzle/ entry', async () => {
    const file = start('api.har', FABRIC_URL)
    await addToRecording(file, [textEntry('https://sudokupad.app/api/puzzle/abc', 'p')])
    assert.deepEqual(read(file).map((e) => e.request.url), [FABRIC_URL])
  })

  it('releases the lock', async () => {
    const file = start('lock.har', FABRIC_URL)
    await addToRecording(file, [textEntry('https://sudokupad.app/new.css', 'n')])
    assert.equal(existsSync(`${file}.lock`), false)
  })
})

describe('the recorded page and files', () => {
  const entry = (/** @type {string} */ url, /** @type {{ mimeType?: string, text?: string, encoding?: string }} */ { mimeType = 'text/css', text = 'x', encoding } = {}) => ({ request: { method: 'GET', url }, response: { status: 200, content: { mimeType, text, ...(encoding ? { encoding } : {}) } } })
  const har = (...entries) => ({ log: { entries } })

  it('recordedPage is the newest recorded HTML document, whatever its URL', () => {
    const h = har(entry('https://sudokupad.app/a', { mimeType: 'text/html; charset=utf-8', text: '<old>' }), entry('https://sudokupad.app/b.css'), entry('https://sudokupad.app/b', { mimeType: 'text/html', text: '<new>' }))
    assert.equal(recordedPage(h), '<new>')
    assert.equal(recordedPageUrl(h), 'https://sudokupad.app/b')
  })

  it('recordedPage is undefined and recordedPageUrl falls back to the puzzle URL when there is no page', () => {
    assert.equal(recordedPage(har(entry('https://sudokupad.app/b.css'))), undefined)
    assert.equal(recordedPageUrl(har()), puzzleUrl())
  })

  it('recordedPage ignores another host\'s page and a font served as text/html', () => {
    const h = har(entry('https://elsewhere.example/', { mimeType: 'text/html', text: '<other>' }), entry('https://sudokupad.app/assets/fonts/F.ttf', { mimeType: 'text/html', text: '\ufffd' }))
    assert.equal(recordedPage(h), undefined)
  })

  it('recordedFile is the newest body of an app file by its path, whatever its query', () => {
    const h = har(entry('https://sudokupad.app/puzzleloader.js?v=1', { text: 'old' }), entry('https://sudokupad.app/puzzleloader.js?v=2', { text: 'new' }), entry('https://sudokupad.app/other.js', { text: 'o' }))
    assert.equal(recordedFile(h, 'puzzleloader.js'), 'new')
    assert.equal(recordedFile(h, '/puzzleloader.js'), 'new')
    assert.equal(recordedFile(h, 'missing.js'), undefined)
  })

  it('recordedFile returns bytes for a body kept as base64', () => {
    const h = har(entry('https://sudokupad.app/images/a.png', { text: 'AQID', encoding: 'base64' }))
    assert.deepEqual(recordedFile(h, 'images/a.png'), Buffer.from([1, 2, 3]))
  })
})

describe('cache.mjs from CommonJS', () => {
  it('loads with require() on Node 24, with no top-level await', () => {
    const r = spawnSync(process.execPath, ['-e', `
      const m = require(${JSON.stringify(fileURLToPath(new URL('./cache.mjs', import.meta.url)))})
      for (const name of ['routeSudokuPad', 'harPath', 'recordedPage', 'recordedFile', 'recordedPageUrl', 'readHar']) if (typeof m[name] !== 'function') throw new Error(name + ' is not exported')
    `], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  })
})

describe('cleanHar', () => {
  const entry = (/** @type {string} */ url, /** @type {{ status?: number, mimeType?: string, text?: string, encoding?: string, method?: string, postData?: string }} */ { status = 200, mimeType = 'text/css', text = 'x', encoding, method = 'GET', postData } = {}) => ({
    request: { method, url, ...(postData ? { postData: { text: postData } } : {}) },
    response: { status, content: { mimeType, text, ...(encoding ? { encoding } : {}) } }
  })
  const clean = (entries) => cleanHar({ log: { entries } }).log.entries

  it('drops an aborted request, which Playwright records with status -1', () => {
    assert.deepEqual(clean([entry('https://a/1', { status: -1 }), entry('https://a/2')]).map((e) => e.request.url), ['https://a/2'])
  })

  it('keeps one entry per request, the one that kept its bytes (base64) over the one that did not, in either order', () => {
    const font = 'https://sudokupad.app/assets/fonts/SevenSegment.ttf'
    const lost = entry(font, { mimeType: 'text/html', text: '\ufffd\ufffd' })
    const kept = entry(font, { mimeType: 'application/octet-stream', text: 'AAEAAA==', encoding: 'base64' })
    for (const entries of [[lost, kept], [kept, lost]]) {
      const cleaned = clean(entries)
      assert.equal(cleaned.length, 1)
      assert.equal(cleaned[0].response.content.encoding, 'base64')
    }
  })

  it('keeps the later of two entries for one request when neither kept bytes', () => {
    const kept = clean([entry('https://a/1', { text: 'old' }), entry('https://a/1', { text: 'new' })])
    assert.deepEqual(kept.map((e) => e.response.content.text), ['new'])
  })

  it('keeps a GET and a POST to one URL apart', () => {
    assert.deepEqual(clean([entry('https://a/1'), entry('https://a/1', { method: 'POST' })]).map((e) => e.request.method), ['GET', 'POST'])
  })

  it('keeps two POSTs to one URL apart when their bodies differ', () => {
    const kept = clean([entry('https://a/1', { method: 'POST', postData: 'one' }), entry('https://a/1', { method: 'POST', postData: 'two' })])
    assert.deepEqual(kept.map((e) => e.request.postData.text), ['one', 'two'])
  })

  it('writes no /api/puzzle/ entry, and takes the fresh entries as newer than the HAR\'s own', () => {
    const merged = cleanHar({ log: { entries: [entry('https://a/1', { text: 'old' }), entry('https://sudokupad.app/api/puzzle/x')] } }, [entry('https://a/1', { text: 'new' }), entry('https://sudokupad.app/api/puzzle/y')])
    assert.deepEqual(merged.log.entries.map((e) => [e.request.url, e.response.content.text]), [['https://a/1', 'new']])
  })

  it('moves a refreshed entry to the end, so the last of a kind is the newest', () => {
    const merged = cleanHar({ log: { entries: [entry('https://a/1', { text: 'old' }), entry('https://a/2')] } }, [entry('https://a/1', { text: 'new' })])
    assert.deepEqual(merged.log.entries.map((e) => e.request.url), ['https://a/2', 'https://a/1'])
  })

  it('stores a page already held under another URL once, the newer one', () => {
    const page = (url) => entry(url, { mimeType: 'text/html', text: '<same document>' })
    const merged = cleanHar({ log: { entries: [page('https://sudokupad.app/a'), entry('https://a/2')] } }, [page('https://sudokupad.app/b')])
    assert.deepEqual(merged.log.entries.map((e) => e.request.url), ['https://a/2', 'https://sudokupad.app/b'])
  })

  it('keeps two different pages, and two non-page files with one body', () => {
    const two = cleanHar({ log: { entries: [entry('https://a/1', { mimeType: 'text/html', text: '<one>' }), entry('https://a/2', { mimeType: 'text/html', text: '<two>' }), entry('https://a/3'), entry('https://a/4')] } })
    assert.equal(two.log.entries.length, 4)
  })

  it('keeps entries for different requests and the HAR around them', () => {
    const har = cleanHar({ log: { version: '1.2', entries: [entry('https://a/1'), entry('https://a/2')] } })
    assert.equal(har.log.version, '1.2')
    assert.equal(har.log.entries.length, 2)
  })
})

describe('ensureRecording', () => {
  const HOUR = 60 * 60 * 1000
  let home, calls, checks, warnings
  const recorder = (wait = 0) => async (file) => {
    calls.push(file)
    await sleep(wait)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL)))
  }
  const answer = (outcome) => async () => { checks.push(outcome); if (outcome === 'failed') throw new Error('network down'); return outcome }
  const ensure = (env, { ppid = 4242, record = recorder(), checkVersion = answer('changed') } = {}) =>
    ensureRecording({ env, home, ppid, record, checkVersion, warn: (m) => warnings.push(m) })
  const file = () => harPath({}, home)
  const age = (hours) => { const t = (Date.now() - hours * HOUR) / 1000; utimesSync(file(), t, t) }

  before(() => { home = mkdtempSync(join(tmpdir(), 'cache-test-')) })
  after(() => rmSync(home, { recursive: true, force: true }))
  const reset = () => { calls = []; checks = []; warnings = []; rmSync(join(home, '.cache'), { recursive: true, force: true }) }

  it('records when there is no recording, and replays the next call', async () => {
    reset()
    await ensure({})
    await ensure({})
    assert.equal(calls.length, 1)
  })

  it('records again over a fresh recording that lacks fabric.js, and replays the next call', async () => {
    reset()
    await ensure({})
    writeFileSync(file(), JSON.stringify(harWith('https://sudokupad.app/')))
    await ensure({})
    await ensure({})
    assert.equal(calls.length, 2)
  })

  it('replays a recording younger than 24 hours without recording', async () => {
    reset()
    await ensure({})
    age(23)
    await ensure({})
    assert.equal(calls.length, 1)
  })

  it('records again when the recording is older than 24 hours and the version changed', async () => {
    reset()
    await ensure({})
    age(25)
    await ensure({})
    assert.equal(calls.length, 2)
    assert.equal(checks.length, 1)
  })

  it('keeps a stale recording of the same version and restamps it, so the next call does not check', async () => {
    reset()
    await ensure({})
    age(25)
    await ensure({}, { checkVersion: answer('same') })
    await ensure({}, { checkVersion: answer('same') })
    assert.equal(calls.length, 1)
    assert.deepEqual(checks, ['same'])
    assert.ok(Date.now() - statSync(file()).mtimeMs < HOUR, 'the recording is stamped now')
  })

  it('replays a stale recording and warns when the check fails, leaving its time alone so the next run checks', async () => {
    reset()
    await ensure({})
    age(25)
    const stamped = statSync(file()).mtimeMs
    await ensure({}, { checkVersion: answer('failed') })
    assert.equal(calls.length, 1)
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /network down/)
    assert.equal(statSync(file()).mtimeMs, stamped)
  })

  it('a failed check warns once per run: a later test file of the run replays with no request and no warning', async () => {
    reset()
    await ensure({})
    age(25)
    const stamped = statSync(file()).mtimeMs
    const env = { NODE_TEST_CONTEXT: 'child-v8' }
    await ensure(env, { checkVersion: answer('failed') })
    await ensure(env, { checkVersion: answer('failed') })
    assert.deepEqual(checks, ['failed'])
    assert.equal(warnings.length, 1)
    assert.equal(calls.length, 1)
    assert.equal(statSync(file()).mtimeMs, stamped)
  })

  it('a new runner checks again after another run\'s failed check', async () => {
    reset()
    await ensure({})
    age(25)
    const env = { NODE_TEST_CONTEXT: 'child-v8' }
    await ensure(env, { ppid: 1, checkVersion: answer('failed') })
    await ensure(env, { ppid: 2, checkVersion: answer('same') })
    assert.deepEqual(checks, ['failed', 'same'])
  })

  it('outside a test runner a failed check runs and warns on every call', async () => {
    reset()
    await ensure({})
    age(25)
    await ensure({}, { checkVersion: answer('failed') })
    await ensure({}, { checkVersion: answer('failed') })
    assert.deepEqual(checks, ['failed', 'failed'])
    assert.equal(warnings.length, 2)
  })

  it('does not check a recording younger than 24 hours', async () => {
    reset()
    await ensure({})
    age(23)
    await ensure({})
    assert.deepEqual(checks, [])
  })

  it('LIVE_OFFLINE=1 replays a stale recording without checking', async () => {
    reset()
    await ensure({})
    age(99)
    await ensure({ LIVE_OFFLINE: '1' })
    assert.deepEqual(checks, [])
    assert.equal(calls.length, 1)
  })

  it('two callers started together record once', async () => {
    reset()
    await Promise.all([ensure({}, { record: recorder(50) }), ensure({}, { record: recorder(50) })])
    assert.equal(calls.length, 1)
  })

  it('LIVE_REFRESH=1 in test files of one runner records once, however much later the others start', async () => {
    reset()
    const env = { LIVE_REFRESH: '1', NODE_TEST_CONTEXT: 'child-v8' }
    await ensure(env)
    age(0.05) // a recording already a few minutes old when the next test file starts
    await ensure(env)
    assert.equal(calls.length, 1)
  })

  it('LIVE_REFRESH=1 under a new runner records again', async () => {
    reset()
    const env = { LIVE_REFRESH: '1', NODE_TEST_CONTEXT: 'child-v8' }
    await ensure(env, { ppid: 1 })
    await ensure(env, { ppid: 2 })
    assert.equal(calls.length, 2)
  })

  it('LIVE_REFRESH=1 outside a test runner records on every call', async () => {
    reset()
    await ensure({ LIVE_REFRESH: '1' })
    await ensure({ LIVE_REFRESH: '1' })
    assert.equal(calls.length, 2)
  })

  // The timeout is far under LOCK_WAIT_MS, so a takeover that stops working fails here and does not stall `npm test`.
  it('takes over a lock left by a dead run, records, and releases it', { timeout: 30000 }, async () => {
    reset()
    const lock = `${file()}.lock`
    mkdirSync(lock, { recursive: true })
    const old = (Date.now() - LOCK_STALE_MS - 60 * 1000) / 1000
    utimesSync(lock, old, old)
    await ensure({})
    assert.equal(calls.length, 1)
    assert.equal(existsSync(lock), false)
  })

  it('two runs taking over one stale lock record once and leave nothing of it behind', { timeout: 30000 }, async () => {
    reset()
    const lock = `${file()}.lock`
    mkdirSync(lock, { recursive: true })
    const old = (Date.now() - LOCK_STALE_MS - 60 * 1000) / 1000
    utimesSync(lock, old, old)
    await Promise.all([ensure({}), ensure({})])
    assert.equal(calls.length, 1)
    assert.deepEqual(readdirSync(join(file(), '..')).filter((name) => name.includes('.lock')), [])
  })

  it('waits while another process holds a stale lock\'s takeover, then takes it over', { timeout: 30000 }, async () => {
    reset()
    const lock = `${file()}.lock`
    const guard = `${lock}.takeover`
    mkdirSync(lock, { recursive: true })
    mkdirSync(guard)
    const old = (Date.now() - LOCK_STALE_MS - 60 * 1000) / 1000
    utimesSync(lock, old, old)
    const running = ensure({})
    await sleep(400)
    assert.equal(calls.length, 0, 'recorded while the takeover was held')
    assert.equal(existsSync(lock), true)
    rmSync(guard, { recursive: true })
    await running
    assert.equal(calls.length, 1)
    assert.equal(existsSync(lock), false)
  })

  it('drops a takeover guard left by a dead run', { timeout: 30000 }, async () => {
    reset()
    const lock = `${file()}.lock`
    const guard = `${lock}.takeover`
    mkdirSync(lock, { recursive: true })
    mkdirSync(guard)
    const old = (Date.now() - LOCK_STALE_MS - 60 * 1000) / 1000
    utimesSync(lock, old, old)
    utimesSync(guard, old, old)
    await ensure({})
    assert.equal(calls.length, 1)
    assert.equal(existsSync(guard), false)
  })

  it('LIVE_OFFLINE=1 with no recording throws and records nothing', async () => {
    reset()
    await assert.rejects(ensure({ LIVE_OFFLINE: '1' }), /LIVE_OFFLINE=1/)
    assert.equal(calls.length, 0)
    assert.equal(existsSync(file()), false)
  })
})

describe('routeSudokuPad', () => {
  const PUZZLE = puzzleUrl()
  // The recorded page sits under a URL of its own, as when the renderer recorded it or one document is stored once for every path.
  const RECORDED_PAGE = 'https://sudokupad.app/recorded-elsewhere'
  const RECORDED = ['https://sudokupad.app/framework.js?v=1', PUZZLE, RECORDED_PAGE]
  let cache, saved

  // A page whose routes run the way Playwright runs them: the most recently registered match first,
  // `fallback` passing the request (under a new url if given) to the next one.
  const stubTarget = () => {
    const handlers = []
    const matches = (m, url) => m === '**/*' || (m instanceof RegExp ? m.test(url) : m(new URL(url)))
    return {
      async route (matcher, handler) { handlers.push({ matcher, handler }) },
      async routeFromHAR () {
        handlers.push({ matcher: '**/*', handler: (route) => RECORDED.includes(route.request().url()) ? route.fulfill() : route.fallback() })
      },
      async request (url, resourceType = 'script') {
        const outcome = {}
        let i = handlers.length
        const next = async (current) => {
          while (--i >= 0) {
            if (!matches(handlers[i].matcher, current)) continue
            return handlers[i].handler({
              request: () => ({ url: () => current, resourceType: () => resourceType, method: () => 'GET' }),
              abort: async () => { outcome.aborted = true },
              fulfill: async (answer) => { outcome.fulfilled = current; if (answer) outcome.answer = answer },
              fallback: async (override) => next(override?.url ?? current)
            })
          }
        }
        await next(url)
        return outcome
      }
    }
  }

  beforeEach(() => misses.clear())
  before(() => {
    saved = { XDG: process.env.XDG_CACHE_HOME, OFFLINE: process.env.LIVE_OFFLINE }
    cache = mkdtempSync(join(tmpdir(), 'cache-route-'))
    process.env.XDG_CACHE_HOME = cache
    process.env.LIVE_OFFLINE = '1'
    mkdirSync(join(cache, 'sudokupad-scripts', 'live'), { recursive: true })
    const har = harWith(FABRIC_URL)
    har.log.entries.push({ request: { method: 'GET', url: RECORDED_PAGE }, response: { status: 200, content: { mimeType: 'text/html', text: '<html></html>' } } })
    writeFileSync(harPath(process.env, ''), JSON.stringify(har))
  })
  after(() => {
    for (const [key, value] of [['XDG_CACHE_HOME', saved.XDG], ['LIVE_OFFLINE', saved.OFFLINE]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value
    }
    rmSync(cache, { recursive: true, force: true })
    misses.clear()
  })

  it('serves a recorded request from the recording', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    assert.deepEqual(await t.request('https://sudokupad.app/framework.js?v=1'), { fulfilled: 'https://sudokupad.app/framework.js?v=1' })
  })

  it('reads the recording\'s page URL once per version of the file', async () => {
    const file = harPath(process.env, '')
    const saved = readFileSync(file)
    const stamp = Math.floor(Date.now() / 1000) - 3600 // whole seconds, so it can be put back exactly
    try {
      utimesSync(file, stamp, stamp)
      await routeSudokuPad(stubTarget())
      // Same size and mtime, but not JSON: a second parse would throw.
      writeFileSync(file, Buffer.alloc(saved.length, 'x'))
      utimesSync(file, stamp, stamp)
      await routeSudokuPad(stubTarget())
      // A changed file is read again.
      writeFileSync(file, saved.toString().replace(RECORDED_PAGE, 'https://sudokupad.app/moved'))
      const t = stubTarget()
      await routeSudokuPad(t)
      await t.request('https://sudokupad.app/anything', 'document')
      assert.ok(misses.has('https://sudokupad.app/moved'), 'the document is looked up under the new page URL')
    } finally {
      writeFileSync(file, saved)
    }
  })

  it('aborts a request the recording lacks and lists it as a miss', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    const url = 'https://sudokupad.app/assets/fonts/Other.ttf'
    assert.deepEqual(await t.request(url, 'font'), { aborted: true })
    assert.deepEqual([...misses], [url])
  })

  describe('with the network', () => {
    let realFetch, fetched
    const harUrls = () => JSON.parse(readFileSync(harPath(process.env, ''), 'utf8')).log.entries.map((e) => e.request.url)
    const network = (status = 200) => async (url) => {
      fetched.push(url)
      return new Response('body of ' + url, { status, headers: { 'content-type': 'text/css' } })
    }
    beforeEach(() => { realFetch = globalThis.fetch; fetched = []; delete process.env.LIVE_OFFLINE })
    afterEach(() => { globalThis.fetch = realFetch; process.env.LIVE_OFFLINE = '1' })

    it('answers a request the recording lacks from the network, and the file holds it afterwards', async () => {
      globalThis.fetch = network()
      const t = stubTarget()
      await routeSudokuPad(t)
      const url = 'https://sudokupad.app/assets/late-addition.css'
      const outcome = await t.request(url, 'stylesheet')
      assert.equal(outcome.fulfilled, url)
      assert.equal(outcome.answer.body.toString(), `body of ${url}`)
      assert.deepEqual([...misses], [])
      assert.equal(harUrls().includes(url), true)
    })

    it('fetches one URL once per process however often the page asks', async () => {
      globalThis.fetch = network()
      const t = stubTarget()
      await routeSudokuPad(t)
      const url = 'https://sudokupad.app/assets/asked-twice.css'
      await t.request(url, 'stylesheet')
      await t.request(url, 'stylesheet')
      assert.deepEqual(fetched, [url])
    })

    it('answers puzzle data live every time and never writes it', async () => {
      globalThis.fetch = network()
      const t = stubTarget()
      await routeSudokuPad(t)
      const url = 'https://sudokupad.app/api/puzzle/abc'
      await t.request(url, 'fetch')
      await t.request(url, 'fetch')
      assert.deepEqual(fetched, [url, url])
      assert.equal(harUrls().includes(url), false)
    })

    it('serves an error answer without keeping it', async () => {
      globalThis.fetch = network(404)
      const t = stubTarget()
      await routeSudokuPad(t)
      const url = 'https://sudokupad.app/assets/not-there.css'
      assert.equal((await t.request(url, 'stylesheet')).answer.status, 404)
      assert.equal(harUrls().includes(url), false)
    })

    it('aborts and lists a miss when the network fails', async () => {
      globalThis.fetch = async () => { throw new Error('offline') }
      const t = stubTarget()
      await routeSudokuPad(t)
      const url = 'https://sudokupad.app/assets/unreachable.css'
      assert.deepEqual(await t.request(url, 'stylesheet'), { aborted: true })
      assert.deepEqual([...misses], [url])
    })

    it('with LIVE_OFFLINE=1 never asks the network', async () => {
      process.env.LIVE_OFFLINE = '1'
      globalThis.fetch = network()
      const t = stubTarget()
      await routeSudokuPad(t)
      assert.deepEqual(await t.request('https://sudokupad.app/assets/offline.css', 'stylesheet'), { aborted: true })
      assert.deepEqual(fetched, [])
    })
  })

  it('aborts a tracker without listing it as a miss', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    assert.deepEqual(await t.request('https://consent.cookiebot.com/uc.js'), { aborted: true })
    assert.deepEqual([...misses], [])
  })

  // An aborted fetch rejects with "Failed to fetch", which SudokuPad's solved counter logs as a console error the fuzz reads as a crash (#1062).
  it('answers the solve counter with a response, so a solve logs no error, and lists no miss', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    const url = 'https://api.sudokupad.com/counter/abc'
    assert.deepEqual(await t.request(url, 'fetch'), { fulfilled: url, answer: { status: 200, contentType: 'application/json', body: '{}' } })
    assert.deepEqual([...misses], [])
  })

  // Solving a puzzle makes SudokuPad fetch this list of puzzle ids; the recorder never solves one, so the recording lacks it (#1062).
  it('answers the replay-test list a solve fetches, and lists no miss', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    const url = 'https://sudokupad.app/assets/replaytest.config.json'
    assert.deepEqual(await t.request(url, 'fetch'), { fulfilled: url, answer: { status: 200, contentType: 'application/json', body: '{"puzzleids":[]}' } })
    assert.deepEqual([...misses], [])
  })

  it('answers the home screen icon Firefox asks for with no request, and lists no miss', async () => {
    globalThis.fetch = async () => { throw new Error('offline') }
    const t = stubTarget()
    await routeSudokuPad(t)
    const url = 'https://sudokupad.app/apple-touch-icon.png'
    assert.equal((await t.request(url, 'image')).answer.status, 404)
    assert.deepEqual([...misses], [])
  })

  it('serves the recorded page for a navigation to any other sudokupad.app path', async () => {
    const t = stubTarget()
    await routeSudokuPad(t)
    assert.deepEqual(await t.request('https://sudokupad.app/some-other-puzzle', 'document'), { fulfilled: RECORDED_PAGE })
  })
})

describe('closeRouted', () => {
  const contextWith = (overrides = {}) => {
    const calls = []
    return { calls, context: { setOffline: async () => { calls.push('setOffline') }, pages: () => [], unrouteAll: async () => { calls.push('unrouteAll') }, close: async () => { calls.push('close') }, ...overrides } }
  }

  it('goes offline, drops the routes, then closes', async () => {
    const { calls, context } = contextWith()
    await closeRouted(/** @type {any} */ (context))
    assert.deepEqual(calls, ['setOffline', 'unrouteAll', 'close'])
  })

  it('still closes, and resolves, when a crashed page rejects setOffline', async () => {
    const { calls, context } = contextWith({ setOffline: async () => { throw new Error('Target crashed') } })
    const warn = console.warn
    const warned = []
    console.warn = (line) => warned.push(line)
    try { await closeRouted(/** @type {any} */ (context)) } finally { console.warn = warn }
    assert.deepEqual(calls, ['close'])
    assert.match(warned[0], /Target crashed/)
  })

  it('still closes when unrouteAll rejects', async () => {
    const { calls, context } = contextWith({ unrouteAll: async () => { throw new Error('Target crashed') } })
    const warn = console.warn
    console.warn = () => {}
    try { await closeRouted(/** @type {any} */ (context)) } finally { console.warn = warn }
    assert.deepEqual(calls, ['setOffline', 'close'])
  })
})

// The real wiring of the version check, with `fetch` failing as it does off the network: no browser and no request.
describe('routeSudokuPad on a stale recording when the network fails', () => {
  let cache
  before(() => {
    cache = mkdtempSync(join(tmpdir(), 'cache-wiring-'))
    const file = harPath({ XDG_CACHE_HOME: cache }, '')
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, JSON.stringify(harWith(FABRIC_URL)))
    const old = (Date.now() - MAX_AGE_MS - HOUR) / 1000
    utimesSync(file, old, old)
  })
  after(() => rmSync(cache, { recursive: true, force: true }))

  it('warns and replays, and the process exits cleanly', () => {
    const { NODE_TEST_CONTEXT, LIVE_OFFLINE, LIVE_REFRESH, ...env } = process.env
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import { routeSudokuPad } from ${JSON.stringify(new URL('./cache.mjs', import.meta.url).href)}
      globalThis.fetch = async () => { throw new Error('no network here') }
      await routeSudokuPad({ route: async () => {}, routeFromHAR: async () => {} })
    `], { encoding: 'utf8', env: { ...env, XDG_CACHE_HOME: cache } })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stderr, /could not check SudokuPad's version \(no network here\)/)
  })
})

describe('a miss fails the run', () => {
  const run = (body) => spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { misses } from ${JSON.stringify(new URL('./cache.mjs', import.meta.url).href)}\n${body}`], { encoding: 'utf8' })

  it('exits 1 naming each missing URL', () => {
    const r = run("misses.add('https://sudokupad.app/a.woff2'); misses.add('https://sudokupad.app/b.png')")
    assert.equal(r.status, 1)
    assert.match(r.stderr, /https:\/\/sudokupad\.app\/a\.woff2/)
    assert.match(r.stderr, /https:\/\/sudokupad\.app\/b\.png/)
  })

  it('exits 0 when nothing was missed', () => {
    assert.equal(run('').status, 0)
  })
})
