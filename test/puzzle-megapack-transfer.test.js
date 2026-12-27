'use strict'
// Copy and Paste of the Megapack's dialog (#2131), the switches' summaries and the "All scripts" state (#2125).
const { test } = require('node:test')
const assert = require('node:assert/strict')

const { PARTS } = require('../src/puzzle-megapack/sites.js')
const { allSwitchState, partsAfterChanges, SWITCHES_KEY } = require('../src/puzzle-megapack/switches.js')
const { SCRIPTS, SWITCHES_COPY_KEY, copiedText, copyPasteOf, megapackReaders, pasteMessage, readSwitches, scriptsIn, upgradedCopy, writeSettings } = require('../src/puzzle-megapack/transfer.js')
const { pastedSettings, wireActs } = require('../lib/settings-dialog.js')
const { EARLIER_LOOK, LOOK_KEY, readSettings, upgradeSaved } = require('../src/adjustable-grid-labels/saved.js')
const { addColorPage } = require('../src/ui-tweaks/color-pages.js')
const { CHOSEN_KEY } = require('../src/puzzle-megapack/first-run.js')

const IDS = PARTS.map(({ id }) => id)
const memoryStore = (/** @type {Record<string, unknown>} */ start = {}) => {
  const held = new Map(Object.entries(start))
  return { held, getData: (key) => (held.has(key) ? held.get(key) : null), setData: (key, value) => held.set(key, value), removeData: (key) => held.delete(key) }
}
const parsed = (text) => JSON.parse(text)
// The text a paste reads, as the dialog reads it.
const pastedFrom = (text) => pastedSettings(text, megapackReaders(IDS), upgradedCopy)

test('every part has a one-line summary beside its name', () => {
  for (const part of PARTS) {
    assert.equal(typeof part.summary, 'string', `${part.id} has no summary`)
    assert.ok(part.summary.length > 0 && part.summary.length <= 50 && !part.summary.includes('\n') && !/[.]$/.test(part.summary), `${part.id}: "${part.summary}"`)
  }
})

test('"All scripts" is on when every script is, off when none is, and mixed in between', () => {
  assert.deepEqual(allSwitchState(12, 12), { checked: true, indeterminate: false })
  assert.deepEqual(allSwitchState(0, 12), { checked: false, indeterminate: false })
  assert.deepEqual(allSwitchState(5, 12), { checked: false, indeterminate: true })
  assert.deepEqual(allSwitchState(11, 12), { checked: false, indeterminate: true })
})

test('switches that were set decide the parts they name, and a part they do not name stays as it was', () => {
  assert.deepEqual(partsAfterChanges({ a: true, b: true }, ['a', 'b', 'c'], { a: false, c: true }), ['b', 'c'])
  assert.deepEqual(partsAfterChanges(null, ['a', 'b'], { b: true }), ['b'])
})

test('no two scripts read the same key, so one text can hold them all', () => {
  const seen = new Map()
  for (const { id, readers } of SCRIPTS) {
    for (const key of Object.keys(readers)) {
      assert.equal(seen.get(key), undefined, `${key} is read by ${seen.get(key)} and ${id}`)
      seen.set(key, id)
    }
  }
  assert.ok(!seen.has(SWITCHES_COPY_KEY))
  assert.deepEqual(Object.keys(megapackReaders(IDS)).sort(), [...seen.keys(), SWITCHES_COPY_KEY].sort())
})

test('the switches in a copy are those of the known parts, each true or false', () => {
  assert.deepEqual(readSwitches({ 'dark-page': true, 'ui-tweaks': false, 'future-part': true }, IDS), { 'dark-page': true, 'ui-tweaks': false })
  for (const bad of [null, 'dark-page', ['dark-page'], {}, { 'future-part': true }, { 'dark-page': 'yes' }, { 'dark-page': true, 'ui-tweaks': 1 }]) assert.equal(readSwitches(bad, IDS), undefined, JSON.stringify(bad))
})

