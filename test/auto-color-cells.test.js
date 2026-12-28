'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { saveEnveloped, loadEnveloped } = require('../lib/store.js')
const { failEachListener, assertDialogListenersGuarded, openSettingsDialog, throwingEvent } = require('./broken-sudokupad.js')
const { fakeStore, quietly } = require('./fake-store.js')
const { withScript, withoutPath } = require('./unit-start.js')
const pageGlobals = /** @type {{ Framework?: unknown }} */ (global)
const { mergeProfiles, restoredColoring, strippedGivens, replayFromOpening, createColorSpans, readSavedColors, createModeHistory, withCellProfile, openingDraft, reduceDraft, FEATURES, copiedSettings, READERS, installButton, buttonLabel, colorSteps, planCellColors, groupKeys, isEntryAction, entrySignature, changedIndices, pressedMode, modeWord, startingMode, storedMode, readCentreMarks, toPlanCell, enteredIndices, setDigitGroup, strokeKey, paintDigit, canonicalGroups, startingBrush, rowAfterKey, gridTarget, normalizeGroups, stateFromStored, withAddedPreloads, copyProfile, renameProfile, deleteProfile, moveProfile, indexAfterDelete, indexAfterMove, setActive, setProfileGroups, activeGroups, cellChips, renderPulldowns, dropIndex, asideOf, planSwitch, profileOfBoard, iconHtml, renderChips, renderProfiles, renderMenu, isVisibleColor, layoutPages, layoutColors, readPalette, PAGE_COLUMNS, initialPage, renderEditor, unreadableSlots, swatchWithKey, STYLE_CSS, PRELOADS, MAX_PROFILES, MAX_NAME_LENGTH } = require('../src/auto-color-cells/auto-color-cells.js')
const { parseColor } = require('../lib/color-math.js')
const { palettePages } = require('../lib/palette.js')
const { pastedSettings } = require('../lib/settings-dialog.js')
const { lackingInternals } = require('../lib/sudokupad.js')
const { scriptFromSrc } = require('./script-from-src.js')
const { mockApp } = require('./auto-color-cells-board.js')

const readPaste = (text) => pastedSettings(text, READERS)

const groups = [{ key: 'a', digits: ['1', '2'] }, { key: 'b', digits: ['3'] }]
const planCellOf = (cell = {}) => ({ fogged: false, given: '', value: '', colours: [], centre: [], ...cell })
const plan = (cells, g = groups) => planCellColors(cells.map(planCellOf), g, cells.map((_, i) => i))
  .filter((op) => op.action === 'add')
  .flatMap((op) => op.indices.map((index) => ({ index, key: op.key })))
  .sort((a, b) => a.index - b.index)

test('a cell with both a given and an entered value is colored by the given', () => {
  assert.deepEqual(plan([{ given: '1', value: '3' }]), [{ index: 0, key: 'a' }])
})

test('empty cells are never touched', () => {
  const cells = [{}, { value: '' }, { value: '', centre: [] }]
  assert.deepEqual(plan(cells), [])
})

const centreGroups = [{ key: 'a', digits: ['1', '2'] }, { key: 'b', digits: ['3', '4'] }]
const centre = (marks, extra = {}) => plan([{ centre: marks, ...extra }], centreGroups)

test('an empty cell whose centre marks all sit in one group gets that group\'s key', () => {
  assert.deepEqual(centre(['1', '2']), [{ index: 0, key: 'a' }])
  assert.deepEqual(centre(['4', '3']), [{ index: 0, key: 'b' }])
})

test('a centre mark in no group leaves the cell alone, even beside marks of one group', () => {
  assert.deepEqual(centre(['1', '7']), [])
  assert.deepEqual(centre(['7']), [])
})

test('a non-digit centre mark leaves the cell alone', () => {
  const g = [{ key: 'a', digits: ['1', 'x'] }]
  assert.deepEqual(plan([{ centre: ['1', 'x'] }, { centre: ['1', '12'] }], g), [])
})

test('a given or entered digit decides the color and its centre marks are ignored', () => {
  assert.deepEqual(centre(['1', '2'], { value: '3' }), [{ index: 0, key: 'b' }])
  assert.deepEqual(centre(['3'], { given: '1' }), [{ index: 0, key: 'a' }])
  assert.deepEqual(centre(['1'], { given: '7' }), [])
})

test('a cell with centre marks that already holds the key is skipped, and one holding another color still gets it', () => {
  assert.deepEqual(centre(['1'], { colours: ['a'] }), [])
  assert.deepEqual(centre(['1'], { colours: ['b'] }), [{ index: 0, key: 'a' }])
})

test('readCentreMarks gives the visible centre marks, and none for a cell whose centre marks are hidden', () => {
  const cell = (visible, marks) => ({ propVisible: (p) => p === 'centre' && visible, propGet: (p) => (p === 'centre' ? marks : []) })
  assert.deepEqual(readCentreMarks(cell(true, ['6', '7', '9'])), ['6', '7', '9'])
  assert.deepEqual(readCentreMarks(cell(false, ['6'])), [])
})

test('toPlanCell keeps the digit, colors and visible centre marks, and drops corner marks', () => {
  const cell = { given: null, value: '', colours: ['a'], pencilmarks: ['1', '2'], propVisible: () => true, propGet: () => ['3'] }
  assert.deepEqual(toPlanCell(cell), { fogged: false, given: '', value: '', colours: ['a'], centre: ['3'] })
  assert.deepEqual(plan([toPlanCell({ ...cell, colours: [], propGet: () => [] })]), [])
})

test('toPlanCell gives no centre marks for a cell that hides them, so its hidden marks color nothing', () => {
  const hidden = { value: '', colours: [], propVisible: () => false, propGet: () => ['1'] }
  assert.deepEqual(plan([toPlanCell(hidden)], centreGroups), [])
})

test('toPlanCell hides the digit of a given the fog covers, so it gets no color', () => {
  const given = { given: '1', value: '', colours: [], hideclue: true, propVisible: () => true, propGet: () => [] }
  assert.deepEqual(plan([toPlanCell(given)]), [])
  assert.deepEqual(plan([toPlanCell({ ...given, hideclue: false })]), [{ index: 0, key: 'a' }])
})

test('toPlanCell always gives the one shape: a digit, a given, colors and centre marks, each present', () => {
  const bare = toPlanCell({ propVisible: () => true, propGet: () => [] })
  assert.deepEqual(bare, { fogged: false, given: '', value: '', colours: [], centre: [] })
  assert.deepEqual(plan([bare]), [])
})

test('a fogged given is among the cells to recolor, so a color put on it before is taken off', () => {
  const fogged = toPlanCell({ given: '1', value: '', colours: ['a'], hideclue: true, propVisible: () => true, propGet: () => [] })
  const bare = toPlanCell({ given: null, value: '', colours: [], propVisible: () => true, propGet: () => [] })
  assert.deepEqual(enteredIndices([bare, fogged]), [1])
  assert.deepEqual(planCellColors([fogged], groups, [0]), [{ action: 'remove', key: 'a', indices: [0] }])
})

test('digits in no group are skipped', () => {
  assert.deepEqual(plan([{ value: '7' }, { given: '9' }]), [])
})

test('values other than digits 0 to 9 are ignored even when a group lists them', () => {
  const g = [{ key: 'a', digits: ['1', '2', '12', 'x', '-1'] }]
  assert.deepEqual(plan([{ value: '12' }, { value: 'x' }, { value: '-1' }, { value: 12 }], g), [])
})

test('a numeric value that is a single digit counts as that digit', () => {
  assert.deepEqual(plan([{ value: 1 }]), [{ index: 0, key: 'a' }])
})

test('a cell already holding its key is skipped', () => {
  assert.deepEqual(plan([{ value: '1', colours: ['a'] }, { value: '1', colours: ['b', 'a'] }]), [])
})

test('an empty list of groups plans nothing', () => {
  assert.deepEqual(plan([{ value: '1' }], []), [])
})

const allDigits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({ value: String(d) }))
const byDigit = (g) => plan(allDigits, g).map((p) => p.key).join('')

test('Low/5/High maps 0-4 to key 6 (orange), 5 to key 5, 6-9 to key q (light blue)', () => {
  assert.equal(byDigit(PRELOADS['Low/5/High']), '666665qqqq')
})

test('Odd/Even maps odd to key 1, even and 0 to key 2', () => {
  assert.equal(byDigit(PRELOADS['Odd/Even']), '2121212121')
})

test('Entropic maps 0-3 to key 7, 4-6 to key 4, 7-9 to key 9', () => {
  assert.equal(byDigit(PRELOADS.Entropic), '7777444999')
})

test('Modular maps 1, 4, 7 to key 6, 2, 5, 8 to key 5, 0, 3, 6, 9 to key 8', () => {
  assert.equal(byDigit(PRELOADS.Modular), '8658658658')
})

