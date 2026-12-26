'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { publishedScriptFiles, partFiles, scriptFiles, scriptName, DEV_SCRIPTS } = require('../script-registry.js')
const { TAG_LENGTH } = require('../site-pages.js')
const { compareVersions, headerVersion } = require('../userscript-header.js')
const { redirectOf } = require('./redirect-of.js')

const ROOT = path.join(__dirname, '..')
const BUILDER = path.join(ROOT, 'build-site.js')
const MAIN = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/'
const PROD_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/'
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

// The side menu as sync-menu.js writes it, one script to a line, for scripts given as [stem, name].
const menu = (scripts, current) => ['  <!-- menu -->', '  <nav class="menu">',
  `    <a class="item" href="index.html"${current === 'index' ? ' aria-current="page"' : ''}>Overview</a>`,
  ...scripts.map(([stem, name]) => `      <a class="item" href="${stem}.html"${current === stem ? ' aria-current="page"' : ''}>${name}</a>`),
  '  </nav>', '  <!-- /menu -->', ''].join('\n')
const ONE_ITEM = ['one', 'One']
const NEW_ITEM = ['new', 'New Thing']
const LAST_ITEM = ['last', 'Last']
const ALL_ITEMS = [ONE_ITEM, NEW_ITEM, LAST_ITEM]
const PICTURE = '    <img src="../docs/board.png">\n'
const overview = (scripts) => `${menu(scripts, 'index')}  <main class="overview">\n${PICTURE}  </main>\n`

// `scripts` are the ones its head lists, by file stem.
const page = (title, body, scripts = []) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta property="og:image" content="../docs/card.png">
${scripts.map((stem) => `<link rel="alternate" href="${MAIN}${stem}.user.js">\n`).join('')}</head>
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

const DEV_WARNING = '<p class="warning">⚠️ These scripts are in development: they can break at any time and change without notice. They aren\'t made or supported by SudokuPad or Logic Masters.</p>'

const PICTURES = ['card', 'board']
const picturesOf = (label) => Object.fromEntries(PICTURES.map((name) => [`docs/${name}.png`, `${label} ${name}`]))
// The name the builder gives a picture: git's own blob hash, which the builder does not ask git for.
const builtName = (bytes, name) => `img/${execFileSync('git', ['hash-object', '--stdin'], { input: bytes, encoding: 'utf8' }).slice(0, TAG_LENGTH)}-${name}.png`
const builtPage = (label, title, body, scripts) => page(title, body, scripts)
  .replace('../docs/card.png', PROD_PAGES + (label === 'dev' ? 'dev/' : '') + builtName(`${label} card`, 'card'))

