// Each script's own element ids are on its record in live/scripts.mjs. Not a check itself, so `live/**/*.live.mjs` skips it.

import { afterEach, beforeEach } from 'node:test'

/** @typedef {import('playwright').Page} Page */
/** @typedef {import('playwright').Locator} Locator */

export const SECTION_LABEL = "ChinStrap's Script Settings"
const DIALOG = '.dialog'
const GROUP = `${DIALOG} .setting-group`
// A dialog that asks a question takes two closes to go; the third try is spare.
const CLOSE_TRIES = 3
const CLOSE_WAIT_MS = 2000

// SudokuPad ignores a close until a `setTimeout(0)` it sets at the opening has run, and Escape can beat it, so a later timer is waited for.
/** @param {Page} p */
export const pastOpening = (p) => p.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 0) }))

// Works on a page with or without a script's entry.
/** @param {Page} p */
export async function openSettingsDialog (p) {
  await p.click('#control-settings')
  await p.locator(GROUP).first().waitFor({ state: 'visible' })
  await pastOpening(p)
  return p.locator(DIALOG)
}

// Returns the scripts' section, opened where it was collapsed. It waits for the section, so the page needs a script with an entry.
/** @param {Page} p */
export async function openSettings (p) {
  await openSettingsDialog(p)
  const label = p.locator('label', { hasText: SECTION_LABEL })
  const section = p.locator(GROUP).filter({ has: label })
  await section.waitFor({ state: 'visible' })
  const open = p.locator(`${GROUP}:not(.closed)`).filter({ has: label })
  if (await open.count() === 0) await section.locator('label').first().click()
  await open.waitFor({ state: 'visible' })
  return open
}

// Opens the dialog by its entry `entryText` in the scripts' section and waits for `editorSel` to come to rest: SudokuPad slides a dialog in
// with CSS animations, so a point read before they end is off by up to the dialog's height.
/** @param {Page} p @param {string} entryText @param {string} editorSel */
export async function openScriptDialog (p, entryText, editorSel) {
  await openSettings(p)
  await p.locator('.dialog button, .dialog [role=button]').filter({ hasText: entryText }).first().click()
  const editor = p.locator(editorSel)
  await editor.waitFor({ state: 'visible' })
  await animationsDone(editor)
}

/** @type {(locator: Locator) => Promise<unknown>} */
export const animationsDone = (locator) => locator.evaluate((el) => Promise.all([el.closest('.dialog'), el.closest('.dialog-overlay')]
  .flatMap((e) => e.getAnimations()).map((a) => a.finished)))

/** @type {(p: Page, text: string) => Locator} */
export const dialogButton = (p, text) => p.locator('.dialog button').filter({ hasText: new RegExp('^\\s*' + text + '\\s*$') }).first()

/** @param {Page} p @param {string} text @param {string} editorSel */
export async function closeDialogWith (p, text, editorSel) {
  await dialogButton(p, text).click()
  await p.locator(editorSel).waitFor({ state: 'detached' })
}

/** @param {Page | undefined} p @returns {Promise<boolean>} */
const hasDialog = async (p) => p !== undefined && !p.isClosed() && await p.locator(DIALOG).count() > 0

// Closes whatever dialog is open, with Escape where it has no Cancel.
/** @param {Page | undefined} p */
export async function closeLeftoverDialog (p) {
  for (let round = 0; round < CLOSE_TRIES && await hasDialog(p); round++) {
    const page = /** @type {Page} */ (p)
    await pastOpening(page)
    const cancel = dialogButton(page, 'Cancel')
    if (await cancel.isVisible()) await cancel.click()
    else await page.keyboard.press('Escape')
    await page.locator(DIALOG).first().waitFor({ state: 'detached', timeout: CLOSE_WAIT_MS }).catch(() => {}) // the next round tries again
  }
  if (await hasDialog(p)) throw new Error('a dialog a case left open would not close')
}

// A dialog open before the case is one the cases share, and stays.
/** @param {Page | undefined} p @param {boolean} passed @param {boolean} openBefore */
export async function closeAfterCase (p, passed, openBefore) {
  if (!passed && !openBefore) await closeLeftoverDialog(p)
}

// Called in a `describe`: a dialog that a failed case opened is closed, so the next case does not wait on it.
/** @param {() => Page | undefined} page */
export function closeDialogsAFailedCaseOpens (page) {
  let openBefore = false
  beforeEach(async () => { openBefore = await hasDialog(page()) })
  afterEach((t) => closeAfterCase(page(), /** @type {{ passed: boolean }} */ (t).passed, openBefore))
}

