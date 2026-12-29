import { it } from 'node:test'
import { publishedSource, useBrowser } from '../session.mjs'
import { blank, openRedirecting } from './penpa-redirect-fixtures.mjs'

const SCRIPT = publishedSource('penpa-redirect.user.js')
const LINK = 'https://swaroopg92.github.io/penpa-edit/#m=edit&p=abc'
const LANDING = 'https://chinstrap45.github.io/penpa-edit/#m=edit&p=abc'
const START = 'https://example.test/'

const browser = useBrowser()

// Red for a move made once the page has loaded. A browser replaces the entry of a page left before that, so `location.assign` in place of `replace` stays green here; test/penpa-redirect.test.js is red for it.
it('Back from ChinStrap\'s version returns to the page the link was on', async (t) => {
  const p = await openRedirecting(t, browser(), SCRIPT, (route) => route.fulfill(blank(`<a href="${LINK}">link</a>`)))
  await p.goto(START)
  await p.click('a')
  await p.waitForURL(LANDING)
  await p.goBack({ waitUntil: 'commit' })
  await p.waitForURL(START, { timeout: 5000 })
})

it('goes on at once, without waiting for the old page to finish loading', async (t) => {
  // The old page's picture is never answered, so its load never ends.
  const p = await openRedirecting(t, browser(), SCRIPT, (route) => route.request().url().endsWith('slow.png') ? undefined : route.fulfill(blank('<img src="slow.png">')))
  await p.goto(LINK, { waitUntil: 'commit' })
  await p.waitForURL(LANDING, { waitUntil: 'commit', timeout: 5000 })
})
