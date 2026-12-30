'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { fakeStore, quietly } = require('./fake-store.js')
const { startScript } = require('./unit-start.js')
const {
  LIMITS, limitFromBox, readLimits, emptyLimits, autoPaneFit,
  largestSize, rulesRoom, rulesContainer, rulesWidth, autoFontPx, offsetFontPx, fitRulesPane, clearFit, madeFor, ruleSets,
  copiedSettings, READERS, dragRulesBox, clampDrag, draggedPane, loadSizing, openSizing, adoptSizings, saveSizing, saveBase, savePart, stepSizing, noSizing, SIZING_KEY_PREFIX, SIZING_INDEX_KEY, noRulesDrag, isLandscape, makeTrailing, watchCornerDrag, watchFontHold, watchHover, FONT_BAR_ID, HOVER_CLASS, CLASS_PREFIX, resetSizeIn, FEATURES
} = require('../src/auto-rules-resizer/auto-rules-resizer.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { saveTable } = require('../lib/settings-table.js')
const { lackingInternals } = require('../lib/sudokupad.js')
const { scriptFromSrc } = require('./script-from-src.js')
const readPaste = (text) => pastedSettings(text, READERS)
const [MAX_WIDTH, MAX_HEIGHT] = LIMITS
const MAX_WIDTH_KEY = 'AutoRulesResizer_maxWidth'
const MAX_HEIGHT_KEY = 'AutoRulesResizer_maxHeight'

test('largestSize: the biggest integer in [min, max] the predicate accepts, min when none does', () => {
  assert.equal(largestSize((n) => n <= 37, 8, 200), 37)
  assert.equal(largestSize(() => true, 8, 200), 200)
  assert.equal(largestSize(() => false, 8, 200), 8)
})

test('rulesRoom: from the rules\' top to the container\'s bottom, less its bottom padding', () => {
  assert.equal(rulesRoom({ rulesTop: 100, containerBottom: 700, viewportBottom: 900, paddingBottom: 0 }), 600)
  assert.equal(rulesRoom({ rulesTop: 100, containerBottom: 700, viewportBottom: 900, paddingBottom: 20 }), 580)
})

test('rulesRoom: never past the window', () => {
  assert.equal(rulesRoom({ rulesTop: 100, containerBottom: 2000, viewportBottom: 900, paddingBottom: 0 }), 800)
})

test('rulesRoom: zero for a container that ends above the rules\' top', () => {
  assert.equal(rulesRoom({ rulesTop: 500, containerBottom: 300, viewportBottom: 900, paddingBottom: 0 }), 0)
  assert.equal(rulesRoom({ rulesTop: 300, containerBottom: 300, viewportBottom: 900, paddingBottom: 0 }), 0)
  assert.equal(rulesRoom({ rulesTop: 300, containerBottom: 310, viewportBottom: 900, paddingBottom: 40 }), 0)
})

test('rulesContainer: the nearest ancestor that clips or scrolls, else the parent', () => {
  /** @type {(tagName: string, overflowY: string, parentElement: HTMLElement | null) => HTMLElement} */
  const node = (tagName, overflowY, parentElement) => /** @type {HTMLElement} */ (/** @type {unknown} */ ({ tagName, overflowY, parentElement }))
  const body = node('BODY', 'visible', null)
  const scroller = node('DIV', 'auto', body)
  const plain = node('DIV', 'visible', scroller)
  const rules = node('DIV', 'visible', plain)
  /** @type {Parameters<typeof rulesContainer>[1]} */
  const style = (el) => /** @type {CSSStyleDeclaration} */ ({ overflowY: /** @type {HTMLElement & { overflowY: string }} */ (el).overflowY })
  assert.equal(rulesContainer(rules, style), scroller)
  const loose = node('DIV', 'visible', node('DIV', 'visible', body))
  assert.equal(rulesContainer(loose, style), loose.parentElement, 'no clipping ancestor: the direct parent')
})

// The pane starts 1050 px in and SudokuPad draws it at 1.25: the window's edge is 792 css px away.
const PANE_AT = { natural: 480, rulesLeft: 1050, scale: 1.25, viewportWidth: 2048 }
test('rulesWidth: 40% of the window at the most, in the pane\'s own css px', () => {
  assert.equal(rulesWidth(PANE_AT), 655)
  assert.equal(rulesWidth({ ...PANE_AT, maxWidth: null }), 655)
})

test('rulesWidth: the window\'s right edge less 8 px where that is nearer than the 40%', () => {
  assert.equal(rulesWidth({ ...PANE_AT, rulesLeft: 1400 }), 512)
})

test('rulesWidth: SudokuPad\'s own width where that is over the 40%', () => {
  assert.equal(rulesWidth({ ...PANE_AT, natural: 700 }), 700)
})

test('rulesWidth: a max auto width takes the place of the 40%, under or over it, up to the edge and never under SudokuPad\'s own width', () => {
  assert.equal(rulesWidth({ ...PANE_AT, maxWidth: 500 }), 500)
  assert.equal(rulesWidth({ ...PANE_AT, maxWidth: 700 }), 700)
  assert.equal(rulesWidth({ ...PANE_AT, maxWidth: 9999 }), 792)
  assert.equal(rulesWidth({ ...PANE_AT, maxWidth: 300 }), 480)
})

test('rulesWidth: never narrower than the natural width, and no widening without a usable scale', () => {
  assert.equal(rulesWidth({ natural: 480, rulesLeft: 1900, scale: 1, viewportWidth: 2048 }), 480)
  assert.equal(rulesWidth({ natural: 480, rulesLeft: 1000, scale: 0, viewportWidth: 2048 }), 480)
  assert.equal(rulesWidth({ natural: 480, rulesLeft: 1000, scale: NaN, viewportWidth: 2048 }), 480)
})

const FLOOR_17_6 = 17.6 * 0.7
test('autoFontPx: grows to at most 150% of SudokuPad\'s size, shrinks to at most 70% of it', () => {
  assert.equal(autoFontPx((n) => n <= 31, 17.6), 26, 'spare room: capped at 150%')
  assert.equal(autoFontPx((n) => n <= 20, 17.6), 20)
  assert.equal(autoFontPx((n) => n <= 18, 18), 18)
  assert.equal(autoFontPx((n) => n <= 15, 17.6), 15, 'too long at its own size: the largest smaller font that fits')
  assert.equal(autoFontPx(() => false, 20), 14, 'nothing fits: 70% and the rules scroll')
  assert.equal(autoFontPx((n) => n <= 10, 20), 14, 'only sizes under 70% fit: still 70%')
})

test('offsetFontPx: one px per press from the automatic size, inside 70% to 150% of SudokuPad\'s size', () => {
  assert.equal(offsetFontPx(20, 2, 20), 22)
  assert.equal(offsetFontPx(17.5, -3, 20), 14.5)
  assert.equal(offsetFontPx(17.6, -40, 20), 14)
  assert.equal(offsetFontPx(29, 5, 20), 30)
})

// Measured live: the pane's height is capped at 224 css px, and SudokuPad's own font is 17.6 px.
const dragOf = ({ w, h, x, y }) => ({ w, h, x, y })
const VIEWPORT = { width: 2048, height: 1064 }
const WIDEST = 819 // css px of VIEWPORT, at scale 1
const CLEARED = { fontSize: '', width: '', maxWidth: '', boxSizing: '', height: '', maxHeight: '', overflowWrap: '', overflowY: '', hyphens: '', paddingTop: '', paddingBottom: '', borderTop: '', borderBottom: '' }
function fakePane (chars, scale = 1, spareRoom = 0, pageSpare = 0, buttonsPx = 0) {
  const text = { chars }
  const style = { ...CLEARED }
  const font = () => parseFloat(style.fontSize) || 17.6
  const width = () => parseFloat(style.width) || 480
  const top = () => parseFloat(style.paddingTop) || parseFloat(style.borderTop) || 16
  const bottom = () => parseFloat(style.paddingBottom) || parseFloat(style.borderBottom) || 16
  const scrollHeight = () => Math.ceil((text.chars * font() * 0.5) / (width() - 32)) * font() * 1.2 + top() + bottom()
  const height = () => parseFloat(style.height) || Math.min(parseFloat(style.maxHeight) || 224, scrollHeight())
  const rules = {
    style,
    get offsetWidth () { return width() },
    get scrollHeight () { return Math.max(scrollHeight(), height()) },
    get clientHeight () { return height() },
    get offsetHeight () { return height() },
    getBoundingClientRect: () => ({ left: 1000, top: 300, width: width() * scale, height: height() * scale })
  }
  const container = { getBoundingClientRect: () => ({ bottom: 300 + height() * scale + 8 + spareRoom }) }
  const getStyle = (el) => (el === rules ? { fontSize: `${font()}px`, width: `${width()}px`, height: `${height()}px`, maxHeight: '224px', paddingTop: '16px', paddingBottom: '16px' } : { paddingBottom: '0' })
  // SudokuPad lays the controls column out from 240 px down to `pageSpare` px above the window's bottom.
  const ownHeight = height()
  const moved = () => parseFloat(controls.style.translate.split(' ')[1]) || 0
  const movedX = () => parseFloat(controls.style.translate) || 0
  const controls = {
    style: { translate: '' },
    getBoundingClientRect: () => {
      const [left, top, wide] = [1000 + movedX(), 240 + moved(), Math.max(width() * scale, buttonsPx)]
      const bottom = VIEWPORT.height - pageSpare + (height() - ownHeight) * scale + moved()
      return { left, top, right: left + wide, bottom, width: wide, height: bottom - top }
    }
  }
  const own = { width: 480, height: ownHeight }
  const fit = (opts = {}) => fitRulesPane(/** @type {Parameters<typeof fitRulesPane>[0]} */ (/** @type {unknown} */ ({
    rules, container, controls, getStyle, viewport: VIEWPORT, pageTop: 240, useSpare: true, boardRight: 900, topClear: 0, bottomClear: 0, fontOffsetPx: 0, box: noRulesDrag(), own, limits: emptyLimits(), withAllSets: (fit) => fit(false), ...opts
  })))
  return /** @type {{ rules: HTMLElement, container: typeof container, controls: HTMLElement, fit: typeof fit, height: typeof height, text: typeof text }} */ (/** @type {unknown} */ ({ rules, container, controls, fit, height, text }))
}

test('fitRulesPane: rules that fit at SudokuPad\'s width keep that width and take a larger font, and a second fit changes nothing', () => {
  for (const chars of [26, 140]) {
    const { rules, fit } = fakePane(chars)
    assert.deepEqual(dragOf(fit().box), noRulesDrag())
    const first = { ...rules.style }
    assert.equal(first.width, '480px', `${chars} chars: SudokuPad's own width`)
    assert.ok(parseFloat(first.fontSize) > 17.6, `${chars} chars: font grew to ${first.fontSize}`)
    assert.equal(rules.scrollHeight <= rules.clientHeight, true, `${chars} chars: no scrolling`)
    for (let i = 0; i < 5; i++) fit()
    assert.deepEqual(rules.style, first, `${chars} chars: refits are stable`)
  }
})

test('fitRulesPane: rules too long for SudokuPad\'s size widen just enough to stop scrolling at that size', () => {
  const { rules, fit } = fakePane(600)
  fit()
  const width = parseFloat(rules.style.width)
  assert.equal(rules.style.fontSize, '17.6px')
  assert.ok(width > 480 && width < WIDEST, `widened to ${width}, short of 40% of the window`)
  assert.equal(rules.scrollHeight <= rules.clientHeight, true, 'no scrolling')
  rules.style.width = `${width - 1}px`
  assert.equal(rules.scrollHeight > rules.clientHeight, true, 'one px narrower scrolls')
})

test('fitRulesPane: the pane opens no wider than 40% of the window, whichever set of rules needs more, and each set is fitted in it', () => {
  // How wide the pane opens for sets of these lengths, and the text of each set in it.
  const opened = (...sets) => {
    const { rules, fit, text } = fakePane(Math.max(...sets))
    text.chars = sets[0]
    const withAllSets = (measure) => {
      text.chars = Math.max(...sets)
      try {
        return measure(true)
      } finally {
        text.chars = sets[0]
      }
    }
    const { box: { base } } = fit({ withAllSets })
    return sets.map((chars) => {
      text.chars = chars
      fit({ base })
      return { width: parseFloat(rules.style.width), font: parseFloat(rules.style.fontSize), scrolls: rules.scrollHeight > rules.clientHeight }
    })
  }
  const allFit = opened(100, 600)
  assert.deepEqual(allFit.map(({ width }) => width < WIDEST), [true, true], 'every set fits at SudokuPad\'s size')
  assert.equal(allFit[1].font, 17.6)
  const oneLong = opened(100, 500, 1100)
  assert.deepEqual(oneLong.map(({ width, scrolls }) => [width, scrolls]), Array(3).fill([WIDEST, false]), 'one needs smaller text')
  assert.equal(oneLong[1].font >= 17.6 && oneLong[2].font < 17.6, true, JSON.stringify(oneLong))
  const noneFits = opened(6000, 9000)
  assert.deepEqual(noneFits, Array(2).fill({ width: WIDEST, font: FLOOR_17_6, scrolls: true }), 'none fits at any size')
})

test('fitRulesPane: a set that fits at SudokuPad\'s size keeps it whatever the longest set needs', () => {
  // The most characters that fit at 17.6 px in the widest pane: 9 lines.
  const fits = 804
  for (const longest of [830, 900, 1000, 1200, 1500, 6000]) {
    const { rules, fit, text } = fakePane(longest)
    const { box: { base } } = fit({ withAllSets: (measure) => measure(true) })
    text.chars = fits
    fit({ base })
    assert.deepEqual([rules.style.fontSize, rules.scrollHeight > rules.clientHeight], ['17.6px', false], `beside ${longest} characters`)
  }
})

test('fitRulesPane: sets that need smaller text, in a room lower than SudokuPad\'s own pane, never make the pane lower than one set does', () => {
  const heightOf = (hasSets) => {
    const { rules, fit } = fakePane(9000, 1, -60)
    fit({ withAllSets: (measure) => measure(hasSets) })
    return rules.style.height
  }
  assert.equal(heightOf(false), '224px')
  assert.equal(heightOf(true), '224px')
})

test('fitRulesPane: a drag goes past 40% of the window, and the fit without it is back at the 40%', () => {
  const { rules, fit } = fakePane(6000)
  fit({ box: { w: 200, h: 0, x: 0, y: 0 } })
  assert.equal(rules.style.width, `${WIDEST + 200}px`)
  fit()
  assert.equal(rules.style.width, `${WIDEST}px`)
})

test('fitRulesPane: the max auto width stops the widening, and a max under SudokuPad\'s width changes nothing', () => {
  const capped = fakePane(800)
  capped.fit({ limits: { maxWidth: 600, maxHeight: null } })
  assert.equal(capped.rules.style.width, '600px')
  assert.equal(capped.rules.scrollHeight <= capped.rules.clientHeight, true, 'the text shrank at the capped width until the rules fit')
  assert.equal(parseFloat(capped.rules.style.fontSize) < 17.6, true, capped.rules.style.fontSize)
  const under = fakePane(800)
  under.fit({ limits: { maxWidth: 300, maxHeight: null } })
  assert.equal(under.rules.style.width, '480px', 'never narrower than SudokuPad\'s own')
})

test('fitRulesPane: the max auto height caps the room the font is fitted to', () => {
  const { rules, fit } = fakePane(26)
  fit({ limits: { maxWidth: null, maxHeight: 60 } })
  assert.equal(rules.style.fontSize, '23px')
  assert.equal(rules.scrollHeight <= 60, true)
})

test('fitRulesPane: a max auto height holds the pane to it, widening only as far as the rules need to fit', () => {
  const { rules, fit } = fakePane(200)
  fit({ limits: { maxWidth: null, maxHeight: 100 } })
  assert.equal(rules.clientHeight <= 100, true, `pane ${rules.clientHeight} px`)
  assert.equal(rules.scrollHeight <= 100, true, `scroll height ${rules.scrollHeight}`)
  const width = parseFloat(rules.style.width)
  assert.ok(width > 480 && width < WIDEST, `widened to ${width}, short of 40% of the window`)
  rules.style.width = `${width - 1}px`
  assert.equal(rules.scrollHeight > 100, true, 'one px narrower overflows the cap')
})

test('fitRulesPane: a max auto height no rules can fit in still holds the pane to it, at 70% of SudokuPad\'s font', () => {
  const { rules, fit } = fakePane(26)
  fit({ limits: { maxWidth: null, maxHeight: 40 } })
  assert.equal(rules.clientHeight, 40)
  assert.equal(rules.style.fontSize, `${FLOOR_17_6}px`)
})

test('fitRulesPane: with room below the pane\'s own max-height the pane takes it, and the font fills it', () => {
  const { rules, fit } = fakePane(230, 1, 300)
  fit()
  assert.equal(rules.scrollHeight > 224, true, `scroll height ${rules.scrollHeight}, past SudokuPad's 14rem`)
  assert.equal(rules.scrollHeight <= rules.clientHeight, true, 'shown whole')
})

test('fitRulesPane: a font offset changes the text and leaves the pane\'s place and size, which are fitted with none', () => {
  for (const chars of [800, 8000]) {
    const { rules, controls, fit } = fakePane(chars, 1, 0, 10)
    fit({ pageTop: 0 })
    const [font, size, moved] = [parseFloat(rules.style.fontSize), [rules.style.width, rules.style.height], controls.style.translate]
    fit({ pageTop: 0, fontOffsetPx: 1 })
    assert.equal(parseFloat(rules.style.fontSize), font + 1, `${chars} chars`)
    assert.deepEqual([[rules.style.width, rules.style.height], controls.style.translate], [size, moved], `${chars} chars`)
  }
})

test('fitRulesPane: on its base the pane keeps its place and size whatever the rules, and the text shrinks, grows or scrolls in it', () => {
  const box = { w: 40, h: -20, x: -40, y: 0 }
  for (const drag of [noRulesDrag(), box]) {
    const { rules, controls, fit, text } = fakePane(400, 1, 0, 50)
    const { box: { base } } = fit({ pageTop: 0, box: drag })
    const placed = () => [rules.style.width, rules.style.height, controls.style.translate]
    const first = placed()
    const fonts = [2000, 800, 60, 400].map((chars) => {
      text.chars = chars
      fit({ pageTop: 0, box: drag, base })
      assert.deepEqual(placed(), first, `${chars} chars`)
      return parseFloat(rules.style.fontSize)
    })
    assert.deepEqual([fonts[0], fonts[2]], [FLOOR_17_6, 26], 'the longest at the floor, the shortest at the cap')
    assert.equal(fonts[1] < fonts[3], true, `${fonts}`)
  }
})

test('fitRulesPane: a new automatic fit is made with every set of rules in the pane, and the text is then fitted to the one shown', () => {
  const longest = fakePane(6000, 1, 0, 50)
  longest.fit({ pageTop: 0 })
  const { rules, fit, text } = fakePane(6000, 1, 0, 50)
  text.chars = 60
  const withAllSets = (measure) => {
    text.chars = 6000
    try {
      return measure(true)
    } finally {
      text.chars = 60
    }
  }
  const { box: { base } } = fit({ pageTop: 0, withAllSets })
  const size = () => [rules.style.width, rules.style.height]
  assert.deepEqual(size(), [longest.rules.style.width, longest.rules.style.height])
  assert.equal(rules.style.fontSize, '26px')
  fit({ pageTop: 0, base, withAllSets: () => assert.fail('a pane on its base measures no other set') })
  assert.deepEqual(size(), [longest.rules.style.width, longest.rules.style.height])
})

test('fitRulesPane: a base made for another layout of the column is not used, and one a rounding apart is', () => {
  const { rules, fit, text } = fakePane(140, 1, 0, 50)
  const { box: { base } } = fit({ pageTop: 0 })
  text.chars = 5000
  const grown = (changed) => {
    fit({ pageTop: 0, base: { ...base, ...changed } })
    return rules.clientHeight > base.height
  }
  assert.equal(grown({}), false)
  assert.equal(grown({ column: { ...base.column, top: base.column.top + 1.5 } }), false, 'the pen tool\'s first press')
  assert.equal(grown({ column: { ...base.column, height: base.column.height - 20 } }), true, 'a row of buttons more')
})

test('madeFor: a base holds for the window and the limits it was made for only', () => {
  const { box: { base } } = fakePane(140).fit()
  assert.equal(madeFor(base, VIEWPORT, emptyLimits()), true)
  assert.equal(madeFor(base, { ...VIEWPORT, height: VIEWPORT.height + 1 }, emptyLimits()), false)
  assert.equal(madeFor(base, VIEWPORT, { maxWidth: null, maxHeight: 900 }), false)
})

test('ruleSets: the puzzle\'s sets, and none for a puzzle with no list or one that is no list', () => {
  const set = { title: 'A', author: 'B', rules: 'C' }
  const setsOf = (metadata) => ruleSets({ currentPuzzle: { metadata } })
  assert.deepEqual(setsOf({ grids: [set, null, 'x'] }), [set])
  for (const metadata of [undefined, {}, { grids: null }, { grids: 'x' }, { grids: { length: 1 } }]) assert.deepEqual(setsOf(metadata), [])
  assert.deepEqual(ruleSets({ currentPuzzle: null }), [])
})

test('fitRulesPane: the board\'s edge is the one the base was fitted with', () => {
  const { fit } = fakePane(140)
  const box = { w: 90, h: 0, x: -90, y: 0 }
  const { box: { base } } = fit({ boardRight: 900 })
  assert.deepEqual(dragOf(fit({ boardRight: 1300, base, box }).box), box)
})

test('autoPaneFit: rules that need width get the narrowest fitting width at SudokuPad\'s font', () => {
  const fits = (width, font) => width >= 700 && font <= 17.6
  assert.deepEqual(autoPaneFit({ natural: 480, widthLimit: 900, ownPx: 17.6, fits }), { width: 700, fontPx: 17.6 })
})

test('autoPaneFit: the text shrinks only at the full width, and never under 70%', () => {
  const fits = (width, font) => width >= 650 && font <= 14
  assert.deepEqual(autoPaneFit({ natural: 480, widthLimit: 650, ownPx: 20, fits }), { width: 650, fontPx: 14 }, 'at the limit and 70%')
  const half = (width, font) => width >= 500 && font <= 16 // fits narrower than the limit too, so the full width is the rule's doing
  assert.deepEqual(autoPaneFit({ natural: 480, widthLimit: 650, ownPx: 20, fits: half }), { width: 650, fontPx: 16 }, 'smaller text at the widest pane')
})

test('autoPaneFit: rules that fit at no text size get the full width too, and scroll in it at 70%', () => {
  const never = (width, font) => font <= 10
  assert.deepEqual(autoPaneFit({ natural: 480, widthLimit: 650, ownPx: 20, fits: never }), { width: 650, fontPx: 14 })
})

test('readLimits: what is saved, in its envelope or from before it, and null for what is not', () => {
  assert.deepEqual(readLimits(fakeStore()), emptyLimits())
  assert.deepEqual(readLimits(fakeStore({ [MAX_WIDTH_KEY]: { v: 0, data: 700 }, [MAX_HEIGHT_KEY]: 500 })), { maxWidth: 700, maxHeight: 500 })
})

test('readLimits: a saved limit that cannot be read reads as null, and is kept under _unreadable through a later save', () => {
  const store = fakeStore({ [MAX_WIDTH_KEY]: 'wide' })
  const { result, warnings } = quietly(() => readLimits(store))
  assert.deepEqual(result, emptyLimits())
  assert.equal(warnings.length, 1)
  saveTable(store, LIMITS, { maxWidth: 640, maxHeight: null })
  assert.equal(store.data[`${MAX_WIDTH_KEY}_unreadable`], 'wide')
})

test('a saved limit loads exactly when the same value pastes (a whole number below the floor differs on purpose, below)', () => {
  for (const value of [700, '500', 'wide', 640.5, true, [700], { px: 700 }]) {
    const loaded = quietly(() => readLimits(fakeStore({ [MAX_WIDTH_KEY]: value }))).result.maxWidth
    const pasted = readPaste(JSON.stringify({ [MAX_WIDTH_KEY]: value })).values[MAX_WIDTH_KEY]
    assert.deepEqual(loaded, pasted ?? null, JSON.stringify(value))
  }
})

test('saving a limit: saves a limit in its envelope and removes the key of an empty one, so a fresh install saves nothing', () => {
  const store = fakeStore({ [MAX_HEIGHT_KEY]: 500 })
  saveTable(store, LIMITS, { maxWidth: 700, maxHeight: null })
  assert.deepEqual(store.data, { [MAX_WIDTH_KEY]: { v: 0, data: 700 } })
  saveTable(store, LIMITS, emptyLimits())
  assert.deepEqual(store.data, {})
})

test('limitFromBox: blank is null, a whole number at or above the floor is the limit, anything else throws a message naming the box', () => {
  assert.equal(limitFromBox('', MAX_HEIGHT), null)
  assert.equal(limitFromBox('  ', MAX_HEIGHT), null)
  assert.equal(limitFromBox('700', MAX_HEIGHT), 700)
  assert.equal(limitFromBox(String(MAX_HEIGHT.floor), MAX_HEIGHT), MAX_HEIGHT.floor, 'the floor itself is allowed')
  assert.equal(limitFromBox(String(MAX_WIDTH.floor), MAX_WIDTH), MAX_WIDTH.floor)
  /** @type {Array<[string, typeof MAX_HEIGHT, RegExp]>} */
  const refused = [
    ['10', MAX_HEIGHT, /Max auto height must be a whole number of pixels, 112 or more/],
    [String(MAX_HEIGHT.floor - 1), MAX_HEIGHT, /112 or more/],
    ['-5', MAX_HEIGHT, /Max auto height/],
    ['0', MAX_HEIGHT, /Max auto height/],
    ['abc', MAX_HEIGHT, /Max auto height/],
    ['300.5', MAX_HEIGHT, /whole number/],
    ['100', MAX_WIDTH, /Max auto width must be a whole number of pixels, 240 or more/]
  ]
  for (const [text, limit, message] of refused) assert.throws(() => limitFromBox(text, limit), message, `${limit.name} ${text}`)
})

test('LIMITS: each box says what leaving it empty means', () => {
  assert.match(MAX_WIDTH.hint, /Empty: 40% of the window\.$/)
  assert.match(MAX_HEIGHT.hint, /Empty: no limit\.$/)
})

test('LIMITS: one row per size limit, with its stored key, the drag floor, its label and its box', () => {
  assert.deepEqual(LIMITS.map(({ name, key, floor, label, inputId, fallback }) => ({ name, key, floor, label, inputId, fallback })), [
    { name: 'maxWidth', key: 'AutoRulesResizer_maxWidth', floor: 240, label: 'Max auto width', inputId: 'auto-rules-resizer-max-width', fallback: null },
    { name: 'maxHeight', key: 'AutoRulesResizer_maxHeight', floor: 112, label: 'Max auto height', inputId: 'auto-rules-resizer-max-height', fallback: null }
  ])
  assert.deepEqual(emptyLimits(), { maxWidth: null, maxHeight: null })
})

test('readLimits reads a saved limit below its floor as the floor, silently and with no copy kept aside', () => {
  for (const { name, key, floor } of LIMITS) {
    for (const value of [100, floor - 1, floor]) {
      // Saved in its envelope, as an older version with a lower floor saved it.
      const store = fakeStore({ [key]: { v: 0, data: value } })
      const { result, warnings } = quietly(() => readLimits(store))
      assert.equal(result[name], floor, `${name} ${value}`)
      assert.deepEqual(warnings, [], `${name} ${value}`)
      assert.equal(`${key}_unreadable` in store.data, false, `${name} ${value}`)
    }
  }
})

test('a paste skips and counts a limit below its floor, as the dialog refuses a typed one; the floor itself is kept', () => {
  for (const { name, key, floor } of LIMITS) {
    for (const value of [100, 0, -3, floor - 1]) {
      assert.deepEqual(readPaste(JSON.stringify({ [key]: value })), { values: {}, skipped: 1 }, `${name} ${value}`)
    }
    assert.deepEqual(readPaste(JSON.stringify({ [key]: floor })), { values: { [key]: floor }, skipped: 0 }, name)
  }
})

test('fitRulesPane: returns the font offset that took effect, which the small A cannot take under 70% of SudokuPad\'s font', () => {
  const { rules, fit } = fakePane(8000)
  const { fontOffsetPx } = fit({ fontOffsetPx: -5 })
  assert.equal(rules.style.fontSize, `${FLOOR_17_6}px`)
  assert.equal(fontOffsetPx, 0, 'the rules already sit at the floor, so five presses down changed nothing')
})

test('fitRulesPane: a dragged pane\'s font stays between 70% and 150% of SudokuPad\'s', () => {
  const short = fakePane(26)
  short.fit({ box: { w: 0, h: 300, x: 0, y: -300 } })
  assert.equal(parseFloat(short.rules.style.fontSize) <= 17.6 * 1.5, true, short.rules.style.fontSize)
  const long = fakePane(8000)
  long.fit({ box: { w: 0, h: 20, x: 0, y: -20 } })
  assert.equal(long.rules.style.fontSize, `${FLOOR_17_6}px`)
})

test('fitRulesPane: reports no end at a font between the two, and the 150% end only once the shown font is there', () => {
  assert.deepEqual(fakePane(800).fit().fontEnds, { smaller: false, larger: false })
  const { rules, fit } = fakePane(26, 1, 300)
  assert.deepEqual(fit().fontEnds, { smaller: false, larger: false })
  assert.equal(rules.style.fontSize, '26px')
  assert.deepEqual(fit({ fontOffsetPx: 1 }).fontEnds, { smaller: false, larger: true })
})

test('fitRulesPane: reports the 70% end for rules that scroll, and not once the font is raised off it', () => {
  const { fit } = fakePane(8000)
  assert.deepEqual(fit().fontEnds, { smaller: true, larger: false })
  assert.deepEqual(fit({ fontOffsetPx: 1 }).fontEnds, { smaller: false, larger: false })
})

test('fitRulesPane: in a pane dragged shorter, the offset and the end are those of the shown font, not of the undragged pane\'s', () => {
  const box = { w: 0, h: -100, x: 0, y: 100 }
  const { rules, fit } = fakePane(230, 1, 300)
  fit({ box })
  const font = parseFloat(rules.style.fontSize)
  assert.equal(font < 17.6 * 1.5 - 1, true, `the shorter pane holds a smaller font: ${font}`)
  const pressed = fit({ box, fontOffsetPx: 1 })
  assert.equal(parseFloat(rules.style.fontSize), font + 1)
  assert.equal(pressed.fontOffsetPx, 1, 'the press is kept, though the undragged pane\'s font was at 150% already')
  assert.deepEqual(pressed.fontEnds, { smaller: false, larger: false }, 'nor is the shown font at the end the undragged one reached')
  const past = fit({ box, fontOffsetPx: 40 })
  assert.equal(past.fontOffsetPx, parseFloat(rules.style.fontSize) - font, 'an offset past 150% comes back as the part that took effect')
  assert.equal(past.fontEnds.larger, true)
})

test('fitRulesPane: a drag after the A buttons changes the text only by what the dragged box calls for, as with no A press (#2043)', () => {
  for (const [name, box] of [['taller', { w: 0, h: 60, x: 0, y: -60 }], ['shorter', { w: 0, h: -60, x: 0, y: 60 }]]) {
    for (const fontOffsetPx of [-5, -2]) {
      const plain = fakePane(230, 1, 300)
      const plainUndragged = parseFloat((plain.fit(), plain.rules.style.fontSize))
      plain.fit({ box })
      const plainDragged = parseFloat(plain.rules.style.fontSize)
      const picked = fakePane(230, 1, 300)
      picked.fit({ fontOffsetPx })
      const pickedUndragged = parseFloat(picked.rules.style.fontSize)
      const { fontOffsetPx: kept } = picked.fit({ fontOffsetPx, box })
      const draggedFont = parseFloat(picked.rules.style.fontSize)
      assert.equal(draggedFont, plainDragged + fontOffsetPx, `${name} by ${fontOffsetPx}: ${pickedUndragged} px picked, then ${draggedFont} px (no A press: ${plainUndragged} -> ${plainDragged} px)`)
      assert.equal(kept, fontOffsetPx, `${name} by ${fontOffsetPx}: the picked offset is kept`)
    }
  }
})

test('fitRulesPane: a font a rounding error short of 150% is at that end', () => {
  const { fit } = fakePane(26, 1, 300)
  assert.equal(fit({ fontOffsetPx: 0.4 - 1e-9 }).fontEnds.larger, true)
})

test('fitRulesPane: a pane dragged taller grows its font past the fitted one', () => {
  const { rules, fit } = fakePane(26)
  const limits = { maxWidth: null, maxHeight: 60 }
  fit({ limits })
  const fitted = parseFloat(rules.style.fontSize)
  fit({ limits, box: { w: 0, h: 100, x: 0, y: -100 } })
  assert.equal(parseFloat(rules.style.fontSize) > fitted, true, `${rules.style.fontSize}, was ${fitted}px`)
})

test('fitRulesPane: the room is read in the pane\'s own css px, so a scaled pane does not outgrow it', () => {
  const { rules, fit } = fakePane(5000, 1.25, 0, 50)
  fit({ pageTop: 200 })
  assert.equal(rules.clientHeight, 224 + 72)
})

test('fitRulesPane: the font offset moves the font from the automatic size', () => {
  const { rules, fit } = fakePane(140)
  fit()
  const auto = parseFloat(rules.style.fontSize)
  fit({ fontOffsetPx: 2 })
  assert.equal(parseFloat(rules.style.fontSize), auto + 2)
  fit({ fontOffsetPx: -1 })
  assert.equal(parseFloat(rules.style.fontSize), auto - 1)
})

test('fitRulesPane: with no room it puts the last fit back, the controls\' move too, and says so', () => {
  const { rules, container, controls, fit } = fakePane(140, 1, 0, 364)
  const box = { w: 0, h: 30, x: 0, y: -30 }
  fit({ box })
  const fitted = { ...rules.style }
  container.getBoundingClientRect = () => ({ bottom: 0 })
  assert.equal(fit({ box }), null)
  assert.deepEqual(rules.style, fitted)
  assert.equal(controls.style.translate, '0px -30px')
})

test('fitRulesPane: rules that fit lose SudokuPad\'s empty scrollbar track, rules that still scroll keep it, and a clear gives it back', () => {
  const short = fakePane(140)
  short.fit()
  assert.equal(short.rules.style.overflowY, 'auto')
  clearFit(short.rules, short.controls)
  assert.equal(short.rules.style.overflowY, '')
  const long = fakePane(20000)
  long.fit()
  assert.equal(long.rules.style.overflowY, '', 'rules that scroll even when widened and shrunk keep SudokuPad\'s scroll')
})

test('fitRulesPane: the top and bottom padding become a transparent border as wide, which scrolled text does not pass, and a clear gives the padding back', () => {
  for (const chars of [140, 20000]) {
    const { rules, controls, fit } = fakePane(chars)
    fit()
    const held = { paddingTop: '0px', paddingBottom: '0px', borderTop: '16px solid transparent', borderBottom: '16px solid transparent' }
    assert.deepEqual({ paddingTop: rules.style.paddingTop, paddingBottom: rules.style.paddingBottom, borderTop: rules.style.borderTop, borderBottom: rules.style.borderBottom }, held, `${chars} chars`)
    clearFit(rules, controls)
    assert.deepEqual(rules.style, CLEARED)
  }
})

test('fitRulesPane: in a column SudokuPad scaled down the top padding grows until the first line starts below topClear, and the text is fitted with it', () => {
  const borderTop = (scale) => {
    const { rules, fit } = fakePane(140, scale)
    fit({ topClear: 17 })
    return rules.style.borderTop
  }
  assert.equal(borderTop(0.5), '34px solid transparent', '34 css px are 17 px on the page')
  assert.equal(borderTop(1.25), '16px solid transparent', 'SudokuPad\'s own 16 css px are 20 px on the page already')
  const { rules, fit } = fakePane(700, 0.5)
  fit({ topClear: 17 })
  assert.equal(rules.scrollHeight <= rules.clientHeight, true, `${rules.scrollHeight} px of rules in a pane of ${rules.clientHeight} px`)
  assert.equal(rules.style.overflowY, 'auto')
})

test('fitRulesPane: in a column SudokuPad scaled down the bottom padding grows until the last line ends above bottomClear, and the text is fitted with it', () => {
  const borderBottom = (scale) => {
    const { rules, fit } = fakePane(140, scale)
    fit({ bottomClear: 16 })
    return rules.style.borderBottom
  }
  assert.equal(borderBottom(0.5), '32px solid transparent', '32 css px are 16 px on the page')
  assert.equal(borderBottom(0.6), '27px solid transparent', '26.67 css px, rounded up: the browser rounds a border down')
  assert.equal(borderBottom(1.25), '16px solid transparent', 'SudokuPad\'s own 16 css px are 20 px on the page already')
  const { rules, fit } = fakePane(700, 0.5)
  fit({ bottomClear: 16 })
  assert.equal(rules.scrollHeight <= rules.clientHeight, true, `${rules.scrollHeight} px of rules in a pane of ${rules.clientHeight} px`)
})

test('fitRulesPane: a pane SudokuPad does not show (a puzzle with no rules) gets the fit and the drag taken off', () => {
  const { rules, controls, fit } = fakePane(140)
  fit({ box: { w: 0, h: 30, x: 0, y: -30 } })
  Object.defineProperty(rules, 'offsetWidth', { get: () => 0 })
  assert.equal(fit(), null)
  assert.deepEqual(rules.style, CLEARED)
  assert.equal(controls.style.translate, '')
})

test('fitRulesPane: a drag moves the controls and sets the pane\'s height', () => {
  const { rules, controls, fit } = fakePane(140, 1, 0, 364)
  fit()
  const fitted = rules.offsetHeight
  assert.deepEqual(dragOf(fit({ box: { w: 0, h: 30, x: 0, y: -30 } }).box), { w: 0, h: 30, x: 0, y: -30 })
  assert.equal(controls.style.translate, '0px -30px')
  assert.equal(rules.style.height, `${fitted + 30}px`, 'the fitted pane\'s height plus the drag, not the room under it')
})

test('fitRulesPane: a drag made in a larger window is cut back to the window it is applied in', () => {
  const { controls, fit } = fakePane(140, 1, 0, 364)
  assert.deepEqual(dragOf(fit({ box: { w: 0, h: 300, x: 0, y: -300 } }).box), { w: 0, h: 300, x: 0, y: -240 })
  assert.equal(controls.style.translate, '0px -240px')
})

test('fitRulesPane: the pane takes the page\'s spare height below the column and lifts the column only as far as the page needs', () => {
  const { rules, controls, fit } = fakePane(230, 1, 0, 10)
  assert.deepEqual(dragOf(fit({ pageTop: 0 }).box), noRulesDrag(), 'the lift is the fit\'s, not a drag')
  assert.equal(rules.scrollHeight <= rules.clientHeight, true, 'shown whole')
  assert.equal(rules.clientHeight > 224 + 10, true, `pane ${rules.clientHeight} px, more than the spare below`)
  const lift = parseFloat(controls.style.translate.split(' ')[1])
  assert.equal(Math.abs(controls.getBoundingClientRect().bottom - VIEWPORT.height) < 1, true, 'the column ends at the window\'s bottom')
  assert.equal(lift < 0, true, `lifted ${lift}`)
})

test('fitRulesPane: rules that need less than the spare below lift nothing', () => {
  const { controls, fit } = fakePane(230, 1, 0, 300)
  fit()
  assert.equal(controls.style.translate, '')
})

test('fitRulesPane: the pane never grows past the page\'s spare height: the column stays between the page\'s top and the window\'s bottom', () => {
  const { rules, controls, fit } = fakePane(5000, 1, 0, 50)
  fit({ pageTop: 200 })
  const column = controls.getBoundingClientRect()
  assert.equal(column.bottom <= VIEWPORT.height, true, `column bottom ${column.bottom}`)
  assert.equal(column.top >= 200, true, `column top ${column.top}`)
  assert.equal(rules.clientHeight, 224 + 90, 'all the spare, no more')
})

test('fitRulesPane: a max auto height holds the pane under the spare height too', () => {
  const { rules, fit } = fakePane(5000, 1, 0, 300)
  fit({ limits: { maxWidth: null, maxHeight: 250 } })
  assert.equal(rules.clientHeight, 250)
})

test('fitRulesPane: a sideways drag keeps the pane\'s grown height and the lift that keeps the column on the page', () => {
  const { rules, controls, fit } = fakePane(5000, 1, 0, 50)
  fit({ pageTop: 0, box: { w: 40, h: 0, x: -40, y: 0 } })
  assert.equal(rules.clientHeight > 224 + 50, true, `pane ${rules.clientHeight} px`)
  assert.equal(controls.getBoundingClientRect().bottom <= VIEWPORT.height, true)
  assert.match(controls.style.translate, /^-40px -/)
})

test('fitRulesPane: a sideways drag that drifts down with no room below gives the text and the height of a straight one', () => {
  for (const [name, w, fontOffsetPx] of /** @type {[name: string, w: number, fontOffsetPx: number][]} */ ([['wider', 40, 0], ['narrower', -40, 0], ['wider after the small A', 40, -3]])) {
    const shownAfter = (h) => {
      const { rules, fit } = fakePane(1000, 1, 0, 50.5)
      fit({ pageTop: 0, fontOffsetPx, box: { w, h, x: -w, y: 0 } })
      return rules.style
    }
    assert.deepEqual(shownAfter(60), shownAfter(0), name)
  }
})

test('fitRulesPane: a saved height gain under 1 px sizes the pane as none, with room below or without', () => {
  for (const pageSpare of [50, 300]) {
    const shownAfter = (h) => {
      const { rules, fit } = fakePane(1000, 1, 0, pageSpare)
      fit({ pageTop: 0, box: { w: 40, h, x: -40, y: 0 } })
      return rules.style
    }
    assert.deepEqual(shownAfter(0.5), shownAfter(0), `${pageSpare} px below`)
  }
})

test('fitRulesPane: a height gain under 1 px is handed back, so a slow drag\'s steps of less than a px add up', () => {
  const { rules, fit, height } = fakePane(5000, 1, 0, 300)
  fit()
  const fitted = height()
  let box = noRulesDrag()
  for (let step = 0; step < 4; step++) box = fit({ box: { ...box, h: box.h + 0.75, y: box.y - 0.75 } }).box
  assert.deepEqual(dragOf(box), { w: 0, h: 3, x: 0, y: -3 })
  assert.equal(rules.style.height, `${fitted + 3}px`)
})

test('fitRulesPane: a height drag adds to the grown pane, so it never shrinks it, and to the column\'s lift', () => {
  const { rules, controls, fit } = fakePane(2500, 1, 0, 50)
  fit({ pageTop: 0 })
  const grown = rules.offsetHeight
  const lift = parseFloat(controls.style.translate.split(' ')[1])
  assert.equal(grown > 224, true)
  assert.deepEqual(dragOf(fit({ pageTop: 0, box: { w: 0, h: 20, x: 0, y: -20 } }).box), { w: 0, h: 20, x: 0, y: -20 })
  assert.equal(rules.style.height, `${grown + 20}px`)
  assert.equal(controls.style.translate, `0px ${-20 + lift}px`)
})

test('fitRulesPane: the lift is measured with the width and font the fit chose', () => {
  for (const chars of [230, 400, 1500, 5000]) {
    const { controls, fit } = fakePane(chars, 1, 0, 10)
    fit({ pageTop: 0 })
    const { bottom } = controls.getBoundingClientRect()
    assert.equal(bottom <= VIEWPORT.height && bottom >= VIEWPORT.height - 1, true, `${chars} chars: the column ends at ${bottom}, the window at ${VIEWPORT.height}`)
  }
})

test('fitRulesPane: without the spare height (the refit is off) the pane keeps the room it had and the column stays put', () => {
  const { rules, controls, fit } = fakePane(5000, 1, 0, 300)
  fit({ pageTop: 0, useSpare: false })
  assert.equal(rules.clientHeight <= 224 + 8, true, `pane ${rules.clientHeight} px`)
  assert.equal(controls.style.translate, '')
})

test('clearFit: takes the fit\'s output off the pane and the controls', () => {
  const { rules, controls, fit } = fakePane(140)
  fit({ box: { w: -20, h: 30, x: 20, y: -30 } })
  assert.notEqual(controls.style.translate, '')
  clearFit(rules, controls)
  assert.deepEqual(rules.style, CLEARED)
  assert.equal(controls.style.translate, '')
})

const NO_BOX = { w: 0, h: 0, x: 0, y: 0 }
const PANE = { width: 480, height: 200 }
const MIN_PANE = { width: 240, height: 112 }

test('dragRulesBox: the top-right corner grows the pane right and up, moving the controls up', () => {
  assert.deepEqual(dragRulesBox(NO_BOX, 'ur', 40, -30, PANE, MIN_PANE), { w: 40, h: 30, x: 0, y: -30 })
})

test('dragRulesBox: the bottom-left corner grows the pane left and down, moving the controls left', () => {
  assert.deepEqual(dragRulesBox(NO_BOX, 'dl', -50, 20, PANE, MIN_PANE), { w: 50, h: 20, x: -50, y: 0 })
})

test('dragRulesBox: drags add up, and never shrink the pane under 15 x 7 rem', () => {
  const once = dragRulesBox(NO_BOX, 'ur', 40, -30, PANE, MIN_PANE)
  assert.deepEqual(dragRulesBox(once, 'ur', 10, -5, { width: 520, height: 230 }, MIN_PANE), { w: 50, h: 35, x: 0, y: -35 })
  assert.deepEqual(dragRulesBox(NO_BOX, 'ur', -900, 900, PANE, MIN_PANE), { w: -240, h: -88, x: 0, y: 88 })
  assert.deepEqual(dragRulesBox(NO_BOX, 'dl', 900, -900, PANE, MIN_PANE), { w: -240, h: -88, x: 240, y: 0 })
})

test('dragRulesBox: a pane already under the floor grows by the drag, not to the floor, and does not shrink', () => {
  const short = { width: 200, height: 80 }
  assert.deepEqual(dragRulesBox(NO_BOX, 'ur', 5, -10, short, MIN_PANE), { w: 5, h: 10, x: 0, y: -10 })
  assert.deepEqual(dragRulesBox(NO_BOX, 'dl', 5, -10, short, MIN_PANE), NO_BOX)
})

const LAYOUT = { pane: { left: 1000, right: 1592 }, column: { top: 300, bottom: 900 }, boardRight: 900, viewport: { width: 1600, height: 1000 } }

test('clampDrag: a drag inside the window and clear of the board is applied as it is', () => {
  for (const box of [NO_BOX, { w: 50, h: 40, x: -50, y: 0 }, { w: 0, h: 100, x: 0, y: -100 }]) assert.deepEqual(clampDrag(box, LAYOUT), box)
})

test('clampDrag: the pane stops at the board, and the controls column at the window\'s top and bottom', () => {
  assert.deepEqual(clampDrag({ w: 400, h: 0, x: -400, y: 0 }, LAYOUT), { w: 100, h: 0, x: -100, y: 0 }, 'left to the board')
  assert.deepEqual(clampDrag({ w: 0, h: 500, x: 0, y: -500 }, LAYOUT), { w: 0, h: 400, x: 0, y: -300 }, 'up to the window\'s top')
  assert.deepEqual(clampDrag({ w: 0, h: 600, x: 0, y: 0 }, LAYOUT), { w: 0, h: 100, x: 0, y: 0 }, 'down to the window\'s bottom')
  const short = { ...LAYOUT, pane: { left: 1000, right: 1500 } }
  assert.deepEqual(clampDrag({ w: 200, h: 0, x: 0, y: 0 }, short), { w: 92, h: 0, x: 0, y: 0 }, 'right to 8 px from the window\'s edge')
})

test('clampDrag: a shrink, which moves the controls right or down by as much, is applied as it is', () => {
  for (const box of [{ w: -60, h: 0, x: 60, y: 0 }, { w: 0, h: -40, x: 0, y: 40 }]) assert.deepEqual(clampDrag(box, LAYOUT), box)
})

test('clampDrag: a downward move the column has no room for is paid by a shrink of the pane, never left past the window\'s bottom (#1189)', () => {
  const atBottom = { ...LAYOUT, column: { top: 300, bottom: 1000 } }
  assert.deepEqual(clampDrag({ w: 0, h: 7, x: 0, y: 27 }, atBottom), { w: 0, h: -27, x: 0, y: 27 })
})

test('fitRulesPane: a shrink gives back what would run the controls column, wider than the pane, past 8 px from the window\'s edge (#899)', () => {
  const shrink = { w: -100, h: 0, x: 100, y: 0 }
  const { fit } = fakePane(140, 1, 0, 0, 1000)
  assert.deepEqual(dragOf(fit({ box: shrink }).box), { w: -40, h: 0, x: 40, y: 0 }, 'a 1000 px column at 1100 px ends 60 px past 2040')
  assert.deepEqual(dragOf(fakePane(140).fit({ box: shrink }).box), shrink, 'a column no wider than the pane keeps the whole shrink')
})

test('fitRulesPane: a shrink the pane\'s height floor holds back gives back the column\'s move, so the column stays inside the window (#1015)', () => {
  const { controls, fit, height } = fakePane(800)
  fit()
  const fitted = height()
  const shrink = { w: 0, h: -(fitted + 100), x: 0, y: fitted + 100 }
  const { box: applied } = fit({ box: shrink })
  const floor = MIN_PANE.height
  assert.deepEqual([applied.w, applied.x, Math.round(applied.h), Math.round(applied.y)], [0, 0, Math.round(floor - fitted), Math.round(fitted - floor)], 'only the shrink the pane took is kept, with the column\'s move')
  assert.equal(controls.getBoundingClientRect().bottom <= VIEWPORT.height, true, 'the column ends inside the window')
})

test('fitRulesPane: a bottom-corner shrink the floor holds back gives back height only, and moves the column nowhere (#1015)', () => {
  const { fit, height } = fakePane(800)
  fit()
  const fitted = height()
  const { box: applied } = fit({ box: { w: 0, h: -(fitted + 100), x: 0, y: 0 } })
  assert.equal(applied.y, 0, 'a column that never moved is not moved back')
  assert.equal(Math.round(applied.h), Math.round(MIN_PANE.height - fitted))
})

test('dragRulesBox: a corner the pane does not have is refused', () => {
  assert.throws(() => dragRulesBox(NO_BOX, 'ul', 1, 1, PANE, MIN_PANE), /no corner "ul"/)
})

test('draggedPane: the drag\'s deltas on the fit\'s answers, in css px, never under the floor', () => {
  const base = { width: 600, room: 200, scale: 1.25 }
  assert.deepEqual(draggedPane({ ...base, box: NO_BOX }), { width: 600, room: 200 })
  assert.deepEqual(draggedPane({ ...base, box: { w: -125, h: 50, x: 0, y: -50 } }), { width: 500, room: 240 }, 'visual px over scale')
  assert.deepEqual(draggedPane({ ...base, box: { w: -9999, h: -9999, x: 0, y: 0 } }), { width: 240, room: 112 }, '15 x 7 rem')
  assert.deepEqual(draggedPane({ ...base, width: 200, room: 60, box: { w: 10, h: 10, x: 0, y: -10 } }), { width: 208, room: 68 })
  assert.deepEqual(draggedPane({ ...base, width: 200, room: 60, box: { w: -10, h: -10, x: 0, y: 10 } }), { width: 200, room: 60 })
})

function countingStore (saved) {
  const store = fakeStore(saved)
  const writes = []
  return {
    ...store,
    writes,
    setData: (key, value) => { writes.push(['setData', key]); store.setData(key, value) },
    removeData: (key) => { writes.push(['removeData', key]); store.removeData(key) }
  }
}

test('stepSizing: a capped step saves what the fit applied; a fit that bails saves nothing and keeps the saved sizing', () => {
  const saved = { fontOffsetPx: 1, box: noRulesDrag() }
  const session = () => ({ puzzle: 'p', wanted: saved, applied: saved })
  const store = countingStore()
  const capped = session()
  stepSizing(store, capped, 'fontOffsetPx', (px) => px + 1, () => {
    capped.applied = { ...saved, fontOffsetPx: 0.5 }
    return capped.applied
  })
  assert.equal(loadSizing(store, 'p').fontOffsetPx, 0.5)
  assert.equal(capped.wanted.fontOffsetPx, 0.5)
  const writes = store.writes.length
  for (const [part, change] of /** @type {Array<[Parameters<typeof stepSizing>[2], (applied: any) => unknown]>} */ ([['fontOffsetPx', (px) => px + 1], ['box', (box) => ({ ...box, w: 30 })]])) {
    const bailed = session()
    stepSizing(store, bailed, part, change, () => null)
    assert.equal(store.writes.length, writes, `a bailed ${part} step wrote nothing`)
    assert.deepEqual(bailed.wanted, saved, `a bailed ${part} step leaves the sizing as it was`)
  }
})

test('stepSizing: a step told not to save applies the fit and keeps what it applied in `wanted`, and writes nothing', () => {
  const saved = { fontOffsetPx: 1, box: noRulesDrag() }
  const now = { puzzle: 'p', wanted: saved, applied: saved }
  const store = countingStore()
  stepSizing(store, now, 'box', (box) => ({ ...box, w: 30 }), () => {
    now.applied = { ...saved, box: { ...saved.box, w: 20 } }
    return now.applied
  }, false)
  assert.equal(now.wanted.box.w, 20)
  assert.deepEqual(store.writes, [])
})

test('watchCornerDrag: release after a move ends committed; release with no move, Escape and a lost pointer end uncommitted and stop the drag', () => {
  const ends = (act) => {
    const corner = fakeTarget()
    const win = fakeTarget()
    const moves = []
    const active = []
    const outcomes = []
    watchCornerDrag(corner, win, (dx, dy) => moves.push([dx, dy]), (on) => active.push(on), (committed) => outcomes.push(committed))
    corner.fire('pointerdown', 100, 100)
    act(win)
    win.fire('pointermove', 300, 100)
    win.fire('keydown', 0, 0, { key: 'Escape' })
    win.fire('pointerup', 0, 0)
    return { moves, active, outcomes }
  }
  assert.deepEqual(ends((win) => { win.fire('pointermove', 110, 100); win.fire('pointerup') }), { moves: [[10, 0]], active: [true, false], outcomes: [true] })
  assert.deepEqual(ends((win) => win.fire('pointerup')), { moves: [], active: [true, false], outcomes: [false] })
  assert.deepEqual(ends((win) => { win.fire('pointermove', 110, 100); win.fire('keydown', 0, 0, { key: 'Escape' }) }), { moves: [[10, 0]], active: [true, false], outcomes: [false] })
  assert.deepEqual(ends((win) => { win.fire('pointermove', 110, 100); win.fire('pointercancel') }), { moves: [[10, 0]], active: [true, false], outcomes: [false] })
  assert.deepEqual(ends((win) => { win.fire('keydown', 0, 0, { key: 'a' }); win.fire('pointermove', 110, 100); win.fire('pointerup') }).outcomes, [true], 'another key does nothing')
})

test('saveSizing and loadSizing: a puzzle never resized starts at the default, and another puzzle does not inherit a resized one', () => {
  const store = fakeStore()
  assert.deepEqual(loadSizing(store, 'puzzle-a'), noSizing())
  saveSizing(store, 'puzzle-a', { fontOffsetPx: 2, box: { w: 40, h: 0, x: 0, y: 0 } })
  assert.deepEqual(loadSizing(store, 'puzzle-b'), noSizing())
  saveSizing(store, 'puzzle-b', noSizing())
  assert.deepEqual(Object.keys(store.data).filter((k) => k !== SIZING_INDEX_KEY), [`${SIZING_KEY_PREFIX}puzzle-a`], 'the untouched puzzle saves nothing')
})

test('savePart: saves the one part over the sizing as saved now, so the part another tab saved since is kept', () => {
  const store = fakeStore()
  const box = { w: 40, h: 0, x: 0, y: 0 }
  saveSizing(store, 'puzzle-a', { fontOffsetPx: 4, box: noRulesDrag() })
  savePart(store, 'puzzle-a', 'box', { fontOffsetPx: 0, box })
  assert.deepEqual(loadSizing(store, 'puzzle-a'), { fontOffsetPx: 4, box }, 'the drag, with the text size kept')
  savePart(store, 'puzzle-a', 'fontOffsetPx', { fontOffsetPx: -2, box: noRulesDrag() })
  assert.deepEqual(loadSizing(store, 'puzzle-a'), { fontOffsetPx: -2, box }, 'the text size, with the drag kept')
  savePart(store, 'puzzle-a', 'box', { fontOffsetPx: 0, box: noRulesDrag() })
  savePart(store, 'puzzle-a', 'fontOffsetPx', { fontOffsetPx: 0, box: noRulesDrag() })
  assert.equal(store.getData(`${SIZING_KEY_PREFIX}puzzle-a`), null, 'both parts at the default save nothing')
})

test('saveSizing: the stored shape is { nudgePx, box } in its envelope, so a sizing saved by 0.7.0 still reads', () => {
  const store = fakeStore()
  saveSizing(store, 'puzzle-a', { fontOffsetPx: -3, box: { w: 0, h: 25, x: 0, y: -25 } })
  assert.deepEqual(store.data, { [`${SIZING_KEY_PREFIX}puzzle-a`]: { v: 0, data: { nudgePx: -3, box: { w: 0, h: 25, x: 0, y: -25 } } }, [SIZING_INDEX_KEY]: ['puzzle-a'] })
  const reloaded = fakeStore(JSON.parse(JSON.stringify(store.data)))
  assert.deepEqual(loadSizing(reloaded, 'puzzle-a'), { fontOffsetPx: -3, box: { w: 0, h: 25, x: 0, y: -25 } }, 'a fresh store over the same data, as after a reload')
})

test('loadSizing: a drag is read with the base saved with it, and without one that cannot be read or was never saved', () => {
  const drag = { w: 0, h: 25, x: 0, y: -25 }
  const base = {
    left: 1000,
    top: 300.5,
    width: 480,
    height: 200.25,
    boardRight: 900,
    own: { width: 480, height: 150 },
    column: { left: 1000, top: 240, width: 480, height: 600 },
    window: { width: 2048, height: 1064 },
    limits: { maxWidth: null, maxHeight: 300 }
  }
  const store = fakeStore()
  const reread = (box) => {
    saveSizing(store, 'puzzle-a', { fontOffsetPx: 0, box })
    return loadSizing(fakeStore(JSON.parse(JSON.stringify(store.data))), 'puzzle-a').box
  }
  assert.deepEqual(reread({ ...drag, base }), { ...drag, base })
  assert.deepEqual(reread(drag), drag)
  for (const broken of [{ width: null }, { own: { width: 0, height: 150 } }, { column: undefined }, { window: 'wide' }, { limits: null }, { limits: { maxWidth: null } }, { limits: { maxWidth: 'wide', maxHeight: null } }]) {
    assert.deepEqual(reread({ ...drag, base: { ...base, ...broken } }), drag, JSON.stringify(broken))
  }
})

test('saveBase: a dragged pane\'s new base is saved with its drag and the stored text size; a pane not dragged, and a drag another tab changed, are left alone', () => {
  const base = { left: 1, top: 2, width: 480, height: 200, boardRight: 900, own: { width: 480, height: 150 }, column: { left: 1, top: 2, width: 3, height: 4 }, window: { width: 5, height: 6 }, limits: { maxWidth: null, maxHeight: null } }
  const drag = { w: 0, h: 25, x: 0, y: -25 }
  const saved = (stored, wanted) => {
    const store = fakeStore()
    saveSizing(store, 'puzzle-a', { fontOffsetPx: 2, box: stored })
    saveBase(store, { puzzle: 'puzzle-a', wanted: { fontOffsetPx: 0, box: wanted }, applied: { fontOffsetPx: 0, box: { ...wanted, base } } })
    return loadSizing(store, 'puzzle-a')
  }
  assert.deepEqual(saved(drag, drag), { fontOffsetPx: 2, box: { ...drag, base } })
  assert.deepEqual(saved(noRulesDrag(), noRulesDrag()), { fontOffsetPx: 2, box: noRulesDrag() })
  assert.deepEqual(saved({ ...drag, h: 40 }, drag), { fontOffsetPx: 2, box: { ...drag, h: 40 } })
})

test('saveSizing: a sizing already saved as it is, or a default with no key, writes nothing', () => {
  const store = countingStore()
  const sizing = { fontOffsetPx: 1, box: { w: 10, h: 0, x: 0, y: 0 } }
  saveSizing(store, 'puzzle-a', sizing)
  saveSizing(store, 'puzzle-a', { ...sizing, box: { ...sizing.box } })
  saveSizing(store, 'puzzle-b', noSizing())
  assert.deepEqual(store.writes, [['setData', `${SIZING_KEY_PREFIX}puzzle-a`], ['setData', SIZING_INDEX_KEY]])
  saveSizing(store, 'puzzle-a', noSizing())
  assert.deepEqual(store.writes.slice(-2), [['removeData', `${SIZING_KEY_PREFIX}puzzle-a`], ['removeData', SIZING_INDEX_KEY]], 'back to the default removes the key and its index entry, and the index once it is empty')
})

test('saveSizing and loadSizing: a font offset stopped at the floor or cap, a fraction of a px, survives a reload', () => {
  const fontOffsetPx = offsetFontPx(12, -1, 16) - 12
  assert.equal(Number.isInteger(fontOffsetPx), false, `offset ${fontOffsetPx}`)
  const store = fakeStore()
  saveSizing(store, 'puzzle-a', { fontOffsetPx, box: noRulesDrag() })
  const reloaded = fakeStore(JSON.parse(JSON.stringify(store.data)))
  const { result, warnings } = quietly(() => loadSizing(reloaded, 'puzzle-a'))
  assert.deepEqual(warnings, [])
  assert.deepEqual(result, { fontOffsetPx, box: noRulesDrag() })
})

test('loadSizing: an unreadable saved sizing is kept aside and the puzzle starts at the default', () => {
  const box = { w: 10, h: 0, x: 0, y: 0 }
  /** @type {Array<[string, unknown]>} */
  const unreadable = [
    ['an offset that is no number', { nudgePx: '1', box }],
    ['an offset that is null', { nudgePx: null, box }],
    ['no box', { nudgePx: 1 }],
    ['a box side that is no number', { nudgePx: 1, box: { ...box, h: '2' } }]
  ]
  for (const [why, data] of unreadable) {
    const bad = { v: 0, data }
    const store = fakeStore({ [`${SIZING_KEY_PREFIX}puzzle-x`]: bad })
    const { result, warnings } = quietly(() => loadSizing(store, 'puzzle-x'))
    assert.deepEqual(result, noSizing(), why)
    assert.deepEqual(store.data[`${SIZING_KEY_PREFIX}puzzle-x_unreadable`], bad, why)
    assert.equal(warnings.length, 1, why)
  }
})

test('isLandscape: SudokuPad\'s own rule, the game area wider than it is tall', () => {
  assert.equal(isLandscape({ width: 1200, height: 860 }), true)
  assert.equal(isLandscape({ width: 600, height: 860 }), false)
  assert.equal(isLandscape({ width: 860, height: 860 }), false, 'square is portrait, as SudokuPad has it')
})

test('makeTrailing: runs once, the given time after the last call', () => {
  const pending = []
  let runs = 0
  const schedule = (fn, ms) => { pending.push({ fn, ms, live: true }); return pending.length - 1 }
  const cancel = (n) => { if (n !== null) pending[n].live = false }
  const trailing = makeTrailing(() => runs++, 100, schedule, cancel)
  trailing()
  trailing()
  trailing()
  assert.deepEqual(pending.map((p) => [p.ms, p.live]), [[100, false], [100, false], [100, true]])
  for (const p of pending) if (p.live) p.fn()
  assert.equal(runs, 1)
})

/** @returns {HTMLElement & PageWindow & { fire: (type: string, x?: number, y?: number, extra?: object) => void }} */
function fakeTarget () {
  const listeners = {}
  return /** @type {ReturnType<typeof fakeTarget>} */ (/** @type {unknown} */ ({
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn) },
    removeEventListener: (type, fn) => { listeners[type] = (listeners[type] || []).filter((f) => f !== fn) },
    fire: (type, x, y, extra = {}) => { for (const fn of [...(listeners[type] || [])]) fn({ type, clientX: x, clientY: y, button: 0, buttons: 1, preventDefault () {}, stopPropagation () {}, ...extra }) }
  }))
}