test('Each digit puts each of 1 to 9 alone in a group, 5 to 9 on their own first-page keys and 1 to 4 on keys of pages 2 and 3, and 0 in no group', () => {
  assert.deepEqual(PRELOADS['Each digit'], [['1', 'j'], ['2', 'e'], ['3', 'h'], ['4', 'm'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9']].map(([d, key]) => ({ key, digits: [d] })))
  assert.deepEqual(plan(allDigits, PRELOADS['Each digit']).map((p) => p.index), [1, 2, 3, 4, 5, 6, 7, 8, 9])
})

const LOW = PRELOADS['Low/5/High']
const ODD = PRELOADS['Odd/Even']
const ENTROPIC = PRELOADS.Entropic
const MODULAR = PRELOADS.Modular
const EACH_DIGIT = PRELOADS['Each digit']
const ALL_PRELOAD_NAMES = ['Low/5/High', 'Odd/Even', 'Entropic', 'Modular', 'Each digit']
const names = (state) => state.profiles.map((p) => p.name)

const PROFILES = 'ColorByDigit_profiles'
const LEGACY = 'ColorByDigit_groups'
const fromStored = (profiles, legacy) => quietly(() => stateFromStored(fakeStore({ ...(profiles != null && { [PROFILES]: profiles }), ...(legacy != null && { [LEGACY]: legacy }) }))).result

test('garbage under the profiles key gives the preloads, and is still in _unreadable after the preloads are saved', () => {
  const store = fakeStore({ [PROFILES]: 'garbage from a newer version' })
  const { result: state } = quietly(() => stateFromStored(store))
  assert.deepEqual(names(state), ALL_PRELOAD_NAMES)
  saveEnveloped(store, PROFILES, state)
  assert.equal(store.data[`${PROFILES}_unreadable`], 'garbage from a newer version')
  assert.deepEqual(stateFromStored(store), state)
})

test('a fresh install has the five preloads, with Low/5/High active', () => {
  const state = fromStored(null, null)
  assert.deepEqual(names(state), ALL_PRELOAD_NAMES)
  assert.equal(state.active, 0)
  assert.deepEqual(activeGroups(state), LOW)
})

test('a fresh install returns copies, so editing one never edits the preloads', () => {
  const state = fromStored(null, null)
  state.profiles[0].groups[0].digits.push('x')
  assert.deepEqual(PRELOADS['Low/5/High'][0].digits, ['0', '1', '2', '3', '4'])
  assert.deepEqual(fromStored(null, null).profiles[0].groups, LOW)
})

test('saved groups equal to a preload make that preload the active profile, beside the other preloads', () => {
  const state = fromStored(null, structuredClone(ODD))
  assert.deepEqual(names(state), ALL_PRELOAD_NAMES)
  assert.equal(state.active, 1)
  assert.deepEqual(activeGroups(fromStored(undefined, structuredClone(LOW))), LOW)
  assert.equal(fromStored(undefined, structuredClone(LOW)).active, 0)
})

test('saved groups that equal no preload become the active profile named Custom, first, beside the five preloads, even when empty', () => {
  const mine = [{ key: '3', digits: ['1', '2'] }]
  assert.deepEqual(fromStored(null, mine), { profiles: [{ name: 'Custom', groups: mine }, { name: 'Low/5/High', groups: LOW }, { name: 'Odd/Even', groups: ODD }, { name: 'Entropic', groups: ENTROPIC }, { name: 'Modular', groups: MODULAR }, { name: 'Each digit', groups: EACH_DIGIT }], active: 0 })
  assert.deepEqual(fromStored(null, []).profiles[0], { name: 'Custom', groups: [] })
})

test('saved groups are cleaned on the way in: a digit in two groups stays in the first, a stray digit drops, and an unequal result is Custom', () => {
  const messy = [{ key: '1', digits: ['1', '2', 'x'] }, { key: '2', digits: ['2', '3'] }]
  assert.deepEqual(fromStored(null, messy).profiles[0], { name: 'Custom', groups: [{ key: '1', digits: ['1', '2'] }, { key: '2', digits: ['3'] }] })
  assert.deepEqual(fromStored(null, [{ key: '1', digits: ['1', '3', '5', '7', '9', 'x'] }, { key: '2', digits: ['0', '2', '4', '6', '8'] }]).active, 1)
})

test('saved groups that are not a list of groups, and no profiles, fall back to a fresh install', () => {
  assert.deepEqual(fromStored(null, { key: 'a' }), fromStored(null, null))
})

test('saved profiles win over saved groups, keeping their order and active one', () => {
  const saved = { profiles: [{ name: 'A', groups: [] }, { name: 'B', groups: LOW }], active: 1 }
  assert.deepEqual(fromStored(saved, structuredClone(ODD)), saved)
})

const numbered = (count) => Array.from({ length: count }, (_, i) => ({ name: `P${i}`, groups: [] }))

test('saved and pasted profiles are read up to twenty', () => {
  for (const count of [7, 20]) {
    const saved = { profiles: numbered(count), active: count - 1 }
    assert.deepEqual(fromStored(saved, null), saved)
    assert.deepEqual(readPaste(JSON.stringify({ [PROFILES]: saved })), { values: { [PROFILES]: saved }, skipped: 0 })
  }
})

test('saved profiles are untrusted: any unusable profile, or more than twenty, falls back to a fresh install', () => {
  const fresh = fromStored(null, null)
  for (const bad of [{}, { profiles: [] }, { profiles: 'x', active: 0 }, { profiles: [{ name: 3, groups: [] }], active: 0 }, { profiles: [{ name: 'A', groups: 'x' }], active: 0 }, { profiles: [{ name: '  ', groups: [] }], active: 0 }, { profiles: numbered(21), active: 3 }]) {
    assert.deepEqual(fromStored(bad, null), fresh)
  }
})

test('one unusable saved profile refuses the whole state, as a paste of it is refused: the groups saved before profiles stand in, and the state is kept under _unreadable', () => {
  const saved = { profiles: [{ name: 'A', groups: [] }, { name: '', groups: [] }, { name: 'C', groups: LOW }], active: 2 }
  const store = fakeStore({ [PROFILES]: saved, [LEGACY]: structuredClone(ODD) })
  const { result } = quietly(() => stateFromStored(store))
  assert.deepEqual(result, fromStored(null, structuredClone(ODD)))
  assert.deepEqual(store.data[`${PROFILES}_unreadable`], saved)
  assert.deepEqual(readPaste(JSON.stringify({ [PROFILES]: saved })), { values: {}, skipped: 1 })
})

test('an active index that is no profile becomes the first: out of range, negative, fractional or missing', () => {
  const two = [{ name: 'A', groups: [] }, { name: 'B', groups: [] }]
  for (const active of [9, -1, 1.5, undefined, '1']) assert.equal(fromStored({ profiles: two, active }, null).active, 0, String(active))
  assert.equal(fromStored({ profiles: two, active: 1 }, null).active, 1)
})

test('withAddedPreloads appends the named preloads after the saved profiles and leaves the active profile alone', () => {
  const saved = { profiles: [{ name: 'Low/5/High', groups: LOW }, { name: 'Odd/Even', groups: ODD }], active: 1 }
  const next = withAddedPreloads(saved, ['Entropic', 'Modular'])
  assert.deepEqual(names(next), ['Low/5/High', 'Odd/Even', 'Entropic', 'Modular'])
  assert.deepEqual(next.profiles[2].groups, ENTROPIC)
  assert.deepEqual(next.profiles[3].groups, MODULAR)
  assert.equal(next.active, 1)
  assert.deepEqual(withAddedPreloads(next, ['Each digit']), { profiles: [...next.profiles, { name: 'Each digit', groups: EACH_DIGIT }], active: 1 })
})

test('withAddedPreloads skips a preload whose groups a profile already has, whatever its name', () => {
  const saved = { profiles: [{ name: 'Mine', groups: structuredClone(MODULAR) }, { name: 'Custom', groups: [] }, { name: 'Odd/Even', groups: ODD }, { name: 'Z', groups: [] }], active: 3 }
  const next = withAddedPreloads(saved, ['Entropic', 'Modular'])
  assert.deepEqual(names(next), ['Mine', 'Custom', 'Odd/Even', 'Z', 'Entropic'])
  assert.equal(next.active, 3)
  assert.deepEqual(withAddedPreloads(next, ['Entropic', 'Modular']), next)
  const digits = { profiles: [{ name: 'Nine', groups: structuredClone(EACH_DIGIT) }], active: 0 }
  assert.deepEqual(withAddedPreloads(digits, ['Each digit']), digits)
})

test('withAddedPreloads stops at the profile limit and never changes the state it is given', () => {
  const full = { profiles: numbered(19), active: 0 }
  const before = structuredClone(full)
  assert.deepEqual(names(withAddedPreloads(full, ['Entropic', 'Modular'])), [...names(full), 'Entropic'])
  assert.deepEqual(full, before)
  const next = withAddedPreloads(full, ['Entropic', 'Modular'])
  next.profiles[19].groups[0].digits.push('x')
  assert.deepEqual(PRELOADS.Entropic[0].digits, ['0', '1', '2', '3'])
})

const three = { profiles: [{ name: 'A', groups: LOW }, { name: 'B', groups: ODD }, { name: 'C', groups: [] }], active: 1 }

test('copyProfile appends a copy of the chosen profile named "<name> copy", and leaves the chosen one alone', () => {
  const next = copyProfile(three, 1)
  assert.deepEqual(names(next), ['A', 'B', 'C', 'B copy'])
  assert.deepEqual(next.profiles[3].groups, ODD)
  assert.equal(next.active, 1)
  next.profiles[3].groups[0].digits.push('x')
  assert.deepEqual(next.profiles[1].groups, ODD)
  assert.deepEqual(copyProfile(three, 0).profiles[3].groups, LOW)
})

test('copyProfile does nothing at twenty profiles or for an index outside the list', () => {
  const nineteen = { profiles: numbered(19), active: 0 }
  const twenty = copyProfile(nineteen, 0)
  assert.equal(MAX_PROFILES, 20)
  assert.equal(twenty.profiles.length, 20)
  assert.deepEqual(copyProfile(twenty, 0), twenty)
  assert.deepEqual(copyProfile(three, 3), three)
})

test('a profile name is cut to the longest name allowed, copied, renamed or saved', () => {
  const long = 'x'.repeat(MAX_NAME_LENGTH + 5)
  const cut = 'x'.repeat(MAX_NAME_LENGTH)
  assert.equal(copyProfile(renameProfile(three, 0, 'y'.repeat(MAX_NAME_LENGTH)), 0).profiles[3].name, 'y'.repeat(MAX_NAME_LENGTH))
  assert.equal(renameProfile(three, 0, long).profiles[0].name, cut)
  assert.equal(fromStored({ profiles: [{ name: long, groups: [] }], active: 0 }).profiles[0].name, cut)
})

test('renameProfile trims the new name, and a blank one keeps the old name', () => {
  assert.deepEqual(names(renameProfile(three, 1, '  Mine ')), ['A', 'Mine', 'C'])
  assert.deepEqual(renameProfile(three, 1, '   '), three)
  assert.deepEqual(renameProfile(three, 1, ''), three)
  assert.deepEqual(renameProfile(three, 5, 'x'), three)
  assert.deepEqual(renameProfile(three, 1, 'Mine').profiles[1].groups, ODD)
})

test('indexAfterDelete and indexAfterMove: a chosen index follows its own profile, and a deleted one falls to its neighbour', () => {
  assert.equal(indexAfterDelete(2, 0, 3), 1)
  assert.equal(indexAfterDelete(0, 2, 3), 0)
  assert.equal(indexAfterDelete(1, 1, 3), 1)
  assert.equal(indexAfterDelete(2, 2, 3), 1)
  assert.equal(indexAfterMove(0, 0, 2), 2)
  assert.equal(indexAfterMove(1, 0, 2), 0)
  assert.equal(indexAfterMove(2, 2, 0), 0)
  assert.equal(indexAfterMove(0, 2, 0), 1)
  assert.equal(indexAfterMove(1, 1, 1), 1)
})

test('edits never change the state they are given', () => {
  const before = structuredClone(three)
  copyProfile(three, 0); renameProfile(three, 0, 'Z'); deleteProfile(three, 0); moveProfile(three, 0, 2); setActive(three, 0); setProfileGroups(three, 0, [])
  assert.deepEqual(three, before)
})

test('deleteProfile removes a profile, keeps the same one active, and refuses to delete the last', () => {
  assert.deepEqual(names(deleteProfile(three, 0)), ['B', 'C'])
  assert.equal(deleteProfile(three, 0).active, 0)
  assert.equal(deleteProfile(three, 2).active, 1)
  const one = { profiles: [{ name: 'A', groups: [] }], active: 0 }
  assert.deepEqual(deleteProfile(one, 0), one)
})

test('deleting the active profile makes its neighbour active: the next one, or the last when it was last', () => {
  assert.equal(deleteProfile(three, 1).active, 1)
  assert.deepEqual(activeGroups(deleteProfile(three, 1)), [])
  assert.equal(deleteProfile(setActive(three, 2), 2).active, 1)
})

test('moveProfile reorders and the active profile follows its own move', () => {
  assert.deepEqual(names(moveProfile(three, 0, 2)), ['B', 'C', 'A'])
  assert.equal(moveProfile(three, 0, 2).active, 0)
  assert.deepEqual(names(moveProfile(three, 1, 0)), ['B', 'A', 'C'])
  assert.equal(moveProfile(three, 1, 0).active, 0)
  assert.equal(moveProfile(three, 2, 0).active, 2)
  assert.deepEqual(moveProfile(three, 1, 1), three)
})

test('setActive picks one profile; an index outside the list changes nothing', () => {
  assert.equal(setActive(three, 2).active, 2)
  assert.deepEqual(setActive(three, 3), three)
  assert.deepEqual(setActive(three, -1), three)
})

test('setProfileGroups replaces only the chosen profile\'s groups', () => {
  const next = setProfileGroups(three, 2, [{ key: 'z', digits: ['1'] }])
  assert.deepEqual(next.profiles.map((p) => p.groups), [LOW, ODD, [{ key: 'z', digits: ['1'] }]])
  assert.equal(next.active, 1)
})

const synced = { profiles: [{ name: 'A', groups: LOW }, { name: 'B', groups: ODD }, { name: 'C', groups: ENTROPIC }], active: 1 }

test('profiles saved with a digit pick or digit colors off read as any other: both are ignored, and the profiles and the active one kept', () => {
  for (const extra of [{ digitActive: 2 }, { useDigitColors: false }, { digitActive: 0, useDigitColors: false }]) {
    const read = fromStored({ ...synced, ...extra }, null)
    assert.deepEqual(read, synced, JSON.stringify(extra))
    assert.deepEqual(Object.keys(read), ['profiles', 'active'], JSON.stringify(extra))
  }
})

test('the right column has no name box: the digit keys come straight after the Colors heading', () => {
  const html = renderEditor({ groups: [], pages: [], page: 0, brush: null })
  assert.doesNotMatch(html, /profile-name/)
  assert.match(html, /<div class="cbd-column"><div class="cbd-heading">Colors/)
})

test('renderEditor shows one line, first, saying saved profiles could not be read and naming every slot they are kept under, only while a copy is kept', () => {
  const editor = (unreadableSlots) => renderEditor({ groups: [], pages: [], page: 0, brush: null, unreadableSlots })
  assert.match(editor(['ColorByDigit_profiles_unreadable']), /^<div class="cbd-note" data-role="unreadable">[^<]*could not be read[^<]*kept under ColorByDigit_profiles_unreadable\.<\/div>/)
  assert.match(editor(['ColorByDigit_profiles_unreadable', 'ColorByDigit_profiles_unreadable2']), /kept under ColorByDigit_profiles_unreadable and ColorByDigit_profiles_unreadable2\./)
  assert.doesNotMatch(editor([]), /data-role="unreadable"/)
})

const hostile = renameProfile(synced, 0, 'Low <b>')
const selectOf = (html, role) => html.match(new RegExp(`<select class="cbd-color-choice" data-role="${role}">(.*?)</select>`, 's'))[1]
const optionsOf = (html, role) => [...selectOf(html, role).matchAll(/<option value="([^"]*)"([^>]*)>([^<]*)<\/option>/g)].map((m) => `${m[1]}|${m[3]}${m[2].includes(' selected') ? '*' : ''}`)

test('the dialog\'s top row is the Profile pulldown alone, with no Mode row and no On box', () => {
  const html = renderPulldowns(hostile)
  assert.deepEqual([...html.matchAll(/<select class="cbd-color-choice" data-role="([\w-]+)"/g)].map((m) => m[1]), ['cell-profile'])
  assert.deepEqual([...html.matchAll(/class="cbd-pulldown"[^>]*><span>(\w+)<\/span>/g)].map((m) => m[1]), ['Profile'])
  assert.doesNotMatch(html, /Mode|mode-tick|checkbox|<button/)
})

test('the Profile pulldown lists every profile by name, escaped, selecting the cell profile', () => {
  assert.deepEqual(optionsOf(renderPulldowns(hostile), 'cell-profile'), ['0|Low &lt;b&gt;', '1|B*', '2|C'])
})

test('each pulldown option that names a profile carries its index, so a rename can update the text in place', () => {
  assert.equal(count(renderPulldowns(hostile), /<option value="\d" data-index="\d"/g), 3)
})

test('the pulldowns sit above the profile list', () => {
  const html = renderEditor({ groups: [], pages: [], page: 0, brush: null, pulldownsHtml: '<div id="pulldowns"></div>', profilesHtml: '<div id="mark-profiles"></div>' })
  const [pulldowns, profiles] = [html.indexOf('id="pulldowns"'), html.indexOf('mark-profiles')]
  assert.equal(pulldowns >= 0 && pulldowns < profiles, true, `pulldowns at ${pulldowns}, profiles at ${profiles}`)
})

test('the profile list is the first column and the paint editor the second', () => {
  const html = renderEditor({ groups: [], pages: [], page: 0, brush: null, profilesHtml: '<div id="mark-profiles"></div>' })
  assert.match(html, /<div class="cbd-columns cbd-divider"><div class="cbd-column"><div id="mark-profiles"><\/div><\/div><div class="cbd-column">.*Colors</s)
})

test('the dialog is never wider than the window', () => {
  assert.match(propertyOf('.dialog:has(#color-by-digit-editor)', 'max-width'), /^calc\(100vw - \d+px\)$/)
})

const menuPicks = (html) => [...html.matchAll(/data-act="pick" data-target="(\w+)" data-index="(\d)" aria-checked="(\w+)"/g)].map((m) => `${m[1]}${m[2]}${m[3] === 'true' ? '*' : ''}`)

const menuRows = (html) => html.split('data-role="menu-row"').slice(1).map((row) => ({
  name: /data-role="name"[^>]*>([^<]*)</.exec(row)[1],
  picks: menuPicks(row),
  chipWidth: /<span data-role="chip-column" style="([^"]*)"/.exec(row)[1]
}))

test('the menu lists only profiles: one row each that picks it, the active one marked, then Edit profiles, with no checkbox, dot or column head', () => {
  const html = renderMenu(synced, colorFor)
  assert.deepEqual(menuPicks(html), ['cells0', 'cells1*', 'cells2'])
  assert.deepEqual(menuRows(html).map((r) => r.name), ['A', 'B', 'C'])
  assert.equal(count(html, /data-role="menu-row" data-act="pick"/g), 3)
  assert.doesNotMatch(html, /type="checkbox"|data-act="tick"|data-role="tick-row"|data-role="column-head"|data-role="dot-column"|data-target="digits"/)
  assert.doesNotMatch(html, />Cells?<|>Digits?</)
  assert.ok(html.indexOf('data-act="edit"') > html.lastIndexOf('data-act="pick"'))
})

test('every item of the menu is a Tab stop', () => {
  const html = renderMenu(synced, colorFor)
  const items = [...html.matchAll(/<\w+[^>]* data-act="[^>]*>/g)].map((m) => m[0])
  assert.equal(items.length, 3 + 1)
  for (const item of items) assert.match(item, / tabindex="0"/)
})

test('dropIndex gives the position the dragged row lands in, counting the rows above the pointer', () => {
  const mids = [10, 30, 50]
  assert.equal(dropIndex(mids, 0, 5), 0)
  assert.equal(dropIndex(mids, 0, 35), 1)
  assert.equal(dropIndex(mids, 0, 99), 2)
  assert.equal(dropIndex(mids, 2, 5), 0)
  assert.equal(dropIndex(mids, 2, 20), 1)
  assert.equal(dropIndex(mids, 1, 31), 1)
})

test('asideOf moves the rows between the dragged row and its drop place one step aside, and no other row', () => {
  const shifts = (from, to) => [0, 1, 2, 3].map((i) => asideOf(from, to, 20, i))
  assert.deepEqual(shifts(0, 2), [0, -20, -20, 0])
  assert.deepEqual(shifts(3, 1), [0, 20, 20, 0])
  assert.deepEqual(shifts(1, 1), [0, 0, 0, 0])
})

test('renderChips labels each cell with its group\'s shown digit: the lowest if all are below 5, the highest if all are above 5, else the middle', () => {
  const digitOf = (digits) => runCells(renderChips(cellChips([{ key: 'a', digits }]), colorFor, { size: 16 }))[0].digit
  assert.equal(digitOf(['0', '1', '2', '3', '4']), '1')
  assert.equal(digitOf(['5']), '5')
  assert.equal(digitOf(['6', '7', '8', '9']), '9')
  assert.equal(digitOf(['1', '3', '5', '7', '9']), '5')
  assert.equal(digitOf(['0', '2', '4', '6', '8']), '4')
  assert.equal(digitOf(['4', '5']), '4')
  assert.equal(digitOf(['6', '7', '9']), '9')
})

test('renderChips labels a group of only 0 with 0 and a group with no digits with none', () => {
  const cells = runCells(renderChips(cellChips([{ key: 'a', digits: ['0'] }, { key: 'b', digits: [] }, { key: 'c', digits: ['5', '0'] }]), colorFor, { size: 16 }))
  assert.deepEqual(cells.map((c) => c.digit), ['0', '', '5'])
})

const manyCells = [
  { given: '1' }, { value: '5', colours: ['a'] }, { value: '8', colours: ['b', 'z'] }, { centre: ['2'], colours: ['a'] }, { colours: ['a', 'b'] }, {}
].map(planCellOf)
const oldProfile = [{ key: 'a', digits: ['1', '2'] }, { key: 'b', digits: ['5'] }]
const newProfile = [{ key: 'c', digits: ['1', '8'] }, { key: 'a', digits: ['2'] }]

test('planSwitch takes the old profile\'s colors off every cell and gives every pure cell its new color, removals first', () => {
  const ops = planSwitch(manyCells, oldProfile, newProfile)
  assert.deepEqual(ops.map((o) => o.action), ['remove', 'remove', 'add'])
  assert.deepEqual(ops.filter((o) => o.action === 'remove').map((o) => [o.key, o.indices]), [['a', [1, 4]], ['b', [2, 4]]])
  assert.deepEqual(ops.filter((o) => o.action === 'add').map((o) => [o.key, o.indices]), [['c', [0, 2]]])
})

test('planSwitch leaves a color outside both profiles alone, and plans nothing when the profiles are the same', () => {
  const ops = planSwitch(manyCells, oldProfile, newProfile)
  assert.equal(ops.some((o) => o.key === 'z'), false)
  assert.deepEqual(planSwitch(/** @type {Parameters<typeof planSwitch>[0]} */ (/** @type {unknown} */ ([{ given: '1', colours: ['a'] }])), oldProfile, oldProfile), [])
})

test('planSwitch to a profile with a key the old one also uses keeps that color on a cell that stays pure', () => {
  const ops = planSwitch(/** @type {Parameters<typeof planSwitch>[0]} */ (/** @type {unknown} */ ([{ given: '2', colours: ['a'] }])), oldProfile, newProfile)
  assert.deepEqual(ops, [])
})

const boardProfiles = [
  { name: 'Odd/Even', groups: [{ key: 'a', digits: ['1', '3'] }, { key: 'b', digits: ['2', '4'] }] },
  { name: 'Low/High', groups: [{ key: 'c', digits: ['1', '2'] }, { key: 'd', digits: ['3', '4'] }] },
  { name: 'Same as Odd/Even', groups: [{ key: 'a', digits: ['1', '3'] }, { key: 'b', digits: ['2', '4'] }] }
]
const boardOf = (...pairs) => pairs.map(([given, ...colours]) => planCellOf({ given, colours }))

test('profileOfBoard names the profile whose colors the digits hold, and none when no profile\'s colors are there', () => {
  assert.equal(profileOfBoard(boardProfiles, 0, boardOf(['1', 'c'], ['2', 'c'], ['3', 'd'], ['4', 'd'])), 1)
  assert.equal(profileOfBoard(boardProfiles, 0, boardOf(['1'], ['2'], ['3'], ['4'])), -1)
  assert.equal(profileOfBoard(boardProfiles, 0, boardOf([''], [''])), -1)
})

test('profileOfBoard prefers the active profile when profiles color the board alike, else the first of them', () => {
  const board = boardOf(['1', 'a'], ['2', 'b'])
  assert.equal(profileOfBoard(boardProfiles, 2, board), 2)
  assert.equal(profileOfBoard(boardProfiles, 1, board), 0)
})

test('profileOfBoard ignores a cell a profile gives no color, an empty cell and a color in no group, and takes one hand-removed color', () => {
  assert.equal(profileOfBoard(boardProfiles, 1, boardOf(['1', 'a', 'z'], ['2', 'b'], ['5'], [''])), 0)
  assert.equal(profileOfBoard(boardProfiles, 1, boardOf(['1', 'a'], ['2', 'b'], ['3', 'a'], ['4'])), 0)
})

test('profileOfBoard counts only the cells a profile gives a color', () => {
  assert.equal(profileOfBoard([{ groups: [{ key: 'a', digits: ['1'] }] }], 0, boardOf(['1', 'a'], ['5'], [''])), 0)
})

test('profileOfBoard takes one hand-colored digit for no profile\'s coloring', () => {
  assert.equal(profileOfBoard(boardProfiles, 1, boardOf(['1', 'a'], ['2'], ['3'], ['4'])), -1)
})

test('swatchWithKey finds the swatch of a key holding a quote or a backslash, and none for a key not shown', () => {
  const swatches = ['a', '"q"', 'b\\'].map((key) => ({ dataset: { key } }))
  const root = /** @type {ParentNode} */ (/** @type {unknown} */ ({ querySelectorAll: (selector) => selector === 'button[data-role="swatch"]' ? swatches : [] }))
  assert.equal(swatchWithKey(root, '"q"'), swatches[1])
  assert.equal(swatchWithKey(root, 'b\\'), swatches[2])
  assert.equal(swatchWithKey(root, 'z'), undefined)
})

test('isVisibleColor rejects every transparent spelling and accepts real colors', () => {
  ['', ' ', 'transparent', 'rgba(0, 0, 0, 0)', 'rgba(10,20,30,0)', 'rgba(1 2 3 / 0%)', '#0000', '#00000000', 'hsla(0, 0%, 0%, 0)']
    .forEach((c) => assert.equal(isVisibleColor(c), false, c));
  ['rgb(214, 214, 214)', 'rgba(1,2,3,0.5)', '#fff', '#ffffff', 'red'].forEach((c) => assert.equal(isVisibleColor(c), true, c))
})

test('normalizeGroups puts what it keeps in canonical form: shared colors merged, empty groups dropped, ordered by lowest digit', () => {
  assert.deepEqual(normalizeGroups([g('b', ['5']), g('a', []), g('c', ['2']), g('b', ['3'])]), [g('c', ['2']), g('b', ['3', '5'])])
})

test('normalizeGroups rejects malformed saved data and keeps an empty list', () => {
  assert.equal(normalizeGroups(null), null)
  assert.equal(normalizeGroups({}), null)
  assert.equal(normalizeGroups([{ key: 1, digits: [] }]), null)
  assert.deepEqual(normalizeGroups([]), [])
  assert.deepEqual(normalizeGroups([{ key: 'a', digits: ['1', '1', 'x', '2'] }]), [{ key: 'a', digits: ['1', '2'] }])
})

test('normalizeGroups keeps a digit in only its first group', () => {
  assert.deepEqual(
    normalizeGroups([{ key: 'a', digits: ['1', '2'] }, { key: 'b', digits: ['2', '3'] }]),
    [{ key: 'a', digits: ['1', '2'] }, { key: 'b', digits: ['3'] }]
  )
})

const cellPlan = (cells, indices = cells.map((_, i) => i), g = groups, managed) => planCellColors(cells.map(planCellOf), g, indices, managed)

test('cell coloring: a pure cell gets its group color', () => {
  assert.deepEqual(cellPlan([{ value: '1' }, { centre: ['3'] }]), [
    { action: 'add', key: 'a', indices: [0] },
    { action: 'add', key: 'b', indices: [1] }
  ])
})

test('cell coloring: a pure cell loses another group\'s color and gets its own, removals first', () => {
  assert.deepEqual(cellPlan([{ value: '1', colours: ['b'] }]), [
    { action: 'remove', key: 'b', indices: [0] },
    { action: 'add', key: 'a', indices: [0] }
  ])
})

test('cell coloring: a pure cell that already holds its color and no other group color changes nothing', () => {
  assert.deepEqual(cellPlan([{ value: '1', colours: ['a'] }]), [])
})

test('cell coloring: a cell that is not pure loses every group color, whoever painted it', () => {
  assert.deepEqual(cellPlan([{ colours: ['a', 'b'] }, { value: '7', colours: ['a'] }, { centre: ['1', '3'], colours: ['b'] }]), [
    { action: 'remove', key: 'a', indices: [0, 1] },
    { action: 'remove', key: 'b', indices: [0, 2] }
  ])
})

test('cell coloring: a color in no group stays, on a pure cell and on one that is not', () => {
  assert.deepEqual(cellPlan([{ value: '1', colours: ['z'] }, { colours: ['z'] }]), [{ action: 'add', key: 'a', indices: [0] }])
})

test('cell coloring: only the listed cells are planned', () => {
  assert.deepEqual(cellPlan([{ value: '1' }, { value: '1' }], [1]), [{ action: 'add', key: 'a', indices: [1] }])
})

test('cell coloring: managed keys beyond the groups (an old group\'s) come off every listed cell', () => {
  assert.deepEqual(cellPlan([{ value: '1', colours: ['old'] }, { colours: ['old', 'z'] }], undefined, groups, ['a', 'b', 'old']), [
    { action: 'remove', key: 'old', indices: [0, 1] },
    { action: 'add', key: 'a', indices: [0] }
  ])
})

test('cell coloring: groupKeys lists each group\'s key once', () => {
  assert.deepEqual(groupKeys([{ key: 'a', digits: [] }, { key: 'b', digits: [] }, { key: 'a', digits: [] }]), ['a', 'b'])
})

test('cell coloring: digits, centre marks and clears of them are edits; corner marks, colors, pen and undo are not', () => {
  const edit = (type, arg) => isEntryAction({ type, arg })
  assert.equal(edit('value', '4'), true)
  assert.equal(edit('candidates', '4'), true)
  assert.equal(edit('clear', 'normal'), true)
  assert.equal(edit('clear', 'centre'), true)
  assert.equal(edit('pencilmarks', '4'), false)
  assert.equal(edit('colour', '1'), false)
  assert.equal(edit('clear', 'colour'), false)
  assert.equal(edit('clear', 'pen'), false)
  assert.equal(edit('undo'), false)
  assert.equal(isEntryAction('vl:4'), false)
  assert.equal(isEntryAction(undefined), false)
})

test('cell coloring: the edit signature moves with the digit and the centre marks, not their order, and ignores corner marks and colors', () => {
  assert.equal(entrySignature(planCellOf({ centre: ['2', '1'] })), entrySignature(planCellOf({ centre: ['1', '2'] })))
  assert.notEqual(entrySignature(planCellOf({ value: '1' })), entrySignature(planCellOf({ value: '2' })))
  assert.notEqual(entrySignature(planCellOf({ centre: ['1'] })), entrySignature(planCellOf({ centre: ['1', '2'] })))
  assert.equal(entrySignature(planCellOf({ value: '1', colours: ['a'], pencilmarks: ['5'] })), entrySignature(planCellOf({ value: '1' })))
})

test('cell coloring: changedIndices lists the positions whose signature differs', () => {
  assert.deepEqual(changedIndices(['a', 'b', 'c'], ['a', 'x', 'y']), [1, 2])
  assert.deepEqual(changedIndices(['a'], ['a']), [])
})

const colorFor = (key) => (key === 'a' ? 'rgb(10, 10, 10)' : 'rgb(240, 240, 240)')

// The ticks saved before the mode was on/off.
const ticksOf = (on, cell, digit) => ({ on, cell, digit })
const ON = { on: true }
const OFF = { on: false }
/** @type {Array<[{ on: boolean, cell: boolean, digit: boolean }, { on: boolean }, string]>} */
const OLD_TICKS = [
  [ticksOf(true, true, false), ON, 'Cell'],
  [ticksOf(true, true, true), ON, 'Both'],
  [ticksOf(true, false, true), OFF, 'Digit'],
  [ticksOf(false, true, false), OFF, 'Off'],
  [ticksOf(false, true, true), OFF, 'Off'],
  [ticksOf(false, false, true), OFF, 'Off']
]
/** @type {Array<[string, { on: boolean }]>} */
const OLD_WORDS = [['cell', ON], ['both', ON], ['digit', OFF], ['off', OFF]]

test('mode: a press turns coloring on and off', () => {
  assert.deepEqual(pressedMode(ON), OFF)
  assert.deepEqual(pressedMode(OFF), ON)
})

test('mode: the word is on or off, and the button says On or Off', () => {
  assert.deepEqual([ON, OFF].map(modeWord), ['on', 'off'])
  assert.deepEqual([ON, OFF].map((m) => buttonLabel(modeWord(m))), ['Auto Color Cells: On', 'Auto Color Cells: Off'])
})

test('upgrade: the reading order stays: a saved mode, then the old word, then auto mode, then on where profiles or groups are saved, else off', () => {
  assert.deepEqual(startingMode(OFF, 'cell', true), OFF)
  assert.deepEqual(startingMode(ticksOf(true, false, true), 'cell', true), OFF)
  assert.deepEqual(startingMode(null, 'digit', true), OFF)
  assert.deepEqual(startingMode(null, 'sideways', true), ON)
  assert.deepEqual(startingMode(null, null, 'yes'), OFF)
  assert.deepEqual(startingMode(null, null, null), OFF)
  assert.deepEqual(startingMode(null, null, null, { hasProfilesOrGroups: true }), ON)
  assert.deepEqual(startingMode(OFF, null, null, { hasProfilesOrGroups: true }), OFF)
})

test('upgrade: with profiles saved with digit colors off (useDigitColors: false), an old mode word still says on or off, and with none saved it starts On', () => {
  const store = (data) => ({ getData: (key) => data[key] ?? null })
  const profiles = { profiles: [{ name: 'A', groups }], active: 0, useDigitColors: false }
  for (const [word, mode] of OLD_WORDS) assert.deepEqual(storedMode(store({ ColorByDigit_mode: word, ColorByDigit_profiles: profiles })), mode, word)
  assert.deepEqual(storedMode(store({ ColorByDigit_profiles: profiles })), ON)
})

test('mode: a saved mode that is no mode, or old ticks that tick nothing, read as never saved', () => {
  for (const bad of [ticksOf(true, false, false), { on: 'yes' }, { on: true, cell: true }, { cell: true }, 'cell', [true], null]) {
    assert.deepEqual(startingMode(bad, 'digit', null), OFF, JSON.stringify(bad))
    assert.deepEqual(startingMode(bad, 'cell', null), ON, JSON.stringify(bad))
  }
})

test('colorSteps clears a cell that loses a color and puts back the colors it keeps, then adds; a cell that loses nothing is only added to', () => {
  const cells = [{ colours: ['a', 'z'] }, { colours: ['a'] }, { colours: ['b', 'y', 'z'] }, { colours: [] }].map(planCellOf)
  const ops = [{ action: 'remove', key: 'a', indices: [0, 1] }, { action: 'remove', key: 'b', indices: [2] }, { action: 'add', key: 'c', indices: [1, 3] }]
  assert.deepEqual(colorSteps(cells, ops), [
    { type: 'clear', arg: 'colour', indices: [0, 1, 2] },
    { type: 'colour', arg: 'z', indices: [0, 2] },
    { type: 'colour', arg: 'y', indices: [2] },
    { type: 'colour', arg: 'c', indices: [1, 3] }
  ])
  assert.deepEqual(colorSteps(cells, []), [])
})

const profileState = { profiles: [{ name: 'Low <b>', groups: LOW }, { name: 'Odd/Even', groups: ODD }], active: 1 }

test('renderProfiles lists each profile as a radio row with its handle, colors with shown digits, name and delete button', () => {
  const html = renderProfiles(profileState, colorFor, 0)
  assert.equal(count(html, /data-role="profile-row"/g), 2)
  assert.equal(count(html, /data-role="handle"/g), 2)
  assert.match(html, /role="radiogroup"/)
  assert.equal(count(html, /role="radio"/g), 2)
  assert.equal(count(html, /role="radio"[^>]*aria-checked="true"/g), 1)
  assert.match(html, /data-act="select" data-index="0"[^>]*aria-checked="true"/)
  assert.match(html, /data-act="select" data-index="1"[^>]*aria-checked="false"/)
  assert.match(html, /data-index="0"[^>]*tabindex="0"/)
  assert.match(html, /data-index="1"[^>]*tabindex="-1"/)
  assert.equal(count(html, /data-act="delete"/g), 2)
  assert.doesNotMatch(html, /\d+ of \d+/)
  assert.match(html, /Low &lt;b&gt;/)
  assert.doesNotMatch(html, /Low <b>/)
  assert.equal(count(html, /data-role="chip"/g), 5)
})

test('renderProfiles marks the selected row by aria-checked, not the active one, and the stylesheet gives that row the highlight and a bold name', () => {
  assert.match(renderProfiles(profileState, colorFor, 0), /data-act="select" data-index="0"[^>]*aria-checked="true"/)
  const html = renderProfiles(profileState, colorFor, 0)
  assert.doesNotMatch(html, /#f1ebfb|font-weight:/)
  assert.match(STYLE_CSS, /\[aria-checked="true"\] \{[^}]*background: #f1ebfb/)
  assert.match(declarationsOf('#color-by-digit-editor [data-role="profile-name"]'), /font-weight: 600/)
  assert.match(declarationsOf('#color-by-digit-editor .cbd-name'), /font-weight: 400/)
})

test('renderProfiles tags the profile that colors the grid in use, apart from the selected row', () => {
  const rows = renderProfiles(profileState, colorFor, 0).split('data-role="profile-row"').slice(1)
  assert.deepEqual(rows.map((row) => />in use</.test(row)), [false, true])
  assert.deepEqual(rows.map((row) => /aria-description="in use"/.test(row)), [false, true])
  const selected = renderProfiles(profileState, colorFor, 1)
  assert.equal(count(selected, />in use</g), 1, 'the selected row keeps the tag')
})

test('renderProfiles rows have no Cells, Digits or Active tags, whatever the state', () => {
  for (const state of [profileState, { ...profileState, digitActive: 0 }]) {
    const html = renderProfiles(state, colorFor, 0)
    assert.doesNotMatch(html, /tag-cells|tag-digits|cbd-tag|aria-pressed|cbd-two-tags/)
    assert.doesNotMatch(html, />(Cells|Digits|Active)</)
  }
})

test('renderProfiles puts the name of the selected row in an editable box in place, cut to the longest name allowed, and the other rows keep the name as text', () => {
  const html = renderProfiles({ ...profileState, profiles: [{ name: 'Mine "x"', groups: LOW }, profileState.profiles[1]] }, colorFor, 0)
  assert.match(html, new RegExp(`<input type="text" data-role="profile-name" maxlength="${MAX_NAME_LENGTH}" value="Mine &quot;x&quot;" aria-label="Profile name">`))
  assert.equal(count(html, /data-role="profile-name"/g), 1)
  assert.equal(count(html, /class="cbd-name"/g), 1)
  assert.match(html, /<span class="cbd-name" title="Odd\/Even">Odd\/Even<\/span>/)
  assert.equal(html.indexOf('data-role="profile-row"') < html.indexOf('data-role="profile-name"'), true)
  assert.equal(html.indexOf('data-role="profile-name"') < html.indexOf('data-index="1" role="radio"'), true)
})

test('renderProfiles disables delete on the last profile and + New profile at twenty, where it says why', () => {
  const one = { profiles: [profileState.profiles[0]], active: 0 }
  assert.equal(count(renderProfiles(one, colorFor, 0), /data-act="delete"[^>]*disabled/g), 1)
  assert.equal(count(renderProfiles(profileState, colorFor, 0), /data-act="delete"[^>]*disabled/g), 0)
  assert.match(renderProfiles(profileState, colorFor, 0), /data-act="new-profile"[^>]*>\+ New profile</)
  assert.equal(count(renderProfiles(profileState, colorFor, 0), /data-act="new-profile"[^>]*disabled/g), 0)
  const nineteen = renderProfiles({ profiles: numbered(19), active: 0 }, colorFor, 0)
  assert.doesNotMatch(nineteen, /data-act="new-profile"[^>]*disabled|full-note/)
  const twenty = renderProfiles({ profiles: numbered(20), active: 0 }, colorFor, 0)
  assert.match(twenty, /data-act="new-profile"[^>]*disabled/)
  assert.match(twenty, /data-role="full-note">20 profiles is the most\. Delete one to add another\.</)
})

test('renderMenu keeps Edit profiles outside the area its profile rows scroll in', () => {
  const html = renderMenu(profileState, colorFor)
  assert.ok(html.startsWith('<div data-role="menu-rows" style="min-height:0;overflow-y:auto'))
  assert.match(html, /<\/div><\/div><div data-role="menu-foot"[^>]*>.*data-act="edit"/)
  assert.ok(html.indexOf('data-role="menu-foot"') > html.lastIndexOf('data-role="menu-row"'))
})

test('renderMenu with the settings dialog off draws no Edit profiles, nor the divider above it', () => {
  const html = renderMenu(profileState, colorFor, { edit: false })
  assert.doesNotMatch(html, /data-act="edit"|Edit profiles|data-role="menu-foot"/)
  assert.equal(count(html, /data-role="menu-row"/g), 2)
})

test('the button, renderProfiles and renderMenu all show a profile of six groups as a run of three cells', () => {
  const each = { profiles: [{ name: 'Each', groups: Array.from({ length: 6 }, (_, i) => ({ key: 'k' + i, digits: [String(i + 1)] })) }], active: 0 }
  for (const html of [renderProfiles(each, colorFor, 0), renderMenu(each, colorFor), iconHtml('on', cellChips(each.profiles[0].groups), colorFor)]) {
    assert.equal(count(html, /data-role="chip"/g), 3)
    assert.equal(count(html, /<line /g), 2)
  }
})

test('renderMenu has no heading: one dense row per profile in order with the active one marked and highlighted, then Edit profiles', () => {
  const html = renderMenu(profileState, colorFor)
  assert.doesNotMatch(html, /auto color cells profile/i)
  assert.equal(html.slice(0, html.indexOf('<div data-role="menu-row"')).replace(/<[^>]*>/g, ''), '')
  assert.match(html, /data-index="1" aria-checked="true" style="[^"]*height:26px[^"]*background:#f1ebfb/)
  assert.match(html, /data-index="0" aria-checked="false" style="[^"]*height:26px/)
  assert.doesNotMatch(html, /data-index="0" aria-checked="false" style="[^"]*background/)
  assert.deepEqual([...html.matchAll(/data-act="pick" data-target="cells" data-index="(\d)"/g)].map((m) => m[1]), ['0', '1'])
  assert.equal(count(html.slice(html.indexOf('data-role="menu-row"')), /aria-checked="true"/g), 1)
  assert.match(html, /data-index="1"[^>]*aria-checked="true"/)
  assert.match(html, /Low &lt;b&gt;/)
  assert.match(html, /data-act="edit"[^>]*>[^<]*Edit profiles…/)
  assert.ok(html.indexOf('data-act="edit"') > html.lastIndexOf('data-act="pick"'))
})

test('installButton: adds an icon button titled "Auto Color Cells" in the bottom row, then refreshControls so the click handler binds', () => {
  const calls = []
  const framework = {
    addControlButton: (spec) => calls.push(['add', spec]),
    addAppButton: () => calls.push(['wrong row'])
  }
  const app = { refreshControls: () => calls.push(['refresh']) }
  installButton(framework, app, 'off', cellChips(ODD), colorFor)
  assert.deepEqual(calls.map((c) => c[0]), ['add', 'refresh'])
  const spec = calls[0][1]
  assert.equal(spec.name, 'colorbydigit')
  assert.equal(spec.parent, '.controls-aux')
  assert.equal(spec.title, 'Auto Color Cells: Off')
  assert.match(spec.content, /^<div class="icon"[^>]*>[\s\S]*<svg[\s\S]*<\/svg><span data-role="switch"[\s\S]*<\/span><span data-role="menu"[\s\S]*<\/span><\/div>$/)
  assert.equal(typeof spec.onClick, 'function')
})

// `.controls-aux` is the bottom row, which holds SudokuPad's four buttons.
const pageDocument = (extra = {}) => ({
  listeners: {},
  addEventListener (type, fn) { (this.listeners[type] ||= []).push(fn) },
  removeEventListener (type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn) },
  querySelector: (selector) => (selector === '.controls-aux' ? { querySelectorAll: () => [{}, {}, {}, {}] } : null),
  querySelectorAll: () => [],
  getElementById: () => null,
  documentElement: {},
  head: { appendChild: () => {} },
  body: { appendChild: () => {}, append: () => {} },
  createElement: () => ({ style: {}, remove: () => {}, setAttribute: () => {}, append: () => {}, addEventListener: () => {} }),
  ...extra
})
function fire (type, inside = {}, extra = {}) {
  const target = { closest: (selector) => inside[selector] ?? null }
  ;[...(/** @type {{ listeners: Record<string, Function[]> }} */ (/** @type {unknown} */ (global.document)).listeners[type] || [])].forEach((fn) => fn({ type, target, pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, preventDefault () {}, stopPropagation () {}, ...extra }))
}
const BUTTON_SELECTOR = '#control-colorbydigit'
const press = () => { fire('pointerdown', { [BUTTON_SELECTOR]: {} }); fire('pointerup', { [BUTTON_SELECTOR]: {} }) }
const pickRow = (target, index) => {
  const row = { dataset: { act: 'pick', target, index: String(index) }, style: {}, closest: () => row }
  return fire('click', { '#color-by-digit-menu [data-act]': row })
}

const pageWindow = () => ({ location: { href: 'https://sudokupad.app/test' }, getComputedStyle: () => ({ getPropertyValue: () => '#3e63dd', color: 'rgb(62, 99, 221)' }), addEventListener: () => {}, MutationObserver: class { observe () {} } })

test('entry point: wires the settings entry, the button, refreshControls, saves no mode at load, and a press on the button turns coloring on and saves it', async () => {
  const calls = []
  const app = {
    puzzle: { cells: [{ given: '1', colours: [], propVisible: () => false, propGet: () => [], renderContent: () => {} }], selectedCells: [], undoStack: [], redoStack: [], replayStack: [], saveProgress: () => {}, logUndoAct: () => {}, findHighestCellProp: () => undefined, isCompleted: () => false, addEventListener: () => {}, removeEventListener: () => {}, on: () => {} },
    act: (a) => calls.push(['act', a.type]),
    check: () => [],
    deselect: () => {},
    select: () => {},
    on: () => {},
    refreshControls: () => calls.push(['refresh'])
  }
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: () => null,
    setData: (key, value) => calls.push(['setData', key, value]),
    removeData () {},
    addControlButton: () => calls.push(['button']),
    addSetting: () => calls.push(['setting']),
    showDialog: () => {},
    closeDialog: () => {},
    app: { tools: { colour: {} } }
  }
  await withScript(scriptFromSrc('auto-color-cells.user.js'), { document: pageDocument(), window: pageWindow(), Framework }, async () => {
    await new Promise((resolve) => setImmediate(resolve))
    const order = calls.map((c) => c[0])
    assert.ok(order.includes('setting'), `no setting in ${order}`)
    assert.ok(order.indexOf('refresh') > order.indexOf('button'), `refresh before button in ${order}`)
    const savedModes = () => calls.filter((c) => c[0] === 'setData' && c[1] === 'ColorByDigit_ticks').map((c) => c[2])
    assert.deepEqual(savedModes(), [], 'a fresh install keeps the default unsaved')
    press()
    assert.deepEqual(savedModes(), [ON])
    assert.deepEqual(calls.filter((c) => c[0] === 'setData' && /^ColorByDigit_(mode|auto)$/.test(c[1])), [])
  })
})

async function startedOn (stored, fn, app = mockApp([{ given: '1' }])) {
  app.stored = stored
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: (key) => stored[key] ?? null,
    setData: (key, value) => { stored[key] = value },
    removeData: (key) => { delete stored[key] },
    addControlButton: (spec) => { app.buttonTitle = spec.title },
    addSetting: () => {},
    showDialog: () => {},
    closeDialog: () => {},
    app: { tools: { colour: {} } }
  }
  await withScript(scriptFromSrc('auto-color-cells.user.js'), { document: pageDocument(), window: pageWindow(), Framework }, async () => {
    await new Promise((resolve) => setImmediate(resolve))
    await fn(app, stored)
  })
}

test('fresh install: coloring starts off and colors nothing', async () => {
  await startedOn({}, async (app, stored) => {
    assert.equal(app.buttonTitle, 'Auto Color Cells: Off')
    assert.deepEqual(app.puzzle.cells[0].colours, [])
    assert.equal(stored.ColorByDigit_ticks, undefined)
  })
})

test('no saved mode: an install with saved profiles or groups stays on', async () => {
  for (const saved of [{ ColorByDigit_profiles: { profiles: [{ name: 'Odd/Even', groups: ODD }], active: 0 } }, { ColorByDigit_groups: ODD }]) {
    await startedOn({ ...saved }, async (app) => {
      assert.equal(app.buttonTitle, 'Auto Color Cells: On', JSON.stringify(saved))
      assert.notDeepEqual(app.puzzle.cells[0].colours, [], JSON.stringify(saved))
    })
  }
})

test('fresh install: a profile pick saves the mode with the profiles, so a reload still starts off', async () => {
  const stored = {}
  await startedOn(stored, async () => {
    pickRow('cells', 1)
    assert.ok(stored.ColorByDigit_profiles, 'the pick saved the profiles')
    assert.deepEqual(stored.ColorByDigit_ticks, OFF)
  })
  await startedOn(stored, async (app) => {
    assert.equal(app.buttonTitle, 'Auto Color Cells: Off')
    assert.deepEqual(app.puzzle.cells[0].colours, [])
  })
})

test('fresh install: a saved mode that is no mode is saved over by the first profile save, so a reload still starts off', async () => {
  const stored = { ColorByDigit_ticks: 'sideways' }
  await startedOn(stored, async () => {
    pickRow('cells', 1)
    assert.deepEqual(stored.ColorByDigit_ticks, OFF)
  })
  await startedOn(stored, async (app) => {
    assert.equal(app.buttonTitle, 'Auto Color Cells: Off')
  })
})

test('entry point: a Framework without getApp turns off the features that need an app, each named once, and starts the rest', async () => {
  const calls = []
  const Framework = { getData: () => null, setData () {}, removeData () {}, addSetting: () => calls.push('setting'), showDialog () {}, closeDialog () {}, app: { tools: { colour: {} } } }
  await withScript(scriptFromSrc('auto-color-cells.user.js'), { document: pageDocument(), window: pageWindow(), Framework }, async ({ warnings }) => {
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(warnings, ['color-by-digit: cell coloring, opening coloring outside undo, mode button, colors after loading skipped because SudokuPad has no Framework.getApp'])
    assert.deepEqual(calls, ['setting'])
  })
})

const startedWith = (app, fn, stored = {}) => startedOn({ ColorByDigit_profiles: { profiles: [{ name: 'Odd/Even', groups: ODD }], active: 0 }, ...stored }, fn, app)

const select = (app, i) => app.select(app.puzzle.cells[i])
const types = (app) => app.calls.map((c) => c.split(':')[0])

test('cell coloring: a digit entry is one group with its color change inside it', async () => {
  await startedWith(mockApp([{}, {}]), async (app) => {
    select(app, 0)
    app.calls.length = 0
    app.act({ type: 'value', arg: '1' })
    assert.deepEqual(types(app), ['groupstart', 'value', 'colour', 'groupend'])
    assert.deepEqual(app.puzzle.cells[0].colours, ['1'])
    assert.equal(app.puzzle.inGroup, false)
  })
})

test('cell coloring: with Multi-color off, taking a second color off a cell that clears it still leaves the cell its group color', async () => {
  await startedWith(mockApp([{ colours: ['1', '2'] }], { single: true }), async (app) => {
    select(app, 0)
    app.act({ type: 'value', arg: '3' })
    assert.deepEqual(app.puzzle.cells[0].colours, ['1'])
    assert.equal(app.puzzle.inGroup, false)
  })
})

test('cell coloring: an entry SudokuPad already runs in a group adds its colors to that group, never opens another', async () => {
  await startedWith(mockApp([{}]), async (app) => {
    select(app, 0)
    app.act({ type: 'groupstart' })
    app.calls.length = 0
    app.act({ type: 'value', arg: '2' })
    assert.equal(types(app).includes('groupstart'), false)
    assert.equal(types(app).includes('groupend'), false)
    assert.equal(app.puzzle.inGroup, true)
    assert.deepEqual(app.puzzle.cells[0].colours, ['2'])
  })
})

test('cell coloring: anything that is not a digit or centre mark entry passes straight through', async () => {
  await startedWith(mockApp([{}]), async (app) => {
    select(app, 0)
    app.calls.length = 0
    app.act({ type: 'colour', arg: '9' })
    app.act({ type: 'pencilmarks', arg: '1' })
    app.act({ type: 'clear', arg: 'colour' })
    assert.deepEqual(app.calls, ['colour:9', 'pencilmarks:1', 'clear:colour'])
  })
})

test('cell coloring: a clear with nothing to clear, and a digit on a given, open no group', async () => {
  await startedWith(mockApp([{}, { given: '5' }]), async (app) => {
    select(app, 0)
    app.calls.length = 0
    app.act({ type: 'clear', arg: 'normal' })
    select(app, 1)
    app.act({ type: 'value', arg: '3' })
    assert.deepEqual(app.calls, ['clear:normal', 'value:3'])
  })
})

test('mode: in Off, saved or from auto mode saved off, a digit entry passes straight through and loading colors nothing', async () => {
  for (const saved of [{ ColorByDigit_mode: 'off' }, { ColorByDigit_auto: false }]) {
    await startedWith(mockApp([{}, { given: '1' }]), async (app) => {
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [[], []])
      select(app, 0)
      app.calls.length = 0
      app.act({ type: 'value', arg: '1' })
      assert.deepEqual(app.calls, ['value:1'])
      app.handlers.restarted.forEach((fn) => fn())
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [[], []])
    }, saved)
  }
})

