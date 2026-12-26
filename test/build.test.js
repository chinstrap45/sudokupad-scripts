'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { render, build, release, problemWith, RUN } = require('../build.js')
const { SOURCE_FOLDERS, HANDOVERS, OTHER_SITE_SCRIPTS, COMBINED_SCRIPTS, publishedScriptFiles, entryOf, versionConstant } = require('../script-registry.js')
const { headerVersion, VERSION_LINE } = require('../userscript-header.js')

const ROOT = path.join(__dirname, '..')
const MOVED = Object.entries(SOURCE_FOLDERS)

const IDENTIFIER = /[A-Za-z_$][\w$]*/g
const identifiersIn = (dir) => new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.js')).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').match(IDENTIFIER) ?? []))
function collisionNames (text, folder) {
  const own = new Set([...identifiersIn(path.join(ROOT, 'lib')), ...identifiersIn(path.join(ROOT, folder))])
  return [...new Set(text.match(IDENTIFIER))].filter((name) => {
    const base = /^([A-Za-z_$][\w$]*[A-Za-z_$])\d+$/.exec(name)?.[1]
    return base !== undefined && base.length > 1 && own.has(base) && !own.has(name)
  })
}

function copyOf (file) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-test-'))
  fs.cpSync(path.join(ROOT, 'lib'), path.join(dir, 'lib'), { recursive: true })
  fs.cpSync(path.join(ROOT, SOURCE_FOLDERS[file]), path.join(dir, SOURCE_FOLDERS[file]), { recursive: true })
  fs.copyFileSync(path.join(ROOT, file), path.join(dir, file))
  return dir
}

for (const [file, folder] of MOVED) {
  test(`${file} is what ${folder}/ builds: ${RUN} when it is not`, async () => {
    assert.equal(problemWith(await render(folder), fs.readFileSync(path.join(ROOT, file), 'utf8'), versionConstant(file)), null)
  })

  test(`${file} starts with its header, is not minified, and keeps the version its header and its version constant share`, () => {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8')
    assert.ok(text.startsWith('// ==UserScript==\n'), 'the header is first')
    assert.ok(text.includes(`\n  // ${folder}/`), 'esbuild names each module in a comment, which a minified build drops')
    if (!OTHER_SITE_SCRIPTS.includes(file)) assert.ok(text.includes(`${versionConstant(file)} = "${headerVersion(text)}"`), `${versionConstant(file)} equals @version`)
  })

  // The Megapack's bundle holds every part, whose names collide by design.
  test(`${file} keeps the names of ${folder}/ and lib/: esbuild renamed none to a name with a number after it`, { skip: COMBINED_SCRIPTS.includes(file) && 'it holds every part' }, () => {
    assert.deepEqual(collisionNames(fs.readFileSync(path.join(ROOT, file), 'utf8'), folder), [])
  })

  test(`${file} is ignored by the linter, which reads ${folder}/ instead`, () => {
    assert.ok(require('../package.json').standard.ignore.includes(file))
  })

  test(`${file} exports the names ${folder}/'s entry file exports`, () => {
    assert.deepEqual(Object.keys(require(path.join(ROOT, file))).sort(), Object.keys(require(entryOf(file))).sort())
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
  assert.match(problemWith(file('1.2.3', 'b'), file('1.2.3', 'a')), /not what its sources build.*npm run build/)
  assert.match(problemWith(file('1.2.4', 'b'), file('1.2.3', 'a')), /not what its sources build.*npm run build/)
})

test('problemWith: the Megapack\'s own version constant is the one blanked, and a part\'s VERSION line is not', () => {
  const file = (version, part) => `// ==UserScript==\n// @version      ${version}\n// ==/UserScript==\nvar VERSION = "${part}";\nvar MEGAPACK_VERSION = "${version}";\n`
  assert.match(problemWith(file('1.2.4', '9.9.9'), file('1.2.3', '9.9.9'), 'MEGAPACK_VERSION'), /version lines differ/)
  assert.doesNotMatch(problemWith(file('1.2.4', '9.9.8'), file('1.2.3', '9.9.9'), 'MEGAPACK_VERSION'), /version lines differ/, 'a part\'s new version is a change to the Megapack')
})

test('collisionNames finds a name esbuild suffixed and leaves a name the sources hold', () => {
  const folder = SOURCE_FOLDERS['dark-page.user.js']
  assert.deepEqual(collisionNames('var SCRIPT_ID; var e3 = 2e3; var neverInTheSources2', folder), [])
  assert.deepEqual(collisionNames('function createGuard2() {}', folder), ['createGuard2'])
})

{
  const [[file, folder]] = MOVED
  const change = (dir) => {
    const entry = path.join(dir, folder, `${path.basename(folder)}.js`)
    fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8') + "\nglobalThis.__changedByTest = 'x'\n")
  }
  const versionsIn = (dir) => [headerVersion(fs.readFileSync(path.join(dir, file), 'utf8')), headerVersion(fs.readFileSync(path.join(dir, folder, 'header.txt'), 'utf8'))]

  test(`building ${file} after a change in ${folder}/ leaves its versions alone (#2123); a second build changes nothing`, async () => {
    const dir = copyOf(file)
    try {
      const before = versionsIn(dir)
      assert.equal((await build(file, dir)).changed, false, 'nothing changed, nothing rewritten')
      change(dir)
      assert.equal((await build(file, dir)).changed, true)
      const built = fs.readFileSync(path.join(dir, file), 'utf8')
      assert.deepEqual(versionsIn(dir), before)
      assert.ok(built.includes(`${versionConstant(file)} = "${before[0]}"`))
      assert.equal((await build(file, dir)).changed, false)
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  test(`releasing ${file} raises it once, to the next patch of the ref's, only when it differs from the ref's (#2123)`, async () => {
    const dir = copyOf(file)
    try {
      const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'pipe' })
      git('init', '-q')
      git('add', '-A')
      git('-c', 'user.email=t@example.test', '-c', 'user.name=t', 'commit', '-qm', 'main')
      const [now] = versionsIn(dir)
      const [major, minor, patch] = now.split('.').map(Number)
      assert.equal((await release(file, dir, 'HEAD')).raised, null, 'the same as the ref')
      change(dir)
      await build(file, dir)
      assert.deepEqual(await release(file, dir, 'HEAD'), { file, raised: `${major}.${minor}.${patch + 1}` })
      const built = fs.readFileSync(path.join(dir, file), 'utf8')
      assert.deepEqual(versionsIn(dir), [`${major}.${minor}.${patch + 1}`, `${major}.${minor}.${patch + 1}`])
      assert.ok(built.includes(`${versionConstant(file)} = "${major}.${minor}.${patch + 1}"`))
      assert.equal((await release(file, dir, 'HEAD')).raised, null, 'a second run raises nothing')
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

test('docs/agents/review-generated-paths.txt lists exactly the built scripts', () => {
  const listed = fs.readFileSync(path.join(ROOT, 'docs/agents/review-generated-paths.txt'), 'utf8').split('\n').filter((line) => line !== '' && !line.startsWith('#'))
  assert.deepEqual([...listed].sort(), Object.keys(SOURCE_FOLDERS).sort())
})
