import { test } from 'node:test'
import assert from 'node:assert/strict'
import { errors } from 'playwright'
import { crxZip, installScript } from './tampermonkey.mjs'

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
