import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { ERROR_LOG_KEY as LOG_KEY } from './page.mjs'
import { actButton, openScriptDialog, SAVE_SETTINGS_FRAME, STATUS, closeDialogsAFailedCaseOpens } from './settings.mjs'
import { openWith, reloadWith, scriptSource, useBrowser } from './session.mjs'

const SCRIPT_FILE = 'dark-page.user.js'
const EDITOR = '#dark-page-input'
const HOMEPAGE = 'https://chinstrap45.github.io/sudokupad-scripts/'
const homepageLink = (p) => p.locator('.dialog a', { hasText: 'All scripts and help' })
// The planted failure: Framework.getData throws while the script starts, which is inside the script's saved color feature, so the guard
// turns it off on a real throw, and it is put back once that task ends. A call from SudokuPad's own settings save gets the real one,
// because that save can run inside the same task and would meet the throw as a page error nobody planted (#1218).
const PLANT_THROWING_GET_DATA = `{ const original = Framework.getData; Framework.getData = function (...args) { if (new RegExp(${JSON.stringify(SAVE_SETTINGS_FRAME.source)}).test(new Error().stack)) return original.apply(this, args); throw new TypeError('planted failure') }; setTimeout(() => { Framework.getData = original }, 0) }`
// In front of a script, so a `;` ends whatever precedes it.
const WITH_THROWING_GET_DATA = `;${PLANT_THROWING_GET_DATA}\n`

const browser = useBrowser()

