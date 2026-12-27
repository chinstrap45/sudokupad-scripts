import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { fakeClaimDocument } from '../test/fake-press.js'
import { HOLD_TO_EDIT_MS, pickerCss, installHoldToEdit } from './hold-to-edit.js'
import { pressIsClaimed } from './press-claim.js'

const { mock } = test

const NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9]

test('HOLD_TO_EDIT_MS is SudokuPad\'s own hold for its cell color buttons, 1000 ms', () => {
  assert.equal(HOLD_TO_EDIT_MS, 1000)
})

const rulesOf = (css) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selectors, body]) => ({ selectors: selectors.trim().split(/,\s*/), body }))

test('in edit mode the picker of color n fills the cell of button n, and Keypad Flipped swaps the first and third rows', () => {
  const rules = rulesOf(pickerCss('dt-', 'textanywhere'))
  const placed = (n) => rules.find((r) => r.selectors.includes(`.tool-textanywhere .controls-input .dt-picker[data-key="${n}"]`)).body
  assert.deepEqual(NINE.map((n) => /grid-row: (\d) \/ span 1; grid-column: (\d) \/ span 1;/.exec(placed(n)).slice(1).join(',')), ['1,1', '1,2', '1,3', '2,1', '2,2', '2,3', '3,1', '3,2', '3,3'])
  const flipped = (n) => rules.find((r) => r.selectors.includes(`.setting-flipkeypad .tool-textanywhere .controls-input .dt-picker[data-key="${n}"]`))?.body
  assert.deepEqual([1, 2, 3, 4, 7, 8, 9].map((n) => flipped(n) && /grid-row: (\d)/.exec(flipped(n))[1]), ['3', '3', '3', undefined, '1', '1', '1'])
  assert.match(pickerCss('dt-', 'textanywhere'), /\.dt-editing \.controls-input button\[data-key\]::after \{ opacity: 0; \}/)
})

test('a picker fades and scales in from 0.95 over 150 ms, leaves at once, and does neither under reduced motion', () => {
  const css = pickerCss('dt-', 'textanywhere')
  assert.match(css, /\.dt-editing \.dt-picker \{[^}]*animation: dt-picker-in 150ms ease-out;[^}]*\}/)
  assert.match(css, /@keyframes dt-picker-in \{ from \{ opacity: 0; transform: scale\(0\.95\); \} \}/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.dt-editing \.dt-picker \{ animation: none; \} \}/)
})

test('in edit mode a held color button keeps its box: the press shrink is off on it at once', () => {
  assert.match(pickerCss('dt-', 'textanywhere'), /\.tool-textanywhere\.dt-editing \.controls-input button\[data-key\]:active \{ transform: none; transition: none; \}/)
})

function fakePage ({ save = () => {}, guard = (toggle) => toggle() } = {}) {
  const listeners = {}
  const on = (name, handler) => { (listeners[name] ||= []).push(handler) }
  const off = (name, handler) => { listeners[name] = (listeners[name] || []).filter((h) => h !== handler) }
  const fire = (name, event = {}) => {
    const e = { defaultPrevented: false, preventDefault () { this.defaultPrevented = true }, stopImmediatePropagation () { this.stopped = true }, ...event }
    // Like the DOM: a listener added during the dispatch waits for the next event, and a removed one no longer runs.
    for (const handler of [...(listeners[name] || [])]) { if (!e.stopped && (listeners[name] || []).includes(handler)) handler(e) }
    return e
  }
  const classes = new Set(['tool-pen'])
  const pickers = []
  const panel = {
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    querySelector: () => ({ insertAdjacentHTML: (_, html) => pickers.push(html) }),
    querySelectorAll: () => ({ forEach () { pickers.length = 0 } }),
    closest: () => panel,
    contains: (node) => node.where !== 'outside'
  }
  const target = (where) => ({ where, closest: (selector) => (where === 'button' ? panel : null) })
  const fakeDocument = { documentElement: fakeClaimDocument().documentElement, addEventListener: on, removeEventListener: off, querySelector: (selector) => (selector === '.tool-pen' ? (classes.has('tool-pen') ? panel : null) : null), querySelectorAll: () => [] }
  const fakeWindow = { addEventListener: on, MutationObserver: class { observe () {} disconnect () {} } }
  Object.assign(globalThis, { document: fakeDocument, window: fakeWindow })
  const api = installHoldToEdit({ prefix: 'x-', tool: 'pen', label: 'Pen color', colorOf: () => '#000000', save, guard })
  return { fire, target, api, pickers, pressIsClaimed, editing: () => classes.has('x-editing'), classes }
}
const altDown = (page) => page.fire('keydown', { code: 'AltLeft', target: page.target('outside') })
const openByHold = (page) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  page.fire('pointerdown', { button: 0, target: page.target('button') })
  mock.timers.tick(HOLD_TO_EDIT_MS)
  mock.timers.reset()
}

