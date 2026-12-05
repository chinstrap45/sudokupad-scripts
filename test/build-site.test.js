'use strict'
// The site builder (build-site.js), driven from outside: a prod and a dev checkout in, the folder Pages deploys out.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { publishedScriptFiles, scriptFiles, DEV_SCRIPTS } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const BUILDER = path.join(ROOT, 'build-site.js')
const MAIN = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/'
const DEV_RAW = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/dev/'
const DEV_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/dev/'
const NOINDEX = '<meta name="robots" content="noindex">'

const tempDir = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-site-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

const write = (dir, files) => {
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    fs.writeFileSync(path.join(dir, name), text)
  }
}

const script = (file, name, { constant = name, version = '1.0.0' } = {}) => [
  '// ==UserScript==',
  `// @name         ${name}`,
  '// @namespace    https://example.test/scripts',
  `// @version      ${version}`,
  `// @updateURL    ${MAIN}${file}`,
  `// @downloadURL  ${MAIN}${file}`,
  '// ==/UserScript==',
  '(function () {',
  `  const SCRIPT_ID = '${file.replace('.user.js', '')}'`,
  ...(constant === null ? [] : [`  const SCRIPT_NAME = '${constant}'`]),
  '})()',
  ''
].join('\n')

const row = (file, name) => [
  '  <section class="row">',
  `    <img src="${MAIN}pictures/abc1234/docs/${file}.png">`,
  `    <h2>${name}</h2>`,
  `    <a class="install" href="${MAIN}${file}">Install</a>`,
  '  </section>',
  ''
].join('\n')