test('Copy puts one line with every switch, switched-off scripts included, and every script\'s own settings', () => {
  const text = copiedText(memoryStore({ DarkPage_color: '#336699', UiTweaks_digitSize: 120 }), IDS, { 'dark-page': true })
  assert.ok(!text.includes('\n'))
  const copy = parsed(text)
  assert.deepEqual(copy[SWITCHES_COPY_KEY], Object.fromEntries(IDS.map((id) => [id, id === 'dark-page'])))
  assert.equal(copy.DarkPage_color, '#336699')
  assert.equal(copy.UiTweaks_digitSize, 120, 'UI Tweaks is switched off and is copied')
  // Auto Color Cells' marks of added preloads, the pen and note colors and UI Tweaks' added color pages are copied only once saved.
  for (const { readers } of SCRIPTS) for (const key of Object.keys(readers).filter((one) => !one.startsWith('ColorByDigit_added') && !one.endsWith('_colors') && one !== 'UiTweaks_colorPages')) assert.ok(Object.hasOwn(copy, key), `${key} is not in the copy`)
})

test('what Copy writes pastes into another browser, and a second Copy there is the same text', () => {
  const desktop = memoryStore({
    DarkPage_color: '#336699',
    UiTweaks_digitSize: 120,
    UiTweaks_markHalo: 3,
    TextAnywhere_width: 9,
    LargePuzzleTools_minimapCorner: 'top-right',
    ColorByDigit_profiles: { v: 0, data: { profiles: [{ name: 'Mine', groups: [{ key: 'j', digits: ['1', '2'] }] }], active: 0 } },
    PenColor_thickness: 7
  })
  const text = copiedText(desktop, IDS, { 'dark-page': true, 'text-anywhere': true })
  const laptop = memoryStore()
  const { values, skipped } = pastedFrom(text)
  assert.equal(skipped, 0)
  writeSettings(laptop, values)
  assert.equal(laptop.getData('DarkPage_color'), '#336699')
  // A paste carries no Auto Color Cells mode, which only its button sets.
  const withoutMode = (copy) => ({ ...parsed(copy), ColorByDigit_ticks: undefined })
  assert.deepEqual(withoutMode(copiedText(laptop, IDS, { 'dark-page': true, 'text-anywhere': true })), withoutMode(text))
  assert.deepEqual(laptop.getData('ColorByDigit_ticks'), { on: false }, 'profiles pasted into an install with no saved mode do not turn Auto Color Cells on')
  assert.equal(laptop.getData('UiTweaks_markHalo'), 3)
  assert.equal(laptop.getData('PenColor_thickness'), 7)
  assert.equal(parsed(text).ColorByDigit_profiles.profiles[0].name, 'Mine')
})

test('the pen colors and the note colors, and a script that is off, travel with the rest', () => {
  const colors = { 1: '#aa0000', 2: '#00aa00', 3: '#0000aa', 4: '#aaaa00', 5: '#00aaaa', 6: '#aa00aa', 7: '#111111', 8: '#222222', 9: '#333333' }
  const desktop = memoryStore({ PenColor_colors: colors, TextAnywhere_colors: colors, TextAnywhere_width: 9 })
  const text = copiedText(desktop, IDS, null)
  const laptop = memoryStore()
  writeSettings(laptop, pastedFrom(text).values)
  assert.deepEqual(laptop.getData('PenColor_colors'), colors)
  assert.deepEqual(laptop.getData('TextAnywhere_colors'), colors)
  assert.equal(copiedText(laptop, IDS, null), text)
})

// SudokuPad's color palette with one page of its own, and what UI Tweaks' Add color page makes of it.
const STOCK_PALETTE = { colors: { 0: 'transparent', 1: 'rgb(1, 1, 1)' }, pages: [['0', '1']] }
const WITH_PAGE = addColorPage(STOCK_PALETTE)