const holdThenMove = (page, dx, dy) => {
  mock.timers.enable({ apis: ['setTimeout'] })
  page.fire('pointerdown', { button: 0, clientX: 100, clientY: 100, target: page.target('button') })
  page.fire('pointermove', { clientX: 100 + dx, clientY: 100 + dy, target: page.target('outside') })
  mock.timers.tick(HOLD_TO_EDIT_MS)
  mock.timers.reset()
}

test('each edit picker is a color input named for its color, from the tool\'s label', () => {
  const page = fakePage()
  holdThenMove(page, 0, 0)
  assert.equal(page.pickers.length, 9)
  assert.match(page.pickers[3], /<input type="color" data-key="4" value="#000000" aria-label="Pen color 4">/)
})

test('a hold whose pointer moves 10 px or less still opens edit mode', () => {
  const page = fakePage()
  holdThenMove(page, 6, 8)
  assert.equal(page.editing(), true)
})

test('a hold whose pointer moves more than 10 px off the press ends and opens no edit mode', () => {
  const page = fakePage()
  holdThenMove(page, 11, 0)
  assert.equal(page.editing(), false)
})

test('a move past the slop ends the hold\'s context-menu suppression too', () => {
  const page = fakePage()
  holdThenMove(page, 0, -30)
  let prevented = false
  page.fire('contextmenu', { target: { closest: () => true }, preventDefault () { prevented = true } })
  assert.equal(prevented, false)
})

test('left Alt held with the tool current does nothing of the script\'s own: no edit mode, and SudokuPad\'s own Alt handling is not stopped', () => {
  const page = fakePage()
  const down = altDown(page)
  assert.equal(page.editing(), false)
  assert.equal(down.stopped, undefined)
  assert.equal(down.defaultPrevented, false)
  page.fire('keyup', { code: 'AltLeft' })
  assert.equal(page.editing(), false)
})

test('left Alt pressed in a hold-opened edit mode is not stopped, and its release does not close it', () => {
  const page = fakePage()
  openByHold(page)
  assert.equal(page.editing(), true)
  assert.equal(altDown(page).stopped, undefined)
  // The fake page's MutationObserver does nothing: on the real page SudokuPad's tool switch ends edit mode.
  page.fire('keyup', { code: 'AltLeft' })
  assert.equal(page.editing(), true)
})

test('edit mode claims the press while it is open, so a script that would act on a press stands down, and gives it back when it ends', () => {
  const page = fakePage()
  assert.equal(page.pressIsClaimed(), false)
  openByHold(page)
  assert.equal(page.pressIsClaimed(), true)
  page.fire('keydown', { key: 'Escape', target: page.target('outside') })
  assert.equal(page.pressIsClaimed(), false)
})