const git = (dir, ...args) => execFileSync('git', ['-c', 'user.email=t@example.test', '-c', 'user.name=t', ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
const commitAll = (dir, message) => {
  if (!fs.existsSync(path.join(dir, '.git'))) git(dir, 'init', '-q')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '--allow-empty', '-m', message)
}

const checkout = (t, label, extra = {}) => {
  const dir = tempDir(t)
  write(dir, {
    'script-registry.js': REGISTRY(['one.user.js', 'new.user.js'], { dev: ['new.user.js'], otherSite: ['new.user.js'] }),
    'one.user.js': script('one.user.js', 'SudokuPad One', { constant: 'One', version: label === 'dev' ? '2.0.0' : '1.0.0' }),
    'new.user.js': script('new.user.js', 'New Thing', { constant: null }),
    'site/index.html': page(`${label} home`, overview(ALL_ITEMS), ['one', 'new', 'last']),
    'site/one.html': page(`${label} one`, menu(ALL_ITEMS, 'one') + `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`),
    'site/new.html': page(`${label} new`, menu(ALL_ITEMS, 'new') + `  <a class="install" href="${MAIN}new.user.js">Install</a>\n`),
    'site/style.css': `/* ${label} */\n`,
    ...picturesOf(label),
    ...extra
  })
  // The dev builder counts commits, so dev is a repository.
  if (label === 'dev') commitAll(dir, 'dev')
  return dir
}

const run = (prod, dev, out) => spawnSync(process.execPath, [BUILDER, prod, dev, out], { encoding: 'utf8' })

const buildOut = (t, prod, dev) => {
  const out = path.join(tempDir(t), 'out')
  const result = run(prod, dev, out)
  assert.equal(result.status, 0, result.stderr)
  return out
}

const build = (t, prod, dev) => {
  const out = buildOut(t, prod, dev)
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

test("prod's pages keep their install links on main and carry no noindex", (t) => {
  const read = sample(t)
  assert.equal(read('one.html'), builtPage('prod', 'prod one', menu([ONE_ITEM, LAST_ITEM], 'one') + `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`))
})

test('every dev page carries noindex and links the dev copies', (t) => {
  const read = sample(t)
  for (const name of ['dev/index.html', 'dev/one.html']) {
    assert.ok(read(name).includes(NOINDEX), `${name} has no noindex`)
    assert.ok(!read(name).includes(MAIN), `${name} still names main`)
  }
  assert.ok(read('dev/one.html').includes('href="one.user.js"'), 'the install link is not the dev copy beside the page')
})

test('a dev copy is numbered by the commits to its file: above the committed version, up with a change to that script, and still without one (#2123)', (t) => {
  const dev = checkout(t, 'dev')
  const numberOf = (file) => headerVersion(fs.readFileSync(path.join(buildOut(t, checkout(t, 'prod'), dev), 'dev', file), 'utf8'))
  assert.equal(numberOf('one.user.js'), '2.0.1')
  assert.equal(numberOf('new.user.js'), '1.0.1')
  write(dev, { 'site/style.css': 'changed' })
  commitAll(dev, 'a change to no script')
  assert.equal(numberOf('one.user.js'), '2.0.1')
  write(dev, { 'one.user.js': script('one.user.js', 'SudokuPad One', { constant: 'One', version: '2.0.0' }) + '// changed\n' })
  commitAll(dev, 'a change to one')
  assert.equal(numberOf('one.user.js'), '2.0.2')
  assert.equal(numberOf('new.user.js'), '1.0.1')
})

test("a dev copy's version constant takes the same number as its header", (t) => {
  const withConstant = script('one.user.js', 'SudokuPad One', { constant: 'One', version: '2.0.0' }).replace('const SCRIPT_ID', "const VERSION = '2.0.0'\n  const SCRIPT_ID")
  const out = buildOut(t, checkout(t, 'prod'), checkout(t, 'dev', { 'one.user.js': withConstant }))
  const built = fs.readFileSync(path.join(out, 'dev', 'one.user.js'), 'utf8')
  assert.equal(headerVersion(built), '2.0.1')
  assert.match(built, /const VERSION = '2\.0\.1'/)
})

test('a shallow clone of dev stops the build (#2123)', (t) => {
  const dev = checkout(t, 'dev')
  write(dev, { 'one.user.js': script('one.user.js', 'SudokuPad One', { constant: 'One', version: '2.0.0' }) + '// changed\n' })
  commitAll(dev, 'a second commit')
  const shallow = path.join(tempDir(t), 'shallow')
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${dev}`, shallow])
  const result = run(checkout(t, 'prod'), shallow, path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /shallow clone/)
})

test("a dev page's reference link goes to blob/dev, and the prod page keeps blob/main (#2122)", (t) => {
  const BLOB = 'https://github.com/chinstrap45/sudokupad-scripts/blob/'
  const body = (branch) => `  <p><a href="${BLOB}${branch}/docs/one.md">the full reference</a></p>\n`
  const read = build(t, checkout(t, 'prod', { 'site/one.html': page('one', body('main')) }), checkout(t, 'dev', { 'site/one.html': page('one', body('main')) }))
  assert.ok(read('one.html').includes(`${BLOB}main/docs/one.md`), 'prod lost its blob/main link')
  assert.ok(!read('dev/one.html').includes('blob/main/'), 'the dev page still links blob/main')
  assert.ok(read('dev/one.html').includes(`${BLOB}dev/docs/one.md`))
})

test('each site serves the pictures its own pages name, from its own checkout, under img/<blob hash>-<file name> (#1683)', (t) => {
  const out = buildOut(t, checkout(t, 'prod'), checkout(t, 'dev'))
  for (const [label, dir] of [['prod', ''], ['dev', 'dev/']]) {
    const home = fs.readFileSync(path.join(out, dir, 'index.html'), 'utf8')
    assert.ok(home.includes(`<img src="${builtName(`${label} board`, 'board')}">`), `${dir}index.html does not load the board`)
    assert.ok(home.includes(`<meta property="og:image" content="${PROD_PAGES}${dir}${builtName(`${label} card`, 'card')}">`), `${dir}index.html has no absolute preview picture`)
    const held = fs.readdirSync(path.join(out, dir, 'img')).sort()
    assert.deepEqual(held, PICTURES.map((name) => builtName(`${label} ${name}`, name).slice(4)).sort(), `${dir}img/`)
    for (const name of PICTURES) assert.equal(fs.readFileSync(path.join(out, dir, builtName(`${label} ${name}`, name)), 'utf8'), `${label} ${name}`)
  }
})

test('a <source> picture is renamed too, and a commented-out one is left alone, its file missing or not', (t) => {
  const body = '  <picture><source media="x" srcset="../docs/card.png"><img class="a" src="../docs/card.png"></picture>\n  <!-- <img src="../docs/gone.png"> -->\n'
  const read = build(t, checkout(t, 'prod', { 'site/one.html': page('one', body) }), checkout(t, 'dev'))
  const card = builtName('prod card', 'card')
  assert.ok(read('one.html').includes(`srcset="${card}"><img class="a" src="${card}">`), read('one.html'))
  assert.ok(read('one.html').includes('<!-- <img src="../docs/gone.png"> -->'))
})

test('a picture address that is no repo path is left as it is: main still names raw addresses until a promotion', (t) => {
  const body = `  <img src="${MAIN}pictures/abc1234/docs/card.png">\n`
  const read = build(t, checkout(t, 'prod', { 'site/one.html': page('one', body) }), checkout(t, 'dev'))
  assert.ok(read('one.html').includes(body))
})

test('changing the bytes of a picture changes its built name', (t) => {
  const prod = checkout(t, 'prod')
  const nameIn = () => /<img src="([^"]*)">/.exec(build(t, prod, checkout(t, 'dev'))('index.html'))[1]
  const before = nameIn()
  write(prod, { 'docs/board.png': 'retaken' })
  const after = nameIn()
  assert.notEqual(after, before)
  assert.equal(after, builtName('retaken', 'board'))
})

test('a page that names a picture its checkout lacks stops the build, naming the page and the picture', (t) => {
  const prod = checkout(t, 'prod', { 'site/one.html': page('one', '  <img src="../docs/gone.png">\n') })
  const result = run(prod, checkout(t, 'dev'), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /one\.html.*docs\/gone\.png/)
})

test("a DEV_SCRIPTS script's menu line and homepage <link> are left off the prod site, its neighbours kept, and are on the dev site", (t) => {
  const read = sample(t)
  assert.equal(read('index.html'), builtPage('prod', 'prod home', overview([ONE_ITEM, LAST_ITEM]).replace('../docs/board.png', builtName('prod board', 'board')), ['one', 'last']))
  assert.match(read('dev/index.html'), /<a class="item" href="new\.html">New Thing<\/a>/)
  assert.match(read('dev/index.html'), /<link rel="alternate" href="new\.user\.js">/)
})

// Until a promotion, prod is built from a main whose homepage still has a row per script and no menu, and whose style.css has no menu (#1939).
test('a main from before the side menu still builds: its DEV_SCRIPTS row is cut, and its changelog page keeps the frame its style.css has', (t) => {
  const row = (stem) => `  <section class="row">\n    <a class="install" href="${MAIN}${stem}.user.js">Install</a>\n  </section>\n`
  const read = build(t, checkout(t, 'prod', { 'site/index.html': page('old', row('one') + row('new') + row('last')) }), checkout(t, 'dev'))
  assert.equal(read('index.html'), builtPage('prod', 'old', row('one') + row('last')))
  assert.match(read('changelog.html'), /<body class="details">\n {2}<p class="back"><a href="index\.html">/)
  assert.doesNotMatch(read('changelog.html'), /class="page"/)
})

test('a homepage with neither a side menu nor the old rows stops the build, naming the page', (t) => {
  const dev = checkout(t, 'dev', { 'site/index.html': page('dev home', overview(ALL_ITEMS).replace('<!-- /menu -->', '')) })
  const result = run(checkout(t, 'prod'), dev, path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /index\.html.*<!-- menu -->/)
})

test('changelog.html has the side menu of its own site, with no line marked', (t) => {
  const read = sample(t)
  assert.ok(read('changelog.html').includes(menu([ONE_ITEM, LAST_ITEM])), read('changelog.html'))
  assert.ok(read('dev/changelog.html').includes(menu(ALL_ITEMS)), read('dev/changelog.html'))
})

test("a DEV_SCRIPTS script's own details page is left off the prod site and is on the dev site (#1938)", (t) => {
  const out = buildOut(t, checkout(t, 'prod'), checkout(t, 'dev'))
  assert.equal(fs.existsSync(path.join(out, 'new.html')), false, 'prod has new.html')
  assert.equal(fs.existsSync(path.join(out, 'one.html')), true, 'prod lacks its other page')
  assert.match(fs.readFileSync(path.join(out, 'dev', 'new.html'), 'utf8'), /<title>dev new<\/title>/)
  assert.match(fs.readFileSync(path.join(out, 'dev', 'new.html'), 'utf8'), /<a class="install" href="new\.user\.js">/)
})

test("a prod page that links a DEV_SCRIPTS script's details page outside the menu stops the build, naming the page (#1938)", (t) => {
  const prod = checkout(t, 'prod', { 'site/one.html': page('one', '  <a href="new.html">New Thing</a>\n') })
  const result = run(prod, checkout(t, 'dev'), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /one\.html.*new\.html/)
})

test("a dev copy's @homepageURL names the dev site's page, and a script with none is left as it is (#1938)", (t) => {
  const withHome = script('one.user.js', 'SudokuPad One', { constant: 'One', version: '2.0.0' }).replace('// @version', `// @homepageURL  ${PROD_PAGES}one.html\n// @version`)
  const read = build(t, checkout(t, 'prod'), checkout(t, 'dev', { 'one.user.js': withHome }))
  assert.match(read('dev/one.user.js'), new RegExp(`^// @homepageURL {2}${DEV_PAGES.replace(/\./g, '\\.')}one\\.html$`, 'm'))
  assert.doesNotMatch(read('dev/new.user.js'), /@homepageURL/)
})

test('the dev homepage has its warning at the top of the overview, and prod does not', (t) => {
  const read = sample(t)
  assert.ok(read('dev/index.html').includes(`<main class="overview">\n  ${DEV_WARNING}\n`), 'the warning is not at the top of the overview')
  assert.equal(read('dev/index.html').split('class="warning"').length, 2, 'the dev homepage has more than one warning')
  assert.match(read('dev/index.html'), /<title>dev home<\/title>/)
  assert.ok(!read('index.html').includes('class="warning"'))
})

test('a dev homepage with no <main> stops the build, naming the page', (t) => {
  const dev = checkout(t, 'dev', { 'site/index.html': page('dev home', PICTURE) })
  const result = run(checkout(t, 'prod'), dev, path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /index\.html.*<main>/)
})

test('a prod page that names a DEV_SCRIPTS script outside its homepage <link> stops the build, naming the page', (t) => {
  const prod = checkout(t, 'prod', { 'site/one.html': page('one', `  <a href="${MAIN}new.user.js">New</a>\n`) })
  const result = run(prod, checkout(t, 'dev'), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /one\.html.*new\.user\.js/)
})

test("a dev copy is dev's root file with (dev) on @name and SCRIPT_NAME and its own update addresses, and nothing else changed", (t) => {
  const dev = checkout(t, 'dev')
  const read = build(t, checkout(t, 'prod'), dev)
  const expected = script('one.user.js', 'SudokuPad One (dev)', { constant: 'One (dev)', version: '2.0.1' }).replaceAll(`${MAIN}one.user.js`, `${DEV_PAGES}one.user.js`)
  assert.equal(read('dev/one.user.js'), expected)
  assert.equal(fs.readFileSync(path.join(dev, 'one.user.js'), 'utf8'), script('one.user.js', 'SudokuPad One', { constant: 'One', version: '2.0.0' }), "dev's root file was edited")
})

test('a script for another site needs no SCRIPT_NAME, and one it has is rewritten', (t) => {
  assert.match(sample(t)('dev/new.user.js'), /^\/\/ @name {9}New Thing \(dev\)$/m)
  const named = checkout(t, 'dev', { 'new.user.js': script('new.user.js', 'New Thing') })
  assert.match(build(t, checkout(t, 'prod'), named)('dev/new.user.js'), /^ {2}const SCRIPT_NAME = 'New Thing \(dev\)'$/m)
})

const PENPA = 'penpa-redirect.user.js'
const PENPA_SOURCE = fs.readFileSync(path.join(ROOT, PENPA), 'utf8')
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const PENPA_PLUS = ['https://swaroopg92.github.io/penpa-edit/', 'https://zwegner.github.io/penpa-edit/']
const penpaCheckout = (t, source = PENPA_SOURCE) => checkout(t, 'dev', { 'script-registry.js': REGISTRY([PENPA], { otherSite: [PENPA] }), [PENPA]: source })

test("Penpa+ Redirect's dev copy also matches the fork's public site and excludes its dev site, and keeps the rest of its header", (t) => {
  const copy = build(t, checkout(t, 'prod'), penpaCheckout(t))(`dev/${PENPA}`)
  const headerLines = (text, field) => [...text.matchAll(new RegExp(`^// @${field}\\s+(.*)$`, 'gm'))].map((m) => m[1])
  assert.deepEqual(headerLines(copy, 'match'), [...PENPA_PLUS, FORK].map((url) => `${url}*`))
  assert.deepEqual(headerLines(copy, 'exclude'), [`${FORK}dev/*`])
  assert.deepEqual(headerLines(copy, 'name'), ['Penpa+ Redirect (dev)'])
  assert.deepEqual(headerLines(copy, 'version').map((version) => version.split('.').length), [3])
  for (const field of ['namespace', 'run-at']) assert.deepEqual(headerLines(copy, field), headerLines(PENPA_SOURCE, field), field)
})

test("Penpa+ Redirect's dev copy sends Penpa+ links and the fork's public ones to the same path of the dev site, and leaves the dev site alone", (t) => {
  const copy = build(t, checkout(t, 'prod'), penpaCheckout(t))(`dev/${PENPA}`)
  for (const from of [...PENPA_PLUS, FORK]) {
    assert.equal(redirectOf(copy, from + 'index.html#m=solve&p=abc%2Fdef'), `${FORK}dev/solve.html#m=solve&p=abc%2Fdef`, from)
    assert.equal(redirectOf(copy, from + '?m=solve&p=abc'), `${FORK}dev/solve.html?m=solve&p=abc`, from)
    assert.equal(redirectOf(copy, from + 'edit.html?x=1#m=edit&p=a%2Bb'), `${FORK}dev/edit.html?x=1#m=edit&p=a%2Bb`, from)
    assert.equal(redirectOf(copy, from), `${FORK}dev/`, from)
    assert.equal(redirectOf(copy, from + '#m=solve&p=abc&ui=penpa'), null, from)
  }
  for (const tail of ['dev/', 'dev/solve.html#m=solve&p=abc', 'dev/index.html?m=edit&p=abc', 'dev', 'dev?m=solve&p=abc']) assert.equal(redirectOf(copy, FORK + tail), null, tail)
})

for (const name of ['FORK_URL', 'TARGET_URL']) {
  test(`a Penpa+ Redirect without exactly one ${name} line stops the build, naming the line`, (t) => {
    const line = new RegExp(`^ *var ${name} = .*\\n`, 'm')
    assert.match(PENPA_SOURCE, line)
    for (const broken of [PENPA_SOURCE.replace(line, ''), PENPA_SOURCE.replace(line, '$&$&')]) {
      const result = run(checkout(t, 'prod'), penpaCheckout(t, broken), path.join(tempDir(t), 'out'))
      assert.equal(result.status, 1)
      assert.match(result.stderr, new RegExp(`penpa-redirect\\.user\\.js: ${name}`))
    }
  })
}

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
  const out = buildOut(t, ROOT, ROOT)
  const read = (name) => fs.readFileSync(path.join(out, name), 'utf8')
  const kept = (source) => source.split('\n').filter((line) => /^\/\/ @namespace |^ *(?:const|var) SCRIPT_ID = /.test(line))
  assert.ok(read('dev/index.html').includes(DEV_WARNING), 'the dev homepage has no warning')
  for (const name of ['index.html', 'dev/index.html']) {
    const pictures = [...read(name).matchAll(/<(?:img|source)\b[^>]*?\b(?:src|srcset)="([^"]*)"/g)].map((m) => m[1])
    assert.ok(pictures.length > 0, `${name} loads no picture`)
    for (const picture of pictures) assert.match(picture, new RegExp(`^img/[0-9a-f]{${TAG_LENGTH}}-[\\w.-]+$`), name)
  }
  for (const page of ['index.html', 'troubleshooting.html']) assert.ok(read(`dev/${page}`).includes('<meta name="robots" content="noindex">'), `dev/${page} is not noindex`)
  for (const file of publishedScriptFiles()) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8')
    const copy = read(`dev/${file}`)
    assert.match(copy, /^\/\/ @name .* \(dev\)$/m, file)
    for (const field of ['updateURL', 'downloadURL']) assert.match(copy, new RegExp(`^// @${field} +${DEV_PAGES}${file}$`, 'm'), file)
    if (scriptFiles().includes(file)) assert.match(copy, /^ *(?:const|var) SCRIPT_NAME = ['"].* \(dev\)['"];?$/m, file)
    if (!partFiles().includes(file)) assert.match(copy, /^ *(?:const|var) MEGAPACK_NAME = ['"].* \(dev\)['"];?$/m, file)
    assert.deepEqual(kept(copy), kept(source), file)
    assert.ok(compareVersions(headerVersion(copy), headerVersion(source)) > 0, `${file}: the dev copy's number is not above the committed one`)
    // The stream rig installs what the dev homepage links, the Megapack beside the separate scripts (#2010).
    assert.ok(read('dev/index.html').includes(`<link rel="alternate" href="${file}">`), `the dev homepage has no <link> for ${file}`)
    assert.equal(read('index.html').includes(`${MAIN}${file}"`), !DEV_SCRIPTS.includes(file), `the prod homepage and ${file}`)
  }
  const prodPages = fs.readdirSync(out).filter((name) => name.endsWith('.html'))
  assert.ok(prodPages.includes('changelog.html'))
  for (const name of ['changelog.html', 'dev/changelog.html']) assert.match(read(name), /<h2>[\s\S]*<h3>[\s\S]*<li>/, `${name} lists nothing: is changelog-history.json there?`)
  for (const name of prodPages) {
    for (const file of DEV_SCRIPTS) {
      assert.ok(!read(name).includes(file.replace(/\.user\.js$/, '')) && !read(name).includes(scriptName(file)), `prod's ${name} names ${file}, a DEV_SCRIPTS script`)
    }
  }
})

const CHANGELOG = [
  { heading: '2027-01-15', scripts: [{ script: 'All SudokuPad scripts', changes: ['For every one.'] }, { script: 'One', changes: ['Newest <b> change.', 'Another.'] }] },
  { heading: 'December 2026', scripts: [{ script: 'New Thing', new: true, changes: ['Only on dev.'] }] },
  { heading: 'November 2026', scripts: [{ script: 'One', new: true, changes: ['First release.'] }] }
]
const withChangelog = (t, label, sections, extra) => checkout(t, label, { 'changelog-history.json': JSON.stringify(sections), ...extra })
const inOrder = (html, texts) => {
  const order = texts.map((text) => html.indexOf(text))
  assert.ok(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1])), `${order}`)
}

