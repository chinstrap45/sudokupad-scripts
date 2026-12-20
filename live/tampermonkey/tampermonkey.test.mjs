import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { errors } from 'playwright'
import { MAX_AGE_MS } from '../cache.mjs'
import { checkForUpdate, crxZip, ensureXpi, extensionUuid, installScript } from './tampermonkey.mjs'

const crx = ({ magic = 'Cr24', version = 3, header = Buffer.from('signed-header'), zip = Buffer.from('PK\x03\x04zip-bytes') } = {}) => {
  const fixed = Buffer.alloc(12)
  fixed.write(magic, 0, 'latin1')
  fixed.writeUInt32LE(version, 4)
  fixed.writeUInt32LE(header.length, 8)
  return Buffer.concat([fixed, header, zip])
}

test('crxZip returns the bytes after the CRX3 header', () => {
  assert.equal(crxZip(crx()).toString('latin1'), 'PK\x03\x04zip-bytes')
})

test('crxZip skips a header of any length', () => {
  assert.equal(crxZip(crx({ header: Buffer.alloc(300, 7) })).toString('latin1'), 'PK\x03\x04zip-bytes')
})

test('crxZip throws on a file with no Cr24 magic, such as an HTML error page', () => {
  assert.throws(() => crxZip(Buffer.from('<html>quota exceeded</html>')), /no Cr24 magic/)
})

test('crxZip throws on a CRX2 file', () => {
  assert.throws(() => crxZip(crx({ version: 2 })), /CRX version 2, expected 3/)
})

test('crxZip throws when the header length runs past the file', () => {
  const bytes = crx()
  bytes.writeUInt32LE(10000, 8)
  assert.throws(() => crxZip(bytes), /runs past the end/)
})

// A fake context whose wait for the install page fails with `error`; the opener page does nothing.
const noOpener = { goto: async () => {}, isClosed: () => false, close: async () => {} }
const failingContext = (error) => ({
  waitForEvent: () => Promise.reject(error),
  newPage: async () => noOpener
})

test('installScript throws a non-timeout error from the install wait', async () => {
  await assert.rejects(installScript({ context: failingContext(new TypeError('boom')), id: 'x' }, 'http://x/s.user.js'), TypeError)
})

test('installScript retries a timed-out wait and then says no install page showed', async () => {
  const context = failingContext(new errors.TimeoutError('t'))
  const { waitForEvent } = context
  let waits = 0
  context.waitForEvent = (...args) => { waits++; return waitForEvent(...args) }
  await assert.rejects(installScript({ context, id: 'x' }, 'http://x/s.user.js'), /showed no install page/)
  assert.ok(waits > 1, `${waits} waits`)
})

// A fake install page. Tampermonkey closes the real one as the click lands, so the click rejects the way Playwright's does
// ("Target page, context or browser has been closed"). With `closes: false` the close wait times out, as Playwright's does.
const fakeAsk = (/** @type {{ clickError?: Error, closes?: boolean }} */ { clickError, closes = true }) => {
  const button = {
    waitFor: async () => {},
    getAttribute: async () => 'Install',
    click: async () => { if (clickError) throw clickError }
  }
  return {
    locator: () => ({ first: () => button }),
    waitForEvent: () => closes ? Promise.resolve() : Promise.reject(new errors.TimeoutError('close'))
  }
}

const contextShowing = (ask) => ({ waitForEvent: async () => ask, newPage: async () => noOpener })
const install = (ask) => installScript({ context: contextShowing(ask), id: 'x' }, 'http://x/s.user.js')

test('installScript succeeds when Tampermonkey closes the install page before the click resolves', async () => {
  assert.equal(await install(fakeAsk({ clickError: new Error('locator.click: Target page, context or browser has been closed') })), 'Install')
})

test('installScript throws a click failure when the install page never closed', async () => {
  await assert.rejects(install(fakeAsk({ clickError: new Error('element is not stable'), closes: false })), /not stable/)
})

test('installScript throws when the click works and the install page never closes', async () => {
  await assert.rejects(install(fakeAsk({ closes: false })), errors.TimeoutError)
})

