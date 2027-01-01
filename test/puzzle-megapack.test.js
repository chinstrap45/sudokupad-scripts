'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { build, buildOrder } = require('../build.js')
const { devCopyOf } = require('../build-site.js')
const { headerField, headerVersion } = require('../userscript-header.js')
const { COMBINED_SCRIPTS, SETTING_SCRIPTS, SOURCE_FOLDERS, entryOf, guardId, ownCode, partFiles, publishedScriptFiles, scriptFiles } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const MEGAPACK = 'puzzle-megapack.user.js'
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8')
const stemOf = (file) => file.replace('.user.js', '')
// The id a script starts under: its guard id where it has one.
const idOf = (file) => scriptFiles().includes(file) ? guardId(ownCode(file)) : stemOf(file)
// The parts the Megapack's entry file imports, by script file.
const importedParts = () => [...fs.readFileSync(entryOf(MEGAPACK), 'utf8').matchAll(/^import '\.\.\/([a-z-]+)\/\1\.js'$/gm)].map(([, stem]) => `${stem}.user.js`).sort()

test('the Megapack is published, and no loop over a SudokuPad script counts it', () => {
  assert.deepEqual(COMBINED_SCRIPTS, [MEGAPACK])
  assert.ok(publishedScriptFiles().includes(MEGAPACK))
  assert.ok(!scriptFiles().includes(MEGAPACK))
  assert.ok(!partFiles().includes(MEGAPACK))
})

test('every published script that is not the Megapack is one of its parts, and no part is anything else', () => {
  assert.deepEqual(importedParts(), partFiles().sort())
})

// Chris, 2026-12-31: a script for setting puzzles is never a part, in DEV_SCRIPTS or after a promotion; a solving script in DEV_SCRIPTS still is one.
test('every published script but the Megapack and the scripts for setting puzzles is a part, and no setting script is', () => {
  assert.deepEqual(SETTING_SCRIPTS, ['sudokumaker-linked-cosmetics.user.js'])
  const solving = publishedScriptFiles().filter((file) => !COMBINED_SCRIPTS.includes(file) && !SETTING_SCRIPTS.includes(file))
  assert.deepEqual(importedParts(), solving.sort())
  assert.deepEqual(partFiles().sort(), solving)
  for (const file of SETTING_SCRIPTS) {
    assert.ok(!importedParts().includes(file), `${file} is a part`)
    assert.ok(!read(MEGAPACK).includes(file.replace('.user.js', '')), `the Megapack names ${file}`)
  }
})

test('the part table names each part once, by the id its entry file starts it with', () => {
  const { PARTS } = require('../src/puzzle-megapack/sites.js')
  assert.deepEqual(PARTS.map(({ id }) => id).sort(), partFiles().map(idOf).sort())
})

test('hold.js is imported before every part, so the Megapack holds each part\'s start back', () => {
  const entry = fs.readFileSync(entryOf(MEGAPACK), 'utf8')
  assert.ok(entry.indexOf("import './hold.js'") < entry.indexOf("import '../adjustable-grid-labels/"), 'hold.js is imported before every part')
})

test('the header joins what the parts need: their @match lines, Puzzle History\'s four permissions, and document-start', () => {
  const header = read(MEGAPACK)
  const field = (name, text) => [...text.matchAll(new RegExp(`^// @${name}\\s+(.+?)\\s*$`, 'gm'))].map((m) => m[1])
  for (const file of partFiles()) {
    for (const match of field('match', read(file))) assert.ok(field('match', header).includes(match), `${file} @match ${match}`)
    for (const grant of field('grant', read(file)).filter((g) => g !== 'none')) assert.ok(field('grant', header).includes(grant), `${file} @grant ${grant}`)
  }
  assert.deepEqual(field('run-at', header), ['document-start'])
  // The menu item is the Megapack's own (#2125): no separate script asks for it.
  assert.ok(field('grant', header).includes('GM_registerMenuCommand'))
  for (const file of partFiles()) assert.ok(!field('grant', read(file)).includes('GM_registerMenuCommand'), `${file} asks for the menu`)
  assert.equal(headerField(header, 'updateURL'), `https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/${MEGAPACK}`)
})