test('mode: on, profiles with no mode saved or auto mode saved on, loading colors the givens', async () => {
  for (const saved of [{}, { ColorByDigit_auto: true }, { ColorByDigit_mode: 'cell', ColorByDigit_auto: false }]) {
    await startedWith(mockApp([{ given: '1' }, { given: '2' }]), async (app) => {
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [['1'], ['2']])
    }, saved)
  }
})

test('upgrade: saved ticks, an old mode word, auto mode or digit colors off load Cell and Both on, coloring the givens, and Digit and Off off, coloring nothing; the on/off is saved once and a press saves over it', async () => {
  const profiles = { profiles: [{ name: 'Odd/Even', groups: ODD }, { name: 'Low/5/High', groups: LOW }], active: 0, digitActive: 1 }
  const cases = [
    ...OLD_TICKS.map(([ticks, mode, word]) => [{ ColorByDigit_ticks: ticks }, mode, word]),
    ...OLD_WORDS.map(([word, mode]) => [{ ColorByDigit_mode: word }, mode, word]),
    ...OLD_WORDS.map(([word, mode]) => [{ ColorByDigit_mode: word, ColorByDigit_profiles: { ...profiles, useDigitColors: false } }, mode, `${word}, digit colors off`]),
    [{ ColorByDigit_auto: true }, ON, 'auto on'],
    [{ ColorByDigit_auto: false }, OFF, 'auto off']
  ]
  for (const [saved, mode, word] of /** @type {Array<[Record<string, unknown>, typeof ON, string]>} */ (cases)) {
    await startedWith(mockApp([{ given: '1' }, { given: '2' }]), async (app) => {
      assert.equal(app.buttonTitle, `Auto Color Cells: ${mode.on ? 'On' : 'Off'}`, word)
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), mode.on ? [['1'], ['2']] : [[], []], word)
      assert.deepEqual(app.stored.ColorByDigit_ticks, mode, word)
      press()
      assert.deepEqual(app.stored.ColorByDigit_ticks, pressedMode(mode), word)
      for (const key of ['ColorByDigit_mode', 'ColorByDigit_auto']) assert.equal(app.stored[key], saved[key], `${word}: ${key} is left as it was`)
    }, { ColorByDigit_profiles: profiles, ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true, ...saved })
  }
})