test('UI Tweaks\' added color pages travel too (#2232): into a saved palette, into one SudokuPad has not saved yet, and never twice', (t) => {
  const pages = JSON.stringify({ UiTweaks_colorPages: parsed(copiedText(memoryStore({ ToolColor_palette: WITH_PAGE }), IDS, null)).UiTweaks_colorPages })
  const saved = memoryStore({ ToolColor_palette: STOCK_PALETTE })
  writeSettings(saved, pastedFrom(pages).values)
  assert.deepEqual(saved.getData('ToolColor_palette'), WITH_PAGE)
  writeSettings(saved, pastedFrom(pages).values)
  assert.deepEqual(saved.getData('ToolColor_palette'), WITH_PAGE)
  Object.assign(globalThis, { Framework: { app: { tools: { colour: { palette: STOCK_PALETTE } } } } })
  t.after(() => { delete (/** @type {any} */ (globalThis)).Framework })
  const fresh = memoryStore()
  writeSettings(fresh, pastedFrom(pages).values)
  assert.deepEqual(fresh.getData('ToolColor_palette'), WITH_PAGE)
  assert.equal(fresh.getData('UiTweaks_colorPages'), null, 'the pages are kept in the palette alone')
})

test('each value goes through its script\'s reader: one it refuses is skipped and counted, and the rest are saved', () => {
  const text = JSON.stringify({ [SWITCHES_COPY_KEY]: { 'dark-page': true }, DarkPage_color: 'not a color', UiTweaks_digitSize: 120, UiTweaks_markHalo: 'big' })
  const { values, skipped } = pastedFrom(text)
  assert.equal(skipped, 2)
  assert.deepEqual(Object.keys(values).sort(), [SWITCHES_COPY_KEY, 'UiTweaks_digitSize'].sort())
  const store = memoryStore()
  writeSettings(store, values)
  assert.deepEqual([...store.held.keys()].sort(), ['UiTweaks_digitSize'], 'a refused value writes nothing, and a switch is no setting of a script')
})

test('a script the text does not hold is left as it was', () => {
  const store = memoryStore({ UiTweaks_digitSize: 140, DarkPage_color: '#336699' })
  writeSettings(store, pastedFrom(JSON.stringify({ DarkPage_color: '#112233' })).values)
  assert.equal(store.getData('DarkPage_color'), '#112233')
  assert.equal(store.getData('UiTweaks_digitSize'), 140)
})

test('grid label settings pasted into a browser that never ran the labels keep their look at the next load', () => {
  const desktop = memoryStore({ [LOOK_KEY]: { v: 0, data: true }, AdjustableGridLabels_fontSize: { v: 0, data: 90 } })
  const laptop = memoryStore()
  writeSettings(laptop, pastedFrom(copiedText(desktop, IDS, null)).values)
  upgradeSaved(laptop)
  assert.deepEqual(readSettings(laptop), readSettings(desktop))
  assert.equal(readSettings(laptop).size, 90)
})

test('a paste of one label setting leaves an install from before the quiet look its earlier look', () => {
  const store = memoryStore({ AdjustableGridLabels_fontSize: { v: 0, data: 90 } })
  writeSettings(store, pastedFrom(JSON.stringify({ AdjustableGridLabels_letters: true })).values)
  upgradeSaved(store)
  const { size, letters, bold, band } = readSettings(store)
  assert.deepEqual({ size, letters, bold, band }, { size: 90, letters: true, bold: EARLIER_LOOK.bold, band: EARLIER_LOOK.band })
})

test('text that is not Megapack settings changes nothing and says so', () => {
  assert.deepEqual(pastedFrom('{"hello":1}'), { values: {}, skipped: 0 })
  assert.equal(pasteMessage({}, 0), 'Nothing to paste: the text is not Megapack settings.')
  assert.throws(() => pastedFrom('not json'), /not .*cop/i)
})

test('an older copy\'s keys are read as the script reads them in its own dialog', () => {
  const { values } = pastedFrom(JSON.stringify({ DrawTool_width: 9 }))
  assert.equal(values.TextAnywhere_width, 9)
})