test('watchCornerDrag: follows move and release on the window, so a fast drag past the corner holds', () => {
  const corner = fakeTarget()
  const win = fakeTarget()
  const moves = []
  const active = []
  watchCornerDrag(corner, win, (dx, dy) => moves.push([dx, dy]), (on) => active.push(on))
  win.fire('pointermove', 5, 5)
  assert.deepEqual(moves, [], 'no drag before pointerdown')
  corner.fire('pointerdown', 100, 100)
  win.fire('pointermove', 130, 90)
  win.fire('pointermove', 140, 95)
  assert.deepEqual(moves, [[30, -10], [10, 5]])
  win.fire('pointerup', 140, 95)
  win.fire('pointermove', 200, 200)
  assert.equal(moves.length, 2, 'released: later moves are ignored')
  assert.deepEqual(active, [true, false])
})

test('watchCornerDrag: vertical drift under 4 px from the press is ignored, and past it all of the vertical movement counts', () => {
  const corner = fakeTarget()
  const win = fakeTarget()
  const moves = []
  watchCornerDrag(corner, win, (dx, dy) => moves.push([dx, dy]), () => {})
  corner.fire('pointerdown', 100, 100)
  win.fire('pointermove', 110, 102)
  win.fire('pointermove', 120, 103)
  assert.deepEqual(moves, [[10, 0], [10, 0]], 'drift of 3 px')
  win.fire('pointermove', 130, 104)
  win.fire('pointermove', 130, 110)
  assert.deepEqual(moves.slice(2), [[10, 4], [0, 6]], 'at 4 px the whole 4 px counts, then each move')
})