test('upgrade: a digit pick or digit colors off in saved profiles is ignored, not rewritten', async () => {
  const profiles = { profiles: [{ name: 'Odd/Even', groups: ODD }, { name: 'Low/5/High', groups: LOW }], active: 0, digitActive: 1, useDigitColors: false }
  await startedWith(mockApp([{ given: '1' }]), async (app) => {
    assert.deepEqual(app.stored.ColorByDigit_profiles, profiles)
  }, { ColorByDigit_profiles: profiles, ColorByDigit_ticks: ON, ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true })
})

test('upgrade: an on/off mode saved wins over an older word, and is not saved again at load', async () => {
  for (const mode of [ON, OFF]) {
    await startedWith(mockApp([{ given: '1' }]), async (app) => {
      assert.equal(app.buttonTitle, `Auto Color Cells: ${mode.on ? 'On' : 'Off'}`)
      assert.equal(app.stored.ColorByDigit_ticks, mode, 'the very object seeded, never written over')
    }, { ColorByDigit_ticks: mode, ColorByDigit_mode: mode.on ? 'off' : 'cell' })
  }
})

test('press: turning on colors the cells in one undo step', async () => {
  await startedWith(mockApp([{ value: '1' }, { value: '4' }]), async (app) => {
    assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [[], []])
    app.calls.length = 0
    press()
    assert.deepEqual(app.stored.ColorByDigit_ticks, ON)
    assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [['1'], ['2']])
    assert.deepEqual(types(app).filter((t) => t.startsWith('group')), ['groupstart', 'groupend'])
  }, { ColorByDigit_ticks: OFF })
})

test('cell coloring: a restart colors the givens again', async () => {
  await startedWith(mockApp([{ given: '1' }, { given: '2' }]), async (app) => {
    app.puzzle.cells.forEach((c) => { c.colours = [] })
    app.handlers.restarted.forEach((fn) => fn())
    assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [['1'], ['2']])
    assert.equal(app.puzzle.inGroup, false)
  })
})

test('a profile pick while on recolors the cells: a 6 goes from Odd/Even\'s even color to Low/5/High\'s high one', async () => {
  await startedWith(mockApp([{ value: '6' }]), async (app) => {
    assert.deepEqual(app.puzzle.cells[0].colours, ['2'])
    pickRow('cells', 1)
    assert.equal(app.stored.ColorByDigit_profiles.data.active, 1)
    assert.deepEqual(app.puzzle.cells[0].colours, ['q'])
  }, { ColorByDigit_ticks: ON, ColorByDigit_profiles: { profiles: [{ name: 'Odd/Even', groups: ODD }, { name: 'Low/5/High', groups: LOW }], active: 0 } })
})

test('mode: leaving cell coloring keeps a hand color in no group on a cell that held a group color too, Multi-color on or off, and sends no action: the next move takes the group colors off in its own undo step', async () => {
  for (const single of [false, true]) {
    await startedWith(mockApp([{ value: '1' }, { value: '4' }], { single }), async (app) => {
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [['1'], ['2']])
      // A hand color in no group of Odd/Even, painted while Multi-color was on.
      app.puzzle.cells[0].colours = ['1', '9']
      app.calls.length = 0
      press()
      assert.deepEqual(app.stored.ColorByDigit_ticks, OFF)
      assert.deepEqual(app.puzzle.cells.map((c) => c.colours), [['9'], []], `single ${single}`)
      assert.deepEqual(app.calls, [], `single ${single}`)
      app.select([app.puzzle.cells[1]])
      app.act({ type: 'value', arg: '7' })
      const sent = types(app)
      assert.deepEqual([sent[0], ...sent.slice(-2)], ['groupstart', 'value', 'groupend'], `single ${single}`)
      assert.equal(sent.filter((t) => t === 'clear').length, 1, `single ${single}`)
      assert.deepEqual(app.puzzle.cells.map((c) => [c.value, c.colours]), [['1', ['9']], ['7', []]], `single ${single}`)
      assert.equal(app.puzzle.inGroup, false)
    }, { ColorByDigit_mode: 'both' })
  }
})

test('Each digit: an install already offered it keeps the Each digit it has, on the first page\'s keys, and gets no second one', async () => {
  const oldEachDigit = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => ({ key: d, digits: [d] }))
  const saved = { profiles: [{ name: 'Odd/Even', groups: ODD }, { name: 'Each digit', groups: oldEachDigit }], active: 0 }
  await startedWith(mockApp([{}]), async (app) => {
    assert.deepEqual(app.stored.ColorByDigit_profiles, saved)
  }, { ColorByDigit_profiles: saved, ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true })
})

// The key at index K sits on SudokuPad's button K.
const editor = (groups, pages, page = 0, brush = null) => renderEditor({ groups, pages, page, brush })
const colorOf = (key) => (key === 'clear' ? 'transparent' : `#${key}`)
const keys = (names) => names.split(' ')
const slotKeys = (slots) => slots.map((s) => (s ? s.key : null))