test('the paste says how many scripts it set, how many values it skipped, and that a reload is needed', () => {
  const values = { [SWITCHES_COPY_KEY]: { 'dark-page': true }, DarkPage_color: '#112233', UiTweaks_digitSize: 120 }
  assert.deepEqual(scriptsIn(values).sort(), ['dark-page', 'ui-tweaks'])
  assert.equal(pasteMessage(values, 0), 'Pasted the switches and the settings of 2 scripts. Reload the page for them to take effect.')
  assert.equal(pasteMessage({ DarkPage_color: '#112233' }, 1), 'Pasted the settings of 1 script; skipped 1 value that did not check out. Reload the page for them to take effect.')
  assert.equal(pasteMessage({}, 3), 'Pasted nothing; skipped 3 values that did not check out.')
})

// The Paste button as the dialog wires it, on a page with Tampermonkey's storage in `gm` and SudokuPad's in `page`.
const pressPaste = async (text, { gm, page, shown }) => {
  Object.assign(globalThis, { GM_getValue: (key, fallback) => (gm.has(key) ? gm.get(key) : fallback), GM_setValue: (key, value) => gm.set(key, value), GM_deleteValue: (key) => gm.delete(key) })
  const status = { textContent: '', dataset: {} }
  let listener
  const root = /** @type {any} */ ({ querySelector: () => status, addEventListener: (type, fn) => { listener = fn } })
  const feature = /** @type {any} */ ({ runInDialog: (fn) => fn() })
  const acts = copyPasteOf({ ids: IDS, pageStore: page, feature }, (on) => shown.push(on))
  wireActs(root, /** @type {any} */ ({ ...acts, feature }), /** @type {any} */ ({ navigator: { clipboard: { readText: async () => text } } }))
  await listener({ target: { closest: () => ({ dataset: { act: 'paste-settings' } }) }, preventDefault () {}, stopPropagation () {} })
  return status
}

test('Paste saves the switches and the settings at once, shows the switches in the dialog, and says what it did', async () => {
  const gm = new Map([[SWITCHES_KEY, { 'ui-tweaks': true, 'dark-page': true }]])
  const page = memoryStore({ DarkPage_color: '#000001' })
  const shown = []
  const text = JSON.stringify({ [SWITCHES_COPY_KEY]: { 'dark-page': false, 'text-anywhere': true }, DarkPage_color: '#112233', UiTweaks_markHalo: 'big' })
  const status = await pressPaste(text, { gm, page, shown })
  assert.deepEqual(gm.get(SWITCHES_KEY), { 'text-anywhere': true, 'ui-tweaks': true })
  assert.equal(gm.get(CHOSEN_KEY), true)
  assert.equal(page.getData('DarkPage_color'), '#112233')
  assert.deepEqual(shown, [['text-anywhere', 'ui-tweaks']])
  assert.equal(status.textContent, 'Pasted the switches and the settings of 1 script; skipped 1 value that did not check out. Reload the page for them to take effect.')
})

test('a Paste that fails halfway puts back every setting and every switch it had changed', async () => {
  const before = { 'ui-tweaks': true }
  const gm = new Map([[SWITCHES_KEY, before]])
  const page = memoryStore({ DarkPage_color: '#000001' })
  const setData = page.setData
  page.setData = (key, value) => { if (key === 'UiTweaks_digitSize') throw new Error('the browser refused the write'); return setData(key, value) }
  const shown = []
  const text = JSON.stringify({ [SWITCHES_COPY_KEY]: { 'dark-page': true }, DarkPage_color: '#112233', UiTweaks_digitSize: 120 })
  const status = await pressPaste(text, { gm, page, shown })
  assert.deepEqual(gm.get(SWITCHES_KEY), before)
  assert.equal(gm.has(CHOSEN_KEY), false)
  assert.equal(page.getData('DarkPage_color'), '#000001')
  assert.deepEqual(shown, [], 'the dialog\'s switches are as they were')
  assert.match(status.textContent, /^Could not paste: the browser refused the write/)
})