describe('the error log', { concurrency: false }, () => {
  let context, p, errors
  before(async () => {
    // The skip line is the planted break's own.
    ;({ context, p, errors } = await openWith(browser(), [{ code: `${WITH_THROWING_GET_DATA}${scriptSource(SCRIPT_FILE)}` }], {
      contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] },
      expectedSkips: [/^dark-page: saved color skipped because SudokuPad changed: TypeError: planted failure/]
    }))
  })
  after(async () => { await context?.close() })
  closeDialogsAFailedCaseOpens(() => p)

  it('records the feature turned off, with the script, both versions and the page', async () => {
    const [record, ...rest] = JSON.parse(await p.evaluate((key) => window.localStorage.getItem(key), LOG_KEY))
    assert.deepEqual(rest, [])
    assert.deepEqual({ script: record.script, feature: record.feature, name: record.name, message: record.message, missing: record.missing }, { script: 'dark-page', feature: 'saved color', name: 'TypeError', message: 'planted failure', missing: undefined })
    // V8's stack opens with the error's own line; Firefox's holds only frames, `name@url`.
    assert.match(record.stack, /^(TypeError: planted failure\n\s+at |Framework\.getData@)/)
    assert.match(record.version, /^\d+\.\d+\.\d+$/)
    assert.match(record.sudokupad, /^\d+(\.\d+)+$/)
    assert.match(record.url, /^https:\/\/sudokupad\.app\//)
  })

  it('after a reload, Copy error log in the settings dialog copies the record', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Dark Page', EDITOR)
    await actButton(p, 'copy-error-log').click()
    await p.locator(STATUS).filter({ hasText: 'Error log copied.' }).waitFor()
    const copied = await p.evaluate(() => navigator.clipboard.readText())
    assert.match(copied, /dark-page@\d+\.\d+\.\d+ on SudokuPad \d+(\.\d+)+: saved color\n {2}https:\/\/sudokupad\.app\/\S*\n {2}TypeError: planted failure\n( {6}at | {2}\S*@)/)
  })

  it('the bottom row is the homepage link beside both error log links, in one line under the footer', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Dark Page', EDITOR)
    const row = [homepageLink(p), actButton(p, 'copy-error-log'), actButton(p, 'clear-error-log')]
    assert.deepEqual(await Promise.all(row.map((control) => control.innerText())), ['All scripts and help', 'Copy error log', 'Clear error log'])
    const [link, copy, clear] = await Promise.all(row.map((control) => control.boundingBox()))
    const footer = await p.locator('.dialog .dialog-options').boundingBox()
    assert.ok(link.y >= footer.y + footer.height, 'below the footer')
    assert.ok(link.x + link.width < copy.x && copy.x + copy.width < clear.x, 'left to right')
    for (const other of [copy, clear]) assert.ok(Math.abs((other.y + other.height / 2) - (link.y + link.height / 2)) <= 3, 'on one line')
    const [weight, ...others] = await Promise.all(row.map((control) => control.evaluate((el) => window.getComputedStyle(el).fontWeight)))
    assert.deepEqual(others, [weight, weight], 'one weight across the row')
  })

  it('Clear error log empties the log, says so, and takes both error log links away', async () => {
    await actButton(p, 'clear-error-log').click()
    await p.locator(STATUS).filter({ hasText: 'Error log cleared.' }).waitFor()
    assert.equal(await p.evaluate((key) => window.localStorage.getItem(key), LOG_KEY), null)
    await actButton(p, 'copy-error-log').waitFor({ state: 'hidden' })
    await actButton(p, 'clear-error-log').waitFor({ state: 'hidden' })
    assert.equal(await p.evaluate(() => document.activeElement.matches('.dialog')), true, 'the focus stays in the dialog')
  })

  it('an entry logged while the dialog is open brings the links at the next change of a control', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Dark Page', EDITOR)
    assert.equal(await actButton(p, 'copy-error-log').isVisible(), false)
    await p.evaluate(([key, record]) => window.localStorage.setItem(key, JSON.stringify([record])), [LOG_KEY, { time: '2026-12-03T00:00:00.000Z', script: 'dark-page', version: '1.0.0', sudokupad: '0.616.0', feature: 'planted', url: 'https://sudokupad.app/', message: 'planted', stack: '' }])
    await p.locator(EDITOR).fill('#123456')
    await actButton(p, 'copy-error-log').waitFor({ state: 'visible' })
    await actButton(p, 'clear-error-log').click()
    await actButton(p, 'clear-error-log').waitFor({ state: 'hidden' })
  })

  it('with an empty log a dialog shows the homepage link alone, which opens the homepage in a new tab', async () => {
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Dark Page', EDITOR)
    assert.equal(await actButton(p, 'copy-error-log').isVisible(), false)
    assert.equal(await actButton(p, 'clear-error-log').isVisible(), false)
    await context.route(`${HOMEPAGE}**`, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub homepage</title>' }))
    const opened = context.waitForEvent('page')
    await homepageLink(p).click()
    const tab = await opened
    await tab.waitForURL(HOMEPAGE)
    await tab.close()
    assert.equal(await p.locator(EDITOR).isVisible(), true, 'the dialog stays open behind')
    // The link is a Tab stop like the buttons, and Enter follows it too.
    await homepageLink(p).focus()
    const again = context.waitForEvent('page')
    await p.keyboard.press('Enter')
    await (await again).close()
  })

  it('a log that cannot be read shows both links, and Clear error log removes it', async () => {
    await p.evaluate((key) => window.localStorage.setItem(key, '{not json'), LOG_KEY)
    await reloadWith(p, [SCRIPT_FILE])
    await openScriptDialog(p, 'Dark Page', EDITOR)
    assert.equal(await actButton(p, 'copy-error-log').isVisible(), true)
    await actButton(p, 'clear-error-log').click()
    await p.locator(STATUS).filter({ hasText: 'Error log cleared.' }).waitFor()
    assert.equal(await p.evaluate((key) => window.localStorage.getItem(key), LOG_KEY), null)
  })

  it('the page raised no error', () => {
    assert.deepEqual(errors, [])
  })
})

describe('the planted getData throw (#1218)', { concurrency: false }, () => {
  let context, p, errors
  before(async () => { ({ context, p, errors } = await openWith(browser(), [])) })
  after(async () => { await context?.close() })

  it('is not met by SudokuPad\'s own saveSettings in the task it is live', async () => {
    // A rejected evaluate is the throw coming back out of saveSettings.
    await assert.doesNotReject(p.evaluate(`${PLANT_THROWING_GET_DATA}; Framework.saveSettings()`))
    assert.deepEqual(errors, [])
  })
})