test('copiedSettings: both limits in force, null for an empty box', () => {
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore())), { [MAX_WIDTH_KEY]: null, [MAX_HEIGHT_KEY]: null })
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ [MAX_WIDTH_KEY]: 700, [MAX_HEIGHT_KEY]: 500, Other_key: 1 }))), { [MAX_WIDTH_KEY]: 700, [MAX_HEIGHT_KEY]: 500 })
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ [MAX_HEIGHT_KEY]: 500 }))), { [MAX_WIDTH_KEY]: null, [MAX_HEIGHT_KEY]: 500 })
})

test('pastedSettings: a whole number of pixels at or above its floor, or null, is kept; anything else is skipped and counted, other keys are ignored', () => {
  assert.deepEqual(readPaste(JSON.stringify({ [MAX_WIDTH_KEY]: 700, [MAX_HEIGHT_KEY]: null, DarkPage_color: '#ffffff' })), { values: { [MAX_WIDTH_KEY]: 700, [MAX_HEIGHT_KEY]: null }, skipped: 0 })
  assert.deepEqual(readPaste(JSON.stringify({ [MAX_WIDTH_KEY]: 700.4, [MAX_HEIGHT_KEY]: 'tall' })), { values: {}, skipped: 2 })
  assert.deepEqual(readPaste(JSON.stringify({ [MAX_WIDTH_KEY]: true, [MAX_HEIGHT_KEY]: -3 })), { values: {}, skipped: 2 })
})