test('a paste with no switches leaves the dialog\'s unsaved boxes as they are', async () => {
  const shown = []
  await pressPaste(JSON.stringify({ DarkPage_color: '#112233' }), { gm: new Map(), page: memoryStore(), shown })
  assert.deepEqual(shown, [])
})

test('a paste that fails after Auto Color Cells\' profiles went in puts back the mode it saved with them', async () => {
  const gm = new Map()
  const page = memoryStore()
  const setData = page.setData
  page.setData = (key, value) => { if (key === 'UiTweaks_digitSize') throw new Error('refused'); return setData(key, value) }
  const profiles = parsed(copiedText(memoryStore(), IDS, null)).ColorByDigit_profiles
  await pressPaste(JSON.stringify({ ColorByDigit_profiles: profiles, UiTweaks_digitSize: 120 }), { gm, page, shown: [] })
  assert.equal(page.getData('ColorByDigit_ticks'), null)
  assert.equal(page.getData('ColorByDigit_profiles'), null)
})

test('on a SudokuPad with no color tool and no saved palette, a Paste leaves the color pages out, says so and saves the rest', async (t) => {
  Object.assign(globalThis, { Framework: { app: { tools: {} } } })
  t.after(() => { delete (/** @type {any} */ (globalThis)).Framework })
  const pages = parsed(copiedText(memoryStore({ ToolColor_palette: WITH_PAGE }), IDS, null)).UiTweaks_colorPages
  const page = memoryStore()
  const status = await pressPaste(JSON.stringify({ UiTweaks_colorPages: pages, UiTweaks_digitSize: 120 }), { gm: new Map(), page, shown: [] })
  assert.equal(status.textContent, 'Pasted the settings of 1 script. Reload the page for them to take effect. 1 color page could not be added.')
  assert.deepEqual([...page.held], [['UiTweaks_digitSize', 120]])
})

test('a Paste says how many color pages had no room, and one that fails puts the palette back', async () => {
  const full = addColorPage(addColorPage(WITH_PAGE))
  const recolored = { ...full, colors: { ...full.colors, u1: 'rgb(1, 2, 3)' } }
  const pages = parsed(copiedText(memoryStore({ ToolColor_palette: full }), IDS, null)).UiTweaks_colorPages
  const text = JSON.stringify({ UiTweaks_colorPages: pages, UiTweaks_digitSize: 120 })
  const status = await pressPaste(text, { gm: new Map(), page: memoryStore({ ToolColor_palette: recolored }), shown: [] })
  assert.equal(status.textContent, 'Pasted the settings of 1 script. Reload the page for them to take effect. 1 color page could not be added.')
  const page = memoryStore({ ToolColor_palette: STOCK_PALETTE })
  const setData = page.setData
  const wrote = []
  page.setData = (key, value) => {
    setData(key, value)
    wrote.push(key)
    if (key === 'ToolColor_palette' && value !== STOCK_PALETTE) throw new Error('refused')
    return page.held
  }
  const failed = await pressPaste(text, { gm: new Map(), page, shown: [] })
  assert.match(failed.textContent, /^Could not paste: refused/)
  assert.deepEqual(wrote, ['UiTweaks_digitSize', 'ToolColor_palette', 'ToolColor_palette'])
  assert.deepEqual([page.getData('ToolColor_palette'), page.getData('UiTweaks_digitSize')], [STOCK_PALETTE, null])
})

test('a paste that fails after the grid labels went in leaves nothing of them, and puts back the side keys of an older install', async () => {
  const oldSide = { v: 0, data: true }
  for (const start of [{}, { AdjustableGridLabels_top: oldSide }]) {
    const page = memoryStore(start)
    const setData = page.setData
    page.setData = (key, value) => { if (key === 'UiTweaks_digitSize') throw new Error('refused'); return setData(key, value) }
    const status = await pressPaste(JSON.stringify({ AdjustableGridLabels_letters: true, UiTweaks_digitSize: 120 }), { gm: new Map(), page, shown: [] })
    assert.match(status.textContent, /refused/)
    assert.deepEqual(Object.fromEntries(page.held), start)
  }
})
