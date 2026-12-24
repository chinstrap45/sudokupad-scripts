'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const zlib = require('node:zlib')

const { RAW, pictureAddress, repoPicture, mapPictures, picturesOn } = require('../site-pages.js')
const { scriptFiles, publishedScriptFiles, scriptName, DEV_SCRIPTS } = require('../script-registry.js')
const { headerField } = require('../userscript-header.js')
const { MENU_ORDER, syncMenu } = require('../sync-menu.js')
const SCRIPT_SUFFIX = '.user.js'
const ROOT = path.join(__dirname, '..')
const SITE_DIR = path.join(ROOT, 'site')
// Where the site is served from. A link into the site is relative, never by this full address.
const SITE_ADDRESS = /^https?:\/\/chinstrap45\.github\.io\/sudokupad-scripts/i
test('SITE_ADDRESS matches a link to the site by its full address', () => {
  assert.match('https://chinstrap45.github.io/sudokupad-scripts/text-anywhere.html', SITE_ADDRESS)
})
const HOME = 'index.html'
const DETAILS = 'pen-tool-extras.html'
const DRAW = 'text-anywhere.html'
const CBD = 'auto-color-cells.html'
const LABELS = 'adjustable-grid-labels.html'
const HISTORY = 'puzzle-history.html'
const PENPA = 'penpa-redirect.html'
const DARK = 'dark-page.html'
const RESIZER = 'auto-rules-resizer.html'
const TWEAKS = 'ui-tweaks.html'
const PREVIEW = 'logic-masters-puzzle-preview.html'
const LISTS = 'logic-masters-list-tools.html'
// The settings help, said on the troubleshooting page alone (#1537).
const SETTINGS_SENTENCE = "For the SudokuPad scripts: at the bottom of SudokuPad's settings, in the section ChinStrap's Script Settings. Every dialog has Restore defaults."
// The one page that holds the install help and the can-break warning (#1537); it names no script and shows no picture of its own.
const TROUBLE = 'troubleshooting.html'
// The page build-site.js writes from the git history (#1763): not in site/, linked from it.
const GENERATED = 'changelog.html'
const HTML_FILES = fs.readdirSync(SITE_DIR).filter(f => f.endsWith('.html'))
// A page that only forwards. The repo has one, at the address Text Anywhere's page had before it was renamed, so links already shared reach it.
const REDIRECTS = HTML_FILES.filter(f => /<meta http-equiv="refresh"/.test(fs.readFileSync(path.join(SITE_DIR, f), 'utf8')))
const PAGES = HTML_FILES.filter(f => !REDIRECTS.includes(f))
// Comments are dropped first: a link inside one is not a link on the page.
const read = name => fs.readFileSync(path.join(SITE_DIR, name), 'utf8').replace(/<!--[\s\S]*?-->/g, '')