const completeSudokuPad = () => ({
  Framework: { getApp () {}, app: { puzzle: { getRules () {} }, resize () {} }, addSetting () {}, showDialog () {}, closeDialog () {}, getData () {}, setData () {}, removeData () {} }
})

test('Auto Rules Resizer declares each SudokuPad internal it calls, and a complete SudokuPad lacks none', () => {
  assert.deepEqual(lackingInternals(FEATURES, completeSudokuPad()), new Map())
})

test('without one internal, only the features that need it are lacking: getApp holds off the fits and the refit', () => {
  /** @type {Array<[string, (r: ReturnType<typeof completeSudokuPad>) => void, string[]]>} */
  const removals = [
    ['Framework.app.puzzle.getRules', (r) => { delete r.Framework.app.puzzle.getRules }, ['sets']],
    ['Framework.app.resize', (r) => { delete r.Framework.app.resize }, ['refit']],
    ...['addSetting', 'showDialog', 'closeDialog'].map(/** @returns {[string, (r: any) => void, string[]]} */ (name) => [`Framework.${name}`, (r) => { delete r.Framework[name] }, ['settings']]),
    ['Framework.getData', (r) => { delete r.Framework.getData }, ['sizing', 'savedMaxSize', 'welcomeBar']],
    ['Framework.setData', (r) => { delete r.Framework.setData }, ['sizing', 'welcomeBar', 'settings']],
    ['Framework.removeData', (r) => { delete r.Framework.removeData }, ['sizing', 'settings']]
  ]
  for (const [internal, remove, feature] of removals) {
    const roots = completeSudokuPad()
    remove(roots)
    assert.deepEqual(lackingInternals(FEATURES, roots), new Map([[internal, feature]]), internal)
  }
  const noPuzzle = completeSudokuPad()
  delete noPuzzle.Framework.app.puzzle
  assert.deepEqual(lackingInternals(FEATURES, noPuzzle), new Map([['Framework.app.puzzle', ['fit']], ['Framework.app.puzzle.getRules', ['sets']]]))
  const roots = completeSudokuPad()
  delete roots.Framework.getApp
  assert.deepEqual(lackingInternals(FEATURES, roots), new Map([['Framework.getApp', ['fit', 'refit', 'sets']]]))
})

