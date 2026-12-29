import { it } from 'node:test'
import assert from 'node:assert/strict'
import { PICTURE_CONTEXT } from '../page.mjs'
import { publishedSource, useBrowser } from '../session.mjs'
const browser = useBrowser()
const BLANK = { contentType: 'text/html', body: '<!doctype html><title>blank</title><a href="https://swaroopg92.github.io/penpa-edit/#m=edit&p=abc">link</a>' }
const START = 'https://example.test/'
const LANDING = 'https://chinstrap45.github.io/penpa-edit/#m=edit&p=abc'

it('Back from ChinStrap\'s version returns to the page the link was on', async (t) => {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', (route) => route.fulfill(BLANK))
  await context.addInitScript({ content: publishedSource('penpa-redirect.user.js') })
  const p = await context.newPage()
  await p.goto(START)
  await p.click('a')
  await p.waitForURL(LANDING)
  await p.goBack({ waitUntil: 'commit' })
  await p.waitForURL(START, { timeout: 5000 })
  assert.equal(p.url(), START)
})

it('goes on at once, without waiting for the old page to finish loading', async (t) => {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  // The old page's picture is never answered, so its load never ends.
  await context.route('**/*', (route) => route.request().url().endsWith('slow.png') ? undefined : route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>blank</title><img src="slow.png">' }))
  await context.addInitScript({ content: publishedSource('penpa-redirect.user.js') })
  const p = await context.newPage()
  await p.goto('https://swaroopg92.github.io/penpa-edit/#m=edit&p=abc', { waitUntil: 'commit' })
  await p.waitForURL(LANDING, { waitUntil: 'commit', timeout: 5000 })
})