const headOf = name => read(name).split('</head>')[0]
const metaOf = (head, key) => (head.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]+)"`)) || [])[1]
const plain = html => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
const targets = page => [...page.matchAll(/\b(?:href|src|srcset)="([^"]*)"/g)].map(m => m[1])
const scriptLinks = page => targets(page).filter(t => t.endsWith(SCRIPT_SUFFIX))
const screenshots = page => picturesOn(page).map(repoPicture).filter(file => file !== null)
// A link into the site itself: not a URL with a scheme and not a fragment. The site is served from a
// subpath on GitHub Pages, so these must be relative.
// A picture is addressed by its repo path, outside site/, so it is no link into the site.
const siteLinks = page => targets(mapPictures(page, () => '#')).filter(t => !/^([a-z][a-z0-9+.-]*:|#)/i.test(t))

// #342: docs/research/ has one folder per script, and site/ for pictures of a whole page.
// A script's file, details page and folder are named for the name the site gives it: lower-case words joined by hyphens, with no "+" (Penpa+ Redirect).
const stemOf = name => name.trim().toLowerCase().replace(/\+/g, '').split(/\s+/).join('-')
const literal = text => text.replace(/[.+]/g, '\\$&')
const RESEARCH_FOLDERS = [...publishedScriptFiles().map(file => stemOf(scriptName(file))), 'site']

test('every picture the site loads is in a script folder of docs/research/ or in docs/research/site/, and one named for a script is in its folder', () => {
  for (const name of PAGES) {
    for (const shot of screenshots(read(name))) {
      const m = shot.match(/^docs\/research\/([^/]+)\/([^/]+)$/)
      assert.ok(m && RESEARCH_FOLDERS.includes(m[1]), `site/${name} loads ${shot}, which is not in a folder of docs/research/`)
      const script = RESEARCH_FOLDERS.find(f => f !== 'site' && (m[2].startsWith(f + '-') || m[2].startsWith(f + '.')))
      if (script) assert.equal(m[1], script, `site/${name} loads ${shot}, which is named for ${script}`)
    }
  }
})

// A handover (color-by-digit.user.js) is an old address kept so installed copies move on, and is never linked.
// A dev script is on this homepage too: build-site.js leaves it off the prod site.
test('every published script is one <link rel="alternate"> in the homepage head, and nothing else there is a script link (#1939)', () => {
  const listed = [...headOf(HOME).matchAll(/^<link rel="alternate" href="([^"]*)">$/gm)].map(m => m[1])
  assert.deepEqual([...listed].sort(), publishedScriptFiles().map(file => RAW + file))
  assert.deepEqual(scriptLinks(read(HOME)), listed)
})

test('every page that does not only forward has the side menu as sync-menu.js writes it: node sync-menu.js has been run', () => {
  for (const name of PAGES) {
    const raw = fs.readFileSync(path.join(SITE_DIR, name), 'utf8')
    assert.deepEqual(syncMenu(raw, name), { text: raw, problems: [] }, `site/${name}`)
  }
})

test('the README script table lists no dev script', () => {
  for (const s of DEV_SCRIPTS) assert.ok(!fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8').includes(`/${s})`), `the README links ${s}, a dev script`)
})

for (const name of PAGES) {
  const page = read(name)

  // Spec #1529, story 9: users do not find the dev site by accident. Each page here is a prod page as well as a dev one.
  test(`${name} links nothing under dev/, the dev site`, () => {
    const links = [...page.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => m[1].replace(SITE_ADDRESS, ''))
    assert.deepEqual(links.filter((link) => /^(?:\.?\/)?dev(?:\/|$)/.test(link)), [])
  })

  test(`every script link on ${name} is a raw install link to a script that exists`, { skip: name === TROUBLE && 'it names no script' }, () => {
    const links = scriptLinks(page)
    assert.ok(links.length > 0, `no script links found on ${name}`)
    for (const l of links) {
      assert.ok(l.startsWith(RAW), `${l} is not a raw install link`)
      assert.equal(fs.existsSync(path.join(ROOT, l.slice(RAW.length))), true, `site/${name} links missing script ${l}`)
    }
  })

  // #1683: a page names a picture by its path in the repo, and build-site.js copies it into the site it deploys.
  test(`every picture ${name} names is a file of the repo, by its path, that git tracks`, () => {
    for (const address of picturesOn(page)) assert.notEqual(repoPicture(address), null, `site/${name} names the picture ${address}, not by its repo path`)
    const shots = screenshots(page)
    assert.ok(shots.length > 0, `no screenshots found on ${name}`)
    const tracked = execFileSync('git', ['ls-files', '--', ...shots], { cwd: ROOT, encoding: 'utf8' }).split('\n')
    for (const f of shots) assert.ok(tracked.includes(f), `site/${name} loads ${f}, which git does not track`)
  })

  test(`${name} loads the scrolling script, and no other but ${name === HOME ? 'the divider\'s' : 'the shared slideshow script'}`, () => {
    const [scrolling, ...scripts] = [...page.matchAll(/<script\b[^>]*>/gi)].map(m => m[0])
    assert.equal(scrolling, '<script src="scroll.js" defer>')
    for (const tag of scripts) assert.equal(tag, `<script src="${name === HOME ? 'homepage.js' : 'slides.js'}">`)
    assert.doesNotMatch(page, /<script\b[^>]*>\s*[^<\s]/i, 'a script tag holds code')
  })

  test(`every link from ${name} into the site is relative and names a file in site/`, () => {
    for (const t of siteLinks(page)) {
      assert.match(t, /^[^/#?]/, `site/${name} links ${JSON.stringify(t)}, which is empty or not relative`)
      const file = path.resolve(SITE_DIR, t.split(/[?#]/)[0])
      if (file === path.join(SITE_DIR, GENERATED)) continue
      assert.equal(file.startsWith(SITE_DIR + path.sep) && fs.existsSync(file), true, `site/${name} links ${t}, which is not a file in site/`)
    }
  })

  test(`${name} links no page of the site by its absolute address`, () => {
    for (const t of targets(page)) assert.doesNotMatch(t, SITE_ADDRESS, `site/${name} links ${t} by its absolute address`)
  })
}

// #1107: every page has a tab icon and a link preview (title, summary and picture), so a pasted link shows one in Discord.
test('every page has a favicon that exists, a meta description and Open Graph title, description and image', () => {
  for (const name of PAGES) {
    const head = headOf(name)
    const icon = head.match(/<link rel="icon" href="([^"]+)"/)
    assert.ok(icon && fs.existsSync(path.join(SITE_DIR, icon[1])), `site/${name} has no <link rel="icon"> to a file of site/`)
    const meta = key => metaOf(head, key)
    assert.ok(meta('description'), `site/${name} has no meta description`)
    for (const key of ['og:title', 'og:description', 'og:image']) assert.ok(meta(key), `site/${name} has no ${key}`)
    assert.equal(meta('og:title'), head.match(/<title>([^<]*)<\/title>/)[1], `site/${name}: og:title is not its <title>`)
    assert.equal(meta('og:description'), meta('description'), `site/${name}: og:description is not its description`)
    // It is a picture of a repo file, by its path; build-site.js writes the absolute address a chat site can fetch.
    assert.ok(repoPicture(meta('og:image')), `site/${name}: og:image is not a repo picture`)
  }
})

test('each details page is named for its h1', () => {
  for (const name of PAGES.filter(f => f !== HOME)) {
    const h1 = read(name).match(/<h1>([^<]*)<\/h1>/)
    assert.ok(h1, `site/${name} has no <h1>`)
    assert.equal(name, stemOf(h1[1]) + '.html')
  }
})

// Each old page that moved sends a visitor to the page that took its place: Auto Color Cells' old page (#1620) to CBD, and Text
// Anywhere's (#711) to DRAW.
const OLD_CBD = 'color-by-digit.html'
const redirectTarget = (redirect) => (redirect === OLD_CBD ? CBD : DRAW)

test('each redirect page is a meta refresh and a plain link to the page that took its place', () => {
  assert.equal(REDIRECTS.length, 2, `redirect pages: ${REDIRECTS.join(', ') || 'none'}`)
  assert.ok(REDIRECTS.includes(OLD_CBD), `redirect pages: ${REDIRECTS.join(', ')}`)
  for (const redirect of REDIRECTS) {
    const to = redirectTarget(redirect)
    const page = read(redirect)
    assert.match(page, new RegExp(`<meta http-equiv="refresh" content="0; url=${to.replace('.', '\\.')}">`), redirect)
    assert.deepEqual(siteLinks(page), [to, to], redirect)
    assert.match(page, /<html lang="en">/)
    assert.match(page, new RegExp(`<link rel="canonical" href="${to.replace('.', '\\.')}">`), redirect)
    assert.doesNotMatch(page, /<script\b/i)
    for (const t of targets(page)) assert.doesNotMatch(t, SITE_ADDRESS, `site/${redirect} links ${t} by its absolute address`)
  }
})

const DETAIL_PAGES = [
  { page: DETAILS, script: 'pen-tool-extras', name: 'Pen Tool Extras' },
  { page: DRAW, script: 'text-anywhere', name: 'Text Anywhere' },
  { page: CBD, script: 'auto-color-cells', name: 'Auto Color Cells' },
  { page: LABELS, script: 'adjustable-grid-labels', name: 'Adjustable Grid Labels' },
  { page: HISTORY, script: 'puzzle-history', name: 'Puzzle History', noSlideshow: true }, // one picture, no slideshow (#1912)
  { page: DARK, script: 'dark-page', name: 'Dark Page' },
  { page: RESIZER, script: 'auto-rules-resizer', name: 'Auto Rules Resizer', noSlideshow: true },
  { page: TWEAKS, script: 'ui-tweaks', name: 'UI Tweaks', noReference: true },
  { page: PREVIEW, script: 'logic-masters-puzzle-preview', name: 'Logic Masters Puzzle Preview', noSlideshow: true, noReference: true },
  { page: LISTS, script: 'logic-masters-list-tools', name: 'Logic Masters List Tools', noReference: true },
  { page: PENPA, script: 'penpa-redirect', name: 'Penpa+ Redirect', noReference: true, tryLink: true, firstHeading: 'For solving' }
]

for (const { page: file, script, name } of DETAIL_PAGES) {
  test(`${file} carries the ${name} install link and ends with the footer`, () => {
    const page = read(file)
    assert.ok(scriptLinks(page).includes(RAW + script + SCRIPT_SUFFIX), `site/${file} has no ${name} install link`)
    const footer = /<footer>((?:(?!<\/footer>)[\s\S])*)<\/footer>\s*<\/main>\s*<\/div>\s*(?:<script src="slides\.js"><\/script>\s*)?<\/body>/.exec(page)
    assert.ok(footer, `site/${file} ends with no footer`)
    assert.ok(footer[1].includes('href="https://github.com/chinstrap45/sudokupad-scripts"'), `site/${file}'s footer has no link to the source`)
    assert.ok(footer[1].includes('Source on GitHub</a> &middot; <a href="changelog.html">Changelog</a>'), `site/${file}'s footer has no Changelog link beside the source link`)
  })
}

// #1537: install help and the can-break warning are on one page, which the homepage and every details page link.
// None of them repeats its text, but for the homepage's one can-break sentence (#1776).
const TROUBLE_HREF = 'href="troubleshooting.html"'
// Phrases of the troubleshooting page that no other page says (#1537), but for the can-break one on the homepage (#1776).
const TROUBLE_TEXT = {
  allow: /Allow User Scripts/,
  developer: /Developer mode/,
  canBreak: /can break at any time/,
  notMade: /SudokuPad doesn't make or support/,
  guardBar: /a bar at the bottom of the page names it/i,
  installPage: /Import from URL/,
  phones: /Not supported: desktop only/,
  supported: /scripts are supported in/,
  noSwitch: /Firefox needs no such switch/,
  scriptsOffFirst: /turn your scripts off in Tampermonkey and reload/
}

// The readers' first question is whether their browser works: the two supported ones are named where install help is (#1796).
test('the README, the homepage and the troubleshooting page name Chrome and Firefox on desktop, and the Allow User Scripts switch as Chrome\'s alone', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
  assert.match(readme, /^\*\*Desktop only:\*\* the scripts are supported in Chrome and Firefox\. In Chrome, .*"Allow User Scripts".* Firefox needs no such switch\.$/m)
  assert.match(plain(read(HOME)), /need Tampermonkey, in Chrome or Firefox on desktop\./)
  assert.match(plain(read(TROUBLE)), /Not supported: desktop only\. The scripts are supported in Chrome and Firefox\./)
  const install = read(TROUBLE).match(/<h2 id="install">[^<]*<\/h2>\s*<p>([\s\S]*?)<\/p>/)[1]
  assert.match(plain(install), /In Chrome, Tampermonkey needs its "Allow User Scripts" switch on.*Firefox needs no such switch\./)
})

test(`${TROUBLE} warns that the scripts can break`, () => {
  assert.match(plain(read(TROUBLE)), /\bbreak\b/i, `site/${TROUBLE} does not warn that the scripts can break`)
})

// #1537 (Chris): one page holds the install help and the full warning, and no page has a warning box.
// The homepage also says in one sentence that the scripts can break (#1776, Chris).
const HELP = /<p class="help">([\s\S]*?)<\/p>/
test(`every page but ${TROUBLE} links it, and none repeats its text`, () => {
  // A phrase the page no longer says would check nothing.
  for (const [what, re] of Object.entries(TROUBLE_TEXT)) assert.match(plain(read(TROUBLE)), re, `site/${TROUBLE} does not say its ${what} help`)
  assert.ok(plain(read(TROUBLE)).includes(SETTINGS_SENTENCE), `site/${TROUBLE} does not say its settings help`)
  for (const name of PAGES.filter(f => f !== TROUBLE)) {
    const page = read(name)
    assert.ok(page.includes(TROUBLE_HREF), `site/${name} does not link ${TROUBLE}`)
    for (const [what, re] of Object.entries(TROUBLE_TEXT)) {
      const said = name === HOME && what === 'canBreak' ? page.replace(HELP, '') : page
      assert.doesNotMatch(plain(said), re, `site/${name} repeats the ${what} help of ${TROUBLE}`)
    }
    assert.ok(!plain(page).includes(SETTINGS_SENTENCE), `site/${name} repeats the settings help of ${TROUBLE}`)
    assert.doesNotMatch(page, /class="warning"/, `site/${name} has a warning box`)
  }
})

test(`${HOME} says the scripts can break, in a link to ${TROUBLE} (#1776)`, () => {
  assert.match(read(HOME).match(HELP)[1], new RegExp(`<a ${TROUBLE_HREF}>[^<]*\\bbreak\\b[^<]*</a>`))
})

test('every details page links it beside its Install button', () => {
  for (const { page, name, tryLink } of DETAIL_PAGES) {
    assert.match(read(page), new RegExp(`<p class="actions"><a class="install" href="[^"]*">Install ${literal(name)}</a>${tryLink ? '<a class="try" href="[^"]*">[^<]+</a>' : ''}<a class="trouble" ${TROUBLE_HREF}>Troubleshooting</a><a class="trouble" href="changelog.html#${page.replace(/\.html$/, '')}">Changelog</a></p>`), page)
  }
})

test(`${HOME} is an overview: a headline and one line, the board without and with scripts, the help, then the smaller AI credit (#1939)`, () => {
  const home = read(HOME)
  const at = ['<main class="overview">', '<h1>', '<p class="lede">', '<div class="compare"', '<p class="pick">', '<p class="help">', '<p class="credit">', '<footer>'].map(marker => { assert.equal(home.split(marker).length, 2, marker); return home.indexOf(marker) })
  assert.deepEqual(at, [...at].sort((a, b) => a - b))
  assert.match(home, /<title>ChinStrap's Puzzle Scripts<\/title>/)
  assert.match(home, /<a href="https:\/\/www\.tampermonkey\.net\/">Tampermonkey<\/a>/)
  assert.match(home, /\.overview \.credit \{ font-size: \.85rem; \}/)
  // Each script's page has these (#1939), and the troubleshooting page the warning box and its text (#1537, Chris).
  assert.doesNotMatch(home, /class="(?:row|slideshow|install|warning)\b/)
})

test(`${HOME}'s divider compares two pictures of one size, starts left of the middle and has a name`, () => {
  const compare = read(HOME).match(/<div class="compare" style="--at: (\d+)%">([\s\S]*?)<\/div>/)
  assert.ok(Number(compare[1]) > 0 && Number(compare[1]) < 50, `it starts at ${compare[1]}%`)
  const pair = imgs(compare[2])
  assert.deepEqual(pair.flatMap(screenshots), ['docs/research/site/site-homepage-without.png', 'docs/research/site/site-homepage-with.png'])
  const [without, withScripts] = pair.map(img => assertDeclaredAtFileShape(img, screenshots(img)[0], img))
  assert.deepEqual(without, withScripts)
  assert.match(compare[2], new RegExp(`<input type="range" min="0" max="100" value="${compare[1]}" [^>]*aria-label="[^"]+">`))
})

// Chris ruled dark mode out of the site (#808): it is light only, whatever the browser asks for.
const STYLE = () => fs.readFileSync(path.join(SITE_DIR, 'style.css'), 'utf8')
test('no page of the site has a prefers-color-scheme: dark rule, and the site declares itself light only', () => {
  for (const [name, text] of [['style.css', STYLE()], ...PAGES.map(name => [name, read(name)])]) {
    assert.doesNotMatch(text, /prefers-color-scheme:\s*dark/, `site/${name} has a prefers-color-scheme: dark rule`)
  }
  assert.match(STYLE(), /:root \{[^}]*color-scheme: light;/)
  assert.doesNotMatch(STYLE(), /color-scheme: light dark/)
})

test('the theme fonts, Fredoka and Nunito, are served from site/ beside their OFL license files', () => {
  const faces = [...STYLE().matchAll(/@font-face \{ font-family: (\w+); src: url\("([^"]+)"\)/g)].map(m => [m[1], m[2]])
  assert.deepEqual(faces.map(([family]) => family).sort(), ['Fredoka', 'Nunito'])
  for (const [family, file] of faces) {
    assert.ok(fs.existsSync(path.join(SITE_DIR, file)), `site/${file} (${family}) is missing`)
    const license = path.join(SITE_DIR, `OFL-${family}.txt`)
    assert.ok(fs.existsSync(license), `site/OFL-${family}.txt is missing`)
    assert.match(fs.readFileSync(license, 'utf8'), /SIL OPEN FONT LICENSE/i, `site/OFL-${family}.txt is not the OFL`)
  }
})

test('every SudokuPad script but the frozen handover names ChinStrap as its @author', () => {
  // scriptFiles() leaves out the handover, color-by-digit.user.js, which stays frozen (#1620).
  for (const s of scriptFiles()) {
    assert.equal(headerField(fs.readFileSync(path.join(ROOT, s), 'utf8'), 'author'), 'ChinStrap', s)
  }
})

const items = html => [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1])
const featureGrid = name => {
  const grid = read(name).match(/<ul class="features">([\s\S]*?)<\/ul>/)
  assert.ok(grid, `site/${name} has no <ul class="features">`)
  return grid[1]
}

const altOf = img => (img.match(/alt="([^"]*)"/) || [])[1] || ''
const imgs = html => [...html.matchAll(/<img\b[^>]*>/g)].map(m => m[0])

test(`${DETAILS} has no picture inside its feature grid, and no figure but the pen panel`, () => {
  const page = read(DETAILS)
  for (const li of items(page)) assert.deepEqual(imgs(li), [], `"${plain(li)}" has a picture`)
  assert.doesNotMatch(page, /<figure\b/)
  assert.equal(imgs(page).length, SOURCE['pen-tool-extras'].slides.length + 1, 'the page has the slides and the pen panel picture')
})

// #1731: an installed script's homepage link in Tampermonkey opens the page about that script.
test('a script with a details page names it as its @homepageURL', () => {
  for (const { page: details, name } of DETAIL_PAGES) {
    const source = fs.readFileSync(path.join(ROOT, fileOf(name)), 'utf8')
    assert.equal(headerField(source, 'homepageURL'), `https://chinstrap45.github.io/sudokupad-scripts/${details}`, name)
  }
})

test('the Install button is styled once, in style.css, and shared by every page', () => {
  const css = fs.readFileSync(path.join(SITE_DIR, 'style.css'), 'utf8')
  assert.equal(css.match(/\.install \{[^}]*font-size: [^;}]+/g).length, 1, 'one .install rule with a font-size')
  assert.equal(css.match(/\.install::before \{[^}]*width: [^;}]+/g).length, 1, 'one .install::before rule with a width')
  for (const page of fs.readdirSync(SITE_DIR).filter(f => f.endsWith('.html'))) {
    const html = read(page)
    assert.doesNotMatch(html, /<style[^>]*>[^<]*\.install/, `${page} styles .install in a <style> block`)
    assert.doesNotMatch(html, /<a [^>]*(?:class="install"[^>]*style=|style=[^>]*class="install")/, `${page} styles an install link inline`)
  }
})

// The fork's bare address opens Penpa+'s editor, so the link that tries it opens a puzzle on the solve page.
test("Penpa+ Redirect's page leads with the fork, links it to try without installing, and says what is new for solving, then for setting (#1951)", () => {
  const page = read(PENPA)
  const at = ['<h1>', '<p class="pitch">', '<p class="lede">', '<p class="actions">', '<div class="slideshow">', '<h2>For solving</h2>', '<h2>For setting</h2>', '<footer>']
    .map(marker => { assert.equal(page.split(marker).length, 2, marker); return page.indexOf(marker) })
  assert.deepEqual(at, [...at].sort((a, b) => a - b))
  const [, link] = page.match(/<a class="try" href="([^"]*)">/)
  const [, data] = link.match(/^https:\/\/chinstrap45\.github\.io\/penpa-edit\/solve\.html#m=solve&amp;p=([A-Za-z0-9+/=]+)$/)
  // Penpa+ links hold the puzzle's text, deflated; it does not inflate once cut short.
  const puzzle = zlib.inflateRawSync(Buffer.from(data, 'base64')).toString()
  const slides = fs.readFileSync(path.join(ROOT, 'docs/research/penpa-redirect/penpa-redirect-slides-screenshot.mjs'), 'utf8')
  const [, rules] = slides.match(/const SUDOKU = \{[^}]*rules: '([^']*)'/)
  assert.ok(puzzle.replaceAll('%2C', ',').includes(rules), `the linked puzzle is not the slides' Sudoku: ${puzzle.slice(0, 300)}`)
})

test('the details page and the README name both Penpa+ sites the script runs on', () => {
  const readme = README.split('\n').find(line => line.startsWith('| Penpa+ Redirect |'))
  for (const text of [read(PENPA), readme]) {
    for (const site of ['swaroopg92', 'zwegner']) assert.ok(text.includes(site), `${site} is not in: ${plain(text)}`)
  }
})

// Each slideshow's pictures, alt text and captions live once, in site/slideshows.json; `node sync-slides.js` writes them into the pages.
const { SHOWS: SOURCE, syncText, escape: escapeHtml } = require('../sync-slides.js')
const SHOWS = [
  { heading: 'Auto Color Cells', page: CBD, id: 'auto-color-cells' },
  { heading: 'Pen Tool Extras', page: DETAILS, id: 'pen-tool-extras' },
  { heading: 'Text Anywhere', page: DRAW, id: 'text-anywhere' },
  { heading: 'Adjustable Grid Labels', page: LABELS, id: 'adjustable-grid-labels' },
  { heading: 'Dark Page', page: DARK, id: 'dark-page' },
  { heading: 'UI Tweaks', page: TWEAKS, id: 'ui-tweaks' },
  { heading: 'Logic Masters List Tools', page: LISTS, id: 'logic-masters-list-tools' },
  { heading: 'Penpa+ Redirect', page: PENPA, id: 'penpa-redirect' }
]

const showOf = html => html.split('<div class="slideshow">')[1].split(/<h2>|<\/section>/)[0]
// Text Anywhere's details page has a second slideshow, of one note before and after.
const FORMATTING = 'text-anywhere-formatting'

test('slideshows.json names exactly the slideshows the site shows', () => {
  assert.deepEqual(Object.keys(SOURCE).sort(), [...SHOWS.map(s => s.id), FORMATTING].sort())
})

const assertSlides = (dir, slides) => {
  for (const { picture, alt, caption } of slides) {
    assert.ok(fs.existsSync(path.join(ROOT, dir, picture)), `${dir}${picture} is missing`)
    assert.match(alt, /\S/, `${picture} has no alt text`)
    assert.match(caption, /\S/, `${picture} has no caption`)
    // ADR 0009: no page teaches a middle button.
    assert.doesNotMatch(plain(caption), /middle/i)
  }
}

for (const { heading, page: file, id } of SHOWS) {
  const { dir, slides } = SOURCE[id]
  test(`slideshows.json's ${heading} is ${slides.length} slides, each a picture of a file that exists with alt text and a caption`, () => {
    assertSlides(dir, slides)
  })

  test(`${file} shows ${heading} as slideshows.json says: node sync-slides.js has been run`, () => {
    const raw = fs.readFileSync(path.join(SITE_DIR, file), 'utf8')
    assert.match(raw, new RegExp(`<!-- slideshow:${id} -->`), `${file} has no <!-- slideshow:${id} --> block`)
    assert.deepEqual(syncText(raw), { text: raw, problems: [] })
  })

  const animated = slides.filter(s => s.animation)
  if (animated.length) {
    test(`${heading}'s animated slides each have a tracked WebP and a tracked still PNG, both on ${file}`, () => {
      const raw = fs.readFileSync(path.join(SITE_DIR, file), 'utf8')
      for (const { picture, animation } of animated) {
        assert.match(animation, /\.webp$/, `${animation} is not a WebP`)
        const tracked = execFileSync('git', ['ls-files', '--', dir + animation, dir + picture], { cwd: ROOT, encoding: 'utf8' }).split('\n')
        assert.deepEqual(tracked.filter(Boolean).sort(), [dir + animation, dir + picture].sort(), `${animation} and ${picture} must both be tracked`)
        assert.ok(raw.includes(`srcset="${pictureAddress(dir + animation)}"`), `${file} has no <source> for ${animation}`)
        assert.ok(raw.includes(`src="${pictureAddress(dir + picture)}"`), `${file} has no still ${picture}`)
      }
      assert.equal(raw.split(`srcset="${pictureAddress(dir)}`).length - 1, animated.length, `${file} has one WebP <source> per animated slide`)
    })
  }

  test(`${file}'s ${heading} slides each declare the size of their file`, () => {
    const shown = imgs(showOf(read(file)))
    assert.equal(shown.length, slides.length)
    shown.forEach((img, i) => assertDeclaredAtFileShape(img, `${dir}${slides[i].picture}`, slides[i].picture))
  })
}

const assertSectionsInOrder = (file, markers) => {
  const page = read(file)
  assert.match(page, /<main class="details">/)
  assert.match(page, /<script src="slides\.js"><\/script>/)
  const order = markers.map(marker => { const i = page.indexOf(marker); assert.notEqual(i, -1, `site/${file} lacks ${marker}`); return i })
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
}

const DETAIL_CONTENT = DETAIL_PAGES.map(({ page }) => page)

for (const { page: file, firstHeading = 'What it adds' } of DETAIL_PAGES.filter(({ noSlideshow }) => !noSlideshow)) {
  test(`${file} has the slideshow between the install link and "${firstHeading}"`, () => {
    assertSectionsInOrder(file, ['<p class="lede">', 'class="install"', '<div class="slideshow">', `<h2>${firstHeading}</h2>`])
  })
}

test('every picture on every page has alt text', () => {
  for (const name of PAGES) {
    for (const img of imgs(read(name))) assert.match(altOf(img), /\S/, `site/${name} has a picture with no alt text: ${img}`)
  }
})

// ADR 0009: no feature relies on a right-button drag, and no page says middle button.
test(`${DETAILS} never mentions the middle button`, () => {
  assert.doesNotMatch(read(DETAILS), /middle/i, `site/${DETAILS} mentions the middle button`)
})

const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8')

test("the Pages workflow publishes only the site builder's folder (#1531)", () => {
  assert.match(workflow, /run: node dev\/build-site\.js prod dev _site$/m)
  assert.match(workflow, /uses:\s*actions\/upload-pages-artifact@\S+\s+with:\s+path:\s*_site\s*$/m)
})

test('the Pages workflow uploads in a build job and deploys in a second job that needs it (#1202)', () => {
  const job = (name) => (workflow.match(new RegExp(`^  ${name}:\\n([\\s\\S]*?)(?=^  \\S|(?![\\s\\S]))`, 'm')) || [])[1]
  const build = job('build')
  const deploy = job('deploy')
  assert.ok(build, 'pages.yml has no build job')
  assert.ok(deploy, 'pages.yml has no deploy job')
  assert.match(build, /actions\/upload-pages-artifact@/)
  assert.doesNotMatch(build, /actions\/deploy-pages@/)
  assert.match(deploy, /^ {4}needs:\s*build\s*$/m)
  assert.match(deploy, /actions\/deploy-pages@/)
  assert.doesNotMatch(deploy, /actions\/upload-pages-artifact@/)
  assert.match(deploy, /name:\s*github-pages/)
})

const ANNOTATED = [
  [DETAILS, 'docs/research/pen-tool-extras/pen-tool-extras-panel-annotated.png'],
  [CBD, 'docs/research/auto-color-cells/auto-color-cells-dialog-annotated.png'],
  [DRAW, 'docs/research/text-anywhere/text-anywhere-panel-annotated.png']
]
for (const [page, picture] of ANNOTATED) {
  test(`${page} shows ${path.basename(picture)} once`, () => {
    assert.equal(screenshots(read(page)).filter(shot => shot === picture).length, 1)
  })
}

const shared = ({ page, name }) => {
  test(`${page} has no picture inside its feature grid`, () => {
    const grid = featureGrid(page)
    assert.deepEqual(imgs(grid), [])
  })

  // A script in docs/research/ takes a picture when its header names the picture's file.
  test(`every ${name} picture the site links is in the repo and named by a screenshot script in docs/research/`, () => {
    const research = path.join(ROOT, 'docs', 'research')
    const scripts = /** @type {string[]} */ (fs.readdirSync(research, { recursive: true })).filter(f => f.endsWith('-screenshot.mjs')).map(f => fs.readFileSync(path.join(research, f), 'utf8'))
    const found = screenshots(read(page))
    assert.ok(found.length > 0, `no ${name} pictures found`)
    for (const shot of found) {
      assert.ok(fs.existsSync(path.join(ROOT, shot)), `${shot} is not in the repo`)
      assert.ok(scripts.some(text => text.includes(path.basename(shot))), `no screenshot script in docs/research/ names ${shot}`)
    }
  })
}

// A picture's pixel size, from its file's header: a PNG's IHDR or a GIF's logical screen.
const pictureSize = (file) => {
  const bytes = fs.readFileSync(path.join(ROOT, file))
  if (bytes.subarray(1, 4).toString() === 'PNG') return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  assert.equal(bytes.subarray(0, 3).toString(), 'GIF', `${file} is neither a PNG nor a GIF`)
  return [bytes.readUInt16LE(6), bytes.readUInt16LE(8)]
}

// #1142: Discord shows a small thumbnail beside the text unless the card is summary_large_image; it also reads the site name, the
// picture's size and alt text, and the accent color from the head.
// The homepage's picture is the card of the three biggest scripts (#1151); every details page shows its own slide.
const HOME_CARD = 'docs/research/site/site-preview-card.png'

test('the homepage preview card has the screenshot script beside it, and the script names it', () => {
  const script = path.join(ROOT, HOME_CARD.replace(/\.png$/, '-screenshot.mjs'))
  assert.ok(fs.existsSync(script), `${HOME_CARD} has no screenshot script`)
  assert.ok(fs.readFileSync(script, 'utf8').includes(path.basename(HOME_CARD)), `${script} does not name ${HOME_CARD}`)
})

test('every page asks for a large link preview: card, site name, picture size and alt, accent color', () => {
  const slides = Object.values(SOURCE).flatMap(show => show.slides.map(slide => ({ file: show.dir + slide.picture, alt: slide.alt })))
  // The page's own picture, which is no slide: its alt is the page's own.
  for (const { page } of DETAIL_PAGES.filter(({ noSlideshow }) => noSlideshow)) {
    const own = imgs(read(page))[0]
    slides.push({ file: repoPicture(own.match(/src="([^"]*)"/)[1]), escaped: altOf(own) })
  }
  const siteName = read(HOME).match(/<title>([^<]*)<\/title>/)[1]
  const accent = fs.readFileSync(path.join(SITE_DIR, 'style.css'), 'utf8').match(/--accent:\s*(#[0-9a-f]{6})/i)[1]
  for (const name of PAGES) {
    const head = headOf(name)
    const meta = key => metaOf(head, key)
    const where = `site/${name}`
    assert.equal(meta('twitter:card'), 'summary_large_image', `${where}: twitter:card is not summary_large_image`)
    assert.equal(meta('og:site_name'), siteName, `${where}: og:site_name is not the homepage title`)
    assert.equal(meta('theme-color'), accent, `${where}: theme-color is not the --accent of style.css`)
    const file = repoPicture(meta('og:image'))
    const [width, height] = pictureSize(file)
    assert.equal(meta('og:image:width'), String(width), `${where}: og:image:width is not ${file}'s width`)
    assert.equal(meta('og:image:height'), String(height), `${where}: og:image:height is not ${file}'s height`)
    for (const key of ['og:image:width', 'og:image:height', 'og:image:alt']) {
      assert.ok(head.indexOf(`"${key}"`) > head.indexOf('"og:image"'), `${where}: ${key} comes before og:image`)
    }
    if (name === HOME || name === TROUBLE) {
      assert.equal(file, HOME_CARD, `${where}: og:image is not the preview card`)
      assert.ok((meta('og:image:alt') || '').trim().length > 0, `${where}: og:image:alt is empty`)
      continue
    }
    const slide = slides.find(s => s.file === file)
    assert.ok(slide, `${file} is no slide of slideshows.json`)
    assert.equal(meta('og:image:alt'), slide.escaped ?? escapeHtml(slide.alt), `${where}: og:image:alt is not the alt of ${file}`)
  }
})

const assertDeclaredAtFileShape = (img, file, what) => {
  const [w, h] = ['width', 'height'].map(a => Number((img.match(new RegExp(`${a}="(\\d+)"`)) || [])[1]))
  const [fileW, fileH] = pictureSize(file)
  assert.ok(Math.abs(w * fileH - h * fileW) <= fileW, `${what} is declared ${w} by ${h} but its file is ${fileW} by ${fileH}`)
  return [fileW, fileH]
}

// Chris's ruling on #317: the slides' pen colors are far from SudokuPad's nine, so they show colors its own pen cannot draw.
const colorValues = (text) => [...text.matchAll(/#[0-9a-f]{6}/gi)].map(m => m[0])
const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
test("the slides' five pen colors are far from SudokuPad's nine", () => {
  const sudokupad = Object.values(require('../lib/pen-presets.js').SUDOKUPAD_PEN_COLORS)
  assert.equal(sudokupad.length, 9)
  const script = fs.readFileSync(path.join(ROOT, 'docs', 'research', 'pen-tool-extras', 'pen-tool-extras-recolor.mjs'), 'utf8').match(/export const PICTURE_PEN_COLORS = \[([^\]]*)\]/)
  assert.ok(script, 'pen-tool-extras-recolor.mjs has no PICTURE_PEN_COLORS')
  const ours = colorValues(script[1])
  assert.equal(ours.length, 5)
  for (const color of ours) {
    for (const other of sudokupad) {
      const distance = Math.hypot(...rgb(color).map((v, i) => v - rgb(other)[i]))
      assert.ok(distance > 60, `${color} is within ${distance.toFixed(0)} of SudokuPad's ${other}`)
    }
  }
})

test(`${DRAW} shows one note, every style, as a slideshow of files that exist, each with alt text and a caption`, () => {
  const raw = fs.readFileSync(path.join(SITE_DIR, DRAW), 'utf8')
  assert.match(raw, new RegExp(`<h2>One note, every style</h2>\\s*<!-- slideshow:${FORMATTING} -->`), `site/${DRAW} has no <!-- slideshow:${FORMATTING} --> block under <h2>One note, every style</h2>`)
  assert.deepEqual(syncText(raw), { text: raw, problems: [] })
  const { dir, slides } = SOURCE[FORMATTING]
  assertSlides(dir, slides)
})

test('the README has a Text Anywhere row with Details and Install links', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
  assert.match(readme, /^\| Text Anywhere \| .*\[Details\]\(https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/text-anywhere\.html\).*\[Install\]\(https:\/\/raw\.githubusercontent\.com\/chinstrap45\/sudokupad-scripts\/main\/text-anywhere\.user\.js\)/m)
})

shared({
  page: DRAW,
  name: 'Text Anywhere'
})

shared({
  page: CBD,
  name: 'Auto Color Cells'
})

shared({
  page: PENPA,
  name: 'Penpa+ Redirect'
})

// The details-page frame is as tall as its tallest slide, so a slideshow whose slides differ in shape leaves empty bands; the live test checks the fit itself.
// UI Tweaks' four pictures of the settings dialog are the slides of other shapes (Chris, 2026-12-24).
const OWN_SIZE = /\/ui-tweaks(-board-text|-minimap|-color-pages)?\.png"/
for (const { heading, page: file } of SHOWS) {
  test(`${file}'s ${heading} slides all declare one width and height, the settings dialog aside`, () => {
    const sizes = new Set([...showOf(read(file)).matchAll(/<img class="slide[^>]*? width="(\d+)" height="(\d+)"/g)].filter(([img]) => !OWN_SIZE.test(img)).map(m => `${m[1]}x${m[2]}`))
    assert.equal(sizes.size, 1, `slide sizes: ${[...sizes].join(', ')}`)
  })
}

// #1108: one summary per script, the same in the README row, the script's @description and the details page.
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
const SUMMARY_SCRIPTS = [
  { name: 'Pen Tool Extras', details: DETAILS },
  { name: 'Text Anywhere', details: DRAW },
  { name: 'Auto Color Cells', details: CBD },
  { name: 'Dark Page', details: DARK },
  { name: 'Auto Rules Resizer', details: RESIZER },
  { name: 'UI Tweaks', details: TWEAKS }
]
const fileOf = name => stemOf(name) + SCRIPT_SUFFIX
const descriptionOf = name => headerField(fs.readFileSync(path.join(ROOT, fileOf(name)), 'utf8'), 'description')
const readmeRow = name => {
  const row = README.match(new RegExp(`^\\| ${name} \\| (.*) \\| \\[Install\\]\\(`, 'm'))
  assert.ok(row, `the README has no ${name} row`)
  return row[1].replace(/ \[Details\]\([^)]*\)$/, '')
}
for (const { name, details } of [...SUMMARY_SCRIPTS, { name: 'Logic Masters Puzzle Preview', details: PREVIEW }]) {
  test(`${name}'s README row says its @description`, () => {
    assert.equal(readmeRow(name), descriptionOf(name))
  })
  test(`${details}'s intro is ${name}'s @description`, () => {
    const lede = read(details).match(/<p class="lede">([\s\S]*?)<\/p>/)
    assert.ok(lede, `site/${details} has no lede`)
    assert.equal(plain(lede[1]), descriptionOf(name))
  })
}

// The README (this repo's published-to-prod scripts) lists no dev script.
const menuNames = MENU_ORDER.map(scriptName)
const menuProdNames = MENU_ORDER.filter(file => !DEV_SCRIPTS.includes(file)).map(scriptName)
test("the README's table and its script notes follow the side menu's order", () => {
  const table = [...README.matchAll(/^\| ([^|]*?) \| .* \| \[Install\]\(/gm)].map(m => m[1]).filter(n => n !== 'Script')
  assert.deepEqual(table.filter(n => menuProdNames.includes(n)), menuProdNames)
  const notes = [...README.matchAll(/^### (.*)$/gm)].map(m => m[1])
  assert.deepEqual(notes, menuNames.filter(n => notes.includes(n)))
  assert.ok(notes.length > 0, 'the README has script notes')
})

test("Pen Tool Extras' README Details link goes to its site page", () => {
  assert.match(README, /^\| Pen Tool Extras \| .*\[Details\]\(https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/pen-tool-extras\.html\)/m)
})

// Spec #1071: the settings help is said once.
test(`${HOME} never says Restore defaults`, () => {
  assert.doesNotMatch(plain(read(HOME)), /Restore defaults/)
})

test(`${HOME}'s footer never names Claude: the overview holds the AI credit (#1746)`, () => {
  assert.doesNotMatch(plain(read(HOME).match(/<footer>([\s\S]*?)<\/footer>/)[1]), /Claude/)
})

const DISCORD = 'https://discord.com/users/184770560356646923'
test('the footers of the homepage, every details page and the troubleshooting page link Discord, and the README says how to reach Chris', () => {
  for (const name of [HOME, ...DETAIL_CONTENT, TROUBLE]) {
    const footer = read(name).match(/<footer>([\s\S]*?)<\/footer>/)[1]
    assert.ok(footer.includes(`href="${DISCORD}"`), `site/${name}'s footer does not link Discord`)
  }
  assert.ok(README.includes(DISCORD), 'the README has no Discord link')
  assert.match(README, /github\.com\/chinstrap45\/sudokupad-scripts\/issues/)
})

test('every details page but those flagged noReference links its script\'s reference page', () => {
  for (const file of DETAIL_PAGES.filter(({ noReference }) => !noReference).map(({ page }) => page)) {
    const doc = `docs/${file.replace(/\.html$/, '.md')}`
    assert.ok(fs.existsSync(path.join(ROOT, doc)), `${doc} is missing`)
    assert.ok(targets(read(file)).includes(`https://github.com/chinstrap45/sudokupad-scripts/blob/main/${doc}`), `site/${file} does not link ${doc}`)
  }
})

// Spec #1071 rules these spellings and names.
test("the README's Auto Color Cells notes link its reference page", () => {
  assert.match(README.match(/### Auto Color Cells\n([\s\S]*?)\n### /)[1], /\]\(docs\/auto-color-cells\.md\)/)
})

test('site/, the README and GLOSSARY.md spell gray with an a, name the Text Anywhere tool, and keep "white outline" to Pen Tool Extras', () => {
  const texts = { README, 'GLOSSARY.md': fs.readFileSync(path.join(ROOT, 'GLOSSARY.md'), 'utf8'), 'slideshows.json': fs.readFileSync(path.join(SITE_DIR, 'slideshows.json'), 'utf8') }
  for (const page of PAGES) texts[page] = read(page)
  for (const [file, text] of Object.entries(texts)) {
    assert.doesNotMatch(text, /\bgrey/i, `${file} spells grey`)
    assert.doesNotMatch(text, /\bText tool\b/, `${file} says the Text tool`)
  }
  assert.doesNotMatch(plain(read(DRAW)), /white outline/i)
})

test(`${HOME} and ${TROUBLE} link changelog.html, and each details page links changelog.html#<its script> (#1763)`, () => {
  const footer = read(HOME).match(/<footer>([\s\S]*?)<\/footer>/)[1]
  assert.ok(footer.includes('Source on GitHub</a> &middot; <a href="changelog.html">Changelog</a>'), `${HOME}'s footer has no Changelog link beside the source link (Chris, 2026-12-19)`)
  assert.ok(read(TROUBLE).match(/<footer>([\s\S]*?)<\/footer>/)[1].includes('Source on GitHub</a> &middot; <a href="changelog.html">Changelog</a>'), `${TROUBLE}'s footer has no Changelog link beside the source link`)
  for (const page of PAGES.filter(f => f !== HOME && f !== TROUBLE)) {
    const stem = page.replace(/\.html$/, '')
    assert.ok(read(page).includes(`href="changelog.html#${stem}"`), `site/${page} has no link to changelog.html#${stem}`)
  }
})

// #1891: Puzzle History leads with the list, in words and in its picture.
test("Puzzle History's page leads with the list and its picture, the backup follows", () => {
  const page = read(HISTORY)
  assert.match(page, /<p class="lede">A list of the puzzles you have played[^<]*backup/)
  assert.match(imgs(page)[0], /src="\.\.\/docs\/research\/puzzle-history\/puzzle-history-list\.png"/)
})

// Bold words inside a feature's text run on in their line.
test("only a feature's name is set as a block of its own (#1939)", () => {
  assert.match(STYLE(), /\.features li > strong \{ display: block;/)
  assert.doesNotMatch(STYLE(), /\.features strong/)
})