function startWith (framework) {
  const inBody = []
  const element = () => {
    const el = { style: {}, children: [], textContent: '', attributes: {}, classList: { toggle () {} }, setAttribute (name, value) { el.attributes[name] = value }, addEventListener () {}, append (...kids) { el.children.push(...kids) }, insertBefore (kid) { el.children.push(kid) }, getAttribute: (name) => el.attributes[name] ?? null, querySelector: () => element(), querySelectorAll: () => [], appendChild (kid) { el.children.push(kid) }, remove () { el.removed = true } }
    return el
  }
  const textOf = (el) => el.textContent + el.children.map(textOf).join('')
  const document = {
    createElement: element,
    head: { appendChild () {} },
    addEventListener () {},
    body: { append: (el) => inBody.push(el), appendChild () {}, classList: { toggle () {} } },
    documentElement: { outerHTML: '' },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => []
  }
  const { warnings } = startScript(scriptFromSrc('auto-rules-resizer.user.js'), { document, window: { addEventListener () {} }, Framework: framework })
  const [bar] = inBody.flatMap((host) => host.children).filter((el) => el.attributes['data-script'] === 'auto-rules-resizer' && !el.removed)
  return { warnings, bar: bar ? textOf(bar) : null }
}

test('a Framework without getApp turns the fit and the refit off with one warning naming getApp, the bar names them, and the settings entry is still added', () => {
  const entries = []
  const framework = { addSetting: (setting) => entries.push(setting.name), showDialog () {}, closeDialog () {}, getData: () => null, setData () {}, removeData () {} }
  const page = startWith(framework)
  assert.deepEqual(page.warnings, ['auto-rules-resizer: rules fit, rules refit, fit to every set of rules skipped because SudokuPad has no Framework.getApp'])
  assert.match(page.bar, /^Auto Rules Resizer: rules fit, rules refit, fit to every set of rules are off because SudokuPad changed\.Check for an updateReport/)
  assert.deepEqual(entries, ['rulesresizer'])
})

