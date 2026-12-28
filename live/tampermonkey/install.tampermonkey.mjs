import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { headerField, headerVersion } from '../../userscript-header.js'
import { RAW } from '../../site-pages.js'
import { newPage, gotoPuzzle, startPuzzle } from '../page.mjs'
import { SCRIPTS } from '../scripts.mjs'
import { PUBLISHED_FILES, publishedSource, SCRIPT_FILES, scriptSource } from '../session.mjs'
import { settle } from '../settle.mjs'
import { fetchRetrying, Outage } from './fetch-retry.mjs'
import { checkForUpdate, installedScripts, installScript, launchTampermonkey, serveFiles } from './tampermonkey.mjs'

const readFile = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
const OLD_FILE = 'color-by-digit.user.js'
const NEW_FILE = 'auto-color-cells.user.js'
// The last copy main served from the old address, before the move.
const LAST_OLD_COPY = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/9bc3a81732d615dbf5a2e88f0820d3d39ae2ff1a/color-by-digit.user.js'
const UPDATE_MS = 30000
const RUN_MS = 10000
// The served copy says on the page that it ran, so a script Tampermonkey never ran fails apart from one that ran and did not start. A script
// with a `@grant` runs in a sandbox whose `window` is not the page's, so it marks `unsafeWindow`.
const HEADER_END = '// ==/UserScript=='
const marked = (file) => publishedSource(file).replace(HEADER_END, `${HEADER_END}\n;((page) => (page.__ran ||= []).push(${JSON.stringify(file)}))(typeof unsafeWindow === 'undefined' ? window : unsafeWindow);`)

// Only a file git says is not on origin/main may answer 404 at RAW, so a wrong RAW address cannot pass every file as a fresh install.
// Only git's two "not in 'origin/main'" answers mean no; no git, no origin/main or any other failure throws and fails the test.
const REPO = fileURLToPath(new URL('../..', import.meta.url))
const onMain = (file) => {
  try {
    execFileSync('git', ['cat-file', '-e', `origin/main:${file}`], { cwd: REPO, stdio: 'pipe' })
    return true
  } catch (e) {
    if (e.status === 128 && /(?:does not exist|exists on disk, but not) in 'origin\/main'/.test(String(e.stderr))) return false
    throw new Error(`could not ask git whether origin/main has ${file}: ${e.message}`)
  }
}
const updated = []
// Set by the first file GitHub stays out for (#2189): that test fails naming the outage, and every test after it that needs GitHub or a
// script installed from it says it was not run for that, and does not ask again.
let outage
const notRun = (t) => outage ? t.skip(`not run: ${outage.message}`) : false
// Tampermonkey fetches main's copy itself, which no retry of ours reaches: a failed install is asked again once GitHub answers (the
// wait is fetchRetrying's), and an outage is named.
const installFromMain = async (tm, file) => {
  try {
    return await installScript(tm, RAW + file)
  } catch (e) {
    await fetchRetrying(RAW + file, { method: 'HEAD' }).catch((o) => { if (o instanceof Outage) outage = o; throw o })
    return installScript(tm, RAW + file)
  }
}
const offers = new Map()

it('every SudokuPad script has a check that it ran', () => {
  assert.deepEqual(SCRIPTS.map((s) => s.file).sort(), SCRIPT_FILES)
})