test('a part runs on its own sites: the SudokuPad ones on SudokuPad, the Logic Masters ones and Puzzle History there, the redirect on Penpa+', () => {
  const { partsFor } = require('../src/puzzle-megapack/sites.js')
  const sudokupad = partFiles().filter((f) => scriptFiles().includes(f)).map(idOf).sort()
  assert.deepEqual(partsFor({ hostname: 'sudokupad.app', pathname: '/sudokupad' }).sort(), sudokupad)
  assert.deepEqual(partsFor({ hostname: 'beta.crackingthecryptic.com', pathname: '/' }).sort(), sudokupad)
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/Raetselportal/' }), ['logic-masters-list-tools', 'logic-masters-puzzle-preview', 'puzzle-history'])
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/Raetselportal/Raetsel/zeigen.php' }), ['logic-masters-list-tools', 'puzzle-history'], 'the preview\'s own @exclude')
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/Raetselportal/Statistik/uebersicht.php' }), ['logic-masters-list-tools', 'puzzle-history'])
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/Raetselportal/Eigene/kommentare.php' }), ['logic-masters-list-tools', 'puzzle-history'])
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/Raetselportal/Eigene/raetsel.php' }), ['logic-masters-list-tools', 'logic-masters-puzzle-preview', 'puzzle-history'])
  assert.deepEqual(partsFor({ hostname: 'swaroopg92.github.io', pathname: '/penpa-edit/' }), ['penpa-redirect'])
  assert.deepEqual(partsFor({ hostname: 'example.com', pathname: '/' }), [])
  assert.deepEqual(partsFor({ hostname: 'logic-masters.de', pathname: '/other' }), [])
})

test('a changed part changes the Megapack in the same build, no version moves, and a second build changes nothing', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'megapack-build-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.cpSync(path.join(ROOT, 'lib'), path.join(dir, 'lib'), { recursive: true })
  fs.cpSync(path.join(ROOT, 'src'), path.join(dir, 'src'), { recursive: true })
  for (const file of Object.keys(SOURCE_FOLDERS)) fs.copyFileSync(path.join(ROOT, file), path.join(dir, file))
  const part = 'dark-page.user.js'
  assert.equal((await build(part, dir)).changed, false)
  assert.equal((await build(MEGAPACK, dir)).changed, false, 'the committed Megapack is what its sources build')
  const before = headerVersion(fs.readFileSync(path.join(dir, MEGAPACK), 'utf8'))
  const entry = path.join(dir, entryOf(part).slice(ROOT.length + 1))
  fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8') + "\nglobalThis.__changedByTest = 'x'\n")
  assert.equal((await build(part, dir)).changed, true)
  assert.equal((await build(MEGAPACK, dir)).changed, true, 'the part\'s new code is a change to the Megapack\'s output')
  assert.equal(headerVersion(fs.readFileSync(path.join(dir, MEGAPACK), 'utf8')), before)
  assert.equal((await build(part, dir)).changed, false)
  assert.equal((await build(MEGAPACK, dir)).changed, false)
})

test('the dev copy takes " (dev)" on the Megapack\'s own name only, and its redirect part goes to the fork\'s dev site on the redirect\'s own @match lines', () => {
  const source = read(MEGAPACK)
  const copy = devCopyOf(MEGAPACK, source, true)
  assert.equal(headerField(copy, 'name'), "ChinStrap's Puzzle Megapack (dev)")
  assert.match(copy, /^ *var MEGAPACK_NAME = "ChinStrap's Puzzle Megapack \(dev\)";$/m)
  assert.equal(copy.match(/^ *var SCRIPT_NAME\d* = .*$/gm).filter((line) => line.includes('(dev)')).length, 0, 'no part\'s name got the suffix')
  assert.match(copy, /^ *var TARGET_URL = FORK_URL \+ "dev\/";$/m)
  const redirect = devCopyOf('penpa-redirect.user.js', read('penpa-redirect.user.js'), false)
  for (const line of ['// @match        https://chinstrap45.github.io/penpa-edit/*', '// @exclude      https://chinstrap45.github.io/penpa-edit/dev/*']) {
    assert.ok(redirect.includes(line) && copy.includes(line), line)
  }
  assert.match(headerField(copy, 'updateURL'), /\/dev\/puzzle-megapack\.user\.js$/)
})

