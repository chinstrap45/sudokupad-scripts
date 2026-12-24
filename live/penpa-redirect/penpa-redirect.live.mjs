// Penpa+ Redirect in a browser: a Penpa+ link lands on ChinStrap's version, and with the dev copy build-site.js makes, on its dev site.
// Every request is answered by this file with a blank page, or aborted: nothing reaches Penpa+ or ChinStrap's version.
import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PICTURE_CONTEXT } from '../page.mjs'
import { useBrowser } from '../session.mjs'

const REPO = fileURLToPath(new URL('../..', import.meta.url))
const FILE = 'penpa-redirect.user.js'
const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const ZWEGNER = 'https://zwegner.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const BLANK = { contentType: 'text/html', body: '<!doctype html><title>blank</title>' }

const scratch = mkdtempSync(join(tmpdir(), 'penpa-redirect-'))
after(() => rmSync(scratch, { recursive: true, force: true }))
execFileSync(process.execPath, [join(REPO, 'build-site.js'), REPO, REPO, join(scratch, 'site')], { stdio: 'pipe' })
const PROD_COPY = readFileSync(join(REPO, FILE), 'utf8')
const DEV_COPY = readFileSync(join(scratch, 'site', 'dev', FILE), 'utf8')

const browser = useBrowser()

/** Opens a page before the link, then the link with the script running at document start, then goes Back.
 * @param {import('node:test').TestContext} t @param {string} script @param {string} link @param {string} landing */
async function follow (t, script, link, landing) {
  const context = await browser().newContext(PICTURE_CONTEXT)
  t.after(() => context.close())
  await context.route('**/*', (route) => [PENPA, ZWEGNER, FORK].some((site) => route.request().url().startsWith(site)) ? route.fulfill(BLANK) : route.abort())
  const p = await context.newPage()
  const before = `${FORK}dev/before.html`
  await p.goto(before)
  await context.addInitScript({ content: script })
  await p.goto(link, { waitUntil: 'commit' })
  await p.waitForURL(landing)
  await p.goBack()
  assert.equal(p.url(), before, 'Back does not return to the link')
}

describe('Penpa+ Redirect', () => {
  for (const site of [PENPA, ZWEGNER]) {
    it(`opens a solve link to ${site} on ChinStrap's solve page`, (t) => follow(t, PROD_COPY, `${site}index.html#m=solve&p=abc%2Fdef`, `${FORK}solve.html#m=solve&p=abc%2Fdef`))
  }

  for (const site of [PENPA, ZWEGNER, FORK]) {
    it(`as the dev copy, opens a solve link to ${site} on the dev site's solve page, and stays there`, (t) => follow(t, DEV_COPY, `${site}index.html#m=solve&p=abc%2Fdef`, `${FORK}dev/solve.html#m=solve&p=abc%2Fdef`))
  }
})
