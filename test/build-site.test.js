'use strict'
// The site builder (build-site.js), driven from outside: a prod and a dev checkout in, the folder Pages deploys out.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync, spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { publishedScriptFiles, scriptFiles, DEV_SCRIPTS } = require('../script-registry.js')
const { TAG_LENGTH } = require('../site-pages.js')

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

const row = (file, name) => [
  '  <section class="row">',
  `    <img src="../docs/${file}.png">`,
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
<meta property="og:image" content="../docs/card.png">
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

const DEV_WARNING = '<p class="warning">These scripts are in development: they can break at any time, change without notice, and are made for testing, so install one only to try it. They aren\'t made or supported by SudokuPad or Logic Masters.</p>'
const BANNER = '  <header class="banner">\n    <h1>Scripts</h1>\n  </header>\n'

// The pictures a checkout's pages name, each holding its own bytes, so a built name says which checkout it came from.
const PICTURES = ['card', 'one.user.js', 'new.user.js', 'last.user.js']
const picturesOf = (label) => Object.fromEntries(PICTURES.map((name) => [`docs/${name}.png`, `${label} ${name}`]))
// The name the builder gives a picture: git's own blob hash, which the builder does not ask git for.
const builtName = (bytes, name) => `img/${execFileSync('git', ['hash-object', '--stdin'], { input: bytes, encoding: 'utf8' }).slice(0, TAG_LENGTH)}-${name}.png`
const builtPage = (label, title, body) => page(title, body)
  .replace('../docs/card.png', PROD_PAGES + (label === 'dev' ? 'dev/' : '') + builtName(`${label} card`, 'card'))

// One checkout: a SudokuPad script, a script still in development, and the pages that list them.
const checkout = (t, label, extra = {}) => {
  const dir = tempDir(t)
  write(dir, {
    'script-registry.js': REGISTRY(['one.user.js', 'new.user.js'], { dev: ['new.user.js'], otherSite: ['new.user.js'] }),
    'one.user.js': script('one.user.js', `SudokuPad One ${label}`, { constant: 'One' }),
    'new.user.js': script('new.user.js', 'New Thing', { constant: null }),
    'site/index.html': page(`${label} home`, BANNER + row('one.user.js', 'One') + row('new.user.js', 'New Thing') + row('last.user.js', 'Last')),
    'site/one.html': page(`${label} one`, `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`),
    'site/style.css': `/* ${label} */\n`,
    ...picturesOf(label),
    ...extra
  })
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
  assert.equal(read('one.html'), builtPage('prod', 'prod one', `  <a class="install" href="${MAIN}one.user.js">Install</a>\n`))
})

test('every dev page carries noindex and links the dev copies', (t) => {
  const read = sample(t)
  for (const name of ['dev/index.html', 'dev/one.html']) {
    assert.ok(read(name).includes(NOINDEX), `${name} has no noindex`)
    assert.ok(!read(name).includes(MAIN), `${name} still names main`)
  }
  assert.ok(read('dev/one.html').includes('href="one.user.js"'), 'the install link is not the dev copy beside the page')
})

test('each site serves the pictures its own pages name, from its own checkout, under img/<blob hash>-<file name> (#1683)', (t) => {
  const out = buildOut(t, checkout(t, 'prod'), checkout(t, 'dev'))
  const sites = [
    { label: 'prod', dir: '', names: ['card', 'one.user.js', 'last.user.js'] },
    { label: 'dev', dir: 'dev/', names: PICTURES }
  ]
  for (const { label, dir, names } of sites) {
    const home = fs.readFileSync(path.join(out, dir, 'index.html'), 'utf8')
    for (const name of names.filter((n) => n !== 'card')) assert.ok(home.includes(`<img src="${builtName(`${label} ${name}`, name)}">`), `${dir}index.html does not load ${name}`)
    assert.ok(home.includes(`<meta property="og:image" content="${PROD_PAGES}${dir}${builtName(`${label} card`, 'card')}">`), `${dir}index.html has no absolute preview picture`)
    const held = fs.readdirSync(path.join(out, dir, 'img')).sort()
    assert.deepEqual(held, names.map((name) => builtName(`${label} ${name}`, name).slice(4)).sort(), `${dir}img/`)
    for (const name of names) assert.equal(fs.readFileSync(path.join(out, dir, builtName(`${label} ${name}`, name)), 'utf8'), `${label} ${name}`)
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
  write(prod, { 'docs/one.user.js.png': 'retaken' })
  const after = nameIn()
  assert.notEqual(after, before)
  assert.equal(after, builtName('retaken', 'one.user.js'))
})

test('a page that names a picture its checkout lacks stops the build, naming the page and the picture', (t) => {
  const prod = checkout(t, 'prod', { 'site/one.html': page('one', '  <img src="../docs/gone.png">\n') })
  const result = run(prod, checkout(t, 'dev'), path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /one\.html.*docs\/gone\.png/)
})

test('a DEV_SCRIPTS entry is left off the prod homepage, its neighbours kept, and is on the dev homepage', (t) => {
  const read = sample(t)
  assert.equal(read('index.html').replace(new RegExp(`img/\\w{${TAG_LENGTH}}-([\\w.]+)\\.png"`, 'g'), (_, name) => `../docs/${name}.png"`).replace(PROD_PAGES, ''), page('prod home', BANNER + row('one.user.js', 'One') + row('last.user.js', 'Last')))
  assert.match(read('dev/index.html'), /<h2>New Thing<\/h2>\s*<a class="install" href="new\.user\.js">/)
})

test('the dev homepage has its warning sticker under the header, and prod does not', (t) => {
  const read = sample(t)
  assert.ok(read('dev/index.html').includes(`  </header>\n  ${DEV_WARNING}\n  <section`), 'the warning is not under the header')
  assert.equal(read('dev/index.html').split('class="warning"').length, 2, 'the dev homepage has more than one warning')
  assert.match(read('dev/index.html'), /<title>dev home<\/title>/)
  assert.ok(!read('index.html').includes('class="warning"'))
})

test('a dev homepage with no header stops the build, naming the page', (t) => {
  const dev = checkout(t, 'dev', { 'site/index.html': page('dev home', row('one.user.js', 'One')) })
  const result = run(checkout(t, 'prod'), dev, path.join(tempDir(t), 'out'))
  assert.equal(result.status, 1)
  assert.match(result.stderr, /index\.html.*header/)
})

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
  const kept = (source) => source.split('\n').filter((line) => /^\/\/ @(namespace|version) |^ *(?:const|var) SCRIPT_ID = /.test(line))
  assert.ok(read('dev/index.html').includes(DEV_WARNING), 'the dev homepage has no warning sticker')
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
    assert.deepEqual(kept(copy), kept(source), file)
    assert.ok(read('dev/index.html').includes(`class="install" href="${file}"`), `the dev homepage has no install link for ${file}`)
    assert.equal(read('index.html').includes(`${MAIN}${file}"`), !DEV_SCRIPTS.includes(file), `the prod homepage and ${file}`)
  }
})