test('layoutPages puts each color at its index, one slot per SudokuPad color button', () => {
  const [page] = layoutPages([keys('clear a1 a2 a3 a4 a5 a6 a7 a8 a9')], 0, colorOf)
  assert.deepEqual(slotKeys(page.slots), [null, 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'])
})

test('layoutPages keeps a visible color at index 0, and null there when index 0 is transparent', () => {
  const [lit, dark] = layoutPages([keys('z a1 a2 a3 a4 a5 a6 a7 a8 a9'), keys('clear a1 a2 a3 a4 a5 a6 a7 a8 a9')], 0, colorOf)
  assert.deepEqual(lit.slots[0], { key: 'z', value: '#z' })
  assert.equal(lit.slots[1].key, 'a1')
  assert.equal(dark.slots[0], null)
})

test('layoutPages leaves a transparent slot empty and every other color where it was', () => {
  const [page] = layoutPages([keys('clear a1 clear a3 a4 a5 a6 a7 a8 a9')], 0, colorOf)
  assert.deepEqual(slotKeys(page.slots), [null, 'a1', null, 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'])
})

test('layoutPages leaves a slot empty when the page is short or the key is unreadable', () => {
  const unreadable = (key) => (key === 'bad' ? '' : `#${key}`)
  const [page] = layoutPages([keys('a0 a1 bad')], 0, unreadable)
  assert.deepEqual(slotKeys(page.slots), ['a0', 'a1', null, null, null, null, null, null, null, null])
  assert.deepEqual(page.slots[0], { key: 'a0', value: '#a0' })
})

test('layoutPages reads any number of pages, numbering them from 0 and marking the current one', () => {
  const pages = [0, 1, 2, 3].map((p) => keys(`p${p}z p${p}a p${p}b p${p}c p${p}d p${p}e p${p}f p${p}g p${p}h p${p}i`))
  const out = layoutPages(pages, 2, colorOf)
  assert.deepEqual(out.map((p) => p.page), [0, 1, 2, 3])
  assert.deepEqual(out.map((p) => p.current), [false, false, true, false])
  assert.equal(out[3].slots[9].key, 'p3i')
})

test('palettePages reports a page that is not a list of color keys, and reads no pages when there is no palette', () => {
  const was = pageGlobals.Framework
  try {
    pageGlobals.Framework = { app: { tools: { colour: {} } } }
    assert.deepEqual(palettePages(), [])
    pageGlobals.Framework = { app: { tools: { colour: { palette: { pages: [['a', 'b'], 'oops'] } } } } }
    assert.throws(() => palettePages(), /no pages of color keys/)
    pageGlobals.Framework = { app: { tools: { colour: { palette: { pages: [['a']] }, currentPage: 0 } } } }
    assert.deepEqual(palettePages(), [['a']])
  } finally {
    pageGlobals.Framework = was
  }
})

test('readPalette reports a bad palette page as a warning and no pages, so the dialog opens with no colors rather than turning off', () => {
  const was = pageGlobals.Framework
  const warn = console.warn
  const warnings = []
  console.warn = (...args) => warnings.push(args.join(' '))
  const red = () => 'rgb(255, 0, 0)'
  try {
    pageGlobals.Framework = { app: { tools: { colour: { palette: { pages: [['a', 'b'], 'oops'] }, currentPage: 0 } } } }
    assert.deepEqual(readPalette(red), { pages: [], note: 'SudokuPad\'s color palette has no pages of color keys' })
    assert.deepEqual(warnings, ['color-by-digit: SudokuPad\'s color palette has no pages of color keys'])
    warnings.length = 0
    pageGlobals.Framework = { app: { tools: { colour: { palette: { pages: [['a', 'b']] }, currentPage: 0 } } } }
    const { pages: [page] } = readPalette(red)
    assert.deepEqual([page.current, page.slots[0], page.slots[1]], [true, { key: 'a', value: 'rgb(255, 0, 0)' }, { key: 'b', value: 'rgb(255, 0, 0)' }])
    pageGlobals.Framework = { app: { tools: { colour: {} } } }
    assert.deepEqual(readPalette(red), { pages: [], note: '' })
    assert.deepEqual(warnings, [])
  } finally {
    pageGlobals.Framework = was
    console.warn = warn
  }
})

test('PAGE_COLUMNS is the column count of the lib\'s swatch grid, and the paint grid and the arrow keys walk that many', () => {
  const libColumns = Number(STYLE_CSS.match(/\.cbd-swatches \{[^}]*grid-template-columns: repeat\((\d+), /)[1])
  assert.equal(PAGE_COLUMNS, libColumns)
  assert.match(STYLE_CSS, new RegExp(`\\[data-role="paint"\\] \\{[^}]*repeat\\(${libColumns}, `))
  const open = Array(PAGE_COLUMNS * 2).fill(true)
  assert.equal(gridTarget('ArrowDown', 0, open, PAGE_COLUMNS), PAGE_COLUMNS)
})

test('layoutColors lists the visible colors page by page, index 0 first', () => {
  const pages = layoutPages([keys('z a1 clear a3 a4 a5 a6 a7 a8 a9'), keys('clear b1 b2')], 0, colorOf)
  assert.deepEqual(layoutColors(pages).map((c) => c.key), ['z', 'a1', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'b1', 'b2'])
})

const count = (html, re) => (html.match(re) || []).length

const twoPages = () => layoutPages([keys('z a1 a2 a3 a4 a5 a6 a7 a8 a9'), keys('clear b1 b2 b3 b4 b5 b6 b7 b8 b9')], 1, colorOf)

test('initialPage opens on the page that holds the key', () => {
  assert.equal(initialPage(twoPages(), 'a4'), 0)
  assert.equal(initialPage(twoPages(), 'b4'), 1)
  assert.equal(initialPage(twoPages(), 'z'), 0)
})

test('initialPage tries the current page first when the key is on several pages', () => {
  const pages = layoutPages([keys('clear a1 shared'), keys('clear b1 shared'), keys('clear c1 shared')], 1, colorOf)
  assert.equal(initialPage(pages, 'shared'), 1)
  const other = layoutPages([keys('clear a1 shared'), keys('clear b1'), keys('clear c1 shared')], 1, colorOf)
  assert.equal(initialPage(other, 'shared'), 0)
})

test('initialPage opens on the current page when no page holds the key, and on the first page with none current', () => {
  assert.equal(initialPage(twoPages(), 'nope'), 1)
  assert.equal(initialPage(layoutPages([keys('clear a1'), keys('clear b1')], 5, colorOf), 'nope'), 0)
  assert.equal(initialPage([], 'a'), 0)
})

const options = (html) => [...html.matchAll(/<option value="(\d+)"( selected)?>([^<]*)<\/option>/g)].map((m) => [m[1], Boolean(m[2]), m[3]])

const g = (key, digits) => ({ key, digits })

test('painting a digit moves it out of its group and into the brush color\'s group', () => {
  assert.deepEqual(paintDigit([g('a', ['1', '2']), g('b', ['3'])], '2', 'b'), [g('a', ['1']), g('b', ['2', '3'])])
})

test('painting a digit that has no group starts a group when the brush color has none, and joins it when it has one', () => {
  assert.deepEqual(paintDigit([g('a', ['1'])], '5', 'z'), [g('a', ['1']), g('z', ['5'])])
  assert.deepEqual(paintDigit([g('a', ['1'])], '5', 'a'), [g('a', ['1', '5'])])
})

test('a click in the brush color clears the digit', () => {
  assert.deepEqual(paintDigit([g('a', ['1', '2']), g('b', ['3'])], '3', 'b').map((x) => x.key), ['a'])
  assert.deepEqual(paintDigit([g('a', ['1', '2'])], '2', 'a'), [g('a', ['1'])])
})

test('a group that loses its last digit disappears, to a paint over it or a clear', () => {
  assert.deepEqual(paintDigit([g('a', ['1']), g('b', ['2'])], '1', 'b'), [g('b', ['1', '2'])])
  assert.deepEqual(paintDigit([g('a', ['1'])], '1', 'a'), [])
})

test('groups follow their lowest digit, with 0 counting after 9, and a group lists its digits 0 first', () => {
  assert.deepEqual(paintDigit([g('b', ['5', '6']), g('c', ['0', '8'])], '2', 'z'), [g('z', ['2']), g('b', ['5', '6']), g('c', ['0', '8'])])
  assert.deepEqual(paintDigit([g('b', ['5', '6']), g('c', ['0', '8'])], '1', 'c'), [g('c', ['0', '1', '8']), g('b', ['5', '6'])])
  assert.deepEqual(paintDigit([g('a', ['0']), g('b', ['9'])], '4', 'b'), [g('b', ['4', '9']), g('a', ['0'])])
})

test('groups that share a color merge into one, then the groups are ordered by lowest digit', () => {
  assert.deepEqual(canonicalGroups([g('a', ['4']), g('b', ['1']), g('a', ['2'])]), [g('b', ['1']), g('a', ['2', '4'])])
  assert.deepEqual(canonicalGroups([g('a', ['5']), g('a', ['3'])]), [g('a', ['3', '5'])])
})

test('a saved group with no digits is no group', () => {
  assert.deepEqual(canonicalGroups([g('a', []), g('b', ['1'])]), [g('b', ['1'])])
})

test('every preload comes out of canonicalGroups unchanged', () => {
  Object.entries(PRELOADS).forEach(([name, groups]) => assert.deepEqual(canonicalGroups(groups), groups, name))
})

test('canonicalGroups and the paint operations do not change the list they were given', () => {
  const before = [g('a', ['2']), g('b', ['1']), g('a', ['3'])]
  const copy = structuredClone(before)
  canonicalGroups(before)
  paintDigit(before, '2', 'b')
  setDigitGroup(before, '1', null)
  assert.deepEqual(before, copy)
})

test('setDigitGroup moves a digit into the group of a color key or, given null, out of every group', () => {
  assert.deepEqual(setDigitGroup([g('a', ['1', '2'])], '2', 'b'), [g('a', ['1']), g('b', ['2'])])
  assert.deepEqual(setDigitGroup([g('a', ['1', '2'])], '2', null), [g('a', ['1'])])
  assert.deepEqual(setDigitGroup([g('a', ['1', '2'])], '2', 'a'), [g('a', ['1', '2'])])
})

test('strokeKey is the brush color to paint with, or null to clear, from the digit a stroke starts on', () => {
  const groups = [g('a', ['1']), g('b', ['2'])]
  assert.equal(strokeKey(groups, '1', 'a'), null)
  assert.equal(strokeKey(groups, '2', 'a'), 'a')
  assert.equal(strokeKey(groups, '3', 'a'), 'a')
})

test('startingBrush is the lowest group\'s color, else the first visible color of the current page, else null', () => {
  const pages = twoPages()
  assert.equal(startingBrush(canonicalGroups([g('b3', ['2']), g('a2', ['1'])]), pages), 'a2')
  assert.equal(startingBrush([], pages), 'b1')
  assert.equal(startingBrush([], layoutPages([keys('z a1')], 0, colorOf)), 'a1')
  assert.equal(startingBrush([], layoutPages([keys('z')], 0, colorOf)), 'z')
  assert.equal(startingBrush(canonicalGroups([g('gone', ['1'])]), pages), 'b1')
  assert.equal(startingBrush([], []), null)
  assert.equal(startingBrush([], layoutPages([keys('clear')], 0, colorOf)), null)
})

test('renderEditor draws one page pulldown, labelled Page 1, Page 2 (current), with the shown page selected', () => {
  const html = editor([], twoPages(), 1)
  assert.deepEqual(options(html), [['0', false, 'Page 1'], ['1', true, 'Page 2 (current)']])
  assert.equal(count(html, /<select/g), 1)
})

test('renderEditor draws only the shown page\'s swatches, as the shared color block\'s palette buttons, index 0 after 9', () => {
  const first = editor([], twoPages(), 0)
  const swatchKeys = (html) => [...html.matchAll(/<button [^>]*data-role="swatch" data-key="([^"]*)"/g)].map((m) => m[1])
  assert.deepEqual(swatchKeys(first), ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9', 'z'])
  assert.equal(count(first, /data-key="b1"/g), 0)
  const second = editor([], twoPages(), 1)
  assert.equal(swatchKeys(second).length, 9)
  assert.equal(count(second, /data-key="a1"/g), 0)
})

test('renderEditor draws an empty slot as a spacer with no button, so nothing shifts', () => {
  const pages = layoutPages([keys('clear a1 clear a3 a4 a5 a6 a7 a8 a9')], 0, colorOf)
  const html = editor([], pages, 0, 'a1')
  assert.equal(count(html, /<button [^>]*data-role="swatch"/g), 8)
  assert.match(html, /data-key="a1"[^>]*><\/button><span [^>]*data-empty="slot"><\/span><button [^>]*data-key="a3"/)
})

test('renderEditor marks only the brush as selected', () => {
  const html = editor([], twoPages(), 0, 'a2')
  assert.equal(count(html, /aria-pressed="true"/g), 1)
  assert.match(html, /data-key="a2"[^>]*aria-pressed="true"/)
  assert.equal(count(editor([], twoPages(), 0, 'b2'), /aria-pressed="true"/g), 0)
  assert.equal(count(editor([], twoPages(), 0, null), /aria-pressed="true"/g), 0)
})

test('renderEditor puts the digit pad beside the swatch grid, in rows of three keys the swatches\' size, with 0 under 7', () => {
  const html = editor([], twoPages(), 0, 'a1')
  assert.deepEqual(padCells(html), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'pad', 'pad'])
  for (const grid of ['#color-by-digit-editor [data-role="paint"]', '#color-by-digit-editor .cbd-swatches']) {
    assert.equal(propertyOf(grid, 'display'), 'grid', grid)
    assert.equal(propertyOf(grid, 'gap'), '4px', grid)
    assert.equal(propertyOf(grid, 'grid-template-columns'), 'repeat(3, 34px)', grid)
  }
})

function paintBlock (html) {
  const block = /<div class="cbd-swatches">(.*?)<\/div><div data-role="paint">(.*?)<\/div>/.exec(html)
  assert.ok(block, 'the pad follows the swatch grid in its row')
  const swatches = [...block[1].matchAll(/<(?:button|span)[^>]*?(?:data-key="([a-z0-9]+)"|data-empty="(\w+)")[^>]*>/g)].map((m) => m[1] || m[2])
  const pad = [...block[2].matchAll(/<(?:button|span)[^>]*?(?:data-digit="(\d)"|data-empty="(\w+)")[^>]*>/g)].map((m) => m[1] || m[2])
  return { swatches, pad }
}
const padCells = (html) => paintBlock(html).pad

test('renderEditor puts 0 on a fourth row under 7 when the page has no 0 swatch', () => {
  const [dark] = layoutPages([keys('clear a1 a2 a3 a4 a5 a6 a7 a8 a9')], 0, colorOf)
  const { swatches, pad } = paintBlock(editor([], [dark]))
  assert.equal(swatches.length, 9)
  assert.deepEqual(pad.slice(9), ['0', 'pad', 'pad'])
})

test('renderEditor draws a digit key as a cell filled with its group\'s color at 60%, and a digit in no group blank', () => {
  const html = editor([g('a2', ['1', '3']), g('b2', ['0'])], twoPages(), 0, 'a2')
  const key = (d) => html.match(new RegExp(`<button[^>]*data-digit="${d}"[^>]*>`))[0]
  assert.match(key('1'), /data-key="a2" style="background:color-mix\(in srgb, #a2 60%, transparent\)"/)
  assert.match(key('0'), /data-key="b2" style="background:color-mix\(in srgb, #b2 60%, transparent\)"/)
  assert.match(key('2'), /data-key=""/)
  assert.doesNotMatch(key('2'), /style=/)
})

test('a digit key is a square-cornered cell with a black outline: a painted digit in SudokuPad\'s entered-digit blue, an unpainted one white with a grey digit', () => {
  const key = '#color-by-digit-editor [data-act="digit"]'
  assert.equal(propertyOf(key, 'border-radius'), '0')
  assert.equal(propertyOf(key, 'border'), '1px solid #000')
  assert.equal(propertyOf(key, 'background'), '#fff')
  assert.equal(propertyOf(key, 'color'), '#999')
  assert.equal(propertyOf(`${key}:not([data-key=""])`, 'color'), 'rgb(29, 106, 229)')
})

test('renderEditor draws a digit whose color is on no page with the unset look', () => {
  const html = editor([g('gone', ['5'])], twoPages(), 0, 'a1')
  assert.match(html.match(/<button[^>]*data-digit="5"[^>]*>/)[0], /data-key="gone" class="cbd-unset"/)
})

test('renderEditor has no group rows, no Add group and no ×, and keeps a Clear all button after the profile list', () => {
  const html = renderEditor({ groups: [g('a', ['1'])], pages: twoPages(), page: 0, brush: 'a', profilesHtml: '<div id="mark-profiles"></div>' })
  assert.doesNotMatch(html, /data-act="(open|remove|add-group)"|Add group|Remove group|cbd-group/)
  assert.equal(count(html, /data-act="clear"[^>]*>Clear all</g), 1)
  assert.ok(html.indexOf('mark-profiles') < html.indexOf('data-act="clear"'))
})

test('renderEditor keeps the "No palette colors found" note, and draws no pulldown or swatch, when no page has a color', () => {
  const html = editor([], layoutPages([], 0, colorOf), 0)
  assert.match(html, /No palette colors found/)
  assert.equal(count(html, /data-role="swatch"|<select/g), 0)
  assert.equal(count(editor([], twoPages(), 0), /No palette colors found/g), 0)
})

test('renderEditor shows a bad palette\'s note in place of "No palette colors found", as Text Anywhere and Pen Tool Extras show theirs', () => {
  const html = renderEditor({ groups: [g('a', ['1'])], pages: [], page: 0, brush: 'a', paletteNote: 'SudokuPad\'s color palette has no pages of color keys' })
  assert.match(html, /<div class="cbd-note" data-role="palette-note">SudokuPad's color palette has no pages of color keys, so digits cannot be painted\.<\/div>/)
  assert.doesNotMatch(html, /No palette colors found/)
})

test('the paint area stops touch scrolling and text selection, and the name box stays selectable', () => {
  assert.match(STYLE_CSS, /#color-by-digit-editor \[data-role="paint"\] \{[^}]*touch-action: none/)
  assert.match(STYLE_CSS, /#color-by-digit-editor \{[^}]*user-select: none/)
  assert.match(STYLE_CSS, /\[data-role="profile-name"\] \{[^}]*user-select: text/)
})

const VALUE_PROPERTIES = ['background', 'color', 'width', 'height', 'font-size']

test('the editor and the profile list carry inline only the styles that depend on a value', () => {
  const profiles = renderProfiles(profileState, colorFor, 0)
  const html = editor([{ key: 'a2', digits: ['1', '3'] }, { key: 'zz', digits: ['5'] }], twoPages(), 0, 'a2')
  const properties = [...(profiles + html).matchAll(/ style="([^"]*)"/g)].flatMap((m) => m[1].split(';').filter(Boolean).map((d) => d.split(':')[0].trim()))
  assert.ok(properties.length > 0)
  assert.deepEqual([...new Set(properties)].filter((p) => !VALUE_PROPERTIES.includes(p)), [])
})

test('the stylesheet scopes every rule to the editor, the dialog and its options row, or Auto Color Cells\'s own classes', () => {
  const selectors = [...STYLE_CSS.matchAll(/^ *([^{}@\n]+) \{/gm)].flatMap((m) => m[1].split(', '))
  assert.ok(selectors.length > 20)
  const scope = /^(#color-by-digit-editor|#color-by-digit-menu|\.dialog:has\(#color-by-digit-editor\)|\.cbd-)/
  assert.deepEqual(selectors.filter((s) => !scope.test(s)), [])
})

test('rowAfterKey: Enter and Space stay, the arrows step and wrap at both ends, other keys give null', () => {
  assert.equal(rowAfterKey('Enter', 1, 3), 1)
  assert.equal(rowAfterKey(' ', 2, 3), 2)
  assert.equal(rowAfterKey('ArrowDown', 1, 3), 2)
  assert.equal(rowAfterKey('ArrowRight', 2, 3), 0)
  assert.equal(rowAfterKey('ArrowUp', 1, 3), 0)
  assert.equal(rowAfterKey('ArrowLeft', 0, 3), 2)
  assert.equal(rowAfterKey('a', 1, 3), null)
  assert.equal(rowAfterKey('Tab', 1, 3), null)
})

test('copiedSettings: the profiles and the mode in force, groups saved before profiles included, and no older mode', () => {
  const saved = { ColorByDigit_profiles: { profiles: [{ name: 'Odd/Even', groups }], active: 0 }, ColorByDigit_ticks: OFF, ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true, ColorByDigit_groups: [{ key: 'z', digits: ['1'] }], ColorByDigit_mode: 'cell', ColorByDigit_auto: true, Other_key: 1 }
  const { ColorByDigit_groups: _legacy, ColorByDigit_mode: _word, ColorByDigit_auto: _auto, Other_key: _other, ...ours } = saved
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore(saved))), structuredClone(ours))
  const legacyOnly = { ColorByDigit_groups: [{ key: '3', digits: ['1', '2'] }] }
  const copied = JSON.parse(copiedSettings(fakeStore(legacyOnly)))
  assert.deepEqual(copied.ColorByDigit_profiles, structuredClone(fromStored(null, legacyOnly.ColorByDigit_groups)))
  assert.equal(copied.ColorByDigit_profiles.profiles[copied.ColorByDigit_profiles.active].groups[0].key, '3')
  assert.deepEqual(copied.ColorByDigit_ticks, ON)
  assert.equal('ColorByDigit_mode' in copied, false)
  assert.equal('ColorByDigit_auto' in copied, false)
  assert.equal('ColorByDigit_addedPreloads' in copied, false, 'a preload mark not set is left out, so a paste never removes the target\'s mark')
  assert.equal('ColorByDigit_addedEachDigit' in copied, false)
  assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ ColorByDigit_auto: false }))).ColorByDigit_ticks, OFF)
  for (const [word, mode] of OLD_WORDS) assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ ColorByDigit_mode: word }))).ColorByDigit_ticks, mode, word)
  for (const [ticks, mode, word] of OLD_TICKS) assert.deepEqual(JSON.parse(copiedSettings(fakeStore({ ColorByDigit_ticks: ticks }))).ColorByDigit_ticks, mode, word)
})