/** @param {Page} p @param {string} editor */
export async function editFirstControl (p, editor) {
  const control = p.locator(`${editor} input:not([type=hidden]), ${editor} select`).first()
  const { tag, type } = await control.evaluate((/** @type {HTMLInputElement} */ el) => ({ tag: el.tagName, type: el.type }))
  if (tag === 'SELECT') await control.selectOption({ index: await control.evaluate((/** @type {HTMLSelectElement} */ el) => (el.selectedIndex + 1) % el.options.length) })
  else if (type === 'checkbox') await control.click()
  else if (type === 'color') await control.fill('#123456')
  else if (type === 'range') await control.evaluate((/** @type {HTMLInputElement} */ el) => { el.value = el.value === el.min ? el.max : el.min; el.dispatchEvent(new window.Event('input', { bubbles: true })) })
  else await control.fill(type === 'number' ? '500' : 'x')
}

/** @type {(p: Page, key: string) => Promise<any>} */
export const savedValue = (p, key) => p.evaluate((k) => Framework.getData(k) ?? null, key)

/** @type {(p: Page, key: string, message: string) => Promise<void>} */
export const failNextWriteOf = (p, key, message) => p.evaluate(([name, text]) => {
  const setData = Framework.setData
  let armed = true
  Framework.setData = function (written, value) {
    if (armed && written === name) {
      armed = false
      throw new Error(text)
    }
    return setData.call(this, written, value)
  }
}, [key, message])

// The state a script saved inside the `{ v, data }` envelope, or a value planted in the shape saved before the envelope.
/** @type {(saved: any) => any} */
export const savedState = (saved) => (saved !== null && Object.hasOwn(saved, 'data') ? saved.data : saved)

export const STATUS = '.dialog [data-role="settings-status"]'
// Every script's two buttons are icons, so each pair is found by its act, not its words.
/** @type {(p: Page, act: string) => Locator} */
export const actButton = (p, act) => p.locator(`.dialog button[data-act="${act}"]`)
/** @type {(p: Page, script: { owns: RegExp }) => Promise<Record<string, string>>} */
export const ownedSettings = (p, script) => p.evaluate((pattern) => Object.fromEntries(Object.keys(window.localStorage)
  .filter((k) => new RegExp(pattern).test(k.replace(/^svencodes_/, ''))).sort().map((k) => [k, window.localStorage.getItem(k)])), script.owns.source)

/** Presses Copy settings, waits for its answer, and gives the text it put on the clipboard. @param {Page} p */
export async function copy (p) {
  await actButton(p, 'copy-settings').click()
  await p.locator(STATUS).filter({ hasText: 'Settings copied.' }).waitFor()
  return p.evaluate(() => navigator.clipboard.readText())
}

/** @param {Page} p @param {string} text */
export async function paste (p, text) {
  await p.evaluate(([selector, t]) => { document.querySelector(selector).textContent = ''; return navigator.clipboard.writeText(t) }, [STATUS, text])
  await actButton(p, 'paste-settings').click()
  const status = p.locator(STATUS).filter({ hasText: /\S/ })
  await status.waitFor()
  return status.textContent()
}

// The stack frame of SudokuPad's own settings save, as Chromium or Firefox writes it: a getData stand-in lets a call from it through to the real one.
export const SAVE_SETTINGS_FRAME = /\bF\.saveSettings( \(|@)/

// An `afterStart` for `openWith` that hides `Framework[member]` from a script until a `console.warn` matching `warning` is logged
// (never, with no `warning`). SudokuPad's own `F.saveSettings` frame still gets the real one: its throttled save runs on a timer.
/** @type {(member: string, warning?: RegExp) => (p: Page) => Promise<void>} */
export const hideUntilWarn = (member, warning) => (p) => p.evaluate(({ member, source, flags, frame }) => {
  const saveFrame = new RegExp(frame)
  const original = Framework[member]
  const warn = console.warn
  Object.defineProperty(Framework, member, {
    configurable: true,
    get: () => (saveFrame.test(new Error().stack) ? original : undefined)
  })
  console.warn = function (...args) {
    warn.apply(this, args)
    if (source !== undefined && new RegExp(source, flags).test(String(args[0]))) {
      Object.defineProperty(Framework, member, { configurable: true, writable: true, value: original })
      console.warn = warn
    }
  }
}, { member, source: warning?.source, flags: warning?.flags, frame: SAVE_SETTINGS_FRAME.source })
