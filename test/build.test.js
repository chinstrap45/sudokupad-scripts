'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { render, build, problemWith, RUN } = require('../build.js')
const { SOURCE_FOLDERS, HANDOVERS, publishedScriptFiles } = require('../script-registry.js')
const { headerVersion, VERSION_LINE } = require('../userscript-header.js')

const ROOT = path.join(__dirname, '..')
const MOVED = Object.entries(SOURCE_FOLDERS)

// A copy of the repo's sources for one script in a temporary folder, with the root file as committed, so a build there changes nothing of the repo.
function copyOf (file) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-test-'))
  fs.cpSync(path.join(ROOT, 'lib'), path.join(dir, 'lib'), { recursive: true })
  fs.cpSync(path.join(ROOT, SOURCE_FOLDERS[file]), path.join(dir, SOURCE_FOLDERS[file]), { recursive: true })
  fs.copyFileSync(path.join(ROOT, file), path.join(dir, file))
  return dir
}

for (const [file, folder] of MOVED) {
  test(`${file} is what ${folder}/ builds: ${RUN} when it is not`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-gate-'))
    try {
      fs.writeFileSync(path.join(dir, file), await render(folder))
      assert.equal(problemWith(fs.readFileSync(path.join(dir, file), 'utf8'), fs.readFileSync(path.join(ROOT, file), 'utf8')), null)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test(`${file} starts with its header, is not minified, and keeps the version its header and VERSION share`, () => {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8')
    assert.ok(text.startsWith('// ==UserScript==\n'), 'the header is first')
    assert.ok(text.split('\n').length > 200, 'many lines, so not minified')
    assert.match(text, /\bfunction [A-Za-z_$][\w$]*\s*\(/, 'function names are kept')
    // Only a script that declares `const VERSION` (to report in its guard) has one to keep equal; the Logic Masters scripts have none.
    if (/\bVERSION = /.test(text)) assert.ok(text.includes(`VERSION = "${headerVersion(text)}"`), 'const VERSION equals @version')
  })

  test(`${file} is ignored by the linter, which reads ${folder}/ instead`, () => {
    assert.ok(require('../package.json').standard.ignore.includes(file))
  })

  test(`${folder}/ has its entry file and its header`, () => {
    for (const name of [`${path.basename(folder)}.js`, 'header.txt']) assert.ok(fs.existsSync(path.join(ROOT, folder, name)), name)
  })
}

test('every published script has a source folder that exists, and a handover has none, so it is never built', () => {
  for (const file of publishedScriptFiles()) assert.ok(fs.statSync(path.join(ROOT, SOURCE_FOLDERS[file] ?? 'missing')).isDirectory(), file)
  for (const handover of Object.keys(HANDOVERS)) assert.ok(!(handover in SOURCE_FOLDERS), handover)
})

test('every script with a source folder is a published script', () => {
  for (const [file] of MOVED) assert.ok(publishedScriptFiles().includes(file), file)
})

test('problemWith: equal files are fine; any other difference names the build command', () => {
  const file = (version, code) => `// ==UserScript==\n// @version      ${version}\n// ==/UserScript==\nconst VERSION = '${version}'\n${code}\n`
  assert.equal(problemWith(file('1.2.3', 'a'), file('1.2.3', 'a')), null)
  assert.match(problemWith(file('1.2.4', 'a'), file('1.2.3', 'a')), /version lines differ.*npm run build/)
  assert.match(problemWith(file('1.2.3', 'b'), file('1.2.3', 'a')), /@version did not change.*npm run build/)
  assert.match(problemWith(file('1.2.4', 'b'), file('1.2.3', 'a')), /not what its sources build.*npm run build/)
})

for (const [file, folder] of MOVED.slice(0, 1)) {
  test(`building ${file} after a change in ${folder}/ raises the patch version once, in the header, VERSION and the file; a second build changes nothing`, async () => {
    const dir = copyOf(file)
    try {
      assert.equal((await build(file, dir)).changed, false, 'nothing changed, nothing rewritten')
      const entry = path.join(dir, folder, `${path.basename(folder)}.js`)
      fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8') + "\nglobalThis.__changedByTest = 'x'\n")
      const before = headerVersion(fs.readFileSync(path.join(dir, file), 'utf8')).split('.').map(Number)
      assert.equal((await build(file, dir)).changed, true)
      const built = fs.readFileSync(path.join(dir, file), 'utf8')
      const after = `${before[0]}.${before[1]}.${before[2] + 1}`
      assert.equal(headerVersion(built), after)
      assert.ok(built.includes(`VERSION = "${after}"`))
      assert.equal(headerVersion(fs.readFileSync(path.join(dir, folder, 'header.txt'), 'utf8')), after, 'the source header holds it too')
      assert.equal((await build(file, dir)).changed, false, 'a second build finds nothing to raise')
      assert.equal(fs.readFileSync(path.join(dir, file), 'utf8'), built)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test(`building ${file} when only its versions differ from the sources keeps the version the sources hold`, async () => {
    const dir = copyOf(file)
    try {
      const target = path.join(dir, file)
      fs.writeFileSync(target, fs.readFileSync(target, 'utf8').replace(VERSION_LINE, (_, head, _a, _b, _c, tail) => `${head}0.0.1${tail}`).replace(/VERSION = "[\d.]+"/, 'VERSION = "0.0.1"'))
      const held = headerVersion(await render(folder, dir))
      await build(file, dir)
      assert.equal(headerVersion(fs.readFileSync(target, 'utf8')), held)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
}
