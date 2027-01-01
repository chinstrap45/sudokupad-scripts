'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { scriptFiles, publishedScriptFiles, scriptSource, guardId, entryOf, srcModules, libsOf, ownCode, OTHER_SITE_SCRIPTS, COMBINED_SCRIPTS, BOTH_SITE_SCRIPTS, DEV_SCRIPTS, HANDOVERS } = require('../script-registry.js')

test('scriptFiles lists every *.user.js at the root but a handover and a script of another site, and each handover names a script', () => {
  const root = fs.readdirSync(path.join(__dirname, '..')).filter((f) => f.endsWith('.user.js')).sort()
  for (const old of Object.keys(HANDOVERS)) assert.ok(root.includes(old), `${old} is a handover and is missing`)
  for (const other of OTHER_SITE_SCRIPTS) assert.ok(root.includes(other), `${other} is a script of another site and is missing`)
  assert.deepEqual(publishedScriptFiles(), root.filter((f) => !(f in HANDOVERS)))
  assert.deepEqual(scriptFiles(), publishedScriptFiles().filter((f) => !OTHER_SITE_SCRIPTS.includes(f) && !COMBINED_SCRIPTS.includes(f)))
  for (const dev of DEV_SCRIPTS) assert.ok(publishedScriptFiles().includes(dev), `${dev} is a dev script and is missing`)
  assert.ok(Object.values(HANDOVERS).every((file) => scriptFiles().includes(file)), 'every handover names a script')
})

// The site each @match host is of; any other host is SudokuPad's.
const HOST_SITES = { 'logic-masters.de': 'Logic Masters', 'sudokumaker.app': 'SudokuMaker', 'swaroopg92.github.io': 'Penpa+', 'zwegner.github.io': 'Penpa+' }
const OTHER_SITES = { 'penpa-redirect.user.js': 'Penpa+', 'sudokumaker-linked-cosmetics.user.js': 'SudokuMaker' }
test('a script matches one other site alone, both Logic Masters and SudokuPad, or SudokuPad alone, as the registry lists it', () => {
  // The Megapack's header joins every part's @match lines (test/puzzle-megapack.test.js).
  for (const file of publishedScriptFiles().filter((f) => !COMBINED_SCRIPTS.includes(f))) {
    const matches = [...fs.readFileSync(path.join(__dirname, '..', file), 'utf8').matchAll(/^\/\/ @match\s+https:\/\/(?:\*\.)?([^/]+)\//gm)].map((match) => match[1])
    const sites = [...new Set(matches.map((host) => HOST_SITES[host] ?? 'SudokuPad'))]
    const listed = OTHER_SITE_SCRIPTS.includes(file) ? [OTHER_SITES[file] ?? 'Logic Masters'] : BOTH_SITE_SCRIPTS.includes(file) ? ['SudokuPad', 'Logic Masters'] : ['SudokuPad']
    assert.deepEqual(sites, listed, file)
  }
})

test('guardId reads the id a script hands its guard, and says so when a script has no such line', () => {
  assert.throws(() => guardId('const guard = createGuard(FEATURES)'), /no SCRIPT_ID/)
  assert.equal(guardId('var SCRIPT_ID = "dark-page";'), 'dark-page')
  assert.equal(guardId("  const SCRIPT_ID = 'ui-tweaks'\n  const guard = createGuard({ script: SCRIPT_ID, features: FEATURES })"), 'ui-tweaks')
})

test('scriptSource gives a root script as it is on disk, and refuses any other file, naming it', () => {
  const [file] = scriptFiles()
  assert.equal(scriptSource(file), fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
  for (const other of ['package.json', 'color-by-digit.user.js', OTHER_SITE_SCRIPTS[0]]) assert.throws(() => scriptSource(other), { message: `no script ${other}` })
})

test('srcModules, libsOf and ownCode follow a script\'s imports through its src/ folder, and list only the lib/ modules those import', () => {
  const file = 'pen-tool-extras.user.js'
  const modules = srcModules(file).map((module) => path.relative(path.join(__dirname, '..'), module))
  assert.ok(modules.includes(path.relative(path.join(__dirname, '..'), entryOf(file))), 'the entry file')
  assert.ok(modules.includes('src/pen-tool-extras/mark-rules.js'), 'a module the entry file re-exports from')
  assert.ok(modules.every((module) => module.startsWith('src/pen-tool-extras/')), modules.join(', '))
  assert.ok(libsOf(file).includes('pen-marks'))
  // lib/oklab.js is imported by lib/pen-presets.js and by no module of src/pen-tool-extras/.
  assert.ok(!libsOf(file).includes('oklab'))
  assert.ok(ownCode(file).includes("export const SCRIPT_ID = 'pen-tool-extras'"))
  assert.ok(!ownCode(file).includes('function createGuard'), 'lib/ code is not the script\'s own')
})