test('saved values SudokuPad cannot read turn off the features that read them at startup: the settings entry is still added', () => {
  const entries = []
  const framework = { addSetting: (setting) => entries.push(setting.name), showDialog () {}, closeDialog () {}, getData: () => { throw new Error('denied') }, setData () {}, removeData () {} }
  const page = startWith(framework)
  assert.match(page.bar, /^Auto Rules Resizer: rules fit, rules refit, fit to every set of rules, saved max size, welcome bar are off because SudokuPad changed\.Check for an updateReport/)
  assert.deepEqual(entries, ['rulesresizer'])
})

test('credit: // comment lines right after the header name Nell Gwyn and SudokuPad-ResizeRules, outside the header, spelled "Gwyn"', () => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'auto-rules-resizer', 'header.txt'), 'utf8')
  const end = source.indexOf('// ==/UserScript==')
  assert.ok(end > 0, 'the header end is found')
  const between = source.slice(end + '// ==/UserScript=='.length).trim().split('\n').filter(l => l.trim() !== '')
  assert.ok(between.every(l => l.startsWith('//')), 'everything after the header is a // comment')
  const credit = between.join('\n')
  assert.match(credit, /Nell Gwyn/)
  assert.match(credit, /SudokuPad-ResizeRules 0\.1\.5/)
  assert.doesNotMatch(source.slice(0, end), /Nell|ResizeRules/)
  assert.match(source, /^\/\/ @author\s+ChinStrap$/m)
  assert.doesNotMatch(source, /Gwyn{2}/)
})

