'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { scriptFiles, publishedScriptFiles, scriptSource, guardId, libBlockNames, withoutLibBlocks, OTHER_SITE_SCRIPTS, DEV_SCRIPTS, HANDOVERS } = require('../script-registry.js')

test('scriptFiles lists every *.user.js at the root but a handover and a script of another site, and each handover names a script', () => {
  const root = fs.readdirSync(path.join(__dirname, '..')).filter((f) => f.endsWith('.user.js')).sort()
  for (const old of Object.keys(HANDOVERS)) assert.ok(root.includes(old), `${old} is a handover and is missing`)
  for (const other of OTHER_SITE_SCRIPTS) assert.ok(root.includes(other), `${other} is a script of another site and is missing`)
  assert.deepEqual(publishedScriptFiles(), root.filter((f) => !(f in HANDOVERS)))
  assert.deepEqual(scriptFiles(), publishedScriptFiles().filter((f) => !OTHER_SITE_SCRIPTS.includes(f)))
  for (const dev of DEV_SCRIPTS) assert.ok(publishedScriptFiles().includes(dev), `${dev} is a dev script and is missing`)
  assert.ok(Object.values(HANDOVERS).every((file) => scriptFiles().includes(file)), 'every handover names a script')
})

test('guardId reads the id a script hands its guard, and says so when a script has no such call', () => {
  assert.equal(guardId("const guard = createGuard({ script: 'dark-page', features: FEATURES })"), 'dark-page')
  assert.throws(() => guardId('const guard = createGuard(FEATURES)'), /no createGuard/)
  assert.equal(guardId("  const SCRIPT_ID = 'ui-tweaks'\n  const guard = createGuard({ script: SCRIPT_ID, features: FEATURES })"), 'ui-tweaks')
})

test('scriptSource gives a root script as it is on disk, and refuses any other file, naming it', () => {
  const [file] = scriptFiles()
  assert.equal(scriptSource(file), fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
  for (const other of ['package.json', 'color-by-digit.user.js', OTHER_SITE_SCRIPTS[0]]) assert.throws(() => scriptSource(other), { message: `no script ${other}` })
})

test('libBlockNames and withoutLibBlocks read a block whose name has a digit', () => {
  const source = '// own\n  // <lib:color-2>\n  body\n  // </lib:color-2>\n// <lib:plain>\nx\n// </lib:plain>\n// tail\n'
  assert.deepEqual(libBlockNames(source), ['color-2', 'plain'])
  assert.equal(withoutLibBlocks(source), '// own\n  \n\n// tail\n')
})
