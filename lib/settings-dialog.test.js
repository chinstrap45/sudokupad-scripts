import test from 'node:test'
import assert from 'node:assert/strict'
import { scriptFiles, ownCode } from '../script-registry.js'
import { setTimeout as sleep } from 'node:timers/promises'
import { memoryStorage } from '../test/fake-page-storage.js'
import { fakeWindow } from '../test/fake-window.js'
import { contrastRatio, hexChannels } from '../test/contrast.js'
import { fakeClaimDocument, fakePress } from '../test/fake-press.js'
import { SUDOKUPAD_PURPLE, ERROR_LOG_KEY, createGuard } from './sudokupad.js'
import { SETTINGS_DIALOG_NEEDS, settingsFeature, keepOverlayPressOffGrid, closeDialogKeepingGrid, addSettingsEntry, renderDialogTitle, dialogTitleCss, showSettingsDialog, dialogShellCss, setDialogStatus, STATUS_ERROR_COLOR, errorText, snapshotStore, undoAll, setOffNote, redrawKeepingFocus, pastedSettings, pasteReport, wireActs, refusedValues, refusalSlot, clearRefusal } from './settings-dialog.js'
import * as settingsDialog from './settings-dialog.js'
import * as basics from './basics.js'

// The events that end a press, spelled out here so a change to the module's list fails a test.
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'mouseup', 'touchend']
const Framework = {}
globalThis.Framework = Framework
globalThis.document = fakeClaimDocument()

test('closing keeping the grid closes the dialog and drops every release event', () => {
  const win = fakeWindow()
  let closed = 0
  closeDialogKeepingGrid({ closeDialog: () => { closed++ } }, fakePress(), win)
  assert.equal(closed, 1)
  for (const type of RELEASE_EVENTS) assert.equal(win.fire(type).stopped, true, type)
})

test('the press is stopped before the dialog closes, since SudokuPad\'s close puts the board\'s own press listener back on the window', () => {
  const event = fakePress()
  let stoppedAtClose = null
  closeDialogKeepingGrid({ closeDialog: () => { stoppedAtClose = event.propagationStopped } }, event, fakeWindow())
  assert.equal(stoppedAtClose, true)
})

const closedByPress = (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const win = fakeWindow()
  const document = fakeClaimDocument()
  globalThis.document = document
  closeDialogKeepingGrid({ closeDialog () {} }, fakePress(), win)
  win.fire('pointerup')
  t.mock.timers.tick(0)
  assert.equal(document.attributes.size, 1, 'the next press is claimed')
  return { win, claims: document.attributes }
}

test('the second press of a double click is dropped with its release and click, and the press after it is not', (t) => {
  const { win, claims } = closedByPress(t)
  win.fire('pointermove', { clientX: 102, clientY: 101 })
  const second = win.fire('pointerdown', { clientX: 102, clientY: 101 })
  assert.deepEqual([second.stopped, second.defaultPrevented], [true, true])
  assert.equal(claims.size, 0)
  for (const type of [...RELEASE_EVENTS, 'click', 'dblclick']) assert.equal(win.fire(type).stopped, true, type)
  t.mock.timers.tick(0)
  assert.equal(win.fire('pointerdown', { clientX: 102, clientY: 101 }).stopped, false)
  assert.deepEqual(win.listeners, [])
})

const NOT_A_DOUBLE_CLICK = {
  'a press elsewhere': { press: { clientX: 106, clientY: 100 } },
  'a press once the pointer has moved away': { before: (t, win) => win.fire('pointermove', { clientX: 106, clientY: 100 }), press: { clientX: 100, clientY: 100 } },
  'a press at the same point 500 ms later': { before: (t) => t.mock.timers.tick(500), press: { clientX: 100, clientY: 100 } }
}
for (const [name, { before = () => {}, press }] of Object.entries(NOT_A_DOUBLE_CLICK)) {
  test(`${name} is the board's, and the claim is over`, (t) => {
    const { win, claims } = closedByPress(t)
    before(t, win)
    assert.equal(win.fire('pointerdown', press).stopped, false)
    assert.equal(claims.size, 0)
    assert.deepEqual(win.listeners, [])
  })
}

const dialogInOverlay = () => {
  const overlay = { listeners: [], addEventListener (type, fn) { this.listeners.push({ type, fn }) } }
  const press = (target) => overlay.listeners.filter((l) => l.type === 'pointerdown').forEach((l) => l.fn(fakePress({ target })))
  return { overlay, press, dialog: { closest: (selector) => selector === '.dialog-overlay' ? overlay : null } }
}

test('a press on the dialog\'s overlay drops the release that follows it and a double click\'s second press', () => {
  const win = fakeWindow()
  const { overlay, press, dialog } = dialogInOverlay()
  keepOverlayPressOffGrid(dialog, win)
  press(overlay)
  for (const type of RELEASE_EVENTS) assert.equal(win.fire(type).stopped, true, type)
  assert.equal(win.fire('pointerdown', { clientX: 100, clientY: 100 }).stopped, true, 'the second press of a double click')
})

test('a press inside the dialog, not on the overlay, drops nothing', () => {
  const win = fakeWindow()
  const { press, dialog } = dialogInOverlay()
  keepOverlayPressOffGrid(dialog, win)
  press({})
  assert.deepEqual(win.listeners, [])
})

test('a dialog with no overlay around it gets no listener and no error', () => {
  const win = fakeWindow()
  assert.doesNotThrow(() => keepOverlayPressOffGrid({ closest: () => null }, win))
  assert.deepEqual(win.listeners, [])
})

const recordingFeature = () => {
  const feature = { runs: 0, run: (fn) => { feature.runs++; return fn() }, runInDialog: (fn) => fn() }
  return feature
}

test('the entry is added under its feature; its click closes the settings dialog with the drop on, then opens the script\'s dialog under the feature after the close', async () => {
  const win = fakeWindow()
  const calls = []
  let setting = null
  const feature = recordingFeature()
  const framework = { closeDialog: () => calls.push('close'), addSetting: (s) => { setting = s } }
  addSettingsEntry(framework, feature, { name: 'demo', content: 'Demo', open: () => calls.push('open') })
  assert.equal(feature.runs, 1, 'the add ran under the feature')
  assert.deepEqual({ ...setting, handler: undefined }, { tag: 'button', name: 'demo', group: 'experimental', content: 'Demo', handler: undefined }, 'a SudokuPad with no groups leaves it in Experimental')
  global.window = win
  try { setting.handler(fakePress()) } finally { delete global.window }
  assert.deepEqual(calls, ['close'], 'the dialog opens only after the close has settled')
  assert.equal(win.fire('mouseup').stopped, true)
  await sleep(0)
  assert.deepEqual(calls, ['close', 'open'])
  assert.equal(feature.runs, 2, 'the open ran under the feature')
})

// SudokuPad's own list of groups and `addGroup`, as framework.js has them (0.616.0).
const groupedSudokuPad = (names) => {
  const settings = []
  const settingGroups = names.map((name) => ({ name, items: [] }))
  return { settings, settingGroups, addGroup: (group) => { settingGroups.push({ items: [], ...group }) }, addSetting: (s) => settings.push(s) }
}
const addDemo = (framework, name = 'demo') => addSettingsEntry(framework, recordingFeature(), { name, content: name, open: () => {} })
const groupNames = ({ settingGroups }) => settingGroups.map(({ name }) => name)
const OURS = 'chinstrapsscripts'

test('the first entry adds the section, open and after SudokuPad\'s groups, and a second script\'s entry joins it', () => {
  const framework = groupedSudokuPad(['tools', 'experimental'])
  addDemo(framework, 'one')
  addDemo(framework, 'two')
  assert.deepEqual(groupNames(framework), ['tools', 'experimental', OURS])
  assert.deepEqual(framework.settingGroups[2], { name: OURS, label: "ChinStrap's Script Settings", items: [] })
  assert.deepEqual(framework.settings.map(({ name, group }) => [name, group]), [['one', OURS], ['two', OURS]])
})

test('the section goes before the groups SudokuPad never draws, the `hidden` one and one with no name', () => {
  for (const undrawn of [['hidden'], [undefined, 'hidden'], ['hidden', undefined], ['hidden', 'another']]) {
    const framework = groupedSudokuPad(['tools', 'experimental', ...undrawn])
    addDemo(framework)
    assert.deepEqual(groupNames(framework), ['tools', 'experimental', OURS, ...undrawn])
  }
})

test('when the section cannot be added the entry goes in Experimental, and its feature sees no throw', () => {
  const broken = {
    'no addGroup': { addGroup: undefined },
    'an addGroup that throws': { addGroup: () => { throw new Error('changed') } },
    'an addGroup that adds nothing': { addGroup: () => {} },
    'no list of groups': { settingGroups: undefined }
  }
  for (const [name, change] of Object.entries(broken)) {
    const framework = { ...groupedSudokuPad(['tools', 'experimental', 'hidden']), ...change }
    assert.doesNotThrow(() => addDemo(framework), name)
    assert.deepEqual(framework.settings.map(({ group }) => group), ['experimental'], name)
  }
})

test('a ?opensetting= link runs the entry with no press: the dialog opens and nothing is dropped', async () => {
  const win = fakeWindow()
  const calls = []
  let setting = null
  addSettingsEntry({ closeDialog: () => calls.push('close'), addSetting: (s) => { setting = s } }, recordingFeature(), { name: 'demo', content: 'Demo', open: () => calls.push('open') })
  global.window = win
  try { setting.handler() } finally { delete global.window }
  await sleep(0)
  assert.deepEqual(calls, ['close', 'open'])
  assert.deepEqual(win.listeners, [])
})

test('a throw from open turns its feature off through the feature\'s own run, and nothing is uncaught', async () => {
  const win = fakeWindow()
  const skipped = []
  const feature = { run: (fn) => { try { return fn() } catch (error) { skipped.push(error.message) } } }
  let setting = null
  addSettingsEntry({ closeDialog: () => {}, addSetting: (s) => { setting = s } }, feature, { name: 'demo', content: 'Demo', open: () => { throw new Error('no board') } })
  global.window = win
  try { setting.handler(fakePress()) } finally { delete global.window }
  await sleep(0)
  assert.deepEqual(skipped, ['no board'])
})

