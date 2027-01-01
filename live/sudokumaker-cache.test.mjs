import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { MAX_AGE_MS, ensureRecording } from './cache.mjs'
import { checkVersion, isComplete, keepable, mainScriptOf, recordedMainScript, sudokuMakerHarPath } from './sudokumaker-cache.mjs'

const ORIGIN = 'https://sudokumaker.app'
const pageFor = (script) => `<!DOCTYPE html><html><head><script type="module" crossorigin src="/assets/${script}"></script></head><body></body></html>`
const entry = (url, text, method = 'GET', status = 200) => ({
  request: { method, url, headers: [] },
  response: { status, headers: [], content: { mimeType: 'text/html', text } }
})
// A recording of a build: its page and the script that page names.
const harOf = (script, extra = []) => ({ log: { version: '1.2', entries: [entry(`${ORIGIN}/`, pageFor(script)), entry(`${ORIGIN}/assets/${script}`, 'js'), ...extra] } })

describe('sudokuMakerHarPath', () => {
  it('is a file of its own beside SudokuPad\'s recording, or SUDOKUMAKER_HAR', () => {
    assert.equal(sudokuMakerHarPath({}, '/h'), '/h/.cache/sudokupad-scripts/live/sudokumaker.har')
    assert.equal(sudokuMakerHarPath({ XDG_CACHE_HOME: '/x' }, '/h'), '/x/sudokupad-scripts/live/sudokumaker.har')
    assert.equal(sudokuMakerHarPath({ SUDOKUMAKER_HAR: '/y/a.har' }, '/h'), '/y/a.har')
  })
})

describe('the build a page names', () => {
  it('is the hashed main script', () => {
    assert.equal(mainScriptOf(pageFor('main-AbC_1-x.js')), 'main-AbC_1-x.js')
    assert.equal(mainScriptOf('<html></html>'), null)
  })

  it('is read from the recorded page at the root, and only there', () => {
    assert.equal(recordedMainScript(harOf('main-A.js')), 'main-A.js')
    assert.equal(recordedMainScript({ log: { entries: [entry(`${ORIGIN}/other`, pageFor('main-A.js'))] } }), null)
  })
})

describe('checkVersion', () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'sm-cache-test-')) })
  after(() => rmSync(dir, { recursive: true, force: true }))
  const recorded = (har) => { const f = join(dir, 'a.har'); writeFileSync(f, JSON.stringify(har)); return f }

  it('says same for the build the recording holds', async () => {
    assert.equal(await checkVersion(recorded(harOf('main-A.js')), async () => pageFor('main-A.js')), 'same')
  })

  it('says changed for another build, an unreadable recording and one with no page', async () => {
    assert.equal(await checkVersion(recorded(harOf('main-A.js')), async () => pageFor('main-B.js')), 'changed')
    const f = join(dir, 'bad.har'); writeFileSync(f, 'not json')
    assert.equal(await checkVersion(f, async () => pageFor('main-A.js')), 'changed')
    assert.equal(await checkVersion(recorded({ log: { entries: [] } }), async () => pageFor('main-A.js')), 'changed')
  })

  it('throws when the live page names no build, so the caller replays and warns', async () => {
    await assert.rejects(checkVersion(recorded(harOf('main-A.js')), async () => '<html></html>'), /names no main script/)
  })
})

describe('keepable', () => {
  it('leaves out a puzzle in an address, a request that is not a GET and an answer that failed', () => {
    const har = harOf('main-A.js', [
      entry(`${ORIGIN}/?puzzle=Dabc`, 'x'),
      entry(`${ORIGIN}/api/x`, 'x', 'POST'),
      entry(`${ORIGIN}/gone.js`, '', 'GET', -1)
    ])
    assert.deepEqual(keepable(har).log.entries.map((e) => e.request.url), [`${ORIGIN}/`, `${ORIGIN}/assets/main-A.js`])
  })
})

describe('isComplete', () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'sm-cache-test-')) })
  after(() => rmSync(dir, { recursive: true, force: true }))

  it('needs the page and the script it names', () => {
    const f = join(dir, 'c.har')
    writeFileSync(f, JSON.stringify(harOf('main-A.js')))
    assert.equal(isComplete(f), true)
    writeFileSync(f, JSON.stringify({ log: { entries: harOf('main-A.js').log.entries.slice(0, 1) } }))
    assert.equal(isComplete(f), false)
    assert.equal(isComplete(join(dir, 'missing.har')), false)
  })
})

