// Penpa+ Redirect in a browser: a Penpa+ link lands on ChinStrap's version, and with the dev copy build-site.js makes, on its dev site.
// Every request is answered by this file with a blank page, or aborted: nothing reaches Penpa+ or ChinStrap's version.
import { describe, it } from 'node:test'
import { devCopyOf } from '../../build-site.js'
import { PICTURE_CONTEXT } from '../page.mjs'
import { publishedSource, useBrowser } from '../session.mjs'

const FILE = 'penpa-redirect.user.js'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const ZWEGNER = 'https://zwegner.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const BLANK = { contentType: 'text/html', body: '<!doctype html><title>blank</title>' }

const PROD_COPY = publishedSource(FILE)
const DEV_COPY = devCopyOf(FILE, PROD_COPY, false)

const browser = useBrowser()

/** Opens the link with the script running at document start, on the landing page too.
 * @param {import('node:test').TestContext} t @param {string} script @param {string} link @param {string} landing */
async function follow (t, script, link, landing) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', (route) => [PENPA, ZWEGNER, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(BLANK) : route.abort())
  await context.addInitScript({ content: script })
  const p = await context.newPage()
  await p.goto(link, { waitUntil: 'commit' })
  await p.waitForURL(landing)
}

describe('Penpa+ Redirect in a browser', () => {
  for (const site of [PENPA, ZWEGNER]) {
    it(`opens a solve link to ${site} on ChinStrap's solve page`, (t) => follow(t, PROD_COPY, `${site}index.html#m=solve&p=abc%2Fdef`, `${FORK}solve.html#m=solve&p=abc%2Fdef`))
  }

  for (const site of [PENPA, ZWEGNER, FORK]) {
    it(`as the dev copy, opens an edit link to ${site} on the dev site, and stays there`, (t) => follow(t, DEV_COPY, `${site}index.html#m=edit&p=abc%2Fdef`, `${FORK}dev/index.html#m=edit&p=abc%2Fdef`))
  }
})