test('SETTINGS_DIALOG_NEEDS names addSetting, showDialog and closeDialog, and every dialog path works with nothing else of Framework', async () => {
  assert.deepEqual(SETTINGS_DIALOG_NEEDS, { 'Framework.addSetting': 'function', 'Framework.showDialog': 'function', 'Framework.closeDialog': 'function' })
  const declared = Object.keys(SETTINGS_DIALOG_NEEDS).map((path) => path.replace('Framework.', ''))
  const shell = fakeShell()
  let entry = null
  const target = { ...shell.framework, addSetting: (setting) => { entry = setting } }
  const strict = new Proxy(target, { get: (object, key) => { if (!declared.includes(key)) throw new Error(`Framework.${String(key)} is not declared`); return object[key] } })
  const feature = recordingFeature()
  let box = null
  global.window = shell.win
  try {
    addSettingsEntry(strict, feature, { name: 'demo', content: 'Demo', open: () => { box = showSettingsDialog(strict, shellOptions({ feature }), { doc: shell.doc, win: shell.win }) } })
    entry.handler(fakePress())
    await sleep(0)
    assert.notEqual(box, null)
    // The title-row handlers catch every throw into the status line, so it is read after each press.
    for (const act of ['copy-settings', 'paste-settings', 'copy-error-log', 'clear-error-log']) {
      shell.status.textContent = ''
      await shell.press(act)
      assert.doesNotMatch(shell.status.textContent, /is not declared|Could not/, `${act} reached for an undeclared Framework member or failed`)
      assert.notEqual(shell.status.textContent, '', `${act} said nothing`)
    }
    optionsOf(shell)[0].handler(fakePress())
    optionsOf(shell)[1].handler(fakePress())
  } finally { delete global.window }
  assert.equal(shell.log.filter(([what]) => what === 'close').length, 3, 'the entry, Save and Cancel each closed a dialog')
})

test('the title row is the name alone, then the Copy and Paste buttons at the right end, after its own rules; the status line is under the row', () => {
  const html = renderDialogTitle({ prefix: 'x-', name: 'Demo', version: '1.2.3' })
  assert.equal(html.slice(0, html.indexOf('<div')), `<style>${dialogTitleCss('x-')}</style>`)
  assert.match(html.slice(html.indexOf('<div')), /^<div class="x-title-row"><span><b>Demo<\/b><\/span><span class="x-tools"><button[\s\S]*<\/button><\/span><\/div><div data-role="settings-status" role="status"><\/div>$/)
  assert.doesNotMatch(html, /v1\.2\.3|by ChinStrap/, 'the version is in the footer')
})

test('a dialog that saves no setting has the name and the status line, and no Copy or Paste', () => {
  const html = renderDialogTitle({ prefix: 'x-', name: 'Demo', copyPaste: false })
  assert.match(html.slice(html.indexOf('<div')), /^<div class="x-title-row"><span><b>Demo<\/b><\/span><\/div><div data-role="settings-status" role="status"><\/div>$/)
})

test('Copy and Paste are two buttons, each a picture and a word, with the full name as title and label', () => {
  const html = renderDialogTitle({ prefix: 'x-', name: 'Demo' })
  assert.match(html, /<span class="x-tools"><button type="button" data-act="copy-settings" title="Copy settings" aria-label="Copy settings"><svg[^>]*>[\s\S]*<\/svg>Copy<\/button><button type="button" data-act="paste-settings" title="Paste settings" aria-label="Paste settings"><svg[^>]*>[\s\S]*<\/svg>Paste<\/button><\/span>/)
})

test('the title rules lay the row out, and set the status on a left-aligned line under it that takes a margin only when it says something', () => {
  const css = dialogTitleCss('x-').replace(/\s+/g, ' ')
  assert.match(css, /\.x-title-row \{ display: flex; align-items: center;/)
  assert.match(css, /\.x-title-row \+ \[data-role="settings-status"\] \{ text-align: left;/)
  assert.match(css, /\.x-title-row \+ \[data-role="settings-status"\]:not\(:empty\) \{ margin-top: 4px; \}/)
})

const fakeButton = () => ({
  dataset: {},
  listeners: [],
  addEventListener (type, fn) { this.listeners.push({ type, fn }) },
  fire (...types) { for (const type of types) this.listeners.filter((l) => l.type === type).forEach((l) => l.fn({ type })) }
})

const fakeShell = ({ withBody = true } = {}) => {
  const log = []
  let buttons = []
  const status = { textContent: '', dataset: {} }
  const offNote = { textContent: '' }
  const errorLogRow = { listeners: [], addEventListener (type, fn) { this.listeners.push(fn) } }
  const overlay = { listeners: [], addEventListener (type, fn) { this.listeners.push({ type, fn }) } }
  const attributes = {}
  const stops = []
  const dialog = {
    clicks: [],
    isConnected: true,
    focus () { doc.activeElement = dialog },
    setAttribute (name, value) { attributes[name] = value },
    contains: (el) => el === dialog || stops.includes(el),
    querySelectorAll: () => stops,
    closest: (selector) => selector === '.dialog-overlay' ? overlay : null,
    addEventListener (type, fn) { if (type === 'click') this.clicks.push(fn) },
    querySelector: (s) => s === '.dialog-options' ? { querySelectorAll: () => buttons } : s === '[data-role="settings-status"]' ? status : s === '[data-role="off-note"]' ? offNote : s === '[data-role="error-log"]' ? errorLogRow : null
  }
  const bodyListeners = []
  const body = { isConnected: true, closest: (sel) => sel === '.dialog' ? dialog : null, addEventListener: (type, fn) => bodyListeners.push({ type, fn }) }
  const styles = []
  const doc = {
    head: { appendChild: (el) => styles.push(el) },
    body: { id: 'page-body' },
    keydowns: [],
    addEventListener (type, fn) { if (type === 'keydown') this.keydowns.push(fn) },
    removeEventListener (type, fn) { if (type === 'keydown') this.keydowns = this.keydowns.filter((other) => other !== fn) },
    createElement: () => ({}),
    getElementById: (id) => id === 'demo-body' ? (withBody ? body : null) : styles.find((el) => el.id === id) ?? null
  }
  const framework = {
    showDialog: (config) => {
      log.push(['show', config])
      const options = config.parts.find((part) => part.tag === 'options').options
      buttons = options.map(() => fakeButton())
    },
    closeDialog: () => log.push(['close'])
  }
  const win = fakeWindow()
  const observers = []
  win.MutationObserver = class { constructor (fn) { this.fn = fn; this.disconnected = false; observers.push(this) } observe (target, options) { this.target = target; this.options = options } disconnect () { this.disconnected = true } }
  const removeDialog = () => { body.isConnected = dialog.isConnected = false; observers.filter((o) => !o.disconnected).forEach((o) => o.fn([])) }
  const press = (act) => Promise.all(dialog.clicks.map((fn) => fn({ target: { closest: () => ({ dataset: { act } }) }, preventDefault () {}, stopPropagation () {} })))
  const edit = (type, { onButton = true, target = { closest: (selector) => selector === 'button' && onButton ? {} : null, hasAttribute: () => false } } = {}) => {
    bodyListeners.filter((l) => l.type === type).forEach((l) => l.fn({ type, target }))
  }
  const addStop = ({ hidden = false, ...over } = {}) => {
    const stop = { tabIndex: 0, disabled: false, getClientRects: () => hidden ? [] : [{}], focus () { doc.activeElement = stop }, closest: () => null, scrollIntoView () { log.push(['scrolled to', stops.indexOf(stop)]) }, ...over }
    stops.push(stop)
    return stop
  }
  const key = (name, over = {}) => {
    const event = { key: name, target: doc.activeElement, defaultPrevented: false, preventDefault () { this.defaultPrevented = true }, ...over }
    doc.keydowns.forEach((fn) => fn(event))
    return event
  }
  return { attributes, addStop, key, log, framework, doc, win, observers, removeDialog, styles, status, offNote, dialog, overlay, errorLogRow, buttons: () => buttons, press, edit }
}
const plainFeature = { run: (fn) => fn(), runInDialog: (fn) => fn() }
const noCopyPaste = { copied: () => '{}', readers: {}, apply: () => {} }
const shellOptions = (over = {}) => ({ prefix: 'x-', name: 'Demo', version: '1.2.3', bodyId: 'demo-body', changed: () => true, off: [], save: () => {}, snapshot: () => () => {}, feature: plainFeature, copyPaste: noCopyPaste, ...over })
const shown = (shell) => shell.log.find(([what]) => what === 'show')[1]
const optionsOf = (shell) => shown(shell).parts.find((part) => part.tag === 'options').options

test('onClosed runs once, under the feature, when the dialog leaves the page, and not while it is still there', () => {
  const shell = fakeShell()
  const ran = []
  const feature = { ...plainFeature, run: (fn) => { ran.push('under feature'); return fn() } }
  showSettingsDialog(shell.framework, shellOptions({ feature, onClosed: () => ran.push('closed') }), { doc: shell.doc, win: shell.win })
  const [observer] = shell.observers
  assert.equal(shell.observers.length, 1)
  assert.equal(observer.target, shell.doc.body)
  observer.fn([])
  assert.deepEqual(ran, [])
  shell.removeDialog()
  assert.deepEqual(ran, ['under feature', 'closed'])
  assert.equal(observer.disconnected, true)
})

test('onClosed runs with the feature off too, so a preview is undone, and its own throw then stays in the script', (t) => {
  const warned = []
  const ran = []
  t.mock.method(console, 'warn', (...args) => warned.push(args.map(String).join(' ')))
  const guard = createGuard({ script: 'demo', name: 'Demo', version: '1', features: { settings: { label: 'settings', needs: {} } } })
  const feature = guard.features.settings
  for (const [onClosed, warnings] of [[() => ran.push('undone'), 0], [() => { throw new Error('no page') }, 1]]) {
    const shell = fakeShell()
    feature.off = false
    showSettingsDialog(shell.framework, shellOptions({ feature, onClosed }), { doc: shell.doc, win: shell.win })
    feature.off = true
    shell.removeDialog()
    assert.equal(warned.length, warnings)
  }
  assert.deepEqual(ran, ['undone'])
  assert.match(warned[0], /could not undo what the settings dialog previewed: Error: no page/)
})

test('Restore defaults and an extra button run under the feature: a throw in one turns it off and leaves the button', () => {
  for (const content of ['Restore defaults', 'More']) {
    const shell = fakeShell()
    const skipped = []
    const feature = { ...plainFeature, run: (fn) => { try { return fn() } catch (error) { skipped.push(error.message) } } }
    const broken = () => { throw new Error(content) }
    showSettingsDialog(shell.framework, shellOptions({ feature, restore: broken, extraButtons: [{ content: 'More', role: 'more', handler: broken }] }), { doc: shell.doc, win: shell.win })
    optionsOf(shell).find((option) => option.content === content).handler(fakePress())
    assert.deepEqual(skipped, [content])
  }
})

test('a dialog opened with no onClosed watches nothing', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.equal(shell.observers.length, 0)
})

test('the shell catches the release of a press on its own overlay', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  shell.overlay.listeners.filter((l) => l.type === 'pointerdown').forEach((l) => l.fn(fakePress({ target: shell.overlay })))
  for (const type of RELEASE_EVENTS) assert.equal(shell.win.fire(type).stopped, true, type)
})

