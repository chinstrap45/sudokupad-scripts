import { describe, it } from 'node:test'
import { devCopyOf } from '../../build-site.js'
import { publishedSource, useBrowser } from '../session.mjs'
import { blank, openRedirecting } from './penpa-redirect-fixtures.mjs'

const FILE = 'penpa-redirect.user.js'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const ZWEGNER = 'https://zwegner.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'

const PROD_COPY = publishedSource(FILE)
const DEV_COPY = devCopyOf(FILE, PROD_COPY, false)

const browser = useBrowser()

/** @param {import('node:test').TestContext} t @param {string} script @param {string} link @param {string} landing */
async function follow (t, script, link, landing) {
  const p = await openRedirecting(t, browser(), script, (route) => [PENPA, ZWEGNER, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(blank()) : route.abort())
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