test('extensionUuid reads the add-on\'s UUID out of prefs.js, and null while it is not there', () => {
  const value = JSON.stringify(JSON.stringify({ 'other@x': '1111', 'firefox@tampermonkey.net': '2222' }))
  const prefs = `user_pref("a.b", 1);\nuser_pref("extensions.webextensions.uuids", ${value});\n`
  assert.equal(extensionUuid(prefs, 'firefox@tampermonkey.net'), '2222')
  assert.equal(extensionUuid(prefs, 'missing@x'), null)
  assert.equal(extensionUuid('user_pref("a.b", 1);\n', 'firefox@tampermonkey.net'), null)
})

// A cache folder holding an xpi fetched `ageMs` ago; `fetch` fails, so a second fetch shows.
const cacheWithXpi = (t, ageMs) => {
  const dir = mkdtempSync(join(tmpdir(), 'xpi-cache-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'tampermonkey-1.xpi'), 'xpi')
  writeFileSync(join(dir, 'fetched-firefox'), 'tampermonkey-1.xpi\n')
  const then = new Date(Date.now() - ageMs)
  utimesSync(join(dir, 'fetched-firefox'), then, then)
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('fetched') })
  t.mock.method(console, 'error', () => {})
  return dir
}

test('ensureXpi uses a copy under a day old with no request', async (t) => {
  const dir = cacheWithXpi(t, MAX_AGE_MS - 60000)
  assert.equal(await ensureXpi(dir), join(dir, 'tampermonkey-1.xpi'))
})

test('ensureXpi fetches again once the copy is a day old', async (t) => {
  await assert.rejects(ensureXpi(cacheWithXpi(t, MAX_AGE_MS + 60000)), /fetched/)
})

test('ensureXpi refuses an xpi whose hash is not the one addons.mozilla.org gives, and keeps no copy of it', async (t) => {
  const dir = cacheWithXpi(t, MAX_AGE_MS + 60000)
  const record = JSON.stringify({ current_version: { file: { url: 'https://addons.example/tampermonkey-2.xpi', hash: 'sha256:00' } } })
  t.mock.method(globalThis, 'fetch', async (url) => new Response(String(url).endsWith('.xpi') ? 'other bytes' : record))
  await assert.rejects(ensureXpi(dir), /and addons\.mozilla\.org says sha256:00/)
  assert.equal(existsSync(join(dir, 'tampermonkey-2.xpi')), false)
})

// A fake Firefox Tampermonkey: the dashboard is the tab opened at about:blank and moved, and clicking its "Check for updates"
// opens an install page when `offers`, which closes on its button. `clicked` is what was clicked.
const fakeFirefox = (/** @type {{ offers: boolean }} */ { offers }) => {
  const clicked = []
  let tabs = []
  const page = { goto: async (url) => { tabs.push({ actor: 'dash', url }) }, close: async () => {}, isClosed: () => false }
  const rdp = {
    listTabs: async () => tabs,
    navigate: async (actor, url) => { tabs = tabs.map((t) => t.actor === actor ? { actor, url } : t) },
    consoleActor: async (actor) => actor,
    evaluate: async (actor, expression) => {
      if (actor === 'dash') {
        clicked.push('check')
        if (offers) tabs.push({ actor: 'ask', url: 'moz-extension://x/ask.html?aid=1' })
        return true
      }
      if (!expression.includes('.click()')) return 'Update'
      clicked.push('button')
      tabs = tabs.filter((t) => t.actor !== 'ask')
      return true
    }
  }
  return { tampermonkey: /** @type {any} */ ({ context: { newPage: async () => page }, id: 'x', rdp }), clicked }
}

test('checkForUpdate in Firefox checks over the debugging protocol and accepts the install page an update opens', async () => {
  const { tampermonkey, clicked } = fakeFirefox({ offers: true })
  await checkForUpdate(tampermonkey)
  assert.deepEqual(clicked, ['check', 'button'])
})

test('checkForUpdate in Firefox returns when the update opens no install page', async () => {
  const { tampermonkey, clicked } = fakeFirefox({ offers: false })
  await checkForUpdate(tampermonkey)
  assert.deepEqual(clicked, ['check'])
})