test('the shell shows the title, then an empty body container the script fills, then the buttons, then the bottom row, centered over the board', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  const config = shown(shell)
  assert.equal(config.centerOverBoard, true)
  assert.deepEqual(config.parts.map((part) => part.tag), ['text', 'text', 'text', 'options', 'text'])
  assert.equal(config.parts[0].innerHTML, renderDialogTitle({ prefix: 'x-', name: 'Demo', version: '1.2.3' }))
  assert.equal(config.parts[2].innerHTML, '<div id="demo-body"></div>')
})

test('a shell with copyPaste false shows no Copy or Paste', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ copyPaste: false }), { doc: shell.doc, win: shell.win })
  assert.equal(shown(shell).parts[0].innerHTML, renderDialogTitle({ prefix: 'x-', name: 'Demo', copyPaste: false }))
})

test('the shell has a line for the features that are off, between the title and the body, filled with their names and empty when none is', () => {
  const none = fakeShell()
  showSettingsDialog(none.framework, shellOptions(), { doc: none.doc, win: none.win })
  assert.deepEqual(shown(none).parts.map((part) => part.tag), ['text', 'text', 'text', 'options', 'text'])
  assert.equal(shown(none).parts[1].innerHTML, '<div class="x-off-note" data-role="off-note"></div>')
  assert.equal(none.offNote.textContent, '')
  const some = fakeShell()
  showSettingsDialog(some.framework, shellOptions({ off: ['marks', 'pen erase'] }), { doc: some.doc, win: some.win })
  assert.equal(some.offNote.textContent, 'Off because SudokuPad changed: marks, pen erase')
})

test('setOffNote rewrites the line, and empties it when nothing is off any more', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ off: ['marks'] }), { doc: shell.doc, win: shell.win })
  const dialog = shell.doc.getElementById('demo-body').closest('.dialog')
  setOffNote(dialog, ['marks', 'colors'])
  assert.equal(shell.offNote.textContent, 'Off because SudokuPad changed: marks, colors')
  setOffNote(dialog, [])
  assert.equal(shell.offNote.textContent, '')
})

test('a redraw puts the focus on the successor of the control that had it, on the dialog when there is none, and leaves a focus outside the body alone', () => {
  const doc = {}
  const control = (tagName, dataset) => ({ tagName, dataset, focus () { doc.activeElement = this } })
  const dialog = control('DIV', {})
  let controls
  const body = { contains: (el) => controls.includes(el), querySelectorAll: () => controls, closest: () => dialog }
  const fresh = () => [control('SELECT', { role: 'font' }), control('INPUT', { role: 'swatch', key: '1' }), control('INPUT', { role: 'swatch', key: '2' })]
  for (const index of [0, 1, 2]) {
    controls = fresh()
    controls[index].focus()
    redrawKeepingFocus(body, () => { controls = fresh() }, doc)
    assert.equal(doc.activeElement, controls[index])
  }
  redrawKeepingFocus(body, () => { controls = fresh().slice(0, 2) }, doc)
  assert.equal(doc.activeElement, dialog)
  const outside = control('BUTTON', { role: 'swatch', key: '1' })
  outside.focus()
  redrawKeepingFocus(body, () => { controls = fresh() }, doc)
  assert.equal(doc.activeElement, outside)
})

test('a redraw that disables the control that had the focus puts it on the dialog, not on the disabled successor', () => {
  const doc = {}
  const control = (tagName, dataset, disabled = false) => ({ tagName, dataset, disabled, focus () { if (!this.disabled) doc.activeElement = this } })
  const dialog = control('DIV', {})
  let controls = [control('BUTTON', { act: 'delete' })]
  const body = { contains: (el) => controls.includes(el), querySelectorAll: () => controls, closest: () => dialog }
  controls[0].focus()
  redrawKeepingFocus(body, () => { controls = [control('BUTTON', { act: 'delete' }, true)] }, doc)
  assert.equal(doc.activeElement, dialog)
})

test('a dialog opened with no off list throws at once, since a missing list would read as nothing off', () => {
  const shell = fakeShell()
  assert.throws(() => showSettingsDialog(shell.framework, shellOptions({ off: undefined }), { doc: shell.doc, win: shell.win }), /Demo: a settings dialog needs the guard's off list/)
  assert.deepEqual(shell.log, [])
})

test('the buttons are Save, then Cancel, then Restore defaults, then the extra buttons in the order given', () => {
  const shell = fakeShell()
  const extraButtons = [{ content: 'More', role: 'more', handler: () => {} }]
  showSettingsDialog(shell.framework, shellOptions({ restore: () => {}, extraButtons }), { doc: shell.doc, win: shell.win })
  assert.deepEqual(optionsOf(shell).map((option) => option.content), ['Save', 'Cancel', 'Restore defaults', 'More'])
  assert.deepEqual(shell.buttons().map((button) => button.dataset.role), ['save', 'cancel', 'restore', 'more'])
})

test('Save writes when something changed, then closes the dialog with the grid kept', () => {
  const shell = fakeShell()
  const saved = []
  showSettingsDialog(shell.framework, shellOptions({ changed: () => true, save: () => saved.push('save') }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(saved, ['save'])
  assert.deepEqual(shell.log.slice(1), [['close']])
  assert.equal(shell.win.fire('mouseup').stopped, true)
})

test('a Save that throws says "Not saved: <message>" in the status line and keeps the dialog open', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ save: () => { throw new Error('storage is full') } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.textContent, 'Not saved: storage is full')
  assert.deepEqual(shell.log.slice(1), [])
})

test('a Save retried after a failure saves again even when changed() now reads false, then closes', () => {
  const shell = fakeShell()
  let fail = true
  let dirty = true
  const stored = []
  const save = () => { dirty = false; if (fail) throw new Error('storage is full'); stored.push('saved') }
  showSettingsDialog(shell.framework, shellOptions({ changed: () => dirty, save }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  fail = false
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(stored, ['saved'])
  assert.deepEqual(shell.log.slice(1), [['close']])
})

test('a Save that throws something that is not an Error shows it as itself', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ save: () => { throw 'quota' } }), { doc: shell.doc, win: shell.win }) // eslint-disable-line no-throw-literal
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.textContent, 'Not saved: quota')
})

const fakeRefusable = (shell, id) => {
  const attributes = {}
  const field = {
    id,
    ownerDocument: shell.doc,
    setAttribute (name, value) { attributes[name] = value },
    removeAttribute (name) { delete attributes[name] },
    hasAttribute: (name) => name in attributes,
    closest: () => null
  }
  const slot = { id: `${id}-refusal`, textContent: '' }
  const found = shell.doc.getElementById
  shell.doc.getElementById = (wanted) => wanted === id ? field : wanted === `${id}-refusal` ? slot : found(wanted)
  return { field, slot, attributes }
}