const saveEnvelopedSizing = (saved, p) => { saved[SIZING_KEY_PREFIX + p] = { v: 0, data: { nudgePx: 1, box: { w: 0, h: 0, x: 0, y: 0 } } } }
const sized = { fontOffsetPx: 1, box: noRulesDrag() }
const pids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)
const sizedStore = (n) => {
  const saved = {}
  const store = fakeStore(saved)
  for (const puzzle of pids(n)) saveSizing(store, puzzle, sized)
  return { saved, store }
}

test('saveSizing: the 51st puzzle\'s sizing removes the oldest puzzle\'s and keeps the other 50', () => {
  const { saved, store } = sizedStore(50)
  saveSizing(store, 'p51', sized)
  assert.deepEqual(saved[SIZING_INDEX_KEY], pids(51).slice(1))
  assert.deepEqual(Object.keys(saved).filter((k) => k !== SIZING_INDEX_KEY).sort(), pids(51).slice(1).map((p) => SIZING_KEY_PREFIX + p).sort())
})

test('openSizing: opening an old puzzle moves it to the newest end, so the next new puzzle removes the one after it', () => {
  const { saved, store } = sizedStore(50)
  assert.deepEqual(openSizing(store, 'p1'), sized)
  assert.equal(saved[SIZING_INDEX_KEY].at(-1), 'p1')
  saveSizing(store, 'p51', sized)
  assert.equal(SIZING_KEY_PREFIX + 'p1' in saved, true)
  assert.equal(SIZING_KEY_PREFIX + 'p2' in saved, false)
})

test('openSizing: a puzzle with no saved sizing writes nothing', () => {
  const { saved, store } = sizedStore(2)
  const before = structuredClone(saved)
  assert.deepEqual(openSizing(store, 'other'), noSizing())
  assert.deepEqual(saved, before)
})

test('saveSizing: a default sizing removes the puzzle from the index as well as its key', () => {
  const { saved, store } = sizedStore(3)
  saveSizing(store, 'p2', noSizing())
  assert.deepEqual(saved[SIZING_INDEX_KEY], ['p1', 'p3'])
  assert.equal(SIZING_KEY_PREFIX + 'p2' in saved, false)
})

test('adoptSizings: sizings saved before the index existed are indexed on the first run and keep their data', () => {
  const saved = {}
  const old = fakeStore(saved)
  saveSizing(old, 'a', sized)
  saveSizing(old, 'b', sized)
  delete saved[SIZING_INDEX_KEY]
  saveEnvelopedSizing(saved, 'a_unreadable')
  const keys = ['unrelated', 'svencodes_' + SIZING_KEY_PREFIX + 'a', 'svencodes_' + SIZING_KEY_PREFIX + 'a', 'svencodes_' + SIZING_KEY_PREFIX + 'b', 'svencodes_' + SIZING_KEY_PREFIX + 'a_unreadable']
  const before = structuredClone(saved)
  adoptSizings(old, keys)
  assert.deepEqual(saved[SIZING_INDEX_KEY], ['a', 'b'])
  assert.deepEqual({ ...saved, [SIZING_INDEX_KEY]: undefined }, { ...before, [SIZING_INDEX_KEY]: undefined })
  assert.deepEqual(openSizing(old, 'a'), sized)
})

test('adoptSizings: an existing index is left alone', () => {
  const { saved, store } = sizedStore(2)
  saveEnvelopedSizing(saved, 'zzz')
  adoptSizings(store, [SIZING_KEY_PREFIX + 'zzz'])
  assert.deepEqual(saved[SIZING_INDEX_KEY], ['p1', 'p2'])
})

test('adoptSizings: more than 50 adopted sizings are trimmed to 50 by the next save, none lost before it', () => {
  const saved = {}
  const store = fakeStore(saved)
  for (const p of pids(52)) saveEnvelopedSizing(saved, p)
  adoptSizings(store, pids(52).map((p) => SIZING_KEY_PREFIX + p))
  assert.equal(saved[SIZING_INDEX_KEY].length, 52)
  saveSizing(store, 'p53', sized)
  assert.equal(saved[SIZING_INDEX_KEY].length, 50)
  assert.equal(Object.keys(saved).filter((k) => k.startsWith(SIZING_KEY_PREFIX)).length, 50)
})

