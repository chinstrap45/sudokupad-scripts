'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { renderShow, syncText, SHOWS } = require('../sync-slides.js')
const { rewritePages } = require('../site-pages.js')
const { pictureTags } = require('../tag-pictures.js')

const show = { name: 'The X show', dir: 'docs/research/x/', width: 10, height: 5, slides: [{ picture: 'a.png', alt: 'A "one" & <more>', caption: 'First' }, { picture: 'b.png', alt: 'Two', caption: 'Second' }] }
const hashOf = file => file === 'docs/research/x/a.png' ? 'aaaaaaa' : 'bbbbbbb'
const { RAW } = require('../tag-pictures.js')

test('a rendered show makes the first slide and caption current, tags each picture and escapes text', () => {
  const html = renderShow(show, 2, 'x.html', hashOf)
  assert.equal(html, [
    '  <div class="slideshow">',
    '    <div class="slide-frame">',
    `      <img class="slide current" src="${RAW}pictures/aaaaaaa/docs/research/x/a.png" alt="A &quot;one&quot; &amp; &lt;more&gt;" width="10" height="5">`,
    `      <img class="slide" src="${RAW}pictures/bbbbbbb/docs/research/x/b.png" alt="Two" width="10" height="5">`,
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

const animated = { ...show, slides: [{ ...show.slides[0], animation: 'a.webp' }, show.slides[1]] }
const hashOfAnimated = file => file === 'docs/research/x/a.webp' ? 'ccccccc' : hashOf(file)

test('a slide with an animation is a picture: the WebP for motion, the still PNG as the slide image, each tagged', () => {
  const lines = renderShow(animated, 2, 'x.html', hashOfAnimated).split('\n')
  assert.deepEqual(lines.slice(2, 7), [
    '      <picture>',
    `        <source media="(prefers-reduced-motion: no-preference)" srcset="${RAW}pictures/ccccccc/docs/research/x/a.webp">`,
    `        <img class="slide current" src="${RAW}pictures/aaaaaaa/docs/research/x/a.png" alt="A &quot;one&quot; &amp; &lt;more&gt;" width="10" height="5">`,
    '      </picture>',
    `      <img class="slide" src="${RAW}pictures/bbbbbbb/docs/research/x/b.png" alt="Two" width="10" height="5">`
  ])
})

const page = body => `<body>\n  <!-- slideshow:x -->\n${body}\n  <!-- /slideshow:x -->\n</body>`

test('a stale block is rewritten from the source and a current one is left alone', () => {
  const stale = syncText(page('  <div class="slideshow">old</div>'), 'x.html', { x: show }, hashOf)
  assert.deepEqual(stale.problems, [])
  assert.equal(stale.text, page(renderShow(show, 2, 'x.html', hashOf)))
  assert.equal(syncText(stale.text, 'x.html', { x: show }, hashOf).text, stale.text)
})

test('a marker naming no slideshow, or opened and never closed, is a problem and changes nothing', () => {
  const unknown = page('x')
  assert.match(syncText(unknown, 'x.html', {}, hashOf).problems[0], /slideshow:x/)
  assert.equal(syncText(unknown, 'x.html', {}, hashOf).text, unknown)
  const open = '<!-- slideshow:x -->\nbody'
  assert.match(syncText(open, 'x.html', { x: show }, hashOf).problems[0], /no closing marker/)
  assert.equal(syncText(open, 'x.html', { x: show }, hashOf).text, open)
})

test('an opening marker never closed does not let the next block swallow what lies between them', () => {
  const doubled = `<!-- slideshow:x -->\nkeep me\n${page('  <div class="slideshow">old</div>')}`
  const result = syncText(doubled, 'x.html', { x: show }, hashOf)
  assert.equal(result.problems.length, 1)
  assert.equal(result.text, doubled)
})

test('a page with Windows line endings is a problem, not a page already in sync', () => {
  const crlf = page('  old').replace(/\n/g, '\r\n')
  assert.match(syncText(crlf, 'x.html', { x: show }, hashOf).problems[0], /line endings/)
  assert.equal(syncText(crlf, 'x.html', { x: show }, hashOf).text, crlf)
})

const led = { ...show, lead: { picture: 'b.png', alt: 'The result', caption: 'Result', width: 16, height: 10 } }

test("a show's lead is the homepage's first slide, at its own size, and no other page shows it", () => {
  const home = syncText(page('  old'), 'index.html', { x: led }, hashOf).text.split('\n')
  assert.equal(home[4].trim(), `<img class="slide current" src="${RAW}pictures/bbbbbbb/docs/research/x/b.png" alt="The result" width="16" height="10">`)
  assert.equal(home[5].trim(), `<img class="slide" src="${RAW}pictures/aaaaaaa/docs/research/x/a.png" alt="A &quot;one&quot; &amp; &lt;more&gt;" width="10" height="5">`)
  assert.deepEqual(home.filter(line => line.includes('slide-caption current')).map(line => line.trim()), ['<p class="slide-caption current">Result</p>'])
  assert.equal(syncText(page('  old'), 'x.html', { x: led }, hashOf).text, page(renderShow(show, 2, 'x.html', hashOf)))
})

test('syncText over a directory rewrites each page and names the page of every problem', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-slides-'))
  try {
    fs.writeFileSync(path.join(dir, 'a.html'), page('old'))
    fs.writeFileSync(path.join(dir, 'b.html'), '<!-- slideshow:y -->\nbody')
    assert.deepEqual(rewritePages(dir, (html, name) => syncText(html, name, { x: show }, hashOf)).map(p => p.slice(0, 7)), ['b.html:'])
    assert.equal(fs.readFileSync(path.join(dir, 'a.html'), 'utf8'), page(renderShow(show, 2, 'x.html', hashOf)))
  } finally { fs.rmSync(dir, { recursive: true }) }
})

test('a slideshow with no name is a problem naming it, and its block is left as it was', () => {
  const { name, ...nameless } = show
  const result = syncText(page('  old'), 'x.html', { x: nameless }, hashOf)
  assert.deepEqual(result.problems, ['slideshow x in slideshows.json has no "name"'])
  assert.equal(result.text, page('  old'))
})

test('syncText refuses a call that names no page, rather than dropping the homepage\'s leads', () => {
  assert.throws(() => syncText(page('  old')), /file name/)
})

// A copy of the repo's site, so the command itself runs: what it passes to syncText is only seen there.
test('node sync-slides.js leaves a site in sync as it is, the homepage with its leads', () => {
  const root = path.join(__dirname, '..')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-slides-cli-'))
  const copy = file => fs.cpSync(path.join(root, file), path.join(dir, file), { recursive: true })
  try {
    for (const file of ['sync-slides.js', 'site-pages.js', 'tag-pictures.js', 'site']) copy(file)
    const read = name => fs.readFileSync(path.join(dir, 'site', name), 'utf8')
    const pages = fs.readdirSync(path.join(dir, 'site')).filter(f => f.endsWith('.html'))
    const pictures = pages.flatMap(name => pictureTags(read(name)).map(({ file }) => file))
    const slides = Object.values(SHOWS).flatMap(show => [show.lead, ...show.slides].filter(Boolean).flatMap(s => [s.picture, s.animation].filter(Boolean).map(f => show.dir + f)))
    for (const file of new Set([...pictures, ...slides])) copy(file)
    const before = pages.map(read)
    execFileSync(process.execPath, ['sync-slides.js'], { cwd: dir })
    assert.deepEqual(pages.map(read), before)
  } finally { fs.rmSync(dir, { recursive: true }) }
})