test('each part starts under the id the part table names: the guard id of a SudokuPad script, the file\'s name for the others', () => {
  for (const file of partFiles()) {
    const entry = fs.readFileSync(entryOf(file), 'utf8')
    assert.match(entry, scriptFiles().includes(file) ? /^launch\(SCRIPT_ID, /m : new RegExp(`^launch\\('${stemOf(file)}', `, 'm'), file)
  }
})

test('npm run build builds every script, the Megapack after all of them', () => {
  assert.deepEqual([...buildOrder()].sort(), Object.keys(SOURCE_FOLDERS).sort())
  assert.equal(buildOrder().at(-1), MEGAPACK)
})

test('a part is on only when the saved switches say true, so a part they do not name, or a saved value that is not an object, is off', () => {
  const { partsOn, switchesFor } = require('../src/puzzle-megapack/switches.js')
  const ids = ['a', 'b', 'c']
  assert.deepEqual(partsOn({ a: true, c: true }, ids), ['a', 'c'])
  assert.deepEqual(partsOn({ a: true }, ids), ['a'], 'b and c are not named')
  assert.deepEqual(partsOn({ a: 'yes', b: 1, c: false }, ids), [])
  for (const saved of [null, undefined, 'a', ['a'], 7]) assert.deepEqual(partsOn(saved, ids), [], String(saved))
  assert.deepEqual(switchesFor(ids, ['c', 'a', 'x']), { a: true, c: true }, 'only the parts that are on are kept, and none the Megapack does not hold')
})

test('every part but Penpa+ Redirect starts through the check for a Megapack, and a part\'s entry name is the one its script adds', () => {
  const { PARTS } = require('../src/puzzle-megapack/sites.js')
  for (const file of partFiles()) {
    const folder = path.join(ROOT, 'src', stemOf(file))
    const sources = fs.readdirSync(folder).filter((name) => name.endsWith('.js')).map((name) => fs.readFileSync(path.join(folder, name), 'utf8')).join('\n')
    const alone = sources.includes('{ alone: true }')
    assert.equal(alone, file === 'penpa-redirect.user.js', `${file}'s launch of the check`)
    const part = PARTS.find(({ id }) => id === idOf(file))
    const added = [...sources.matchAll(/addSettingsEntry\([^)]*\{ name: '([a-z]+)'/g)].map(([, name]) => name)
    assert.deepEqual(part.entry === undefined ? [] : [part.entry], added, `${file}'s settings entry`)
  }
})

test('an older separate copy is found by more entries or controls than the Megapack\'s own, and an updated one by its sign', () => {
  const { findOldCopies } = require('../src/puzzle-megapack/copies.js')
  const parts = [
    { id: 'dark-page', entry: 'darkpage' },
    { id: 'text-anywhere', entry: 'textanywhere' },
    { id: 'logic-masters-list-tools', controls: { selector: '#lm-list-tools', single: true } },
    { id: 'logic-masters-puzzle-preview', controls: { selector: '.puzzle-preview', single: false } },
    { id: 'puzzle-history' }
  ]
  const look = (running, aware, entries, counts = {}) => findOldCopies({ parts, running, aware, entries, count: (selector) => counts[selector] ?? 0 })
  // The Megapack's own entry is one; a second is a copy.
  assert.deepEqual(look(['dark-page'], [], ['darkpage']).old, [])
  assert.deepEqual(look(['dark-page'], [], ['darkpage', 'darkpage']).old, ['dark-page'])
  // A part held back has no entry of the Megapack's, so any is a copy; none means the copy is gone.
  assert.deepEqual(look([], [], ['darkpage']).old, ['dark-page'])
  assert.deepEqual(look([], [], []), { checked: ['dark-page', 'text-anywhere', 'logic-masters-list-tools', 'logic-masters-puzzle-preview'], old: [] })
  // A copy with the sign is no old copy, whatever it adds.
  assert.deepEqual(look([], ['dark-page'], ['darkpage']).old, [])
  // Controls: one set where the part runs, a set of many only read while the part is held back.
  assert.deepEqual(look(['logic-masters-list-tools'], [], [], { '#lm-list-tools': 2 }).old, ['logic-masters-list-tools'])
  assert.deepEqual(look(['logic-masters-list-tools'], [], [], { '#lm-list-tools': 1 }).old, [])
  assert.deepEqual(look(['logic-masters-puzzle-preview'], [], [], { '.puzzle-preview': 5 }).old, [])
  assert.deepEqual(look([], [], [], { '.puzzle-preview': 5 }).old, ['logic-masters-puzzle-preview'])
  // A page that cannot list the settings entries says nothing about a part found by its entry, and so clears no old copy of it.
  assert.deepEqual(look([], [], null, { '#lm-list-tools': 0 }), { checked: ['logic-masters-list-tools', 'logic-masters-puzzle-preview'], old: [] })
  // A part with no way to look says nothing.
  assert.ok(!look([], [], []).checked.includes('puzzle-history'))
})

test('the look at a site is due once: on SudokuPad only while no switch is saved, on Logic Masters whatever the switches say', () => {
  const { lookDue } = require('../src/puzzle-megapack/first-run.js')
  assert.equal(lookDue('sudokupad', false, {}), true)
  assert.equal(lookDue('sudokupad', false, { sudokupad: true }), false, 'made once')
  assert.equal(lookDue('sudokupad', true, {}), false, 'a solver\'s own Save is never switched over by the look')
  assert.equal(lookDue('sudokupad', false, { 'logic-masters': true }), true, 'a look on Logic Masters does not stop the one on SudokuPad')
  assert.equal(lookDue('logic-masters', true, { sudokupad: true }), true, 'the first visit to Logic Masters')
  assert.equal(lookDue('logic-masters', false, { 'logic-masters': true }), false)
  assert.equal(lookDue('penpa', false, {}), false, 'Penpa+ Redirect gets no look')
})

test('the warning before Puzzle History is removed shows only with its copy there, and says to switch the part off where the list is not the separate script\'s', () => {
  const { historyWarning, listIsSeparate } = require('../src/puzzle-megapack/first-run.js')
  assert.equal(historyWarning(['dark-page'], true), '')
  const here = historyWarning(['dark-page', 'puzzle-history'], true)
  const aside = historyWarning(['puzzle-history'], false)
  assert.match(here, /Removing the separate Puzzle History deletes its list.*Save all.*reload.*Load a file in the Megapack's list/)
  assert.doesNotMatch(here, /switch Puzzle History off/)
  assert.match(aside, /switch Puzzle History off.*reload SudokuPad.*Save all.*switch Puzzle History on again and reload; then press Load a file in the Megapack's list/)
  assert.equal(listIsSeparate('sudokupad', ['puzzle-history']), true)
  assert.equal(listIsSeparate('sudokupad', ['dark-page']), false, 'its copy stood aside')
  assert.equal(listIsSeparate('logic-masters', ['puzzle-history']), false, 'Logic Masters has no list')
})

test('after a look the parts that were on and the parts with a copy are on, and a part off before stays off unless it has a copy', () => {
  const { switchesAfterLook } = require('../src/puzzle-megapack/first-run.js')
  const ids = ['a', 'b', 'c']
  assert.deepEqual(switchesAfterLook(ids, null, ['c', 'a']), { a: true, c: true })
  assert.deepEqual(switchesAfterLook(ids, { b: true }, ['a']), { a: true, b: true })
  assert.deepEqual(switchesAfterLook(ids, null, []), {})
})

test('the bar says what the look did, and from Logic Masters where the switches are', () => {
  const { emptyText, foundText } = require('../src/puzzle-megapack/first-run.js')
  assert.match(foundText('sudokupad', ['Dark Page', 'UI Tweaks']), /switched on Dark Page and UI Tweaks, which you have as separate scripts.*can be removed in Tampermonkey/)
  assert.doesNotMatch(foundText('sudokupad', ['Dark Page']), /Tampermonkey's menu/)
  assert.match(foundText('logic-masters', ['Dark Page']), /Tampermonkey's menu, under "Choose scripts"/)
  assert.match(emptyText('logic-masters'), /Tampermonkey's menu, under "Choose scripts"/)
  assert.doesNotMatch(emptyText('sudokupad'), /Tampermonkey's menu/)
})