test('pastedSettings: a state that keeps every profile is kept, one that loses a profile is skipped and counted, other keys are ignored', () => {
  const profiles = { profiles: [{ name: ' Odd/Even ', groups }], active: 0 }
  const pasted = readPaste(JSON.stringify({ ColorByDigit_profiles: profiles, ColorByDigit_ticks: ticksOf(true, false, false), ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true, DarkPage_color: '#ffffff' }))
  assert.deepEqual(pasted.values, { ColorByDigit_profiles: fromStored(profiles), ColorByDigit_addedPreloads: true, ColorByDigit_addedEachDigit: true })
  assert.equal(pasted.skipped, 0)
  const oneBad = { profiles: [{ name: 'Odd/Even', groups }, { name: 'bad' }], active: 0 }
  assert.deepEqual(readPaste(JSON.stringify({ ColorByDigit_profiles: oneBad, ColorByDigit_ticks: ON })), { values: {}, skipped: 1 })
  assert.deepEqual(readPaste(JSON.stringify({ ColorByDigit_profiles: { profiles: [] } })), { values: {}, skipped: 1 })
})

test('pastedSettings: a pasted mode, in any shape a copy has carried it, is ignored and not counted (#1625)', () => {
  const paste = (data) => readPaste(JSON.stringify(data))
  for (const data of [{ ColorByDigit_ticks: ON }, { ColorByDigit_ticks: OFF }, { ColorByDigit_ticks: ticksOf(true, true, true) }, { ColorByDigit_mode: 'both' }, { ColorByDigit_auto: false }, { ColorByDigit_ticks: 'sideways' }]) {
    assert.deepEqual(paste(data), { values: {}, skipped: 0 }, JSON.stringify(data))
  }
})

test('pastedSettings: profiles copied with a digit pick or digit colors off are accepted, with neither kept, and leave the mode in force alone', () => {
  const two = { profiles: [{ name: 'A', groups }, { name: 'B', groups: [] }], active: 1 }
  for (const extra of [{ digitActive: 0 }, { useDigitColors: false }, { digitActive: 0, useDigitColors: false }]) {
    const { values, skipped } = readPaste(JSON.stringify({ ColorByDigit_profiles: { ...two, ...extra } }))
    assert.equal(skipped, 0, JSON.stringify(extra))
    assert.deepEqual(values, { ColorByDigit_profiles: fromStored(two) }, JSON.stringify(extra))
  }
  const withWord = readPaste(JSON.stringify({ ColorByDigit_profiles: { ...two, digitActive: 0, useDigitColors: false }, ColorByDigit_mode: 'both' })).values
  assert.deepEqual(Object.keys(withWord), ['ColorByDigit_profiles'])
})

test('pastedSettings: text with none of this script\'s keys pastes and skips nothing', () => {
  assert.deepEqual(readPaste('{}'), { values: {}, skipped: 0 })
  assert.deepEqual(readPaste(JSON.stringify({ DarkPage_color: '#ffffff' })), { values: {}, skipped: 0, from: 'Dark Page' })
})

const runCells = (svg) => [...svg.matchAll(/<g data-role="chip" data-key="([^"]*)">(?:<rect data-role="chip-base"[^>]*fill="#fff"\/>)?<rect x="([\d.]+)" y="0" width="([\d.]+)" height="[\d.]+" fill="([^"]*)"(?: fill-opacity="([\d.]+)")?\/><text[^>]*fill="([^"]*)"[^>]*>([^<]*)<\/text><\/g>/g)]
  .map((m) => ({ key: m[1], x: Number(m[2]), width: Number(m[3]), fill: m[4], opacity: m[5], ink: m[6], digit: m[7] }))

test('renderChips draws a joined run of square cells: one outer outline, n-1 single dividers, no rounded corners and no gaps', () => {
  for (const n of [1, 2, 3]) {
    const groups = Array.from({ length: n }, (_, i) => ({ key: 'k' + i, digits: [String(i + 1)] }))
    const svg = renderChips(cellChips(groups), colorFor, { size: 16 })
    assert.equal(count(svg, /<rect [^>]*fill="none"/g), 1, `${n} cells: ${svg}`)
    assert.equal(count(svg, /<line /g), n - 1)
    assert.doesNotMatch(svg, /rx=/)
    const cells = runCells(svg)
    assert.deepEqual(cells.map((c) => c.digit), groups.map((g) => g.digits[0]))
    cells.forEach((c, i) => assert.equal(c.x, i === 0 ? 0 : cells[i - 1].x + cells[i - 1].width, `cell ${i} of ${n} leaves a gap`))
    assert.match(svg, new RegExp(`^<svg data-role="chips" width="${16 * n}" height="16" `))
  }
})

test('renderChips draws each mode the way it colors the board: On fills with blue digits, Off white and grey', () => {
  const groups = [{ key: 'a', digits: ['3'] }, { key: 'b', digits: ['7'] }]
  const look = (style) => {
    const svg = renderChips(cellChips(groups), colorFor, { size: 16, style })
    const outline = /<rect [^>]*fill="none" stroke="([^"]*)"/.exec(svg)[1]
    const dividers = [...svg.matchAll(/<line [^>]*stroke="([^"]*)"/g)].map((m) => m[1])
    return { cells: runCells(svg).map((c) => [c.fill, c.ink]), outline, dividers }
  }
  // On the near-black chip the blue is darkened until it reads at 3:1; on the pale one it stays SudokuPad's.
  assert.deepEqual(look('on'), { cells: [['rgb(10, 10, 10)', '#001f56'], ['rgb(240, 240, 240)', 'rgb(29, 106, 229)']], outline: '#000', dividers: ['#000'] })
  assert.deepEqual(look('off'), { cells: [['#fff', '#888'], ['#fff', '#888']], outline: '#aaa', dividers: ['#aaa'] })
})

test('renderChips gives a group whose palette color is unreadable a grey cell with SudokuPad\'s own digit color', () => {
  assert.deepEqual(runCells(renderChips(cellChips([{ key: 'q', digits: ['2'] }]), () => '', { size: 16, style: 'on' })).map((c) => [c.fill, c.ink]), [['#ccc', 'rgb(29, 106, 229)']])
})

test('renderChips draws a group color at SudokuPad\'s 60% cell opacity, and a white cell whole', () => {
  const groups = [{ key: 'a', digits: ['3'] }]
  const opacities = (style) => runCells(renderChips(cellChips(groups), colorFor, { size: 16, style })).map((c) => c.opacity)
  assert.deepEqual(opacities('on'), ['0.6'])
  assert.deepEqual(opacities('off'), [undefined])
  const uncovered = runCells(renderChips([{ digit: '8', cellKey: undefined }], colorFor, { size: 16 }))
  assert.deepEqual(uncovered.map((c) => [c.fill, c.opacity]), [['#fff', undefined]])
})

test('renderChips draws a tinted chip over a white base, so it looks the same on any button color, and no base under a whole chip', () => {
  const bases = (style) => count(renderChips(cellChips([{ key: 'a', digits: ['3'] }]), colorFor, { size: 16, style }), /data-role="chip-base"/g)
  assert.equal(bases('on'), 1)
  assert.equal(bases('off'), 0)
  assert.match(renderChips(cellChips([{ key: 'a', digits: ['3'] }]), colorFor, { size: 16 }), /<rect data-role="chip-base"[^>]*fill="#fff"\/><rect [^>]*fill-opacity="0.6"/)
})

test('renderChips draws every chip digit at 3:1 against its chip over white for 5,832 sampled colors', () => {
  const { contrastRatio } = require('./contrast.js')
  const levels = Array.from({ length: 18 }, (_, i) => Math.round(i * 255 / 17))
  const samples = levels.flatMap((r) => levels.flatMap((g) => levels.map((b) => `rgb(${r}, ${g}, ${b})`)))
  assert.equal(samples.length, 5832)
  for (const color of samples) {
    const [cell] = runCells(renderChips(cellChips([{ key: 'a', digits: ['3'] }]), () => color, { size: 16, style: 'on' }))
    const opacity = Number(cell.opacity ?? 1)
    const shown = parseColor(cell.fill).map((c) => opacity * c + (1 - opacity) * 255)
    assert.equal(contrastRatio(parseColor(cell.ink), shown) >= 3, true, `${color}: ${cell.ink}`)
  }
})

test('renderChips draws three blank dashed cells for a profile with no groups, in a run as wide as three chips', () => {
  const svg = renderChips(cellChips([]), colorFor, { size: 16 })
  assert.match(svg, /^<svg data-role="chips" width="48" height="16" /)
  assert.equal(count(svg, /<rect data-role="blank-chip"[^>]*fill="#fff"/g), 3)
  assert.equal(count(svg, /<line [^>]*stroke-dasharray=/g), 2)
  assert.match(svg, /<rect [^>]*fill="none" stroke="#aaa" [^>]*stroke-dasharray=/)
  assert.deepEqual(runCells(svg), [])
})

test('iconHtml centres the three blank cells of a profile with no groups', () => {
  const svg = /<svg data-role="chips"[\s\S]*?<\/svg>/.exec(iconHtml('on', cellChips([]), colorFor))[0]
  assert.match(svg, /width="114" height="38" x="-7" y="31"/)
  assert.equal(count(svg, /data-role="blank-chip"/g), 3)
})