test('a press outside the panel that ends edit mode finds the press unclaimed afterwards', () => {
  const page = fakePage()
  openByHold(page)
  page.fire('pointerdown', { button: 0, target: page.target('outside') })
  assert.equal(page.editing(), false)
  assert.equal(page.pressIsClaimed(), false)
})

test('Escape ends edit mode and does nothing outside it', () => {
  const page = fakePage()
  page.fire('keydown', { key: 'Escape', code: 'Escape', target: page.target('outside') })
  assert.equal(page.editing(), false)
  openByHold(page)
  assert.equal(page.editing(), true)
  page.fire('keydown', { key: 'Escape', code: 'Escape', target: page.target('outside') })
  assert.equal(page.editing(), false)
})

test('the Escape that ends edit mode is stopped, and an Escape outside edit mode is left alone', () => {
  const page = fakePage()
  const idle = page.fire('keydown', { key: 'Escape', code: 'Escape', target: page.target('outside') })
  assert.equal(idle.stopped, undefined)
  assert.equal(idle.defaultPrevented, false)
  openByHold(page)
  const ending = page.fire('keydown', { key: 'Escape', code: 'Escape', target: page.target('outside') })
  assert.equal(page.editing(), false)
  assert.equal(ending.stopped, true)
  assert.equal(ending.defaultPrevented, true)
})

test('a press outside the panel ends edit mode and is dropped; a press inside keeps it', () => {
  const page = fakePage()
  openByHold(page)
  const inside = page.fire('pointerdown', { button: 0, target: page.target('panel') })
  assert.equal(page.editing(), true)
  assert.equal(inside.defaultPrevented, false)
  const outside = page.fire('pointerdown', { button: 0, target: page.target('outside') })
  assert.equal(page.editing(), false)
  assert.equal(outside.defaultPrevented, true)
  assert.equal(outside.stopped, true)
  const later = page.fire('pointerdown', { button: 0, target: page.target('outside') })
  assert.equal(later.defaultPrevented, false, 'outside edit mode a press is nobody\'s business')
})

test('the click that follows a dropped press is dropped, and a later click is not', async () => {
  const page = fakePage()
  openByHold(page)
  page.fire('pointerdown', { button: 0, target: page.target('outside') })
  page.fire('pointerup', { target: page.target('outside') })
  assert.equal(page.fire('click', { target: page.target('outside') }).defaultPrevented, true)
  await sleep(0)
  assert.equal(page.fire('click', { target: page.target('outside') }).defaultPrevented, false, 'a click a key makes after the release is left alone')
})

test('a right press outside the panel ends edit mode but leaves no trap for the next click', () => {
  const page = fakePage()
  openByHold(page)
  page.fire('pointerdown', { button: 2, target: page.target('outside') })
  assert.equal(page.editing(), false)
  assert.equal(page.fire('click', { target: page.target('outside') }).defaultPrevented, false)
})

test('the next press clears the click trap an earlier outside press set', () => {
  const page = fakePage()
  openByHold(page)
  page.fire('pointerdown', { button: 0, target: page.target('outside') })
  page.fire('pointerdown', { button: 0, target: page.target('outside') })
  assert.equal(page.fire('click', { target: page.target('outside') }).defaultPrevented, false)
})

test('the window losing focus ends edit mode', () => {
  const page = fakePage()
  openByHold(page)
  page.fire('blur')
  assert.equal(page.editing(), false)
})

test('a page change, told by the caller, ends edit mode', () => {
  const page = fakePage()
  openByHold(page)
  page.api.endEditMode()
  assert.equal(page.editing(), false)
})

test('a color save that throws goes through the guard the caller gave, and the guard receives the error', () => {
  const caught = []
  const boom = new Error('save')
  const page = fakePage({ save: () => { throw boom }, guard: (toggle) => { try { toggle() } catch (error) { caught.push(error) } } })
  page.fire('input', { target: { matches: () => true, dataset: { key: '1' }, value: '#ffffff' } })
  assert.deepEqual(caught, [boom])
})