const page = (title, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta property="og:image" content="${MAIN}pictures/abc1234/docs/card.png">
</head>
<body>
${body}</body>
</html>
`

const REGISTRY = (published, { dev = [], otherSite = [] } = {}) => `'use strict'
module.exports = {
  publishedScriptFiles: () => ${JSON.stringify(published)},
  DEV_SCRIPTS: ${JSON.stringify(dev)},
  OTHER_SITE_SCRIPTS: ${JSON.stringify(otherSite)}
}
`

const WARNING = '  <p class="warning">These can break, and there are no guarantees.</p>\n'
const DEV_NOTE = '<p class="lede" style="margin-bottom:.5rem">Not on the homepage yet: these can change or break without notice.</p>'
const BANNER = '  <header class="banner">\n    <h1>Scripts</h1>\n  </header>\n'

// One checkout: a SudokuPad script, a script still in development, and the pages that list them.
const checkout = (t, label, extra = {}) => {
  const dir = tempDir(t)
  write(dir, {
    'script-registry.js': REGISTRY(['one.user.js', 'new.user.js'], { dev: ['new.user.js'], otherSite: ['new.user.js'] }),
    'one.user.js': script('one.user.js', `SudokuPad One ${label}`, { constant: 'One' }),
    'new.user.js': script('new.user.js', 'New Thing', { constant: null }),
    'site/index.html': page(`${label} home`, BANNER + WARNING + row('one.user.js', 'One') + row('new.user.js', 'New Thing') + row('last.user.js', 'Last')),
    'site/one.html': page(`${label} one`, `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`),
    'site/style.css': `/* ${label} */\n`,
    ...extra
  })
  return dir
}

const run = (prod, dev, out) => spawnSync(process.execPath, [BUILDER, prod, dev, out], { encoding: 'utf8' })

const build = (t, prod, dev) => {
  const out = path.join(tempDir(t), 'out')
  const result = run(prod, dev, out)
  assert.equal(result.status, 0, result.stderr)
  return (name) => fs.readFileSync(path.join(out, name), 'utf8')
}

const sample = (t) => build(t, checkout(t, 'prod'), checkout(t, 'dev'))

test("prod's site/ is at the root and dev's under dev/, each from its own checkout", (t) => {
  const read = sample(t)
  assert.match(read('index.html'), /<title>prod home<\/title>/)
  assert.match(read('dev/index.html'), /<title>dev home<\/title>/)
  assert.equal(read('style.css'), '/* prod */\n')
  assert.equal(read('dev/style.css'), '/* dev */\n')
})

test("prod's pages keep their install links and pictures on main and carry no noindex", (t) => {
  const read = sample(t)
  assert.equal(read('one.html'), page('prod one', `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`))
})

test('every dev page carries noindex, links the dev copies and loads its pictures from dev', (t) => {
  const read = sample(t)
  for (const name of ['dev/index.html', 'dev/one.html']) {
    assert.ok(read(name).includes(NOINDEX), `${name} has no noindex`)
    assert.ok(!read(name).includes(MAIN), `${name} still names main`)
  }
  assert.ok(read('dev/one.html').includes('href="one.user.js"'), 'the install link is not the dev copy beside the page')
  assert.ok(read('dev/index.html').includes(`src="${DEV_RAW}pictures/abc1234/docs/one.user.js.png"`))
  assert.ok(read('dev/index.html').includes(`<meta property="og:image" content="${DEV_RAW}pictures/abc1234/docs/card.png">`))
})

test('a DEV_SCRIPTS entry is left off the prod homepage, its neighbours kept, and is on the dev homepage', (t) => {
  const read = sample(t)
  assert.equal(read('index.html'), page('prod home', BANNER + WARNING + row('one.user.js', 'One') + row('last.user.js', 'Last')))
  assert.match(read('dev/index.html'), /<h2>New Thing<\/h2>\s*<a class="install" href="new\.user\.js">/)
})

test('the dev homepage says one sentence in place of the warning box, under its own title, and prod keeps the box (#1531)', (t) => {
  const read = sample(t)
  assert.ok(read('dev/index.html').includes(`    <h1>Scripts</h1>\n    ${DEV_NOTE}\n  </header>\n  <section`), 'the sentence is not under the title, or something is left where the box was')
  assert.doesNotMatch(read('dev/index.html'), /class="warning"/)
  assert.match(read('dev/index.html'), /<title>dev home<\/title>/)
  assert.ok(read('index.html').includes(WARNING), 'prod lost its warning box')
  assert.ok(!read('index.html').includes(DEV_NOTE))
})

test('the warning box of any other dev page is left as it is', (t) => {
  const dev = checkout(t, 'dev', { 'site/one.html': page('dev one', WARNING) })
  const read = build(t, checkout(t, 'prod'), dev)
  assert.ok(read('dev/one.html').includes(WARNING))
})

for (const [what, body] of [['warning box', BANNER], ['title', WARNING]]) {
  test(`a dev homepage with no ${what} stops the build, naming the page`, (t) => {
    const dev = checkout(t, 'dev', { 'site/index.html': page('dev home', body + row('one.user.js', 'One')) })
    const result = run(checkout(t, 'prod'), dev, path.join(tempDir(t), 'out'))
    assert.equal(result.status, 1)
    assert.match(result.stderr, new RegExp(`index\\.html.*${what}`))
  })
}

test('a prod page that names a DEV_SCRIPTS script outside a homepage entry stops the build, naming the page', (t) => {
  const prod = checkout(t, 'prod', { 'site/one.html': page('one', `  <a href="${MAIN}new.user.js">New</a>\n`) })
  const result = run(prod, checkout(t, 'dev'), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /one\.html.*new\.user\.js/)
})

test("a dev copy is dev's root file with (dev) on @name and SCRIPT_NAME and its own update addresses, and nothing else changed", (t) => {
  const dev = checkout(t, 'dev')
  const read = build(t, checkout(t, 'prod'), dev)
  const expected = script('one.user.js', 'SudokuPad One dev (dev)', { constant: 'One (dev)' }).replaceAll(`${MAIN}one.user.js`, `${DEV_PAGES}one.user.js`)
  assert.equal(read('dev/one.user.js'), expected)
  assert.equal(fs.readFileSync(path.join(dev, 'one.user.js'), 'utf8'), script('one.user.js', 'SudokuPad One dev', { constant: 'One' }), "dev's root file was edited")
})

test('a script for another site needs no SCRIPT_NAME, and one it has is rewritten', (t) => {
  assert.match(sample(t)('dev/new.user.js'), /^\/\/ @name {9}New Thing \(dev\)$/m)
  const named = checkout(t, 'dev', { 'new.user.js': script('new.user.js', 'New Thing') })
  assert.match(build(t, checkout(t, 'prod'), named)('dev/new.user.js'), /^ {2}const SCRIPT_NAME = 'New Thing \(dev\)'$/m)
})

const drop = (source, start) => source.split('\n').filter((line) => !line.startsWith(start)).join('\n')
const twice = (source, start) => source.split('\n').flatMap((line) => line.startsWith(start) ? [line, line] : [line]).join('\n')
const ONE = script('one.user.js', 'One')
const NEW = script('new.user.js', 'New Thing')
const REFUSED = [
  ...['// @name ', '// @updateURL ', '// @downloadURL ', '  const SCRIPT_NAME '].flatMap((start) => [
    [`no ${start.trim()} line`, 'one.user.js', drop(ONE, start)],
    [`two ${start.trim()} lines`, 'one.user.js', twice(ONE, start)]
  ]),
  ['a SCRIPT_NAME that is no quoted string', 'one.user.js', ONE.replace("SCRIPT_NAME = 'One'", 'SCRIPT_NAME = NAME')],
  ['no @updateURL line, in a script for another site', 'new.user.js', drop(NEW, '// @updateURL ')],
  ['two SCRIPT_NAME lines, in a script for another site', 'new.user.js', twice(NEW, '  const SCRIPT_NAME ')]
]

for (const [what, file, source] of REFUSED) {
  test(`a script with ${what} stops the build, naming the file, and nothing is written`, (t) => {
    const out = path.join(tempDir(t), 'out')
    const result = run(checkout(t, 'prod'), checkout(t, 'dev', { [file]: source }), out)
    assert.equal(result.status, 1)
    assert.ok(result.stderr.includes(file), result.stderr)
    assert.equal(fs.existsSync(out), false)
  })
}

test('an output folder that already holds files is refused and left as it was', (t) => {
  const out = tempDir(t)
  write(out, { 'keep.txt': 'mine' })
  const result = run(checkout(t, 'prod'), checkout(t, 'dev'), out)
  assert.equal(result.status, 1)
  assert.deepEqual(fs.readdirSync(out), ['keep.txt'])
})

test("the repo's own tree, as both checkouts, builds a dev copy of every published script", (t) => {
  const read = build(t, ROOT, ROOT)
  const kept = (source) => source.split('\n').filter((line) => /^\/\/ @(namespace|version) |^ *const SCRIPT_ID = /.test(line))
  assert.ok(read('dev/index.html').includes(DEV_NOTE), 'the dev homepage has no dev sentence')
  assert.doesNotMatch(read('dev/index.html'), /class="warning"/)
  assert.match(read('index.html'), /<p class="warning">/)
  for (const file of publishedScriptFiles()) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8')
    const copy = read(`dev/${file}`)
    assert.match(copy, /^\/\/ @name .* \(dev\)$/m, file)
    for (const field of ['updateURL', 'downloadURL']) assert.match(copy, new RegExp(`^// @${field} +${DEV_PAGES}${file}$`, 'm'), file)
    if (scriptFiles().includes(file)) assert.match(copy, /^ *const SCRIPT_NAME = '.* \(dev\)'$/m, file)
    assert.deepEqual(kept(copy), kept(source), file)
    assert.ok(read('dev/index.html').includes(`class="install" href="${file}"`), `the dev homepage has no install link for ${file}`)
    assert.equal(read('index.html').includes(`${MAIN}${file}"`), !DEV_SCRIPTS.includes(file), `the prod homepage and ${file}`)
  }
})
