'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { MENU_ORDER, syncMenu } = require('../sync-menu.js')
const { SETTING_SCRIPTS, partFiles, scriptFiles } = require('../script-registry.js')

const page = (body) => `<body>\n  <!-- menu -->\n${body}\n  <!-- /menu -->\n</body>`
const itemsOf = (html) => [...html.matchAll(/<a class="item" href="([^"]*)"( aria-current="page")?><svg[\s\S]*?<\/svg>([^<]*)<\/a>/g)].map(([, href, current, name]) => ({ href, current: current !== undefined, name }))

test('the menu lists every published script once, the SudokuPad ones before the ones for other sites', () => {
  assert.deepEqual([...MENU_ORDER].sort(), [...partFiles(), ...SETTING_SCRIPTS].sort())
  const sudokuPad = MENU_ORDER.map((file) => scriptFiles().includes(file))
  assert.deepEqual(sudokuPad, [...sudokuPad].sort((a, b) => Number(b) - Number(a)))
})

test('a script for setting puzzles is in the menu outside the Puzzle Megapack box, which Install all never installs', () => {
  const { text } = syncMenu(page('  <nav>old</nav>'), 'penpa-redirect.html')
  const box = text.match(/<div class="box">([\s\S]*?)<\/div>/)[1]
  for (const file of SETTING_SCRIPTS) {
    assert.ok(!box.includes(`href="${file.replace('.user.js', '.html')}"`), file)
    assert.ok(text.includes(`<a class="item" href="${file.replace('.user.js', '.html')}"`), file)
  }
  for (const file of partFiles()) assert.ok(box.includes(`href="${file.replace('.user.js', '.html')}"`), file)
})

test("a stale block becomes the site's name, Overview and each script's icon, name and page, with the page's own line marked", () => {
  const { text, problems } = syncMenu(page('  <nav>old</nav>'), 'penpa-redirect.html')
  assert.deepEqual(problems, [])
  assert.match(text, /<a class="brand" href="index\.html">ChinStrap's Puzzle Scripts<\/a>/)
  const items = itemsOf(text)
  assert.equal(items.length, MENU_ORDER.length + 1)
  assert.deepEqual(items[0], { href: 'index.html', current: false, name: 'Overview' })
  assert.deepEqual(items[1], { href: 'pen-tool-extras.html', current: false, name: 'Pen Tool Extras' })
  assert.deepEqual(items.filter((item) => item.current), [{ href: 'penpa-redirect.html', current: true, name: 'Penpa+ Redirect' }])
  assert.equal(syncMenu(text, 'penpa-redirect.html').text, text)
})

test('the homepage marks Overview, and a page that is not in the menu marks nothing', () => {
  const currentOn = (name) => itemsOf(syncMenu(page('  old'), name).text).filter((item) => item.current).map((item) => item.name)
  assert.deepEqual(currentOn('index.html'), ['Overview'])
  assert.deepEqual(currentOn('troubleshooting.html'), [])
})

test('a page without exactly one menu block is a problem and is left as it was, but a page that only forwards needs none', () => {
  const one = page('  old')
  for (const text of ['<body>\n</body>', one + one, one.replace(/\n/g, '\r\n'), '<!-- menu -->\nnever closed']) {
    const result = syncMenu(text, 'x.html')
    assert.equal(result.text, text)
    assert.equal(result.problems.length, 1, text)
    assert.match(result.problems[0], /menu/)
  }
  const forwards = '<meta http-equiv="refresh" content="0; url=x.html">'
  assert.deepEqual(syncMenu(forwards, 'old.html'), { text: forwards, problems: [] })
})

// A copy of the repo's site with one menu emptied, so the command itself runs.
test('node sync-menu.js writes the menu into a page that lost it, and changes no other', () => {
  const root = path.join(__dirname, '..')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-menu-cli-'))
  try {
    for (const file of ['sync-menu.js', 'site-pages.js', 'script-registry.js', 'userscript-header.js', 'site', 'lib', ...partFiles(), ...SETTING_SCRIPTS]) fs.cpSync(path.join(root, file), path.join(dir, file), { recursive: true })
    // script-registry.js reads the built scripts' folders off src/.
    fs.mkdirSync(path.join(dir, 'src'))
    const read = (name) => fs.readFileSync(path.join(dir, 'site', name), 'utf8')
    const pages = fs.readdirSync(path.join(dir, 'site')).filter((f) => f.endsWith('.html'))
    const before = pages.map(read)
    const emptied = read('dark-page.html').replace(/<nav [\s\S]*?<\/nav>/, 'gone')
    assert.notEqual(emptied, read('dark-page.html'))
    fs.writeFileSync(path.join(dir, 'site', 'dark-page.html'), emptied)
    execFileSync(process.execPath, ['sync-menu.js'], { cwd: dir })
    assert.deepEqual(pages.map(read), before)
  } finally { fs.rmSync(dir, { recursive: true }) }
})