describe('Tampermonkey', { concurrency: false }, () => {
  let tm, served

  before(async () => {
    tm = await launchTampermonkey()
    served = await serveFiles(Object.fromEntries(PUBLISHED_FILES.map((f) => [f, marked(f)])))
  })
  after(async () => {
    await served?.close()
    await tm?.close()
  })

  for (const file of PUBLISHED_FILES) {
    it(`${file}: main's copy installs, and the checkout's installs over it as an update; with no copy on main, the checkout's installs fresh`, async (t) => {
      if (notRun(t)) return
      const main = await fetchRetrying(RAW + file, { method: 'HEAD' }).catch((e) => { if (e instanceof Outage) outage = e; throw e })
      const there = main.status === 404 ? onMain(file) : undefined
      if (main.status === 404 && !there) {
        assert.equal(await installScript(tm, served.url + file), 'Install', 'Tampermonkey did not offer the checkout\'s copy as a new script')
        return
      }
      assert.equal(main.ok, true, `${RAW + file} answered ${main.status}${there ? ', and git shows the file on main' : ''}`)
      assert.equal(await installFromMain(tm, file), 'Install')
      offers.set(file, await installScript(tm, served.url + file))
      updated.push(file)
    })
  }

  it('the checkout\'s copy was offered as an update of main\'s, not as a new script', (t) => {
    if (notRun(t)) return
    assert.deepEqual([...offers].filter(([, label]) => label === 'Install').map(([file]) => file), [])
  })

  it('at least one script took the update path', (t) => {
    if (notRun(t)) return
    assert.notEqual(updated.length, 0, 'every file answered 404 at RAW: the update path ran for none')
  })

  it('the dashboard lists each script once, at the checkout\'s @version', async (t) => {
    if (notRun(t)) return
    const byName = (a, b) => a.name.localeCompare(b.name)
    const expected = PUBLISHED_FILES.map((f) => ({ name: headerField(publishedSource(f), 'name'), version: headerVersion(publishedSource(f)) })).sort(byName)
    assert.deepEqual((await installedScripts(tm)).sort(byName), expected)
  })

  for (const script of SCRIPTS) {
    it(`${script.file} runs on the puzzle page`, async (t) => {
      if (notRun(t)) return
      const { p, errors } = await newPage(tm.context)
      try {
        await gotoPuzzle(p)
        await startPuzzle(p)
        await p.waitForFunction((file) => window.__ran?.includes(file), script.file, { timeout: RUN_MS })
          .catch((cause) => { throw new Error(`Tampermonkey did not run ${script.file} on the page`, { cause }) })
        await script.ready(p)
          .catch((cause) => { throw new Error(`${script.file} ran but did not start; the page's errors and skip lines: ${JSON.stringify(errors)}`, { cause }) })
        await script.act(p)
        assert.deepEqual(errors, [], 'the page raised no error')
      } finally {
        await p.close()
      }
    })
  }
})

// Every copy is served from 127.0.0.1 with its header's raw GitHub addresses pointed there, so each update fetches the checkout's file;
// test/auto-color-cells-handover.test.js holds the handover's own addresses.
describe(`${OLD_FILE} hands over to ${NEW_FILE}`, { concurrency: false }, () => {
  let tm, served

  after(async () => {
    await served?.close()
    await tm?.close()
  })

  it(`a copy installed from ${OLD_FILE} updates to the handover there, then to the checkout's ${NEW_FILE}, in one row`, async (t) => {
    if (notRun(t)) return
    const response = await fetchRetrying(LAST_OLD_COPY).catch((e) => { if (e instanceof Outage) outage = e; throw e })
    assert.equal(response.ok, true, `${LAST_OLD_COPY} answered ${response.status}`)
    const old = await response.text()
    assert.equal(headerField(old, 'updateURL'), RAW + OLD_FILE, 'the old copy updates from the old address')
    const files = {}
    served = await serveFiles(files)
    const local = (text) => text.replaceAll(RAW, served.url)
    Object.assign(files, { [`old/${OLD_FILE}`]: local(old), [OLD_FILE]: local(readFile(OLD_FILE)), [NEW_FILE]: local(scriptSource(NEW_FILE)) })
    tm = await launchTampermonkey()
    const row = (text) => ({ name: headerField(text, 'name'), version: headerVersion(text) })
    const installed = (text) => settle(() => installedScripts(tm), [row(text)], UPDATE_MS, Infinity)

    assert.equal(await installScript(tm, served.url + `old/${OLD_FILE}`), 'Install')
    assert.deepEqual(await installed(old), [row(old)])
    await checkForUpdate(tm)
    assert.deepEqual(await installed(files[OLD_FILE]), [row(files[OLD_FILE])], 'the old copy updated to the handover')
    await checkForUpdate(tm)
    assert.deepEqual(await installed(files[NEW_FILE]), [{ name: 'SudokuPad Auto Color Cells', version: headerVersion(files[NEW_FILE]) }], `the handover updated from ${NEW_FILE} in the same row`)
  })
})