test('changelog.html lists changelog-history.json: each heading, its scripts under it, a new one marked, and their changes (#1994)', (t) => {
  const read = build(t, withChangelog(t, 'prod', CHANGELOG), withChangelog(t, 'dev', CHANGELOG))
  inOrder(read('dev/changelog.html'), ['<h2>2027-01-15</h2>', '<h3>All SudokuPad scripts</h3>', '<li>For every one.</li>', '<h3>One</h3>', '<li>Newest &lt;b&gt; change.</li>', '<li>Another.</li>', '<h2>December 2026</h2>', '<h3>New Thing (new)</h3>', '<li>Only on dev.</li>', '<h2>November 2026</h2>', '<h3>One (new)</h3>', '<li>First release.</li>'])
  assert.ok(read('dev/changelog.html').includes(NOINDEX))
  assert.ok(!read('changelog.html').includes(NOINDEX))
})

test("changelog.html has link-preview tags: its own title and description, and the homepage's preview card at its site's absolute address", (t) => {
  const read = build(t, withChangelog(t, 'prod', CHANGELOG), withChangelog(t, 'dev', CHANGELOG))
  for (const [label, dir] of [['prod', ''], ['dev', 'dev/']]) {
    const html = read(`${dir}changelog.html`)
    assert.ok(html.includes('<meta property="og:title" content="Changelog: ChinStrap\'s Puzzle Scripts">'), `${dir}changelog.html has no og:title`)
    assert.ok(html.includes(`<meta property="og:image" content="${PROD_PAGES}${dir}${builtName(`${label} card`, 'card')}">`), `${dir}changelog.html has no absolute preview picture`)
  }
})

