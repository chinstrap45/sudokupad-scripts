'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { renderShow, syncText } = require('../sync-slides.js')
const { rewritePages } = require('../site-pages.js')

const show = { name: 'The X show', dir: 'docs/research/x/', width: 10, height: 5, slides: [{ picture: 'a.png', alt: 'A "one" & <more>', caption: 'First' }, { picture: 'b.png', alt: 'Two', caption: 'Second' }] }

test('a rendered show makes the first slide and caption current, addresses each picture by its repo path and escapes text', () => {
  const html = renderShow(show, 2)
  assert.equal(html, [
    '  <div class="slideshow">',
    '    <div class="slide-frame">',
    '      <img class="slide current" src="../docs/research/x/a.png" alt="A &quot;one&quot; &amp; &lt;more&gt;" width="10" height="5">',
    '      <img class="slide" src="../docs/research/x/b.png" alt="Two" width="10" height="5">',
    '    </div>',
    '    <div class="slide-bar" data-name="The X show">',
    '      <div class="slide-captions">',
    '        <p class="slide-caption current">First</p>',
    '        <p class="slide-caption">Second</p>',
    '      </div>',
    '    </div>',
    '  </div>'
  ].join('\n'))
})

test('a slide with a width and height of its own uses them, and the others keep the slideshow\'s', () => {
  const html = renderShow({ ...show, slides: [{ ...show.slides[0], width: 30, height: 20 }, show.slides[1]] }, 2)
  assert.deepEqual([...html.matchAll(/width="(\d+)" height="(\d+)"/g)].map(([, ...size]) => size), [['30', '20'], ['10', '5']])
})

const animated = { ...show, slides: [{ ...show.slides[0], animation: 'a.webp' }, show.slides[1]] }

test('a slide with an animation is a picture: the WebP for motion, the still PNG as the slide image, each by its repo path', () => {
  const lines = renderShow(animated, 2).split('\n')
  assert.deepEqual(lines.slice(2, 7), [
    '      <picture>',
    '        <source media="(prefers-reduced-motion: no-preference)" srcset="../docs/research/x/a.webp">',
    '        <img class="slide current" src="../docs/research/x/a.png" alt="A &quot;one&quot; &amp; &lt;more&gt;" width="10" height="5">',
    '      </picture>',
    '      <img class="slide" src="../docs/research/x/b.png" alt="Two" width="10" height="5">'
  ])
})

const page = body => `<body>\n  <!-- slideshow:x -->\n${body}\n  <!-- /slideshow:x -->\n</body>`

test('a stale block is rewritten from the source and a current one is left alone', () => {
  const stale = syncText(page('  <div class="slideshow">old</div>'), { x: show })
  assert.deepEqual(stale.problems, [])
  assert.equal(stale.text, page(renderShow(show, 2)))
  assert.equal(syncText(stale.text, { x: show }).text, stale.text)
})

test('a marker naming no slideshow, or opened and never closed, is a problem and changes nothing', () => {
  const unknown = page('x')
  assert.match(syncText(unknown, {}).problems[0], /slideshow:x/)
  assert.equal(syncText(unknown, {}).text, unknown)
  const open = '<!-- slideshow:x -->\nbody'
  assert.match(syncText(open, { x: show }).problems[0], /no closing marker/)
  assert.equal(syncText(open, { x: show }).text, open)
})

test('an opening marker never closed does not let the next block swallow what lies between them', () => {
  const doubled = `<!-- slideshow:x -->\nkeep me\n${page('  <div class="slideshow">old</div>')}`
  const result = syncText(doubled, { x: show })
  assert.equal(result.problems.length, 1)
  assert.equal(result.text, doubled)
})

test('a page with Windows line endings is a problem, not a page already in sync', () => {
  const crlf = page('  old').replace(/\n/g, '\r\n')
  assert.match(syncText(crlf, { x: show }).problems[0], /line endings/)
  assert.equal(syncText(crlf, { x: show }).text, crlf)
})

test('syncText over a directory rewrites each page and names the page of every problem', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-slides-'))
  try {
    fs.writeFileSync(path.join(dir, 'a.html'), page('old'))
    fs.writeFileSync(path.join(dir, 'b.html'), '<!-- slideshow:y -->\nbody')
    assert.deepEqual(rewritePages(dir, (html) => syncText(html, { x: show })).map(p => p.slice(0, 7)), ['b.html:'])
    assert.equal(fs.readFileSync(path.join(dir, 'a.html'), 'utf8'), page(renderShow(show, 2)))
  } finally { fs.rmSync(dir, { recursive: true }) }
})

test('a slideshow with no name is a problem naming it, and its block is left as it was', () => {
  const { name, ...nameless } = show
  const result = syncText(page('  old'), { x: nameless })
  assert.deepEqual(result.problems, ['slideshow x in slideshows.json has no "name"'])
  assert.equal(result.text, page('  old'))
})

test('node sync-slides.js rewrites a stale slideshow block of the site and leaves the rest as it is', () => {
  const root = path.join(__dirname, '..')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-slides-cli-'))
  const copy = file => fs.cpSync(path.join(root, file), path.join(dir, file), { recursive: true })
  try {
    for (const file of ['sync-slides.js', 'site-pages.js', 'site', 'lib']) copy(file)
    const read = name => fs.readFileSync(path.join(dir, 'site', name), 'utf8')
    const pages = fs.readdirSync(path.join(dir, 'site')).filter(f => f.endsWith('.html'))
    const before = pages.map(read)
    execFileSync(process.execPath, ['sync-slides.js'], { cwd: dir })
    assert.deepEqual(pages.map(read), before, 'a site in sync is left as it is')
    // A positive control: the same command does rewrite a block that is stale.
    const staled = pages.find((name, i) => /<!-- slideshow:[\w-]+ -->/.test(before[i]))
    assert.ok(staled, 'a page of the site holds a slideshow')
    const stale = read(staled).replace(/(<!-- slideshow:[\w-]+ -->\n)[\s\S]*?(\n\s*<!-- \/slideshow:)/, '$1  <div class="slideshow">stale</div>$2')
    assert.notEqual(stale, before[pages.indexOf(staled)])
    fs.writeFileSync(path.join(dir, 'site', staled), stale)
    execFileSync(process.execPath, ['sync-slides.js'], { cwd: dir })
    assert.equal(read(staled), before[pages.indexOf(staled)], 'the stale block is rewritten from its source')
  } finally { fs.rmSync(dir, { recursive: true }) }
})