const refusedDialog = (ids, refusals = ids.map((id) => ({ fieldId: id, message: `${id} is too small` }))) => {
  const shell = fakeShell()
  const fields = ids.map((id) => fakeRefusable(shell, id))
  showSettingsDialog(shell.framework, shellOptions({ changed: () => { throw refusedValues(refusals) } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  return { shell, fields }
}

test('a Save that refuses typed values says so under each field and marks it, not in the status line, and keeps the dialog open', () => {
  const { shell, fields } = refusedDialog(['wide', 'tall'])
  assert.deepEqual(fields.map(({ slot }) => slot.textContent), ['Not saved: wide is too small', 'Not saved: tall is too small'])
  for (const { attributes } of fields) assert.equal(attributes['aria-invalid'], 'true')
  assert.equal(fields[0].attributes['aria-describedby'], 'wide-refusal')
  assert.equal(shell.status.textContent, '')
  assert.deepEqual(shell.log.slice(1), [])
})

test('a refused field keeps its mark until it is edited itself, an edit of another field leaving it', () => {
  const { shell, fields: [wide, tall] } = refusedDialog(['wide', 'tall'])
  shell.edit('input', { target: wide.field })
  assert.deepEqual([wide.slot.textContent, wide.attributes], ['', {}])
  assert.equal(tall.slot.textContent, 'Not saved: tall is too small')
  assert.equal(tall.attributes['aria-invalid'], 'true')
})

test('clearRefusal takes the mark and message off a field a script sets itself', () => {
  const { fields: [wide] } = refusedDialog(['wide'])
  clearRefusal(wide.field)
  assert.deepEqual([wide.slot.textContent, wide.attributes], ['', {}])
})

test('a refusal takes down the error of an earlier failed Save from the status line', () => {
  const shell = fakeShell()
  fakeRefusable(shell, 'wide')
  let refuse = false
  const save = () => { throw refuse ? refusedValues([{ fieldId: 'wide', message: 'too small' }]) : new Error('quota') }
  showSettingsDialog(shell.framework, shellOptions({ save }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  refuse = true
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.textContent, '')
})

for (const [what, refusals] of [
  ['names no field', []],
  ['names a field with no slot under it', [{ fieldId: 'wide', message: 'too small' }, { fieldId: 'unplaced', message: 'too big' }]]
]) {
  test(`a refusal that ${what} is said in the status line, never nowhere`, () => {
    const { shell, fields: [wide] } = refusedDialog(['wide'], refusals)
    assert.equal(shell.status.textContent, `Not saved: ${refusals.map(({ message }) => message).join('; ')}`)
    assert.equal(shell.status.dataset.tone, 'error')
    assert.deepEqual([wide.slot.textContent, wide.attributes], ['', {}])
  })
}

test('the slot a refusal is written into is an alert named after its field, and a refused field has a red border', () => {
  assert.equal(refusalSlot('wide', 'grid-column:2/-1'), '<div id="wide-refusal" data-role="refusal" role="alert" style="grid-column:2/-1"></div>')
  const css = dialogShellCss('demo-body')
  assert.match(css, new RegExp(`#demo-body \\[aria-invalid="true"\\] \\{ border-color: ${STATUS_ERROR_COLOR}; \\}`))
  assert.match(css, new RegExp(`#demo-body \\[data-role="refusal"\\] \\{[^}]*color: ${STATUS_ERROR_COLOR};`))
  assert.match(css, /#demo-body \[data-role="refusal"\]:empty \{ display: none; \}/)
})

test('errorText gives an Error its message and anything else as text, null included', () => {
  assert.equal(errorText(new Error('boom')), 'boom')
  assert.equal(errorText('quota'), 'quota')
  assert.equal(errorText(null), 'null')
})

test('Save writes nothing when nothing changed, and still closes the dialog', () => {
  const shell = fakeShell()
  const saved = []
  showSettingsDialog(shell.framework, shellOptions({ changed: () => false, save: () => saved.push('save') }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(saved, [])
  assert.deepEqual(shell.log.slice(1), [['close']])
})

test('Cancel closes the dialog and never asks whether anything changed or saves', () => {
  const shell = fakeShell()
  const calls = []
  showSettingsDialog(shell.framework, shellOptions({ changed: () => { calls.push('changed'); return true }, save: () => calls.push('save') }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[1].handler(fakePress())
  assert.deepEqual(calls, [])
  assert.deepEqual(shell.log.slice(1), [['close']])
})

test('Restore defaults runs its own handler and leaves the dialog open', () => {
  const shell = fakeShell()
  const calls = []
  showSettingsDialog(shell.framework, shellOptions({ restore: () => calls.push('restore') }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[2].handler(fakePress())
  assert.deepEqual(calls, ['restore'])
  assert.deepEqual(shell.log.slice(1), [])
})

test('an extra button runs its own handler and leaves the dialog open', () => {
  const shell = fakeShell()
  const calls = []
  const extraButtons = [{ content: 'Reset puzzle size', role: 'reset-size', handler: () => calls.push('reset-size') }]
  showSettingsDialog(shell.framework, shellOptions({ extraButtons }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[2].handler(fakePress())
  assert.deepEqual(calls, ['reset-size'])
  assert.deepEqual(shell.log.slice(1), [])
})

test('the shell returns the body for the script to fill, and injects the script\'s dialog style once', () => {
  const shell = fakeShell()
  const options = shellOptions({ styleId: 'demo-style', css: '.x { color: red; }' })
  const first = showSettingsDialog(shell.framework, options, { doc: shell.doc, win: shell.win })
  showSettingsDialog(shell.framework, options, { doc: shell.doc, win: shell.win })
  assert.equal(first, shell.doc.getElementById('demo-body'))
  assert.deepEqual(shell.styles.map((el) => [el.id, el.textContent]).filter(([id]) => id === 'demo-style'), [['demo-style', '.x { color: red; }']])
})

test('a later open writes the script\'s dialog style again into the same element', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ styleId: 'demo-style', css: '.x { color: red; }' }), { doc: shell.doc, win: shell.win })
  showSettingsDialog(shell.framework, shellOptions({ styleId: 'demo-style', css: '.x { color: blue; }' }), { doc: shell.doc, win: shell.win })
  assert.deepEqual(shell.styles.map((el) => [el.id, el.textContent]).filter(([id]) => id === 'demo-style'), [['demo-style', '.x { color: blue; }']])
})

test('the shell injects its rules once per dialog, keyed on its body', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.deepEqual(shell.styles.map((el) => [el.id, el.textContent]), [['settings-dialog-shell-demo-body', dialogShellCss('demo-body')]])
})

test('the button row is one right-aligned row; Save is filled purple and Cancel and every extra button are plain', () => {
  const css = dialogShellCss('demo-body').replace(/\s+/g, ' ')
  const rule = (selector) => css.match(new RegExp(`${selector.replace(/[.[\]()^$*+?{}|]/g, '\\$&')} \\{([^}]*)\\}`))[1]
  const row = rule('.dialog:has(#demo-body) .dialog-options')
  assert.match(row, /display: flex !important/)
  assert.match(row, /flex-direction: row !important/)
  assert.match(row, /justify-content: flex-end/)
  // SudokuPad pads a dialog's text parts 0 16px.
  assert.match(row, /margin: 8px 16px 0;/)
  assert.match(row, /padding: 14px 0 2px;/)
  assert.doesNotMatch(row, /width: 100%/)
  const plain = rule('.dialog:has(#demo-body) .dialog-options button')
  assert.match(plain, /background: #f1eff5 !important/)
  const save = rule('.dialog:has(#demo-body) .dialog-options button[data-role="save"]')
  assert.match(save, /background: #6b3fa0 !important/)
  assert.match(save, /color: #fff !important/)
  assert.doesNotMatch(css, /data-role="(cancel|restore)"/)
})

test('when SudokuPad shows no dialog (another is open) the shell returns null', () => {
  const shell = fakeShell({ withBody: false })
  assert.equal(showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win }), null)
})

test('the dialog is a modal dialog named for its script and has the focus when it opens', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.deepEqual(shell.attributes, { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Demo' })
  assert.equal(shell.dialog.tabIndex, -1)
  assert.equal(shell.doc.activeElement, shell.dialog)
})

const openWithStops = (...stops) => {
  const shell = fakeShell()
  const added = stops.map((stop) => shell.addStop(stop))
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  const tabFrom = (el, over) => {
    shell.doc.activeElement = el
    const { defaultPrevented } = shell.key('Tab', over)
    return { to: added.indexOf(shell.doc.activeElement), defaultPrevented }
  }
  return { shell, added, tabFrom }
}

test('Tab goes round inside the dialog: from the last control to the first, and Shift+Tab from the first to the last', () => {
  const { shell, added: [first, middle, last], tabFrom } = openWithStops({}, {}, {})
  const back = { shiftKey: true }
  assert.deepEqual(tabFrom(last), { to: 0, defaultPrevented: true })
  assert.deepEqual(tabFrom(first, back), { to: 2, defaultPrevented: true })
  for (const outside of [shell.dialog, shell.doc.body]) {
    assert.deepEqual(tabFrom(outside), { to: 0, defaultPrevented: true })
    assert.deepEqual(tabFrom(outside, back), { to: 2, defaultPrevented: true })
  }
  // Between the ends too, so the browser never scrolls to the focus.
  assert.deepEqual(tabFrom(first), { to: 1, defaultPrevented: true })
  assert.deepEqual(tabFrom(middle), { to: 2, defaultPrevented: true })
  assert.deepEqual(tabFrom(middle, back), { to: 0, defaultPrevented: true })
})

test('a control Tab lands on is scrolled into view, except a button of the row, and a field has its content selected', () => {
  const selected = []
  const { shell, added: [first, second, third], tabFrom } = openWithStops({}, { tagName: 'INPUT', select () { selected.push(1) } }, { closest: (selector) => selector === '.dialog-options' ? {} : null })
  const scrolled = () => shell.log.filter(([what]) => what === 'scrolled to').map(([, at]) => at)
  tabFrom(first)
  assert.deepEqual([scrolled(), selected], [[1], [1]])
  tabFrom(second)
  assert.equal(shell.doc.activeElement, third)
  assert.deepEqual(scrolled(), [1])
})

test('a control that takes no focus is passed over, both ways', () => {
  const { added: [first, , last], tabFrom } = openWithStops({}, { focus () {} }, {})
  assert.deepEqual(tabFrom(first), { to: 2, defaultPrevented: true })
  assert.deepEqual(tabFrom(last, { shiftKey: true }), { to: 0, defaultPrevented: true })
})

test('a Tab from a control in the dialog that is no stop is left to the browser', () => {
  const { shell, added: [only], tabFrom } = openWithStops({})
  const inside = {}
  shell.dialog.contains = (el) => el === inside || el === only
  assert.deepEqual(tabFrom(inside), { to: -1, defaultPrevented: false })
})

test('the ends of the Tab order skip a control that is disabled, not drawn or off the order', () => {
  const { added: [, , , first, last], tabFrom } = openWithStops({ disabled: true }, { hidden: true }, { tabIndex: -1 }, {}, {}, { hidden: true }, { disabled: true })
  assert.deepEqual(tabFrom(last), { to: 3, defaultPrevented: true })
  assert.deepEqual(tabFrom(first, { shiftKey: true }), { to: 4, defaultPrevented: true })
})

test('a Tab a control has used, a Tab with Ctrl, Alt or Meta, and any other key are left alone', () => {
  const { shell, added: [only], tabFrom } = openWithStops({})
  const used = { defaultPrevented: true }
  assert.equal(tabFrom(shell.dialog, used).to, -1)
  for (const chord of ['ctrlKey', 'altKey', 'metaKey']) assert.deepEqual(tabFrom(shell.dialog, { [chord]: true }), { to: -1, defaultPrevented: false }, chord)
  shell.doc.activeElement = only
  for (const name of ['Escape', 'Enter', ' ', 'ArrowDown', 'a']) assert.equal(shell.key(name).defaultPrevented, false, name)
})

test('a held Enter clicks no button again, and is left alone in a field', () => {
  const { shell, added: [button, field] } = openWithStops({ closest: (selector) => selector === 'button' ? {} : null }, {})
  assert.equal(shell.key('Enter', { target: button, repeat: true }).defaultPrevented, true)
  assert.equal(shell.key('Enter', { target: button, repeat: false }).defaultPrevented, false)
  assert.equal(shell.key('Enter', { target: field, repeat: true }).defaultPrevented, false)
})

test('once the dialog is gone, however it closed, the first key is left to the page and nothing listens after it', () => {
  const { shell } = openWithStops({})
  shell.removeDialog()
  shell.doc.activeElement = shell.doc.body
  assert.equal(shell.key('Tab').defaultPrevented, false)
  assert.equal(shell.doc.activeElement, shell.doc.body)
  assert.deepEqual(shell.doc.keydowns, [])
})

test('a click with no press before it, as Enter, Space and a screen reader make, acts once on each button of the row', () => {
  const ran = []
  const shell = fakeShell()
  const extraButtons = [{ content: 'More', role: 'more', handler: () => ran.push('more') }]
  showSettingsDialog(shell.framework, shellOptions({ save: () => ran.push('save'), restore: () => ran.push('restore'), extraButtons }), { doc: shell.doc, win: shell.win })
  const [save, cancel, restore, more] = shell.buttons()
  restore.fire('keydown', 'click')
  more.fire('keydown', 'click')
  assert.deepEqual(ran, ['restore', 'more'])
  save.fire('click')
  assert.deepEqual(ran, ['restore', 'more', 'save'])
  assert.deepEqual(shell.log.slice(1), [['close']])
  cancel.fire('click')
  assert.deepEqual(shell.log.slice(1), [['close'], ['close']])
})

test('the click that ends a press SudokuPad has acted on does nothing, and a key after a press let go elsewhere still acts', () => {
  const ran = []
  for (const press of ['mousedown', 'touchstart']) {
    const shell = fakeShell()
    showSettingsDialog(shell.framework, shellOptions({ restore: () => ran.push(press) }), { doc: shell.doc, win: shell.win })
    const restore = shell.buttons()[2]
    restore.fire(press, 'click')
    assert.deepEqual(ran, [], press)
    restore.fire(press, 'keydown', 'click')
    assert.deepEqual(ran.splice(0), [press])
  }
})

test('Save darkens on hover and keeps white text at 4.5:1 or more', () => {
  const css = dialogShellCss('demo-body').replace(/\s+/g, ' ')
  const fill = (state) => css.match(new RegExp(`button\\[data-role="save"\\]${state} \\{ background: (#[0-9a-f]{6}) !important; color: #fff !important`))[1]
  const white = [255, 255, 255]
  const [rest, hover] = ['', ':hover'].map((state) => contrastRatio(hexChannels(fill(state)), white))
  assert.ok(hover > rest, `${hover} on hover, ${rest} at rest`)
  assert.ok(hover >= 4.5)
})

test('the button row lightens Cancel and the plain buttons to #f3e5f5 on hover, darkens a press 10% and rings keyboard focus', () => {
  const css = dialogShellCss('demo-body').replace(/\s+/g, ' ')
  const rule = (selector) => css.match(new RegExp(`${selector.replace(/[.[\]()^$*+?{}|]/g, '\\$&')} \\{([^}]*)\\}`))[1]
  const row = '.dialog:has(#demo-body) .dialog-options'
  assert.match(rule(`${row} button:hover`), /background: #f3e5f5 !important/)
  assert.match(rule(`${row} button:active`), /box-shadow: inset 0 0 0 100vmax rgb\(0 0 0 \/ \.1\) !important/)
  assert.match(rule(`${row} button:focus-visible`), new RegExp(`outline: 2px solid ${SUDOKUPAD_PURPLE}`))
})

test('the title\'s Copy and Paste buttons ring keyboard focus', () => {
  assert.match(dialogTitleCss('demo-').replace(/\s+/g, ' '), new RegExp(`\\.demo-tools button:focus-visible \\{ outline: 2px solid ${SUDOKUPAD_PURPLE} !important;`))
})

test('a dialog opened with no snapshot throws at once, before SudokuPad shows anything', () => {
  const shell = fakeShell()
  assert.throws(() => showSettingsDialog(shell.framework, shellOptions({ snapshot: undefined }), { doc: shell.doc, win: shell.win }), /Demo: a settings dialog needs a snapshot/)
  assert.deepEqual(shell.log, [])
})

test('a Save that throws puts back what its snapshot took, before the status line says Not saved', () => {
  const shell = fakeShell()
  const seen = []
  const stored = { a: 1 }
  const snapshot = () => { const copy = { ...stored }; return () => { Object.assign(stored, copy); seen.push('restored') } }
  const save = () => { stored.a = 2; throw new Error('second step failed') }
  showSettingsDialog(shell.framework, shellOptions({ snapshot, save }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(stored, { a: 1 })
  assert.deepEqual(seen, ['restored'])
  assert.equal(shell.status.textContent, 'Not saved: second step failed')
})

test('a Save that succeeds never restores, and a Save with nothing changed takes no snapshot', () => {
  const shell = fakeShell()
  let snapshots = 0
  let restores = 0
  const snapshot = () => { snapshots++; return () => { restores++ } }
  showSettingsDialog(shell.framework, shellOptions({ changed: () => true, snapshot, save: () => {} }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual([snapshots, restores], [1, 0])
  const idle = fakeShell()
  showSettingsDialog(idle.framework, shellOptions({ changed: () => false, snapshot, save: () => {} }), { doc: idle.doc, win: idle.win })
  optionsOf(idle)[0].handler(fakePress())
  assert.equal(snapshots, 1)
})

test('a restore that throws is named in the status line beside the save failure', () => {
  const shell = fakeShell()
  const snapshot = () => () => { throw new Error('disk gone') }
  showSettingsDialog(shell.framework, shellOptions({ snapshot, save: () => { throw new Error('quota') } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.textContent, 'Not saved: quota; the earlier values could not be put back: disk gone')
})

test('Save runs its write and any restore inside one dialog action of the dialog\'s feature', () => {
  const shell = fakeShell()
  const seen = []
  const feature = { runInDialog: (fn) => { seen.push('in'); try { return fn() } finally { seen.push('out') } } }
  const snapshot = () => () => seen.push('restored')
  showSettingsDialog(shell.framework, shellOptions({ feature, snapshot, save: () => { seen.push('save'); throw new Error('quota') } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(seen, ['in', 'save', 'restored', 'out'])
})

test('the dialog wires Copy settings and Paste settings, and a paste writes under the dialog\'s own snapshot and feature', async () => {
  const shell = fakeShell()
  const seen = []
  const feature = { runInDialog: (fn) => { seen.push('in'); try { return fn() } finally { seen.push('out') } } }
  const snapshot = () => { seen.push('snapshot'); return () => seen.push('restored') }
  const apply = (values) => { seen.push(['apply', values]); throw new Error('quota') }
  shell.win.clipboard.text = '{"A_n":4}'
  showSettingsDialog(shell.framework, shellOptions({ feature, snapshot, copyPaste: { copied: () => '{"A_n":7}', readers: { A_n: (n) => n }, apply } }), { doc: shell.doc, win: shell.win })
  await shell.press('copy-settings')
  assert.equal(shell.win.clipboard.text, '{"A_n":7}')
  assert.equal(shell.status.textContent, 'Settings copied.')
  assert.deepEqual(seen, [], 'a copy writes nothing')
  shell.win.clipboard.text = '{"A_n":4}'
  await shell.press('paste-settings')
  assert.deepEqual(seen, ['in', 'snapshot', ['apply', { A_n: 4 }], 'restored', 'out'])
  assert.equal(shell.status.textContent, 'Could not paste: quota')
})

test('a dialog\'s own Copy message, paste report and paste snapshot replace the defaults, and its Save keeps the dialog\'s snapshot', async () => {
  const shell = fakeShell()
  const seen = []
  const snapshot = () => { seen.push('dialog snapshot'); return () => seen.push('dialog restored') }
  const own = { copied: () => '{"A_n":7}', copiedMessage: 'Copied, but not all.', readers: { A_n: (n) => n }, report: (values, skipped, from) => `${Object.keys(values)}|${skipped}|${from}`, snapshot: () => { seen.push('paste snapshot'); return () => seen.push('paste restored') }, apply: () => { throw new Error('quota') } }
  showSettingsDialog(shell.framework, shellOptions({ snapshot, save: () => { throw new Error('full') }, copyPaste: own }), { doc: shell.doc, win: shell.win })
  await shell.press('copy-settings')
  assert.equal(shell.status.textContent, 'Copied, but not all.')
  shell.win.clipboard.text = '{"A_n":4}'
  await shell.press('paste-settings')
  assert.deepEqual(seen, ['paste snapshot', 'paste restored'])
  seen.length = 0
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(seen, ['dialog snapshot', 'dialog restored'])
  const reported = fakeShell()
  showSettingsDialog(reported.framework, shellOptions({ copyPaste: { ...own, apply () {} } }), { doc: reported.doc, win: reported.win })
  reported.win.clipboard.text = '{"A_n":4}'
  await reported.press('paste-settings')
  assert.equal(reported.status.textContent, 'A_n|0|undefined')
})

test('a Save through a guard store whose restore also fails puts back every other key, names both failures and leaves every feature on', (t) => {
  const data = { a: 1, b: 1, c: 1 }
  const failing = new Set(['b'])
  for (const key of Object.keys(Framework)) delete Framework[key]
  Object.assign(Framework, {
    getData: (key) => (key in data ? data[key] : null),
    setData (key, value) { if (failing.has(key)) throw new Error(`${key} write failed`); data[key] = value },
    removeData (key) { delete data[key] }
  })
  const warn = console.warn
  console.warn = () => {}
  t.after(() => { console.warn = warn })
  const guard = createGuard({ script: 'demo', name: 'Demo', version: '1.0.0', features: { saved: { label: 'saved settings', needs: {} }, settings: { label: 'settings', needs: {} } } })
  const store = guard.storeFor(guard.features.saved)
  const shell = fakeShell()
  const save = () => ['a', 'c', 'b'].forEach((key) => store.setData(key, 2))
  showSettingsDialog(shell.framework, shellOptions({ feature: guard.features.settings, snapshot: () => snapshotStore(store, ['a', 'b', 'c']), save }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.deepEqual(data, { a: 1, b: 1, c: 1 })
  assert.equal(shell.status.textContent, 'Not saved: b write failed; the earlier values could not be put back: b write failed')
  assert.deepEqual(guard.off, [])
})

test('snapshotStore puts each key back to its value, and a key that was absent back to absent', () => {
  const data = { kept: { n: 1 }, changed: 'old' }
  const store = {
    getData: (key) => (key in data ? data[key] : null),
    setData: (key, value) => { data[key] = value },
    removeData: (key) => { delete data[key] }
  }
  const restore = snapshotStore(store, ['kept', 'changed', 'fresh'])
  data.changed = 'new'
  data.fresh = 'written'
  data.kept = { n: 2 }
  restore()
  assert.deepEqual(data, { kept: { n: 1 }, changed: 'old' })
})

test('snapshotStore puts back every key and then the mirror even when a key\'s write throws, and the first throw goes on', () => {
  const data = { a: 1, b: 1, c: 1 }
  const seen = []
  const store = {
    getData: (key) => data[key],
    setData: (key, value) => { if (key === 'b') throw new Error('b failed'); data[key] = value },
    removeData: (key) => { delete data[key] }
  }
  let mirror = 'before'
  const restore = snapshotStore(store, ['a', 'b', 'c'], () => {
    const was = mirror
    return () => { mirror = was; seen.push(JSON.stringify(data)) }
  })
  Object.assign(data, { a: 2, c: 2 })
  mirror = 'after'
  assert.throws(restore, { message: 'b failed' })
  assert.deepEqual(data, { a: 1, b: 1, c: 1 })
  assert.equal(mirror, 'before')
  assert.deepEqual(seen, ['{"a":1,"b":1,"c":1}'], 'the mirror goes back after every key')
})

const errorLogShell = ({ stored = null, copyFails = false } = {}) => {
  const shell = fakeShell()
  const storage = memoryStorage()
  if (stored !== null) storage.setItem(ERROR_LOG_KEY, stored)
  const copied = []
  shell.win.localStorage = storage
  shell.win.navigator = { clipboard: { writeText: async (text) => { if (copyFails) throw new Error('denied'); copied.push(text) } } }
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  const press = async (act) => {
    const event = { prevented: false, target: { closest: () => ({ dataset: { act } }) }, preventDefault () { this.prevented = true }, stopPropagation () {} }
    await Promise.all(shell.dialog.clicks.map((fn) => fn(event)))
  }
  return { shell, storage, copied, press }
}
const RECORD = { time: '2026-11-08T11:00:00.000Z', script: 'text-anywhere', version: '1.0.0', sudokupad: '0.37.2', feature: 'text', url: 'https://u/1', message: 'boom', stack: 'Error: boom\n    at f (x.js:1:1)' }

test('the dialog\'s footer is a link to the homepage in a new tab, then Copy error log and Clear error log, then the version and the author, and no help button', () => {
  const { shell } = errorLogShell()
  const html = shown(shell).parts.at(-1).innerHTML
  assert.match(html, /<a href="https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/" target="_blank" rel="noopener">Help<\/a><span data-role="error-log" hidden><button type="button" data-act="copy-error-log">Copy error log<\/button><button type="button" data-act="clear-error-log">Clear error log<\/button><\/span><small class="x-version">v1\.2\.3 by ChinStrap<\/small><\/div>$/)
  assert.equal(html.match(/<a /g).length, 1)
  assert.doesNotMatch(html, />\?</)
})

test('a script with a details page links to it by name in the footer, and the version stays at the right end', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ detailsPage: 'demo.html' }), { doc: shell.doc, win: shell.win })
  const html = shown(shell).parts.at(-1).innerHTML
  assert.match(html, /<a href="https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/demo\.html" target="_blank" rel="noopener">Help: the Demo page<\/a>/)
  assert.doesNotMatch(html, />Help<\/a>/)
  assert.match(html, /\.x-version \{ margin-left: auto;/, 'the version is pushed to the right end')
  assert.ok(html.indexOf('Help: the Demo page') < html.indexOf('<small class="x-version">'), 'after the help link')
})

test('a helpLabel renames the Help link and leaves its address', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ helpLabel: 'Homepage' }), { doc: shell.doc, win: shell.win })
  const html = shown(shell).parts.at(-1).innerHTML
  assert.match(html, /<a href="https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/" target="_blank" rel="noopener">Homepage<\/a>/)
  assert.doesNotMatch(html, />Help/)
})

test('with an empty log neither error log link shows, and with an entry both do', () => {
  assert.equal(errorLogShell().shell.errorLogRow.hidden, true)
  assert.equal(errorLogShell({ stored: '[]' }).shell.errorLogRow.hidden, true)
  assert.equal(errorLogShell({ stored: JSON.stringify([RECORD]) }).shell.errorLogRow.hidden, false)
})

test('a log that cannot be read counts as having entries, so it can be cleared', () => {
  assert.equal(errorLogShell({ stored: '{not json' }).shell.errorLogRow.hidden, false)
  const shell = fakeShell()
  Object.defineProperty(shell.win, 'localStorage', { get () { throw new Error('denied') } })
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.equal(shell.errorLogRow.hidden, false)
})

test('after Clear error log the links go, the status line says so, and the focus is on the dialog rather than the page', async () => {
  const { shell, press } = errorLogShell({ stored: JSON.stringify([RECORD]) })
  shell.doc.activeElement = null
  await press('clear-error-log')
  assert.equal(shell.errorLogRow.hidden, true)
  assert.equal(shell.status.textContent, 'Error log cleared.')
  assert.equal(shell.doc.activeElement, shell.dialog)
})

test('a refused Clear error log leaves the links to press again', async () => {
  const { shell, storage, press } = errorLogShell({ stored: JSON.stringify([RECORD]) })
  storage.removeItem = () => { throw new Error('the browser refused') }
  await press('clear-error-log')
  assert.equal(shell.errorLogRow.hidden, false)
})

test('Copy error log on a log emptied since the dialog opened takes the links away', async () => {
  const { shell, storage, press } = errorLogShell({ stored: JSON.stringify([RECORD]) })
  storage.removeItem(ERROR_LOG_KEY)
  await press('copy-error-log')
  assert.equal(shell.errorLogRow.hidden, true)
})

test('an entry logged while the dialog is open brings the error log links at the next click', async () => {
  const { shell, storage, press } = errorLogShell()
  assert.equal(shell.errorLogRow.hidden, true)
  storage.setItem(ERROR_LOG_KEY, JSON.stringify([RECORD]))
  await press('a control of the script')
  assert.equal(shell.errorLogRow.hidden, false)
})

test('Copy error log puts the whole log, newest first, on the clipboard and says so', async () => {
  const older = { ...RECORD, feature: 'older' }
  const { shell, copied, press } = errorLogShell({ stored: JSON.stringify([older, RECORD]) })
  await press('copy-error-log')
  assert.equal(copied.length, 1)
  assert.match(copied[0], /text-anywhere@1\.0\.0 on SudokuPad 0\.37\.2: text[\s\S]*text-anywhere@1\.0\.0 on SudokuPad 0\.37\.2: older/)
  assert.equal(shell.status.textContent, 'Error log copied.')
})

test('with an empty log Copy error log copies nothing and says the log is empty', async () => {
  const { shell, copied, press } = errorLogShell()
  await press('copy-error-log')
  assert.deepEqual(copied, [])
  assert.equal(shell.status.textContent, 'The error log is empty.')
})

test('Clear removes the log and says so', async () => {
  const { shell, storage, press } = errorLogShell({ stored: JSON.stringify([RECORD]) })
  await press('clear-error-log')
  assert.equal(storage.getItem(ERROR_LOG_KEY), null)
  assert.equal(shell.status.textContent, 'Error log cleared.')
})

test('Clear removes a log that cannot be read, the one it is there for, and says it was cleared', async () => {
  const { shell, storage, press } = errorLogShell({ stored: '{not json' })
  await press('clear-error-log')
  assert.equal(storage.getItem(ERROR_LOG_KEY), null)
  assert.deepEqual([shell.status.textContent, shell.status.dataset.tone], ['Error log cleared.', undefined])
})

test('a Clear the storage refuses says so as an error, and never says the log was cleared', async () => {
  const { shell, storage, press } = errorLogShell({ stored: JSON.stringify([RECORD]) })
  storage.removeItem = () => { throw new Error('the browser refused') }
  await press('clear-error-log')
  assert.deepEqual([shell.status.textContent, shell.status.dataset.tone], ['Could not clear the error log: the browser refused', 'error'])
})

test('a copy that fails, or a log that cannot be read, is said in the status line, not swallowed', async () => {
  const denied = errorLogShell({ stored: JSON.stringify([RECORD]), copyFails: true })
  await denied.press('copy-error-log')
  assert.equal(denied.shell.status.textContent, 'Could not copy the error log: denied')
  const unreadable = errorLogShell({ stored: '{not json' })
  await unreadable.press('copy-error-log')
  assert.match(unreadable.shell.status.textContent, /^Could not copy the error log: /)
})

test('the dialog\'s checkboxes, sliders and other form controls take SudokuPad purple as their accent color', () => {
  const css = dialogShellCss('demo-body').replace(/\s+/g, ' ')
  assert.match(css, new RegExp(`\\.dialog:has\\(#demo-body\\) \\{ accent-color: ${SUDOKUPAD_PURPLE}; \\}`))
})

test('a dialog\'s fields have one look, under the body\'s id and at a lower weight than a script\'s own class rule', () => {
  const css = dialogShellCss('demo-body')
  const rule = (selector) => css.split('\n').find((line) => line.startsWith(`#demo-body ${selector} {`))
  assert.match(rule('input:where([type=checkbox])'), /width: 18px; height: 18px;/)
  assert.match(rule('label:where(:has(> input:first-child))'), /gap: 8px; min-height: 24px;/)
  assert.match(rule('input:where([type=range])'), /height: 24px;/)
  // SudokuPad gives a dialog's labels a margin of .7rem 1rem, which put some scripts' fields 16 px in.
  assert.match(rule('label'), /margin: 0;/)
  // The dialog's purple, its `#` escaped for the data URL.
  assert.match(rule('select'), /font-size: 1rem;.* appearance: none; background: #fff url\("data:image\/svg\+xml,[^"]*fill='%236b3fa0'/)
})

test('the status line shows an error in its own color and weight, and a plain message in the muted gray', () => {
  const css = dialogTitleCss('x-').replace(/\s+/g, ' ')
  assert.match(css, /\.x-title-row \+ \[data-role="settings-status"\] \{[^}]*color: #777;/)
  assert.match(css, new RegExp(`\\.x-title-row \\+ \\[data-role="settings-status"\\]\\[data-tone="error"\\] \\{ color: ${STATUS_ERROR_COLOR}; font-weight: 600; \\}`))
  assert.notEqual(STATUS_ERROR_COLOR, '#777')
})

test('setDialogStatus marks an error as one, and a later plain message takes the mark off', () => {
  const status = { textContent: '', dataset: {} }
  const dialog = { querySelector: (selector) => selector === '[data-role="settings-status"]' ? status : null }
  setDialogStatus(dialog, 'Not saved: quota', { error: true })
  assert.deepEqual([status.textContent, status.dataset.tone], ['Not saved: quota', 'error'])
  setDialogStatus(dialog, 'Settings copied.')
  assert.deepEqual([status.textContent, status.dataset.tone], ['Settings copied.', undefined])
})

test('a failed Save, and a failed copy of the error log, are errors; a copied log is not', async () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions({ save: () => { throw new Error('quota') } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.dataset.tone, 'error')
  const denied = errorLogShell({ stored: JSON.stringify([RECORD]), copyFails: true })
  await denied.press('copy-error-log')
  assert.equal(denied.shell.status.dataset.tone, 'error')
  const copied = errorLogShell({ stored: JSON.stringify([RECORD]) })
  await copied.press('copy-error-log')
  assert.equal(copied.shell.status.dataset.tone, undefined)
})

const shellWithError = () => {
  const shell = fakeShell()
  const extraButtons = [{ content: 'Reset puzzle size', role: 'reset-size', handler: () => {} }]
  showSettingsDialog(shell.framework, shellOptions({ restore: () => {}, extraButtons, save: () => { throw new Error('quota') } }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[0].handler(fakePress())
  assert.equal(shell.status.textContent, 'Not saved: quota')
  return shell
}

for (const [what, act] of [
  ['an input in the body', (shell) => shell.edit('input')],
  ['a press on one of the body\'s buttons, such as a swatch', (shell) => shell.edit('click')],
  ['Restore defaults', (shell) => optionsOf(shell)[2].handler(fakePress())]
]) {
  test(`${what} is an edit, so it clears an error from the status line`, () => {
    const shell = shellWithError()
    act(shell)
    assert.deepEqual([shell.status.textContent, shell.status.dataset.tone], ['', undefined])
  })
}

for (const [what, act] of [
  ['a click in the body off any button', (shell) => shell.edit('click', { onButton: false })],
  // A field fires `change` as it loses focus to Save, after the edit its `input` already counted: as an edit it would take down the error Save just raised.
  ['a change in the body, such as the blur a press on Save brings', (shell) => shell.edit('change')],
  ['an extra button that edits no field, such as Reset puzzle size', (shell) => optionsOf(shell)[3].handler(fakePress())]
]) {
  test(`${what} is no edit, so the error stays up`, () => {
    const shell = shellWithError()
    act(shell)
    assert.deepEqual([shell.status.textContent, shell.status.dataset.tone], ['Not saved: quota', 'error'])
  })
}

test('an edit leaves a message that is not an error in place', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  setDialogStatus(shell.doc.getElementById('demo-body').closest('.dialog'), 'Settings copied.')
  shell.edit('input')
  shell.edit('click')
  assert.equal(shell.status.textContent, 'Settings copied.')
})

test('an error raised by Restore defaults\' own handler stays up', () => {
  const shell = fakeShell()
  const dialog = () => shell.doc.getElementById('demo-body').closest('.dialog')
  showSettingsDialog(shell.framework, shellOptions({ restore: () => setDialogStatus(dialog(), 'Could not restore', { error: true }) }), { doc: shell.doc, win: shell.win })
  optionsOf(shell)[2].handler(fakePress())
  assert.deepEqual([shell.status.textContent, shell.status.dataset.tone], ['Could not restore', 'error'])
})

const COPY_PASTE_READERS = { A_n: (data) => (Number.isInteger(data) ? data : undefined), A_s: (data) => (typeof data === 'string' ? data : undefined) }

test('pastedSettings: a value its reader keeps is returned, one it refuses is skipped and counted, other keys are ignored', () => {
  assert.deepEqual(pastedSettings(JSON.stringify({ A_n: 3, A_s: 'x', Other_key: 1 }), COPY_PASTE_READERS), { values: { A_n: 3, A_s: 'x' }, skipped: 0 })
  assert.deepEqual(pastedSettings(JSON.stringify({ A_n: 'three', A_s: 'x' }), COPY_PASTE_READERS), { values: { A_s: 'x' }, skipped: 1 })
  assert.deepEqual(pastedSettings('{}', COPY_PASTE_READERS), { values: {}, skipped: 0 })
})

test('pastedSettings: text that is not a JSON object, a copy cut off part way included, is refused as not a copy of these settings', () => {
  for (const text of ['hello', '', '{"A_n":3,"A_', '[1]', 'null']) {
    assert.throws(() => pastedSettings(text, COPY_PASTE_READERS), { message: 'that is not a copy of these settings. Copy them again in the other browser.' }, text)
  }
})

test('pastedSettings: a copy holding another script\'s keys and none of these names that script', () => {
  assert.deepEqual(pastedSettings('{"DarkPage_color":"#000000"}', COPY_PASTE_READERS), { values: {}, skipped: 0, from: 'Dark Page' })
  assert.deepEqual(pastedSettings('{"EdgeMarks_marks":true}', COPY_PASTE_READERS), { values: {}, skipped: 0, from: 'Pen Tool Extras' })
  // Text Anywhere's keys before 0.45.0.
  assert.deepEqual(pastedSettings('{"DrawTool_width":3}', COPY_PASTE_READERS), { values: {}, skipped: 0, from: 'Text Anywhere' })
})

test('pastedSettings: a copy of this script\'s settings names no script, even when it holds none of the keys read or another script\'s beside them', () => {
  const readers = { DarkPage_color: (data) => data }
  assert.deepEqual(pastedSettings('{"DarkPage_old":1}', readers), { values: {}, skipped: 0 })
  assert.deepEqual(pastedSettings('{"DarkPage_color":"x","UiTweaks_tab":true}', readers), { values: { DarkPage_color: 'x' }, skipped: 0 })
})

test('pastedSettings: the upgrade step rewrites the parsed object before the readers see it', () => {
  const upgrade = (data) => (Object.hasOwn(data, 'old') ? { A_n: data.old } : data)
  assert.deepEqual(pastedSettings('{"old":7}', COPY_PASTE_READERS, upgrade), { values: { A_n: 7 }, skipped: 0 })
})

test('pasteReport: says how many were pasted and how many skipped, and when the text held nothing', () => {
  assert.equal(pasteReport(2, 0), 'Pasted 2 settings.')
  assert.equal(pasteReport(1, 3), 'Pasted 1 setting; skipped 3 that did not check out.')
  assert.equal(pasteReport(0, 1), 'Pasted 0 settings; skipped 1 that did not check out.')
  assert.equal(pasteReport(0, 0), 'Nothing to paste: the text holds none of this script\'s settings.')
  assert.equal(pasteReport(0, 0, 'Dark Page'), 'Nothing to paste: that copy is from Dark Page. Paste it there.')
})

const fakeCopyPasteRoot = () => {
  const status = { textContent: '', dataset: {} }
  let listener
  return {
    status,
    querySelector: (selector) => (selector === '[data-role="settings-status"]' ? status : null),
    addEventListener: (type, fn) => { if (type === 'click') listener = fn },
    click: async (act) => {
      const event = { target: { closest: () => ({ dataset: { act } }) }, preventDefault () {}, stopPropagation () {} }
      await listener(event)
    }
  }
}

const noSnapshot = () => () => {}
const copyPasteFeature = { runInDialog: (fn) => fn() }

test('wireActs: Copy writes the copied text to the clipboard and says so', async () => {
  let written
  const clipboard = { writeText: async (text) => { written = text } }
  const root = fakeCopyPasteRoot()
  wireActs(root, { copied: () => '{"A_n":1}', readers: COPY_PASTE_READERS, apply: () => assert.fail('copy applies nothing'), snapshot: noSnapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('copy-settings')
  assert.equal(written, '{"A_n":1}')
  assert.equal(root.status.textContent, 'Settings copied.')
  assert.equal(root.status.dataset.tone, undefined, 'a success is not marked an error')
})

test('wireActs: Paste applies the values the readers keep and reports the count', async () => {
  let applied
  const clipboard = { readText: async () => '{"A_n":4,"A_s":9}' }
  const root = fakeCopyPasteRoot()
  wireActs(root, { copied: () => '', readers: COPY_PASTE_READERS, apply: (values) => { applied = values }, snapshot: noSnapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('paste-settings')
  assert.deepEqual(applied, { A_n: 4 })
  assert.equal(root.status.textContent, 'Pasted 1 setting; skipped 1 that did not check out.')
})

test('wireActs: a paste of non-settings text applies nothing and says why', async () => {
  const clipboard = { readText: async () => 'hello' }
  const root = fakeCopyPasteRoot()
  wireActs(root, { copied: () => '', readers: COPY_PASTE_READERS, apply: () => assert.fail('nothing to apply'), snapshot: noSnapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('paste-settings')
  assert.equal(root.status.textContent, 'Could not paste: that is not a copy of these settings. Copy them again in the other browser.')
  assert.equal(root.status.dataset.tone, 'error')
})

test('wireActs: a paste of another script\'s copy applies nothing and says which script it came from', async () => {
  const clipboard = { readText: async () => '{"UiTweaks_tab":false}' }
  const root = fakeCopyPasteRoot()
  wireActs(root, { copied: () => '', readers: COPY_PASTE_READERS, apply: () => assert.fail('nothing to apply'), snapshot: noSnapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('paste-settings')
  assert.equal(root.status.textContent, 'Nothing to paste: that copy is from UI Tweaks. Paste it there.')
})

test('wireActs: a paste whose second key fails to save leaves every key and its mirror as before, and says the paste failed', async () => {
  const data = { A_n: 1 }
  const store = {
    getData: (key) => (key in data ? data[key] : null),
    setData: (key, value) => { if (key === 'A_s') throw new Error('the browser refused the write'); data[key] = value },
    removeData: (key) => { delete data[key] }
  }
  const mirror = { A_n: 1, A_s: null }
  const snapshot = () => snapshotStore(store, Object.keys(COPY_PASTE_READERS), () => {
    const was = { ...mirror }
    return () => Object.assign(mirror, was)
  })
  const apply = (values) => Object.entries(values).forEach(([key, value]) => { mirror[key] = value; store.setData(key, value) })
  const clipboard = { readText: async () => '{"A_n":4,"A_s":"x"}' }
  const root = fakeCopyPasteRoot()
  wireActs(root, { copied: () => '', readers: COPY_PASTE_READERS, apply, snapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('paste-settings')
  assert.deepEqual(data, { A_n: 1 })
  assert.deepEqual(mirror, { A_n: 1, A_s: null })
  assert.equal(root.status.textContent, 'Could not paste: the browser refused the write')
})

test('wireActs: a restore that throws after a failed paste is named beside the paste\'s failure', async () => {
  const clipboard = { readText: async () => '{"A_n":4}' }
  const root = fakeCopyPasteRoot()
  const snapshot = () => () => { throw new Error('disk gone') }
  wireActs(root, { copied: () => '', readers: COPY_PASTE_READERS, apply: () => { throw new Error('quota') }, snapshot, feature: copyPasteFeature }, { navigator: { clipboard } })
  await root.click('paste-settings')
  assert.equal(root.status.textContent, 'Could not paste: quota; the earlier values could not be put back: disk gone')
})

test('the title row\'s and the error log\'s acts are heard on the dialog, and a click off every button is left alone', async () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.equal(shell.errorLogRow.listeners.length, 0, 'the error log row has no listener of its own')
  const event = { prevented: false, target: { closest: () => null }, preventDefault () { this.prevented = true }, stopPropagation () {} }
  await Promise.all(shell.dialog.clicks.map((fn) => fn(event)))
  assert.equal(event.prevented, false)
  assert.equal(shell.status.textContent, '', 'no act ran')
  const other = { prevented: false, target: { closest: () => ({ dataset: { act: 'something-else' } }) }, preventDefault () { this.prevented = true }, stopPropagation () {} }
  await Promise.all(shell.dialog.clicks.map((fn) => fn(other)))
  assert.equal(other.prevented, false, 'a button of another act is left alone too')
})

test('a dialog given no restore option has no Restore defaults button', () => {
  const shell = fakeShell()
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  assert.deepEqual(optionsOf(shell).map((option) => option.content), ['Save', 'Cancel'])
})

const DIALOG_COLOR_NAMES = ['TITLE_MUTED', 'CONTROL_HOVER', 'DIALOG_PURPLE', 'STATUS_ERROR_COLOR', 'DIALOG_RULE', 'DIALOG_BUTTON_FACE', 'DIALOG_BUTTON_INK', 'DIALOG_BUTTON_BORDER', 'DIALOG_SAVE_BORDER', 'DIALOG_SAVE_HOVER', 'DIALOG_TOOLS_HOVER', 'FIELD_BORDER', 'FIELD_INDENT_COLOR']
const dialogColors = () => Object.fromEntries(DIALOG_COLOR_NAMES.map((name) => [name, settingsDialog[name] ?? basics[name]]))

test('the dialog shell\'s colors are the module\'s named ones, and the Save fill is the one dialog purple', () => {
  const colors = dialogColors()
  const css = dialogShellCss('body') + dialogTitleCss('x-', 'body')
  for (const name of DIALOG_COLOR_NAMES.filter((n) => !['STATUS_ERROR_COLOR', 'FIELD_INDENT_COLOR'].includes(n))) assert.equal(css.includes(colors[name]), true, name)
  const allowed = new Set([...Object.values(colors), SUDOKUPAD_PURPLE, '#fff'].map((hex) => hex.toLowerCase()))
  const written = [...new Set(css.match(/#[0-9a-fA-F]{3,8}\b/g).map((hex) => hex.toLowerCase()))]
  assert.deepEqual(written.filter((hex) => !allowed.has(hex)), [], 'a color the CSS writes that no name holds')
  assert.equal(new Set(Object.values(colors)).size, DIALOG_COLOR_NAMES.length, 'one value per name')
  assert.equal(colors.DIALOG_PURPLE, '#6b3fa0')
})

test('no script repeats a color the dialog module names, in its own code', () => {
  const colors = dialogColors()
  const repeats = []
  for (const file of scriptFiles()) {
    const own = ownCode(file).toLowerCase()
    for (const name of DIALOG_COLOR_NAMES) if (new RegExp(`${colors[name]}(?![0-9a-f])`).test(own)) repeats.push(`${file}: ${colors[name]} (${name})`)
  }
  assert.deepEqual(repeats, [])
})

// SudokuPad draws its own toggle switch with `input.setting-toggle::after`, so the dialog only sizes the input.
const switchedDoc = (shell, picture) => {
  shell.doc.documentElement = {}
  shell.doc.defaultView = { getComputedStyle: () => ({ getPropertyValue: (name) => name === '--icon-toggle' ? picture : '' }) }
}
const shellCssOf = (shell) => shell.styles.find((el) => el.id === 'settings-dialog-shell-demo-body').textContent

test('with SudokuPad\'s switch picture defined, a checkbox of class setting-toggle is sized as its switch and drops the browser\'s box', () => {
  const shell = fakeShell()
  switchedDoc(shell, 'url(x)')
  showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
  const css = shellCssOf(shell).replace(/\s+/g, ' ')
  assert.match(css, /#demo-body input\.setting-toggle \{[^}]*width: 2\.4rem;[^}]*height: 1\.2rem;[^}]*appearance: none;/)
  assert.match(css, /#demo-body input\.setting-toggle:focus-visible \{ outline: 2px solid/)
})

test('without that picture the checkbox stays a plain one: no appearance change, and SudokuPad\'s own switch drawing on it is taken off', () => {
  const withoutPicture = [['an empty property', '', fakeShell()], ['a blank one', '  ', fakeShell()], ['a page with no window', null, fakeShell()]]
  for (const [what, picture, shell] of withoutPicture) {
    if (picture !== null) switchedDoc(shell, picture)
    showSettingsDialog(shell.framework, shellOptions(), { doc: shell.doc, win: shell.win })
    const css = shellCssOf(shell).replace(/\s+/g, ' ')
    assert.doesNotMatch(css, /input\.setting-toggle \{/, what)
    assert.match(css, /#demo-body input\.setting-toggle::after \{ content: none; \}/, what)
  }
})

test('a pulldown is purple-bordered like SudokuPad\'s own controls', () => {
  assert.match(dialogShellCss('demo-body').replace(/\s+/g, ' '), /#demo-body select \{[^}]*color: #6b3fa0;[^}]*border: 2px solid #6b3fa0;/)
})

test('settingsFeature declares the dialog\'s needs, the writes of a script that saves, and runs the script\'s step before it closes the dialog', () => {
  assert.deepEqual(settingsFeature().needs, SETTINGS_DIALOG_NEEDS)
  assert.deepEqual(Object.keys(settingsFeature({ saves: true }).needs), [...Object.keys(SETTINGS_DIALOG_NEEDS), 'Framework.setData', 'Framework.removeData'])
  assert.equal(settingsFeature().label, 'settings')
  const calls = []
  globalThis.Framework = { closeDialog: () => calls.push('close') }
  try {
    settingsFeature({ onSkip: () => calls.push('step') }).onSkip()
    settingsFeature().onSkip()
  } finally {
    delete globalThis.Framework
  }
  assert.deepEqual(calls, ['step', 'close', 'close'])
})

test('undoAll: every undo runs when one fails, and the first failure is the one thrown', () => {
  const ran = []
  const undo = undoAll([() => { ran.push(1); throw new Error('first') }, () => { ran.push(2); throw new Error('second') }, () => ran.push(3)])
  assert.throws(undo, /first/)
  assert.deepEqual(ran, [1, 2, 3])
})