describe('the recording it keeps, by ensureRecording', () => {
  const HOUR = 60 * 60 * 1000
  let home, recorded, warnings
  const file = () => sudokuMakerHarPath({}, home)
  const record = (script) => async (f) => { recorded.push(script); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, JSON.stringify(harOf(script))) }
  const ensure = (script, live) => ensureRecording({
    env: {}, home, ppid: 1, file: file(), complete: isComplete, name: 'SudokuMaker', origin: ORIGIN,
    record: record(script), checkVersion: (f) => checkVersion(f, async () => pageFor(live ?? script)), warn: (m) => warnings.push(m)
  })
  const age = (hours) => { const t = (Date.now() - hours * HOUR) / 1000; utimesSync(file(), t, t) }
  const held = () => recordedMainScript(JSON.parse(readFileSync(file(), 'utf8')))

  before(() => { home = mkdtempSync(join(tmpdir(), 'sm-cache-test-')) })
  after(() => rmSync(home, { recursive: true, force: true }))
  const reset = () => { recorded = []; warnings = []; rmSync(join(home, '.cache'), { recursive: true, force: true }) }

  it('makes one when there is none, and replays it after', async () => {
    reset()
    await ensure('main-A.js')
    await ensure('main-A.js')
    assert.deepEqual(recorded, ['main-A.js'])
  })

  it('replaces a day-old recording of a changed app', async () => {
    reset()
    await ensure('main-A.js')
    age(MAX_AGE_MS / HOUR + 1)
    await ensure('main-B.js', 'main-B.js')
    assert.equal(held(), 'main-B.js')
    assert.deepEqual(recorded, ['main-A.js', 'main-B.js'])
  })

  it('keeps a day-old recording of the same app and stamps it', async () => {
    reset()
    await ensure('main-A.js')
    age(MAX_AGE_MS / HOUR + 1)
    await ensure('main-B.js', 'main-A.js')
    assert.equal(held(), 'main-A.js')
    assert.deepEqual(recorded, ['main-A.js'])
    assert.ok(Date.now() - statSync(file()).mtimeMs < HOUR)
  })

  it('records again at once over a recording that lacks the script its page names', async () => {
    reset()
    await ensure('main-A.js')
    writeFileSync(file(), JSON.stringify({ log: { entries: harOf('main-A.js').log.entries.slice(0, 1) } }))
    await ensure('main-A.js')
    assert.deepEqual(recorded, ['main-A.js', 'main-A.js'])
  })

  it('says SudokuMaker when the check fails', async () => {
    reset()
    await ensure('main-A.js')
    age(MAX_AGE_MS / HOUR + 1)
    await ensureRecording({
      env: {}, home, ppid: 1, file: file(), complete: isComplete, name: 'SudokuMaker', origin: ORIGIN,
      record: record('x'), checkVersion: async () => { throw new Error('no network') }, warn: (m) => warnings.push(m)
    })
    assert.match(warnings[0], /could not check SudokuMaker's version \(no network\)/)
  })
})

describe('a request the recording lacks under LIVE_OFFLINE=1', () => {
  let dir
  before(() => { dir = mkdtempSync(join(tmpdir(), 'sm-cache-test-')) })
  after(() => rmSync(dir, { recursive: true, force: true }))

  it('fails the run and names the URL', () => {
    const har = join(dir, 'm.har')
    writeFileSync(har, JSON.stringify({ log: { entries: [entry(`${ORIGIN}/`, `<html><body><img src="/assets/lacking.png"></body></html>`)] } }))
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import { chromium } from 'playwright'
      import { routeSudokuMaker } from ${JSON.stringify(new URL('./sudokumaker-cache.mjs', import.meta.url).href)}
      const browser = await chromium.launch()
      const context = await browser.newContext()
      await routeSudokuMaker(context, ${JSON.stringify(har)})
      const page = await context.newPage()
      await page.goto('${ORIGIN}/?puzzle=Dmadeup')
      await page.waitForTimeout(300)
      await browser.close()
    `], { encoding: 'utf8', cwd: new URL('..', import.meta.url), env: { ...process.env, LIVE_OFFLINE: '1' } })
    assert.equal(r.status, 1, r.stderr)
    assert.match(r.stderr, /https:\/\/sudokumaker\.app\/assets\/lacking\.png/)
  })
})
