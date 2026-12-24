import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { addPage, addScripts, browserFrom, chromiumOnly, installAtIdle, openWith, reloadWith, PUBLISHED_FILES, publishedSource, SCRIPT_FILES, scriptSource } from './session.mjs'

// A browser, context or page that fails the test if anything is asked of it: a guard must refuse before it opens or loads anything.
const untouched = /** @type {any} */ (new Proxy({}, { get: (_, name) => () => assert.fail(`${String(name)} was called`) }))

describe('PUBLISHED_FILES', () => {
  it('is every script a user installs: SudokuPad\'s, the two Logic Masters scripts, Penpa+ Redirect, and no handover', () => {
    assert.deepEqual(PUBLISHED_FILES, [...SCRIPT_FILES, 'logic-masters-list-tools.user.js', 'logic-masters-puzzle-preview.user.js', 'penpa-redirect.user.js'].sort())
    assert.ok(!PUBLISHED_FILES.includes('color-by-digit.user.js'))
  })

  it('reads a published file as it is on disk, and refuses anything else', () => {
    assert.match(publishedSource('logic-masters-puzzle-preview.user.js'), /^\/\/ ==UserScript==/)
    assert.throws(() => publishedSource('package.json'), /no published script package\.json/)
  })
})

describe('scriptSource', () => {
  it('gives a root script as it is on disk', () => {
    assert.match(scriptSource(SCRIPT_FILES[0]), /^\/\/ ==UserScript==/)
  })

  it('refuses a file that is not one of the scripts, naming it', () => {
    assert.throws(() => scriptSource('no-such.user.js'), /no script no-such\.user\.js/)
    assert.throws(() => scriptSource('package.json'), /no script package\.json/)
  })

  it('is what every injection reads a named script with', async () => {
    await assert.rejects(addScripts(untouched, ['typo.user.js']), /no script typo\.user\.js/)
    await assert.rejects(installAtIdle(untouched, ['typo.user.js']), /no script typo\.user\.js/)
  })
})

describe('the injection mode', () => {
  for (const [name, call] of /** @type {[string, () => Promise<unknown>][]} */ ([
    ['openWith', () => openWith(untouched, [], { mode: 'at-noon' })],
    ['addPage', () => addPage(untouched, [], { mode: 'at-noon' })],
    ['reloadWith', () => reloadWith(untouched, [], { mode: 'at-noon' })]
  ])) {
    it(`${name} refuses one that is not a MODE, before it opens or loads a page`, async () => {
      await assert.rejects(call(), /no injection mode at-noon/)
    })
  }
})

describe('openWith when the page cannot be opened', () => {
  it('closes the context it opened, and takes the browser name from the browser itself (Firefox gets no clipboard permission)', async () => {
    const calls = []
    const contextOptions = []
    const context = {
      newPage: async () => { throw new Error('no page') },
      setOffline: async () => { calls.push('setOffline') },
      unrouteAll: async () => {},
      pages: () => [],
      close: async () => { calls.push('close') }
    }
    const browser = /** @type {any} */ ({
      browserType: () => ({ name: () => 'firefox' }),
      newContext: async (options) => { contextOptions.push(options); return context }
    })
    await assert.rejects(openWith(browser, [], { contextOptions: { permissions: ['clipboard-read', 'geolocation'] } }), /no page/)
    assert.deepEqual(calls, ['setOffline', 'close'])
    assert.deepEqual(contextOptions[0].permissions, ['geolocation'])
  })
})

describe('LIVE_BROWSER', () => {
  const ROOT = fileURLToPath(new URL('../', import.meta.url))
  const run = (/** @type {string[]} */ args, /** @type {string} */ value) => spawnSync(process.execPath, args, { cwd: ROOT, env: { ...process.env, LIVE_BROWSER: value }, encoding: 'utf8' })

  it('is chromium unless it says firefox', () => {
    assert.equal(browserFrom({}), 'chromium')
    assert.equal(browserFrom({ LIVE_BROWSER: '' }), 'chromium')
    assert.equal(browserFrom({ LIVE_BROWSER: 'chromium' }), 'chromium')
    assert.equal(browserFrom({ LIVE_BROWSER: 'firefox' }), 'firefox')
  })

  for (const [name, args] of /** @type {[string, string[]][]} */ ([
    ['a live file', ['live/session.mjs']],
    ['node-test.js, before it runs any file', ['node-test.js', 'no-such.test.js']]
  ])) {
    it(`stops ${name} with exit 2 on any other value, naming the two it takes`, () => {
      const r = run(args, 'firefx')
      assert.equal(r.status, 2, r.stderr)
      assert.match(r.stderr, /LIVE_BROWSER is chromium or firefox, got "firefx"/)
    })
  }

  it('gives a Chromium-only test its skip line in Firefox, and no skip in Chromium', () => {
    assert.deepEqual(chromiumOnly('zoom keys', 'firefox'), { skip: 'Chromium only: zoom keys' })
    assert.deepEqual(chromiumOnly('zoom keys', 'chromium'), { skip: false })
  })
})
