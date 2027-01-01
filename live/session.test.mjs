import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { throwawayRepo } from '../test/throwaway-repo.js'
import { addPage, addScripts, browserFrom, chromiumOnly, installAtIdle, openWith, reloadWith, PUBLISHED_FILES, publishedSource, SCRIPT_FILES, scriptSource } from './session.mjs'

// Fails the test if anything is asked of it: a guard must refuse before it opens or loads anything.
const untouched = /** @type {any} */ (new Proxy({}, { get: (_, name) => () => assert.fail(`${String(name)} was called`) }))

describe('PUBLISHED_FILES', () => {
  it('is every script a user installs: SudokuPad\'s, the two Logic Masters scripts, Penpa+ Redirect, and no handover', () => {
    assert.deepEqual(PUBLISHED_FILES, [...SCRIPT_FILES, 'logic-masters-list-tools.user.js', 'logic-masters-puzzle-preview.user.js', 'penpa-redirect.user.js'].sort())
    assert.ok(!PUBLISHED_FILES.includes('color-by-digit.user.js'))
  })

  it('leaves out a script for setting puzzles, which the Megapack never holds, and reads it as it is on disk', () => {
    assert.ok(!PUBLISHED_FILES.includes('sudokumaker-linked-cosmetics.user.js'))
    assert.match(publishedSource('sudokumaker-linked-cosmetics.user.js'), /^\/\/ ==UserScript==/)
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

describe('useBrowser', () => {
  // A live file of one suite that Firefox skips whole and one it runs, on a browser that says when it opens and closes.
  const said = (t, launch, ...args) => {
    const { dir, put } = throwawayRepo(t)
    put('x.mjs', `import { describe, it } from 'node:test'
      import { firefox } from ${JSON.stringify(import.meta.resolve('playwright'))}
      import { chromiumOnly, useBrowser } from ${JSON.stringify(import.meta.resolve('./session.mjs'))}
      firefox.launch = async () => { await new Promise((resolve) => setTimeout(resolve, 100)); ${launch} }
      const browser = useBrowser()
      describe('skipped', chromiumOnly('it is made up'), () => { it('one', () => {}) })
      describe('run', () => { it('two', () => { console.log(browser().name) }) })`)
    const { status, stdout } = spawnSync(process.execPath, [...args, join(dir, 'x.mjs')], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, LIVE_BROWSER: 'firefox' }, encoding: 'utf8' })
    return { status, stdout }
  }
  const OPENS = "console.log('opened'); return { name: 'the browser', close: async () => { console.log('closed') } }"
  const linesOf = (stdout) => stdout.split('\n').filter((line) => /^(opened|closed|the browser)$/.test(line))

  it('closes the browser when the one test asked for is in a suite skipped whole, though no test waited for the launch', (t) => {
    const { status, stdout } = said(t, OPENS, '--test-name-pattern=one')
    assert.deepEqual([status, linesOf(stdout)], [0, ['opened', 'closed']], stdout)
  })

  it('gives a test the browser, and closes it after', (t) => {
    const { status, stdout } = said(t, OPENS)
    assert.deepEqual([status, linesOf(stdout)], [0, ['opened', 'the browser', 'closed']], stdout)
  })

  it('fails the suite that needed the browser with the launch\'s own error, and nothing else', (t) => {
    const { status, stdout } = said(t, "throw new Error('no browser here')")
    assert.equal(status, 1, stdout)
    assert.match(stdout, /no browser here/)
    assert.deepEqual([...new Set(stdout.match(/(?<=✖ )\S+(?= \(|$)/gm))], ['two', 'run'])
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