for (const [name, saved, act, after] of /** @type {Array<[string, boolean, (store: ReturnType<typeof fakeStore>) => unknown, boolean]>} */ ([
  ['a save', false, (store) => saveSizing(store, 'puzzle-a', sized), true],
  ['openSizing', true, (store) => openSizing(store, 'puzzle-a'), true],
  ['a reset to the default', true, (store) => saveSizing(store, 'puzzle-a', noSizing()), false]
])) {
  test(`${name} with a malformed index keeps it aside and goes on`, () => {
    for (const bad of ['x', [1, 2], { v: 0, data: 'x' }]) {
      const data = { [SIZING_INDEX_KEY]: bad }
      if (saved) saveEnvelopedSizing(data, 'puzzle-a')
      const store = fakeStore(data)
      const { warnings } = quietly(() => act(store))
      assert.deepEqual(loadSizing(store, 'puzzle-a'), after ? sized : noSizing(), JSON.stringify(bad))
      assert.equal(SIZING_KEY_PREFIX + 'puzzle-a' in data, after, JSON.stringify(bad))
      if (after) assert.deepEqual(data[SIZING_INDEX_KEY], ['puzzle-a'], JSON.stringify(bad))
      assert.deepEqual(data[`${SIZING_INDEX_KEY}_unreadable`], bad, JSON.stringify(bad))
      assert.equal(warnings.length, 1, warnings.join('\n'))
    }
  })
}

test('watchCornerDrag: a right press starts no drag, and a second press while one is under way stacks nothing', () => {
  const corner = fakeTarget()
  const win = fakeTarget()
  const moves = []
  const active = []
  const outcomes = []
  watchCornerDrag(corner, win, (dx, dy) => moves.push([dx, dy]), (on) => active.push(on), (committed) => outcomes.push(committed))
  corner.fire('pointerdown', 100, 100, { button: 2, buttons: 2 })
  win.fire('pointermove', 110, 100, { buttons: 2 })
  assert.deepEqual([moves, active], [[], []])
  corner.fire('pointerdown', 100, 100)
  corner.fire('pointerdown', 150, 150)
  win.fire('pointermove', 110, 100)
  assert.deepEqual(moves, [[10, 0]], 'the second press changed nothing: one listener, the first press\'s origin')
  win.fire('pointerup')
  assert.deepEqual([active, outcomes], [[true, false], [true]])
})

test('watchCornerDrag: a move with no button held, and a window blur, end the drag uncommitted', () => {
  for (const lose of [(win) => win.fire('pointermove', 120, 100, { buttons: 0 }), (win) => win.fire('blur')]) {
    const corner = fakeTarget()
    const win = fakeTarget()
    const moves = []
    const active = []
    const outcomes = []
    watchCornerDrag(corner, win, (dx, dy) => moves.push([dx, dy]), (on) => active.push(on), (committed) => outcomes.push(committed))
    corner.fire('pointerdown', 100, 100)
    win.fire('pointermove', 110, 100)
    lose(win)
    win.fire('pointermove', 200, 100)
    win.fire('pointerup')
    win.fire('blur')
    assert.deepEqual([moves, active, outcomes], [[[10, 0]], [true, false], [false]])
    corner.fire('pointerdown', 100, 100)
    win.fire('pointerup')
    assert.deepEqual(active, [true, false, true, false], 'a later press starts a drag again')
  }
})

test('resetSizeIn: the success line only when the restore ran; the fit off, throwing, a throw its own fit caught, or the saved sizing off, an error and the off note', () => {
  const { createGuard } = require('../lib/sudokupad.js')
  const make = () => {
    const status = { textContent: '', dataset: {} }
    const note = { textContent: '' }
    const dialog = /** @type {any} */ ({ querySelector: (selector) => selector === '[data-role="settings-status"]' ? status : note })
    return { dialog, status, note }
  }
  const run = (restore, { startOff = false } = {}) => quietly(() => {
    const guard = createGuard({ script: 'arr', name: 'ARR', version: '1', features: { fit: { label: 'rules fit', needs: {} }, sizing: { label: 'saved sizing', needs: {} } } })
    const rulesFit = guard.features.fit
    const savedSizing = guard.features.sizing
    if (startOff) rulesFit.skip(new Error('gone'))
    const ui = make()
    resetSizeIn(ui.dialog, { rulesFit, savedSizing, guard, restoreSizing: () => restore(rulesFit, savedSizing, guard) })
    return ui
  }).result
  const ok = run(() => {})
  assert.deepEqual([ok.status.textContent, ok.status.dataset.tone, ok.note.textContent], ['This puzzle\'s size was reset.', undefined, ''])
  // The saved size could not be removed: the sizing store's own `removeData` throws, which turns that feature off and leaves the fit on (#2213).
  const removeThrows = (fit, sizing, guard) => {
    const global = /** @type {any} */ (globalThis)
    const saved = global.Framework
    global.Framework = { removeData: () => { throw new Error('removeData threw') } }
    try { guard.storeFor(sizing).removeData('key') } finally { global.Framework = saved }
  }
  /** @type {[ReturnType<typeof run>, RegExp][]} */
  const failures = [
    [run(() => {}, { startOff: true }), /rules fit/],
    [run(() => { throw new Error('no') }), /rules fit/],
    [run((fit) => fit.run(() => { throw new Error('inner fit') })), /rules fit/],
    [run(removeThrows), /saved sizing/]
  ]
  for (const [bad, feature] of failures) {
    assert.equal(bad.status.dataset.tone, 'error')
    assert.doesNotMatch(bad.status.textContent, /was reset/)
    assert.match(bad.note.textContent, feature)
  }
})

// One long tick does not reach a timer set inside a callback, so time passes 100 ms at a time.
const pass = (t, ms) => { for (let left = ms; left > 0; left -= 100) t.mock.timers.tick(Math.min(100, left)) }

/** @param {(log: { steps: number, ends: number }) => boolean} [grayed] */
function heldButton (grayed = () => false) {
  /** @type {any} */
  const button = fakeTarget()
  button.getBoundingClientRect = () => ({ left: 90, right: 110, top: 90, bottom: 110 })
  const win = fakeTarget()
  const log = { steps: 0, ends: 0 }
  watchFontHold(button, win, () => { log.steps++ }, () => { log.ends++ }, () => grayed(log))
  return { button, win, log }
}

test('watchFontHold: a press steps at once, 300 ms later it steps every 100 ms, and a release ends the hold once', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { button, win, log } = heldButton()
  button.fire('pointerdown', 100, 100)
  assert.equal(log.steps, 1, 'at once')
  pass(t, 299)
  assert.equal(log.steps, 1, 'not before the pause')
  t.mock.timers.tick(1)
  assert.equal(log.steps, 2, 'the pause is over')
  t.mock.timers.tick(100)
  t.mock.timers.tick(100)
  assert.equal(log.steps, 4, 'every 100 ms')
  assert.equal(log.ends, 0)
  win.fire('pointerup')
  pass(t, 1000)
  assert.deepEqual(log, { steps: 4, ends: 1 }, 'no step after the release, and one end')
})

test('watchFontHold: a short press is one step and one end', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { button, win, log } = heldButton()
  button.fire('pointerdown', 100, 100)
  t.mock.timers.tick(100)
  win.fire('pointerup')
  pass(t, 1000)
  assert.deepEqual(log, { steps: 1, ends: 1 })
})

test('watchFontHold: the pointer moving off the button, a cancelled pointer and a window blur each end the hold; a move that stays on it, or a repeat of the last place, does not', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  for (const [type, x, y] of /** @type {[string, number?, number?][]} */ ([['pointermove', 100, 140], ['pointercancel'], ['blur']])) {
    const held = heldButton()
    held.button.fire('pointerdown', 100, 100)
    pass(t, 500)
    held.win.fire('pointermove', 105, 105)
    held.win.fire('pointermove', 105, 105)
    const before = held.log.steps
    held.win.fire(type, x, y)
    pass(t, 1000)
    assert.deepEqual(held.log, { steps: before, ends: 1 }, type)
  }
  /** @type {any} */
  const still = heldButton() // the bar carried off from under a still pointer, then the browser's own move at the same place
  still.button.getBoundingClientRect = () => ({ left: 90, right: 110, top: 50, bottom: 70 })
  still.button.fire('pointerdown', 100, 100)
  still.win.fire('pointermove', 100, 100)
  pass(t, 500)
  still.win.fire('pointermove', 103, 102)
  pass(t, 500)
  assert.deepEqual([still.log.ends, still.log.steps > 1], [0, true], 'a hand\'s drift of a few px off the moved button ends nothing')
  still.win.fire('pointermove', 100, 130)
  assert.equal(still.log.ends, 1, 'a move of 30 px does')
})

test('watchFontHold: a press on a grayed button, or on another mouse button, does nothing; a button that grays during the hold ends it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const grayed = heldButton(() => true)
  grayed.button.fire('pointerdown', 100, 100)
  pass(t, 1000)
  assert.deepEqual(grayed.log, { steps: 0, ends: 0 })
  const right = heldButton()
  right.button.fire('pointerdown', 0, 0, { button: 2, buttons: 2 })
  pass(t, 1000)
  assert.deepEqual(right.log, { steps: 0, ends: 0 })
  const toTheEnd = heldButton((log) => log.steps >= 3)
  toTheEnd.button.fire('pointerdown', 100, 100)
  pass(t, 1000)
  assert.deepEqual(toTheEnd.log, { steps: 3, ends: 1 }, 'the third step grayed it: the repeat stops')
})

test('watchFontHold: a button that grays at the first step, or at the 300 ms step, ends the hold once with no more steps', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  for (const at of [1, 2]) {
    const { button, log } = heldButton((l) => l.steps >= at)
    button.fire('pointerdown', 100, 100)
    pass(t, 1000)
    assert.deepEqual(log, { steps: at, ends: 1 }, `grayed after step ${at}`)
  }
})

test('watchFontHold: a second press while one is held stacks no second repeat', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const { button, win, log } = heldButton()
  button.fire('pointerdown', 100, 100)
  button.fire('pointerdown', 100, 100)
  pass(t, 400)
  assert.equal(log.steps, 3, 'one step at the press, then at 300 and 400')
  win.fire('pointerup')
  assert.equal(log.ends, 1)
})

test('watchHover: the body wears the hover class while the pointer is over the pane, a corner or the font bar, and loses it anywhere else or out of the window', () => {
  const listeners = {}
  const classes = new Set()
  const doc = {
    body: { classList: { toggle: (name, on) => { classes[on ? 'add' : 'delete'](name) } } },
    addEventListener: (type, fn) => { listeners[type] = fn }
  }
  watchHover(/** @type {any} */ (doc))
  const over = (matches) => listeners.mouseover({ target: { closest: (selector) => (matches && selector.split(', ').includes(matches) ? {} : null) } })
  over('.puzzle-rules')
  assert.ok(classes.has(HOVER_CLASS), 'the pane')
  over(`.${CLASS_PREFIX}corner`)
  assert.ok(classes.has(HOVER_CLASS), 'a corner, the pointer moving from the pane')
  over(`#${FONT_BAR_ID}`)
  assert.ok(classes.has(HOVER_CLASS), 'the font bar')
  over(null)
  assert.ok(!classes.has(HOVER_CLASS), 'the board')
  over('.puzzle-rules')
  listeners.mouseout({ relatedTarget: {} })
  assert.ok(classes.has(HOVER_CLASS), 'a move to another element is the next mouseover\'s to judge')
  listeners.mouseout({ relatedTarget: null })
  assert.ok(!classes.has(HOVER_CLASS), 'out of the window')
})