test("a DEV_SCRIPTS script's changes are on dev/changelog.html only, and a heading with nothing else is left off prod's", (t) => {
  const read = build(t, withChangelog(t, 'prod', CHANGELOG), withChangelog(t, 'dev', CHANGELOG))
  inOrder(read('changelog.html'), ['<h2>2027-01-15</h2>', '<h2>November 2026</h2>'])
  for (const text of ['Only on dev.', '<h3>New Thing', 'December 2026']) assert.ok(!read('changelog.html').includes(text), text)
})

test('a checkout with no changelog-history.json, as main before a promotion, still builds a page that says so, and each site lists its own', (t) => {
  const read = build(t, checkout(t, 'prod'), withChangelog(t, 'dev', CHANGELOG))
  assert.match(read('changelog.html'), /Nothing is listed here yet\./)
  assert.ok(read('dev/changelog.html').includes('Newest'))
})

test("a changelog entry naming no script its own checkout publishes stops the build, naming it: a rename on dev leaves prod's names as they were", (t) => {
  const renamed = { 'one.user.js': script('one.user.js', 'SudokuPad Uno', { constant: 'One', version: '2.0.0' }) }
  const result = run(withChangelog(t, 'prod', CHANGELOG), withChangelog(t, 'dev', CHANGELOG, renamed), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /changelog-history\.json: "One" \(2027-01-15\) names no published script/)
  const uno = [{ heading: 'December 2026', scripts: [{ script: 'Uno', changes: ['Now called Uno.'] }] }]
  const read = build(t, withChangelog(t, 'prod', CHANGELOG), withChangelog(t, 'dev', uno, renamed))
  assert.ok(read('changelog.html').includes('<h3>One</h3>'))
  assert.ok(read('dev/changelog.html').includes('<h3>Uno</h3>'))
})

test('a homepage whose preview tags the changelog page cannot read stops the build, not a changelog with no picture', (t) => {
  const reformatted = page('dev home', overview(ALL_ITEMS), ['one', 'new', 'last']).replace('<meta property="og:image"', '  <meta property="og:image"')
  const result = run(checkout(t, 'prod'), withChangelog(t, 'dev', CHANGELOG, { 'site/index.html': reformatted }), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /og:image tags that the changelog page's card pattern does not read/)
})

test('a changelog section with no heading stops the build', (t) => {
  const result = run(checkout(t, 'prod'), withChangelog(t, 'dev', [{ header: 'December 2026', scripts: [] }]), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /changelog-history\.json: a section has no heading/)
})