test('iconHtml draws the run of cells in the mode\'s look with the switch and no state word, and keeps the menu arrow box', () => {
  const groups = [{ key: 'a', digits: ['3'] }, { key: 'b', digits: ['7'] }]
  for (const mode of ['on', 'off']) {
    const html = iconHtml(mode, cellChips(groups), colorFor)
    const run = /<svg data-role="chips"[\s\S]*?<\/svg>/.exec(html)[0]
    assert.deepEqual(runCells(run), runCells(renderChips(cellChips(groups), colorFor, { size: 1, style: mode })), mode)
    assert.match(html, new RegExp(`data-role="switch" data-on="${mode !== 'off'}"`), mode)
    assert.doesNotMatch(html, />(ON|OFF)</, mode)
    assert.match(html, /aria-label="Auto Color Cells profiles"/)
    assert.match(html, /data-role="menu"[^>]*aria-haspopup="menu"[^>]*right:[^;"]*;bottom:/)
  }
})

test('renderMenu puts every row\'s chips, a run of cells in the On look, in a column of one fixed width, so the names line up', () => {
  const rows = menuRows(renderMenu(synced, colorFor))
  assert.equal(new Set(rows.map((r) => r.chipWidth)).size, 1)
  assert.match(rows[0].chipWidth, /width:\d+px/)
  const html = renderMenu(profileState, colorFor)
  assert.deepEqual(runCells(/<svg data-role="chips"[\s\S]*?<\/svg>/.exec(html)[0]), runCells(renderChips(cellChips(LOW), colorFor, { size: 16 })))
})

const rulesFor = (css, selector) => [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter((m) => m[1].split(',').map((x) => x.trim()).includes(selector))
  .map((m) => m[2].replace(/\s+/g, ' ').trim()).join(' ')
const declarationsOf = (selector) => rulesFor(STYLE_CSS, selector)
const propertyOf = (selector, property) => new RegExp(`(?:^|;) *${property}: *([^;]+)`).exec(rulesFor(STYLE_CSS, selector))?.[1].trim()

test('renderProfiles draws each row\'s chips as a run of cells in the On look', () => {
  const html = renderProfiles(profileState, colorFor, 0)
  const runs = [...html.matchAll(/<svg data-role="chips"[\s\S]*?<\/svg>/g)].map((m) => runCells(m[0]))
  assert.deepEqual(runs, [runCells(renderChips(cellChips(LOW), colorFor, { size: 16 })), runCells(renderChips(cellChips(ODD), colorFor, { size: 16 }))])
})

test('under the list, Move up is disabled for the first profile and Move down for the last', () => {
  const disabled = (selected, state = synced) => [-1, 1].map((step) => / disabled/.test(new RegExp(`<button[^>]*data-act="move" data-step="${step}"[^>]*>`).exec(renderProfiles(state, colorFor, selected))[0]))
  assert.deepEqual([0, 1, 2].map((i) => disabled(i)), [[true, false], [false, false], [false, true]])
  assert.deepEqual(disabled(0, { profiles: synced.profiles.slice(0, 1), active: 0 }), [true, true])
})

test('the profile list\'s delete and + New profile are plain text buttons, not boxed ones', () => {
  const html = renderProfiles(profileState, colorFor, 0)
  assert.match(html, /<button type="button" class="cbd-text-button" data-act="delete"/)
  assert.match(html, /<button type="button" class="cbd-text-button" data-act="new-profile"[^>]*>\+ New profile</)
  assert.doesNotMatch(html, /cbd-button/)
  const plain = declarationsOf('#color-by-digit-editor .cbd-text-button')
  assert.match(plain, /background: none/)
  assert.match(plain, /border: none/)
})

test('cellChips shows one digit per group of the profile, its first three, each with its group\'s key', () => {
  assert.deepEqual(cellChips(LOW), [{ digit: '1', cellKey: '6' }, { digit: '5', cellKey: '5' }, { digit: '9', cellKey: 'q' }])
  assert.deepEqual(cellChips(ODD).map((c) => c.digit), ['5', '4'])
  assert.deepEqual(cellChips(EACH_DIGIT).map((c) => c.digit), ['1', '2', '3'])
})

const completeRoots = () => {
  const app = { act () {}, check () {}, select () {}, deselect () {}, on () {}, refreshControls () {}, puzzle: { cells: [], selectedCells: [], undoStack: [], redoStack: [], replayStack: [], stateStack: [], createState () {}, logReplayAct () {}, replayPlay () {}, saveProgress () {}, logUndoAct () {}, findHighestCellProp () {}, isCompleted () {}, on () {}, addEventListener () {}, removeEventListener () {} } }
  return { Framework: { getApp () {}, getData () {}, setData () {}, removeData () {}, addControlButton () {}, addSetting () {}, showDialog () {}, closeDialog () {}, app: { tools: { colour: {} } } }, app }
}

test('Auto Color Cells declares each SudokuPad internal it calls, and a complete SudokuPad lacks none', () => {
  assert.deepEqual(lackingInternals(FEATURES, completeRoots()), new Map())
})

test('without one internal, only the features that need it are lacking', () => {
  /** @type {Array<[string, string[]]>} */
  const cases = [
    ['app.act', ['cells']], ['app.check', ['cells']], ['app.select', ['cells']], ['app.deselect', ['cells']], ['app.on', ['cells']],
    ['app.puzzle.cells', ['cells', 'loading']], ['app.puzzle.selectedCells', ['cells']], ['app.puzzle.undoStack', ['cells', 'opening']], ['app.puzzle.redoStack', ['cells', 'opening']], ['app.puzzle.replayStack', ['cells', 'opening']], ['app.puzzle.saveProgress', ['cells']], ['app.puzzle.logUndoAct', ['cells']], ['app.puzzle.findHighestCellProp', ['cells']], ['app.puzzle.isCompleted', ['cells']],
    ['app.puzzle.stateStack', ['opening']], ['app.puzzle.createState', ['opening']], ['app.puzzle.logReplayAct', ['opening']], ['app.puzzle.replayPlay', ['opening']], ['app.puzzle.on', ['cells', 'opening']],
    ['app.puzzle.addEventListener', ['loading']], ['app.puzzle.removeEventListener', ['loading']],
    ['app.refreshControls', ['button']], ['Framework.addControlButton', ['button']],
    ['Framework.getApp', ['cells', 'opening', 'button', 'loading']],
    ['Framework.getData', ['saved', 'editor']], ['Framework.setData', ['saved', 'editor']], ['Framework.removeData', ['saved']],
    ['Framework.addSetting', ['editor']], ['Framework.showDialog', ['editor']], ['Framework.closeDialog', ['editor']], ['Framework.app.tools.colour', ['palette']]
  ]
  for (const [internal, features] of cases) {
    assert.deepEqual(lackingInternals(FEATURES, withoutPath(completeRoots(), internal)), new Map([[internal, features]]), internal)
  }
})

const SCRIPT = scriptFromSrc('auto-color-cells.user.js')

test('a document listener of the mode button whose own code throws turns the button off, and the throw stays in the script', () => {
  const runs = failEachListener(SCRIPT, FEATURES, 'document')
  assert.equal(runs.length, 5, runs.map(({ where }) => where).join(', '))
  for (const { where, escaped, warnings } of runs) {
    assert.deepEqual(escaped.map(({ error }) => String(error)), [], where)
    assert.match(warnings.join('\n'), /^color-by-digit: mode button skipped because SudokuPad changed: Error: the listener read event\./, where)
  }
})

test('with cell coloring off, the icon is drawn once the puzzle has loaded, and not before', async () => {
  const listeners = []
  const cells = []
  const icon = { outerHTML: 'old icon' }
  const appended = []
  // No `act`: SudokuPad has no cell coloring to wait for, so only the icon waits on the load.
  const app = { puzzle: { cells, selectedCells: [], undoStack: [], redoStack: [], replayStack: [], saveProgress: () => {}, addEventListener: (type, fn) => listeners.push({ type, fn }), removeEventListener: (type, fn) => { const i = listeners.findIndex((l) => l.type === type && l.fn === fn); if (i >= 0) listeners.splice(i, 1) }, on: () => {} }, deselect: () => {}, select: () => {}, on: () => {}, refreshControls: () => {} }
  const document = pageDocument({
    querySelector: (selector) => (selector === '#control-colorbydigit .icon' ? icon : null),
    head: { appendChild: (el) => appended.push(el) }
  })
  const Framework = {
    getApp: () => Promise.resolve(app),
    getData: (key) => (key === 'ColorByDigit_mode' ? 'off' : null),
    setData () {},
    removeData () {},
    addControlButton () {},
    addSetting () {},
    showDialog () {},
    closeDialog () {},
    app: { tools: { colour: {} } }
  }
  await withScript(scriptFromSrc('auto-color-cells.user.js'), { document, window: pageWindow(), Framework }, async () => {
    await new Promise((resolve) => setImmediate(resolve))
    const loaded = listeners.filter(({ type }) => type === 'progressloaded')
    assert.equal(loaded.length, 1, 'one listener waits for the load')
    assert.equal(icon.outerHTML, 'old icon', 'the icon is not drawn before the load')
    cells.push({ given: '1', colours: [], propVisible: () => false, propGet: () => [] })
    loaded[0].fn()
    assert.match(icon.outerHTML, /^<div class="icon"/, 'the icon is drawn again')
    assert.equal(appended.some((el) => el.id === 'color-by-digit-digits'), false, 'no digit shades')
    assert.equal(listeners.filter(({ type }) => type === 'progressloaded').length, 0, 'the listener is gone once it has run, since SudokuPad ignores { once: true }')
  })
})

const dialogState = () => ({ profiles: [{ name: 'A', groups: [g('a2', ['1'])] }, { name: 'B', groups: [g('b3', ['2'])] }, { name: 'C', groups: [] }], active: 1 })
const opened = (state = dialogState()) => openingDraft(state, twoPages())
const run = (draft, ...events) => events.reduce(reduceDraft, draft)
const shownGroups = (draft) => draft.state.profiles[draft.selected].groups

test('openingDraft selects the active profile, keeps its name, and starts the brush on its lowest group\'s color and page', () => {
  const draft = opened(dialogState())
  assert.deepEqual({ selected: draft.selected, keptName: draft.keptName, brush: draft.brush, page: draft.page, hasMode: 'mode' in draft }, { selected: 1, keptName: 'B', brush: 'b3', page: 1, hasMode: false })
  assert.deepEqual(draft.state, dialogState())
})

test('reduceDraft select: the row\'s profile is selected, its name kept, and the brush and page restart from its groups', () => {
  const draft = run(opened(), { type: 'select', index: 0 })
  assert.deepEqual({ selected: draft.selected, keptName: draft.keptName, brush: draft.brush, page: draft.page }, { selected: 0, keptName: 'A', brush: 'a2', page: 0 })
  assert.equal(draft.state.active, 1, 'selecting picks no profile')
  assert.deepEqual(run(opened(), { type: 'select', index: 2 }).brush, 'b1', 'a profile with no groups starts on the current page\'s first color')
})

test('reduceDraft paint: the stroke\'s first digit decides paint or clear, and every digit after follows it', () => {
  const painting = run(opened(), { type: 'press' }, { type: 'paint', digit: '5' }, { type: 'paint', digit: '2' })
  assert.deepEqual(shownGroups(painting), [g('b3', ['2', '5'])], 'a stroke that started by painting never clears')
  const clearing = run(painting, { type: 'press' }, { type: 'paint', digit: '2' }, { type: 'paint', digit: '5' }, { type: 'paint', digit: '7' })
  assert.deepEqual(shownGroups(clearing), [], 'a stroke that started on a brush-colored digit clears each digit it passes')
})

test('reduceDraft paint: with no brush, or a digit already as the stroke leaves it, the draft is the same draft', () => {
  const noBrush = { ...opened(), brush: null }
  assert.equal(run(noBrush, { type: 'press' }, { type: 'paint', digit: '5' }), noBrush)
  const painted = run(opened(), { type: 'press' }, { type: 'paint', digit: '5' })
  assert.equal(reduceDraft(painted, { type: 'paint', digit: '5' }), painted)
})

test('reduceDraft key-paint: a keyboard click on a digit toggles it in the brush\'s color, with no stroke', () => {
  const painted = run(opened(), { type: 'key-paint', digit: '5' })
  assert.deepEqual(shownGroups(painted), [g('b3', ['2', '5'])])
  assert.deepEqual(shownGroups(run(painted, { type: 'key-paint', digit: '5' })), [g('b3', ['2'])])
  const noBrush = { ...opened(), brush: null }
  assert.equal(reduceDraft(noBrush, { type: 'key-paint', digit: '2' }), noBrush, 'with no brush a keyboard click leaves the digit\'s color alone')
})

test('reduceDraft brush, page and clear: a swatch sets the brush, the page choice the page, and Clear empties the selected profile', () => {
  const draft = run(opened(), { type: 'brush', key: 'a7' }, { type: 'page', page: 0 }, { type: 'clear' })
  assert.deepEqual({ brush: draft.brush, page: draft.page, groups: shownGroups(draft) }, { brush: 'a7', page: 0, groups: [] })
  assert.deepEqual(draft.state.profiles[0].groups, [g('a2', ['1'])], 'only the selected profile is cleared')
})

test('reduceDraft rename: the typed name renames the selected profile, and a blank one restores the name it had when selected', () => {
  const typed = run(opened(), { type: 'rename', name: 'Bee' })
  assert.equal(typed.state.profiles[1].name, 'Bee')
  assert.equal(run(typed, { type: 'rename', name: '   ' }).state.profiles[1].name, 'B')
})

test('reduceDraft choose: the Profile pulldown sets the active profile, and no event changes the mode', () => {
  assert.equal(run(opened(), { type: 'choose', role: 'cell-profile', value: '2' }).state.active, 2)
  assert.throws(() => reduceDraft(opened(), { type: 'tick', ticked: false }), /no edit tick/)
  assert.throws(() => reduceDraft(opened(), { type: 'choose', role: 'digit-profile', value: '0' }), /no pulldown digit-profile/)
  assert.throws(() => reduceDraft(opened(), { type: 'choose', role: 'color-choice', value: '0' }), /no pulldown color-choice/)
})

test('reduceDraft new-profile: the selected profile is copied to the end and the copy selected; at the limit the draft is the same draft', () => {
  const copied = run(opened(), { type: 'new-profile' })
  assert.deepEqual({ count: copied.state.profiles.length, selected: copied.selected, groups: shownGroups(copied) }, { count: 4, selected: 3, groups: [g('b3', ['2'])] })
  const full = opened({ profiles: Array.from({ length: MAX_PROFILES }, (_, i) => ({ name: `P${i}`, groups: [] })), active: 0 })
  assert.equal(reduceDraft(full, { type: 'new-profile' }), full)
})

test('reduceDraft delete: the row goes and the selection stays on the same profile; a refused delete is the same draft', () => {
  const deleted = run(opened(), { type: 'delete', index: 0 })
  assert.deepEqual(deleted.state.profiles.map((p) => p.name), ['B', 'C'])
  assert.equal(deleted.state.profiles[deleted.selected].name, 'B')
  const one = opened({ profiles: [{ name: 'Only', groups: [] }], active: 0 })
  assert.equal(reduceDraft(one, { type: 'delete', index: 0 }), one)
})

test('reduceDraft restore: the draft holds the preloaded profiles and the pulldown\'s starting pick with the first profile selected, and a draft already there is the same draft', () => {
  const restored = run(opened(dialogState()), { type: 'restore' })
  assert.deepEqual(restored.state.profiles.map((p) => p.name), ['Low/5/High', 'Odd/Even', 'Entropic', 'Modular', 'Each digit'])
  assert.deepEqual(restored.state.profiles.map((p) => p.groups), Object.values(PRELOADS))
  assert.deepEqual({ selected: restored.selected, state: Object.keys(restored.state), active: restored.state.active }, { selected: 0, state: ['profiles', 'active'], active: 0 })
  assert.deepEqual(shownGroups(restored), PRELOADS['Low/5/High'])
  assert.equal(reduceDraft(restored, { type: 'restore' }), restored)
})

test('reduceDraft move: a dragged row moves, the selection follows its profile, and a drop on its own place is the same draft', () => {
  const moved = run(opened(), { type: 'move', from: 0, to: 2 })
  assert.deepEqual(moved.state.profiles.map((p) => p.name), ['B', 'C', 'A'])
  assert.equal(moved.state.profiles[moved.selected].name, 'B')
  const draft = opened()
  assert.equal(reduceDraft(draft, { type: 'move', from: 1, to: 1 }), draft)
})

test('reduceDraft paste: pasted profiles replace the draft\'s, selecting their active profile', () => {
  const pasted = { profiles: [{ name: 'X', groups: [g('a5', ['9'])] }, { name: 'Y', groups: [] }], active: 0 }
  const draft = run(opened(), { type: 'brush', key: 'b9' }, { type: 'paste', state: pasted })
  assert.deepEqual({ state: draft.state, selected: draft.selected, keptName: draft.keptName, brush: draft.brush, page: draft.page }, { state: pasted, selected: 0, keptName: 'X', brush: 'a5', page: 0 })
})

test('reduceDraft paste: a paste with no profiles leaves the draft\'s unsaved profile edits', () => {
  const edited = run(opened(), { type: 'rename', name: 'Mine' }, { type: 'select', index: 2 })
  assert.notEqual(edited.selected, opened().selected, 'the draft selects a profile other than the active one')
  assert.equal(reduceDraft(edited, { type: 'paste' }), edited)
})

test('gridTarget: arrows move by one along a row and by a row down a column, skip an empty slot, and stop at the edges', () => {
  const usable = [true, true, true, true, false, true, true, true, true, true, false, false]
  assert.equal(gridTarget('ArrowRight', 0, usable, 3), 1)
  assert.equal(gridTarget('ArrowRight', 2, usable, 3), null)
  assert.equal(gridTarget('ArrowLeft', 0, usable, 3), null)
  assert.equal(gridTarget('ArrowDown', 1, usable, 3), 7)
  assert.equal(gridTarget('ArrowDown', 7, usable, 3), null)
  assert.equal(gridTarget('ArrowUp', 7, usable, 3), 1)
  assert.equal(gridTarget('ArrowDown', 6, usable, 3), 9)
  assert.equal(gridTarget('ArrowRight', 9, usable, 3), null)
  assert.equal(gridTarget('a', 0, usable, 3), null)
})

const IN_FORCE = { from: { name: 'A' }, to: { name: 'A' } }
// Session modes, `{ on }` (OFF above), each its own object: the history hands one back as it was given, so a test compares one by identity (`assert.equal`), which `deepEqual` does not.
const assertStep = (target, mode, profile) => {
  assert.equal(target.mode, mode)
  assert.deepEqual({ profile: target.profile, pageOnly: target.pageOnly }, { profile, pageOnly: false })
}
const CELL = { on: true }
const DIGIT = { on: true }
const BOTH = { on: true }

test('createModeHistory: Undo to a length below a step gives the mode before the earliest step taken back, Redo the mode after the latest put back', () => {
  const history = createModeHistory()
  history.record(6, OFF, CELL, IN_FORCE)
  history.record(12, CELL, DIGIT, IN_FORCE)
  history.record(18, DIGIT, BOTH, IN_FORCE)
  assert.equal(history.undo(18), undefined)
  assert.equal(history.undo(5).mode, OFF)
  assert.equal(history.redo(5), undefined)
  assert.equal(history.redo(18).mode, BOTH)
  assert.equal(history.undo(11).mode, CELL)
  assert.equal(history.undo(0).mode, OFF)
})

test('createModeHistory: Undo gives the cell profile before the earliest step taken back, Redo the one after the latest put back, across several steps at once', () => {
  const history = createModeHistory()
  const a = { name: 'A' }
  const b = { name: 'B' }
  const c = { name: 'C' }
  history.record(6, CELL, CELL, { from: a, to: b })
  history.record(12, CELL, CELL, { from: b, to: c })
  assert.deepEqual(history.undo(5).profile, a)
  assert.deepEqual(history.redo(12).profile, c)
  assert.deepEqual(history.undo(11).profile, b)
  assert.deepEqual(history.redo(12).profile, c)
})

test('createModeHistory: an Undo given the profile in force makes it the one a Redo of the latest step taken back puts back, so a pick outside the history survives the Undo and Redo', () => {
  const history = createModeHistory()
  const a = { name: 'A' }
  const b = { name: 'B' }
  history.record(6, CELL, CELL, { from: a, to: a })
  history.record(12, CELL, DIGIT, { from: a, to: a })
  assertStep(history.undo(6, b), CELL, a)
  assertStep(history.redo(12), DIGIT, b)
  assertStep(history.undo(0, b), CELL, a)
  assertStep(history.redo(6), CELL, a)
  assertStep(history.redo(12), DIGIT, b)
})

test('createModeHistory: an Undo given the profile the step already names keeps the step\'s groups, so a Redo of a Save puts the saved groups back', () => {
  const history = createModeHistory()
  const before = { name: 'A', groups: [{ key: 'a', digits: ['1'] }] }
  const saved = { name: 'A', groups: [{ key: 'b', digits: ['1'] }] }
  history.record(6, CELL, CELL, { from: before, to: saved })
  assert.deepEqual(history.undo(0, { name: 'A' }).profile, before)
  assert.deepEqual(history.redo(6).profile, saved)
})

test('createModeHistory and withCellProfile: an Undo across a mode step keeps the groups a Save in Digit mode gave the profile, since that Save left no undo step', () => {
  const ones = [{ key: 'a', digits: ['1'] }]
  const edited = [{ key: 'b', digits: ['1'] }]
  const history = createModeHistory()
  history.record(12, CELL, DIGIT, { from: { name: 'A' }, to: { name: 'A' } })
  const state = { profiles: [{ name: 'A', groups: edited }, { name: 'B', groups: ones }], active: 0 }
  const target = history.undo(6, { name: 'A' })
  assert.equal(target.mode, CELL)
  assert.deepEqual(withCellProfile(state, target.profile).profiles[0].groups, edited)
  assert.deepEqual(withCellProfile(state, history.redo(12).profile).profiles[0].groups, edited)
})

test('withCellProfile: makes the named profile active, with its groups put back when the step holds them, and leaves the others', () => {
  const state = { profiles: [{ name: 'A', groups: [{ key: 'a', digits: ['1'] }] }, { name: 'B', groups: [{ key: 'b', digits: ['2'] }] }], active: 1 }
  const named = withCellProfile(state, { name: 'A' })
  assert.equal(named.active, 0)
  assert.deepEqual(named.profiles, state.profiles)
  const put = withCellProfile(state, { name: 'A', groups: [{ key: 'x', digits: ['9'] }] })
  assert.equal(put.active, 0)
  assert.deepEqual(put.profiles[0].groups, [{ key: 'x', digits: ['9'] }])
  assert.deepEqual(put.profiles[1], state.profiles[1])
})

test('withCellProfile: finds the profile by name after a Save moved or deleted others, and prefers the same-named one holding the step\'s groups', () => {
  const ones = [{ key: 'a', digits: ['1'] }]
  const twos = [{ key: 'b', digits: ['2'] }]
  const moved = { profiles: [{ name: 'C', groups: twos }, { name: 'B', groups: twos }, { name: 'A', groups: ones }], active: 1 }
  assert.equal(withCellProfile(moved, { name: 'A', groups: ones }).active, 2)
  assert.deepEqual(withCellProfile(moved, { name: 'A', groups: ones }).profiles, moved.profiles)
  const twins = { profiles: [{ name: 'A', groups: twos }, { name: 'A', groups: ones }], active: 0 }
  assert.equal(withCellProfile(twins, { name: 'A', groups: ones }).active, 1)
})

test('withCellProfile: a name no profile bears leaves the state as it is', () => {
  const state = { profiles: [{ name: 'A', groups: [{ key: 'a', digits: ['1'] }] }], active: 0 }
  assert.deepEqual(withCellProfile(state, { name: 'Gone', groups: [] }), state)
})

test('createModeHistory: a new step or forgetRedo drops the steps that could have been redone', () => {
  const history = createModeHistory()
  history.record(6, OFF, CELL, IN_FORCE)
  history.undo(0)
  history.forgetRedo()
  assert.equal(history.redo(99), undefined)
  history.record(6, OFF, CELL, IN_FORCE)
  history.undo(0)
  history.record(4, OFF, BOTH, IN_FORCE)
  assert.equal(history.redo(99), undefined)
})

test('createModeHistory: forget leaves no step to undo, to redo or to bring back past a Restart', () => {
  const history = createModeHistory()
  history.record(3, CELL, DIGIT, IN_FORCE)
  history.forget()
  assert.equal(history.undo(0), undefined)
  history.record(3, CELL, DIGIT, IN_FORCE)
  history.undo(0)
  history.forget()
  assert.equal(history.redo(3), undefined)
  history.record(3, CELL, DIGIT, IN_FORCE)
  history.restart(false)
  history.forget()
  history.restoreBeforeRestart(9)
  assert.equal(history.undo(0), undefined)
})

test('createModeHistory: a restart sets the steps aside, and the Undo that loads the board from before it brings them back', () => {
  const history = createModeHistory()
  history.record(6, OFF, CELL, IN_FORCE)
  history.restart(true)
  assert.equal(history.undo(0), undefined)
  history.restoreBeforeRestart(9)
  assert.equal(history.undo(0).mode, OFF)
  assert.equal(history.redo(99).mode, CELL)
  history.restart(true)
  history.restart(true)
  history.restoreBeforeRestart(9)
  assert.equal(history.undo(0).mode, OFF, 'two Restarts with nothing between')
})

test('createModeHistory: a Restart after something was entered since the last one sets aside what the second Restart left, not the steps from before the first', () => {
  const history = createModeHistory()
  history.record(5, OFF, CELL, IN_FORCE)
  history.restart(true)
  // Something was entered, so SudokuPad's board from before the second Restart is the one with that entry, and the Off step is not on it.
  history.restart(false)
  history.restoreBeforeRestart(9)
  assert.equal(history.undo(0), undefined)
  assert.equal(history.redo(99), undefined)
})

test('createModeHistory: turning coloring off is no step, and no step from before it turns coloring on again, taken back, put back or from before a Restart', () => {
  const history = createModeHistory()
  const a = { name: 'A' }
  const b = { name: 'B' }
  history.record(6, OFF, CELL, { from: a, to: a })
  history.record(12, CELL, CELL, { from: a, to: b })
  history.record(18, CELL, CELL, { from: b, to: a })
  history.undo(12)
  history.turnOff()
  const put = history.redo(18)
  assert.deepEqual([put.mode, put.profile], [{ on: false }, a])
  const back = history.undo(6)
  assert.deepEqual([back.mode, back.profile], [{ on: false }, a])
  assert.equal(history.undo(0), undefined, 'the turn-on moved no profile, so nothing is left of it')
  const restarted = createModeHistory()
  restarted.record(12, CELL, CELL, { from: a, to: b })
  restarted.restart(false)
  restarted.turnOff()
  restarted.restoreBeforeRestart(9)
  assert.deepEqual(restarted.undo(0).mode, { on: false })
})

test('createModeHistory: a turn-on after the off is a step as any other', () => {
  const history = createModeHistory()
  history.record(6, OFF, CELL, IN_FORCE)
  history.turnOff()
  history.record(12, OFF, CELL, IN_FORCE)
  assert.equal(history.undo(6).mode, OFF)
  assert.equal(history.redo(12).mode, CELL)
})

test('mode history: the Undo past a Restart keeps the steps undone since it, on top of the board it brings back', () => {
  const history = createModeHistory()
  history.record(4, OFF, CELL, IN_FORCE)
  history.restart(false)
  history.record(3, OFF, CELL, IN_FORCE)
  history.undo(0)
  history.restoreBeforeRestart(14)
  assert.equal(history.redo(16), undefined)
  assert.equal(history.redo(17).mode, CELL)
  assert.equal(history.undo(14).mode, OFF)
  assert.equal(history.undo(3).mode, OFF, 'the step from before the Restart')
})

test('createColorSpans: the colors at a length are those of the last span that starts at or below it', () => {
  const spans = createColorSpans()
  assert.equal(spans.at(3), null)
  spans.open('unknown')
  spans.set(5, ['1'])
  spans.set(9, null)
  assert.deepEqual([0, 4, 5, 8, 9, 20].map(spans.at), ['unknown', 'unknown', ['1'], ['1'], null, null])
  spans.set(7, ['2'])
  assert.deepEqual([6, 7, 8, 9].map(spans.at), [['1'], ['2'], ['2'], null], 'a span set between two keeps the later one')
  spans.forgetAbove(7)
  assert.deepEqual([6, 7, 9].map(spans.at), [['1'], ['2'], ['2']])
})

test('createColorSpans: naming the board below moves to redo leaves the colors of every step above it', () => {
  const spans = createColorSpans()
  spans.open('unknown')
  spans.setBelowRedo(3, ['1'])
  assert.deepEqual([2, 3, 4, 9].map(spans.at), ['unknown', ['1'], 'unknown', 'unknown'])
  spans.setBelowRedo(3, ['2'])
  spans.set(6, null)
  spans.setBelowRedo(5, ['3'])
  assert.deepEqual([3, 4, 5, 6, 9].map(spans.at), [['2'], 'unknown', ['3'], null, null])
})

test('createColorSpans: saved spans loaded again read the same, with none from before a Restart', () => {
  const spans = createColorSpans()
  spans.open(['1'])
  spans.set(4, null)
  const other = createColorSpans()
  other.restart(false, ['9'])
  other.load(JSON.parse(JSON.stringify(spans.all())))
  other.restoreBeforeRestart()
  assert.deepEqual([0, 3, 4].map(other.at), [['1'], ['1'], null])
})

test('readSavedColors: a record of any other shape is refused', () => {
  const good = { depth: 4, spans: [{ from: 0, colors: 'unknown' }, { from: 2, colors: ['1'] }, { from: 4, colors: null }] }
  assert.deepEqual(readSavedColors(good), good)
  for (const bad of [null, [], {}, { depth: '4', spans: [] }, { depth: 4 }, { depth: 4, spans: [null] }, { depth: 4, spans: [{ from: 0 }] }, { depth: 4, spans: [{ from: 0, colors: 'all' }] }, { depth: 4, spans: [{ from: 0, colors: [1] }] }]) {
    assert.equal(readSavedColors(bad), undefined, JSON.stringify(bad))
  }
})

test('createColorSpans: a restart starts again, the Undo past it brings the spans back, and with nothing entered between two Restarts the first ones', () => {
  const spans = createColorSpans()
  spans.open(['1'])
  spans.restart(false, null)
  assert.equal(spans.at(0), null)
  spans.restart(true, ['2'])
  assert.deepEqual(spans.at(0), ['2'])
  spans.restoreBeforeRestart()
  assert.deepEqual(spans.at(0), ['1'])
  spans.restart(false, ['2'])
  spans.restart(false, null)
  spans.restoreBeforeRestart()
  assert.deepEqual(spans.at(0), ['2'])
})

test('unreadableSlots: every slot holding a copy of an unreadable value for the key, in order, and none for a key with none', () => {
  const key = 'ColorByDigit_profiles'
  const store = fakeStore({ [key]: 'garbage' })
  const read = () => undefined
  assert.deepEqual(unreadableSlots(store, key), [])
  quietly(() => loadEnveloped(store, { key, read }))
  assert.deepEqual(unreadableSlots(store, key), [`${key}_unreadable`])
  store.setData(key, 'other garbage')
  quietly(() => loadEnveloped(store, { key, read }))
  assert.deepEqual(unreadableSlots(store, key), [`${key}_unreadable`, `${key}_unreadable2`])
})

const nothingSaved = (roots) => { roots.Framework.getData = () => null }

test('a settings dialog listener whose own code throws turns only the settings off, logs it, closes the dialog, and the throw stays in the script', () => {
  assertDialogListenersGuarded(SCRIPT, FEATURES, { count: 9, warning: /^color-by-digit: settings skipped because SudokuPad changed: Error: the listener read event\./, setUp: nothingSaved })
})

test('with no color tool in SudokuPad the settings dialog still opens, and only the palette is off', () => {
  const noColorTool = Object.fromEntries(Object.entries(FEATURES).map(([name, feature]) => [name, name === 'palette' ? { ...feature, needs: {} } : feature]))
  const { opened, dialog, startupWarnings, warnings, escaped } = openSettingsDialog(SCRIPT, noColorTool, nothingSaved)
  assert.equal(opened, true)
  assert.deepEqual(escaped, [])
  assert.equal(dialog.length, 9, 'the dialog was built and wired as far as its last listener')
  assert.deepEqual([...startupWarnings, ...warnings].filter((warning) => /skipped because/.test(warning)), ['color-by-digit: palette skipped because SudokuPad has no Framework.app.tools.colour'])
})

test('a throw while the palette is read costs the palette only: the settings dialog still opens', () => {
  const { dialog, warnings, escaped, closes } = openSettingsDialog(SCRIPT, FEATURES, (roots) => {
    nothingSaved(roots)
    roots.Framework.app.tools.colour = { get currentPage () { throw new Error('no page') } }
  })
  assert.deepEqual(escaped, [])
  assert.equal(dialog.length, 9, 'the dialog was built and wired as far as its last listener')
  assert.equal(closes(), 0)
  assert.deepEqual(warnings.filter((warning) => /skipped because/.test(warning)), ['color-by-digit: palette skipped because SudokuPad changed: Error: no page'])
})

for (const [name, selector, index, types] of /** @type {Array<[string, string, number, string[]]>} */ ([
  ['painting over the digit keys', '[data-act="digit"]', 0, ['pointermove']],
  ['dragging a profile', '[data-role="handle"]', 1, ['pointermove', 'pointerup']]
])) {
  for (const type of types) {
    test(`${name}: a ${type} listener whose own code throws turns only the settings off, closes the dialog, and the throw stays in the script`, () => {
      const row = () => ({ style: {}, getBoundingClientRect: () => ({ top: 0, height: 20 }) })
      const { dialog, take, added, escaped, warnings, closes } = openSettingsDialog(SCRIPT, FEATURES, (roots, document) => {
        nothingSaved(roots)
        const getElementById = document.getElementById
        document.getElementById = (id) => {
          const element = getElementById(id)
          const all = element.querySelectorAll
          element.querySelectorAll = (what) => (what === '[data-role="profile-row"]' ? [row(), row()] : all(what))
          return element
        }
      })
      const listeners = []
      const pressed = { dataset: { digit: '1', index: '0' }, setPointerCapture () {}, removeEventListener () {}, addEventListener: (type, fn) => listeners.push({ where: `${type} listener`, on: 'handle', fn }) }
      const before = added.length
      const pointerdowns = dialog.filter(({ where }) => where === 'element pointerdown listener')
      take(pointerdowns[index], { button: 0, pointerType: 'mouse', pointerId: 1, clientY: 0, preventDefault () {}, target: { closest: (what) => (what === selector ? pressed : null) } })
      assert.deepEqual([escaped, closes()], [[], 0], 'the press works')
      const listener = [...listeners, ...added.slice(before)].find(({ where }) => where.includes(`${type} listener`))
      take(listener, throwingEvent())
      assert.deepEqual(escaped.map(({ error }) => String(error)), [])
      assert.equal(closes(), 1)
      assert.deepEqual(warnings.filter((warning) => /skipped because/.test(warning)).map((warning) => warning.split(':')[1]), [' settings skipped because SudokuPad changed'])
    })
  }
}

test('strippedGivens: the givens that take a group color lost it, all of them', () => {
  const bare = [planCellOf({ given: '1' }), planCellOf({ given: '3' }), planCellOf({ value: '1' }), planCellOf({ given: '9' })]
  const colored = [planCellOf({ given: '1', colours: ['a'] }), planCellOf({ given: '3', colours: ['b'] }), planCellOf({ value: '1' }), planCellOf({ given: '9' })]
  assert.equal(strippedGivens(colored, bare, groups), true)
  assert.equal(strippedGivens(bare, bare, groups), false, 'bare before the Undo too')
  assert.equal(strippedGivens(colored, [colored[0], bare[1], bare[2], bare[3]], groups), false, 'one given still colored')
  assert.equal(strippedGivens(colored, colored, groups), false)
  assert.equal(strippedGivens([bare[2], bare[3]], [bare[2], bare[3]], groups), false, 'no given takes a color')
})

test('restoredColoring: the colors an Undo put on each given as it took a group color off one and colored each digit alike', () => {
  const given = (digit, ...colours) => planCellOf({ given: digit, colours })
  const before = [given('1', 'a'), given('1', 'a'), given('3', 'b'), given('9'), planCellOf({ value: '1', colours: ['a'] })]
  const after = [given('1', 'x'), given('1', 'x'), given('3', 'b'), given('9', 'y'), planCellOf({ value: '1', colours: ['z'] })]
  assert.deepEqual(restoredColoring(before, after, groups), [{ index: 0, keys: ['x'] }, { index: 1, keys: ['x'] }, { index: 3, keys: ['y'] }], 'givens alone')
  assert.deepEqual(restoredColoring(after, before, groups), [], 'no group color came off a given')
  assert.deepEqual(restoredColoring(before, [given('1', 'x'), given('1'), after[2], after[3], after[4]], groups), [], 'one 1 colored and one not, as by hand')
  const fogged = planCellOf({ given: '1', fogged: true })
  assert.deepEqual(restoredColoring([...before, fogged], [...after, fogged], groups).length, 3, 'a fogged given takes no color, so it is not compared')
})

test('planSwitch: a color named for one cell comes off that cell and no other, and once', () => {
  const cells = [planCellOf({ given: '1', colours: ['x', 'a'] }), planCellOf({ colours: ['x'] })]
  const alsoAt = (index) => (index === 0 ? ['x', 'a'] : [])
  assert.deepEqual(planSwitch(cells, groups, [], alsoAt).filter((op) => op.key === 'x'), [{ action: 'remove', key: 'x', indices: [0] }])
})

test('replayFromOpening: the coloring, then the selections as they are, and with an Undo among them only those that stand, with the pauses and all the time kept', () => {
  const coloring = ['gs/2', 'co:5/0', 'ge/0']
  assert.deepEqual(replayFromOpening(coloring, ['up:5/0', 'sl:r1c1/300', 'ds:r1c1/20'], ['sl:r1c1', 'ds:r1c1']), [...coloring, 'up:5/0', 'sl:r1c1/300', 'ds:r1c1/20'])
  assert.deepEqual(replayFromOpening(coloring, ['up:5/0', 'sl:r1c1/300', 'ud/200', 'sl:r2c2/40'], ['up:5', 'sl:r2c2']), ['gs/542', 'co:5/0', 'ge/0', 'up:5/0', 'sl:r2c2/0'])
  assert.deepEqual(replayFromOpening(coloring, ['sl:r1c1/300', 'ud/200', 'wt/50'], []), ['gs/502', 'co:5/0', 'ge/0', 'wt/50'])
  assert.deepEqual(replayFromOpening([], ['sl:r1c1/300', 'ud/200'], []), ['sl:r1c1/300', 'ud/200'], 'a board with nothing to color')
})

test('createModeHistory: a step taken back that was never recorded is put back by the Redo that reaches its length', () => {
  const history = createModeHistory()
  history.record(20, OFF, CELL, IN_FORCE)
  history.undo(8)
  history.tookBack(8, OFF, CELL, IN_FORCE)
  assert.equal(history.redo(5), undefined)
  assert.equal(history.redo(8).mode, CELL)
})

test('createModeHistory: a step taken back that was never recorded moves this page only, in its Redo and in the Undo after it, and a recorded step does not (#2128)', () => {
  const history = createModeHistory()
  history.record(4, OFF, CELL, IN_FORCE)
  history.tookBack(8, OFF, CELL, IN_FORCE)
  assert.equal(history.redo(8).pageOnly, true)
  assert.equal(history.undo(7).pageOnly, true)
  assert.equal(history.redo(8).pageOnly, true)
  assert.equal(history.undo(2).pageOnly, false, 'the recorded step is the earliest of the two')
})

// #2101: a Save puts only this dialog's changes on the profiles saved now.
const profileNamed = (name, key = '1') => ({ name, groups: [{ key, digits: ['1'] }] })
const stateOf = (names, active = 0) => ({ profiles: names.map((n) => (typeof n === 'string' ? profileNamed(n) : n)), active })
const namesOf = (state) => state.profiles.map((p) => p.name)
const threeProfiles = stateOf(['A', 'B', 'C'])

test('mergeProfiles: with nothing saved since the dialog opened, the draft is the result', () => {
  const draft = stateOf(['A', 'B2', 'C'])
  assert.equal(mergeProfiles(threeProfiles, draft, [0, 1, 2], stateOf(['A', 'B', 'C']), 0), draft)
})

test('mergeProfiles: a profile another tab added stays when this dialog renames another', () => {
  const merged = mergeProfiles(threeProfiles, stateOf(['A', 'B2', 'C']), [0, 1, 2], stateOf(['A', 'B', 'C', 'Mine']), 0)
  assert.deepEqual(namesOf(merged), ['A', 'B2', 'C', 'Mine'])
})

test('mergeProfiles: a profile another tab edited stays as it left it, and one this dialog deleted is gone', () => {
  const merged = mergeProfiles(threeProfiles, stateOf(['A', 'C']), [0, 2], stateOf([profileNamed('A', '9'), 'B', 'C']), 0)
  assert.deepEqual(merged.profiles, [profileNamed('A', '9'), profileNamed('C')])
})

test('mergeProfiles: a profile another tab removed stays removed, and a profile this dialog added goes in after its neighbor', () => {
  const draft = stateOf(['A', 'New', 'B', 'C'])
  const merged = mergeProfiles(threeProfiles, draft, [0, null, 1, 2], stateOf(['A', 'C', 'Mine']), 0)
  assert.deepEqual(namesOf(merged), ['A', 'New', 'C', 'Mine'])
})

test('mergeProfiles: both tabs changed one profile, and this dialog\'s version wins', () => {
  const merged = mergeProfiles(threeProfiles, stateOf(['A', profileNamed('B', '5'), 'C']), [0, 1, 2], stateOf(['A', profileNamed('B', '9'), 'C']), 0)
  assert.deepEqual(merged.profiles[1], profileNamed('B', '5'))
})

test('mergeProfiles: a move here puts the moved profile in its new place and leaves the other tab\'s profile where it was', () => {
  const merged = mergeProfiles(threeProfiles, stateOf(['C', 'A', 'B']), [2, 0, 1], stateOf(['A', 'B', 'C', 'Mine']), 0)
  assert.deepEqual(namesOf(merged), ['C', 'A', 'B', 'Mine'])
})

test('mergeProfiles: the pick is the dialog\'s when it changed it', () => {
  const merged = mergeProfiles(threeProfiles, { ...stateOf(['A', 'B', 'C']), active: 2 }, [0, 1, 2], stateOf(['Mine', 'A', 'B', 'C']), 0)
  assert.equal(merged.profiles[merged.active].name, 'C')
})

test('reduceDraft origins: a new profile has none, a delete drops its own, a move carries them', () => {
  const draft = openingDraft(threeProfiles, [])
  assert.deepEqual(draft.origins, [0, 1, 2])
  assert.deepEqual(reduceDraft(draft, { type: 'new-profile' }).origins, [0, 1, 2, null])
  assert.deepEqual(reduceDraft(draft, { type: 'delete', index: 1 }).origins, [0, 2])
  assert.deepEqual(reduceDraft(draft, { type: 'move', from: 0, to: 2 }).origins, [1, 2, 0])
})

test('mergeProfiles: a pick only another tab changed stays, with the dialog\'s profile changes made, also with nothing else saved since', () => {
  const other = { ...stateOf(['A', 'B', 'C']), active: 2 }
  assert.deepEqual(mergeProfiles(threeProfiles, stateOf(['A', 'B2', 'C']), [0, 1, 2], other, 0), { ...stateOf(['A', 'B2', 'C']), active: 2 })
  const added = { ...stateOf(['A', 'B', 'C', 'Mine']), active: 3 }
  const merged = mergeProfiles(threeProfiles, stateOf(['A', 'B2', 'C']), [0, 1, 2], added, 0)
  assert.equal(merged.profiles[merged.active].name, 'Mine')
})

test('reduceDraft origins: Restore defaults and a pasted profile list start them over', () => {
  const draft = openingDraft(threeProfiles, [])
  const restored = reduceDraft(draft, { type: 'restore' })
  assert.deepEqual(restored.origins, restored.state.profiles.map(() => null))
  const pasted = reduceDraft(draft, { type: 'paste', state: stateOf(['X', 'Y']) })
  assert.deepEqual(pasted.origins, [0, 1])
})
