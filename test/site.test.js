'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const { RAW, pictureAddress, repoPicture, mapPictures, picturesOn } = require('../site-pages.js')
const { scriptFiles, publishedScriptFiles, DEV_SCRIPTS, HANDOVERS } = require('../script-registry.js')
const { headerField } = require('../userscript-header.js')
const SCRIPT_SUFFIX = '.user.js'
// penpa-edit's Redirect script lives in chinstrap45/penpa-edit, not here (#1174): its entry links out and no file of this repo backs it.
const PENPA_REDIRECT_RAW = 'https://raw.githubusercontent.com/chinstrap45/penpa-edit/master/userscript/penpa-redirect.user.js'
const PENPA_REDIRECT_NAME = 'Penpa+ Redirect'
const PENPA_REDIRECT_SOURCE = 'https://github.com/chinstrap45/penpa-edit/blob/master/userscript/penpa-redirect.user.js'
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
const DARK = 'dark-page.html'
const RESIZER = 'auto-rules-resizer.html'
const TWEAKS = 'ui-tweaks.html'
const PREVIEW = 'logic-masters-puzzle-preview.html'
const LISTS = 'logic-masters-list-tools.html'
// The settings help, said on the troubleshooting page alone (#1537).
const SETTINGS_SENTENCE = "Each SudokuPad script's settings are in SudokuPad's settings, in the section ChinStrap's Script Settings at the bottom, and every dialog has Restore defaults."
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
const scriptLinks = page => targets(page).filter(t => t.endsWith(SCRIPT_SUFFIX) && t !== PENPA_REDIRECT_RAW && t !== PENPA_REDIRECT_SOURCE)
const screenshots = page => picturesOn(page).map(repoPicture).filter(file => file !== null)
// A link into the site itself: not a URL with a scheme and not a fragment. The site is served from a
// subpath on GitHub Pages, so these must be relative.
// A picture is addressed by its repo path, outside site/, so it is no link into the site.
const siteLinks = page => targets(mapPictures(page, () => '#')).filter(t => !/^([a-z][a-z0-9+.-]*:|#)/i.test(t))

// #342: docs/research/ has one folder per script, and site/ for pictures of a whole page.
// A script's folder is named for the script, from its @name less any SudokuPad prefix (Logic Masters Puzzle Preview has none).
// Penpa+ Redirect's folder is listed by hand: its script lives in chinstrap45/penpa-edit, so no file of this repo names it.
const folderOf = file => fs.readFileSync(path.join(ROOT, file), 'utf8').match(/^\/\/ @name\s+(?:SudokuPad )?(.+)$/m)[1].toLowerCase().replace(/ /g, '-')
const RESEARCH_FOLDERS = [...publishedScriptFiles().map(folderOf), 'penpa-redirect', 'site']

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
// A dev script's entry is on this homepage too: build-site.js leaves it off the prod site.
test('every script in the repo root has an install link on the homepage (Chris: no script is left off the site)', () => {
  const home = scriptLinks(read(HOME))
  for (const s of publishedScriptFiles()) assert.ok(home.includes(RAW + s), `${s} has no install link on site/${HOME}`)
  for (const old of Object.keys(HANDOVERS)) assert.ok(!home.includes(RAW + old), `site/${HOME} links the handover ${old}`)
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

  test(`${name} loads no script but the shared slideshow script`, () => {
    const scripts = [...page.matchAll(/<script\b[^>]*>/gi)].map(m => m[0])
    for (const tag of scripts) assert.equal(tag, '<script src="slides.js">')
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

test('each details page is named for its h1: lower-case words joined by hyphens', () => {
  for (const name of PAGES.filter(f => f !== HOME)) {
    const h1 = read(name).match(/<h1>([^<]*)<\/h1>/)
    assert.ok(h1, `site/${name} has no <h1>`)
    assert.equal(name, h1[1].trim().toLowerCase().split(/\s+/).join('-') + '.html')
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
  { page: TWEAKS, script: 'ui-tweaks', name: 'UI Tweaks', pictureAboveShow: true, noReference: true },
  { page: PREVIEW, script: 'logic-masters-puzzle-preview', name: 'Logic Masters Puzzle Preview', noSlideshow: true, noReference: true },
  { page: LISTS, script: 'logic-masters-list-tools', name: 'Logic Masters List Tools', noReference: true }
]

for (const { page: file, script, name } of DETAIL_PAGES) {
  test(`the homepage links to the ${name} details page`, () => {
    assert.ok(siteLinks(read(HOME)).includes(file), `site/${HOME} has no relative link to ${file}`)
  })

  test(`${file} links back to the homepage and carries the ${name} install link`, () => {
    const page = read(file)
    assert.ok(siteLinks(page).includes(HOME), `site/${file} has no relative link back to ${HOME}`)
    assert.ok(scriptLinks(page).includes(RAW + script + SCRIPT_SUFFIX), `site/${file} has no ${name} install link`)
    const footer = /<(p|footer)>((?:(?!<\/\1>)[\s\S])*)<\/\1>\s*(?:<script src="slides\.js"><\/script>\s*)?<\/body>/.exec(page)
    assert.ok(footer, `site/${file} ends with no footer`)
    assert.ok(footer[2].includes('href="index.html"'), `site/${file}'s footer has no link back to ${HOME}`)
    assert.ok(footer[2].includes('href="https://github.com/chinstrap45/sudokupad-scripts"'), `site/${file}'s footer has no link to the source`)
    assert.ok(footer[2].includes('Source on GitHub</a> &middot; <a href="changelog.html">Changelog</a>'), `site/${file}'s footer has no Changelog link beside the source link`)
  })
}

// #1537: install help and the can-break warning are on one page, which the homepage intro, every card and every details page link.
// None of them repeats its text, but for the homepage intro's one can-break sentence (#1776).
const TROUBLE_HREF = 'href="troubleshooting.html"'
// Phrases of the troubleshooting page that no other page says (#1537), but for the can-break one in the homepage intro (#1776).
const TROUBLE_TEXT = {
  allow: /Allow User Scripts/,
  developer: /Developer mode/,
  canBreak: /can break at any time/,
  notMade: /n't made or supported by SudokuPad/,
  guardBar: /a bar at the bottom of the page names it/,
  installPage: /Import from URL/,
  phones: /Not supported: desktop only/,
  supported: /scripts are supported in/,
  noSwitch: /Firefox needs no such switch/,
  scriptsOffFirst: /turn your scripts off in Tampermonkey, reload and check it still happens/
}

// The readers' first question is whether their browser works: the two supported ones are named where install help is (#1796).
test('the README, the homepage and the troubleshooting page name Chrome and Firefox on desktop, and the Allow User Scripts switch as Chrome\'s alone', () => {
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8')
  assert.match(readme, /^\*\*Desktop only:\*\* the scripts are supported in Chrome and Firefox\. In Chrome, .*"Allow User Scripts".* Firefox needs no such switch\.$/m)
  assert.match(plain(read(HOME)), /Needs Tampermonkey, in Chrome or Firefox on desktop\./)
  assert.match(plain(read(TROUBLE)), /Not supported: desktop only\. The scripts are supported in Chrome and Firefox\./)
  const install = read(TROUBLE).match(/<h2 id="install">[^<]*<\/h2>\s*<p>([\s\S]*?)<\/p>/)[1]
  assert.match(plain(install), /In Chrome, Tampermonkey needs its "Allow User Scripts" switch on.*Firefox needs no such switch\./)
})

test(`${TROUBLE} warns that the scripts can break, and links back to the homepage`, () => {
  assert.match(plain(read(TROUBLE)), /\bbreak\b/i, `site/${TROUBLE} does not warn that the scripts can break`)
  assert.ok(siteLinks(read(TROUBLE)).includes(HOME), `site/${TROUBLE} has no link back to ${HOME}`)
})

// #1537 (Chris): one page holds the install help and the full warning, and no page has a warning box.
// The homepage intro also says in one sentence that the scripts can break (#1776, Chris).
test(`every page but ${TROUBLE} links it, and none repeats its text`, () => {
  for (const name of PAGES.filter(f => f !== TROUBLE)) {
    const page = read(name)
    assert.ok(page.includes(TROUBLE_HREF), `site/${name} does not link ${TROUBLE}`)
    for (const [what, re] of Object.entries(TROUBLE_TEXT)) {
      const said = name === HOME && what === 'canBreak' ? page.replace(/<p class="lede">[\s\S]*?<\/p>/, '') : page
      assert.doesNotMatch(plain(said), re, `site/${name} repeats the ${what} help of ${TROUBLE}`)
    }
    assert.ok(!plain(page).includes(SETTINGS_SENTENCE), `site/${name} repeats the settings help of ${TROUBLE}`)
    assert.doesNotMatch(page, /class="warning"/, `site/${name} has a warning box`)
  }
})

test(`${HOME}'s intro says the scripts can break, in a link to ${TROUBLE} (#1776)`, () => {
  const lede = read(HOME).match(/<header class="banner">[\s\S]*?<p class="lede">([\s\S]*?)<\/p>/)[1]
  assert.match(lede, new RegExp(`<a ${TROUBLE_HREF}>[^<]*\\bbreak\\b[^<]*</a>`), `site/${HOME}'s intro does not say the scripts can break`)
})

test('every details page links it beside its Install button', () => {
  for (const { page, name } of DETAIL_PAGES) {
    assert.match(read(page), new RegExp(`<p class="actions"><a class="install" href="[^"]*">Install ${name}</a><a class="trouble" ${TROUBLE_HREF}>Troubleshooting</a><a class="trouble" href="changelog.html#${page.replace(/\.html$/, '')}">Changelog</a></p>`), page)
  }
})

test(`${HOME} opens with the title sticker: the title, ChinStrap's Puzzle Scripts, then the intro as its subtitle and the smaller AI credit`, () => {
  const home = read(HOME)
  const m = home.match(/<body>\s*<header class="banner">\s*<h1>([^<]*)<\/h1>\s*<p class="lede">([\s\S]*?)<\/p>\s*<p class="credit">([^<]*)<\/p>\s*<\/header>/)
  assert.ok(m, `site/${HOME} does not open with a <header class="banner"> holding the <h1>, then the lede, then the credit`)
  const rem = (text, selector) => Number(text.match(new RegExp(`\\n\\s*\\${selector} \\{[^}]*font-size: ([\\d.]+)rem`))?.[1])
  assert.ok(rem(STYLE(), '.banner .credit') < rem(home, '.banner .lede'), 'the credit is not set smaller than the intro')
  assert.doesNotMatch(home, /\.credit\b[^{}<]*\{/, `site/${HOME} styles the credit itself, over the size style.css gives it`)
  assert.equal(m[1], "ChinStrap's Puzzle Scripts")
  assert.match(m[2], /<a href="https:\/\/sudokupad\.app">SudokuPad<\/a>/)
  assert.match(m[2], /<a href="https:\/\/www\.tampermonkey\.net\/">Tampermonkey<\/a>/)
  assert.match(home, /<title>ChinStrap's Puzzle Scripts<\/title>/)
  // #1537 (Chris): the homepage never carries these again.
  assert.doesNotMatch(home, /class="(?:warning|footnote|needs)"/, 'the box, the footnote and the requirements paragraph are on the troubleshooting page now')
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

// One row per script, in this order, each script's file named for its shown name; Details only where a details page exists.
const ROWS = [
  ['Pen Tool Extras', DETAILS], ['Text Anywhere', DRAW], ['Auto Color Cells', CBD], ['Dark Page', DARK], ['Auto Rules Resizer', RESIZER], ['UI Tweaks', TWEAKS], ['Adjustable Grid Labels', LABELS], ['Puzzle History', HISTORY], ['Logic Masters Puzzle Preview', PREVIEW], ['Logic Masters List Tools', LISTS], [PENPA_REDIRECT_NAME, undefined]
]
const rowsOf = html => html.split(/<section class="row"(?: id="[^"]*")?>/).slice(1)

test(`${HOME} has one row per script in order, each with an Install button beside its Details link where there is one`, () => {
  const rows = rowsOf(read(HOME))
  assert.deepEqual(rows.map(r => (r.match(/<h2>([^<]*)<\/h2>/) || [])[1]), ROWS.map(([n]) => n))
  rows.forEach((row, i) => {
    const [name, details] = ROWS[i]
    if (name === PENPA_REDIRECT_NAME) return // checked by its own test: the script is not in this repo
    const script = name.toLowerCase().replace(/ /g, '-') + SCRIPT_SUFFIX
    assert.match(row, new RegExp(`<p class="actions"><a class="install" href="${RAW.replace(/\./g, '\\.')}${script}">Install<span class="visually-hidden"> ${name}</span></a>${details ? `<a href="${details}">Details &rarr;</a>` : ''}<a class="trouble" ${TROUBLE_HREF}>Troubleshooting</a></p>`), name)
  })
})

// #1731: an installed script's homepage link in Tampermonkey opens the page about that script.
test('a script with a details page names it as its @homepageURL', () => {
  for (const [name, details] of ROWS.filter(([, details]) => details)) {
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

test(`${HOME}'s other rows show one picture and no pager`, () => {
  for (const row of rowsOf(read(HOME)).filter(r => !r.includes('<h2>Text Anywhere</h2>') && !r.includes('<h2>Pen Tool Extras</h2>') && !r.includes('<h2>Auto Color Cells</h2>') && !r.includes('<h2>Adjustable Grid Labels</h2>'))) {
    assert.equal(imgs(row).length, 1)
    assert.doesNotMatch(row, /slide-caption|slideshow/)
  }
})

test(`${HOME} has the ${PENPA_REDIRECT_NAME} entry under id="penpa-redirect", installing and linking the script from chinstrap45/penpa-edit (#1174)`, () => {
  const home = read(HOME)
  assert.equal((home.match(/id="penpa-redirect"/g) || []).length, 1, 'one element carries id="penpa-redirect"')
  const entry = home.match(/<section class="row[^"]*" id="penpa-redirect">([\s\S]*?)<\/section>/)
  assert.ok(entry, 'a row section carries id="penpa-redirect"')
  assert.match(entry[1], new RegExp(`<h2>${PENPA_REDIRECT_NAME.replace('+', '\\+')}</h2>`), 'that section is the Penpa+ Redirect entry')
  assert.match(entry[1], new RegExp(`<a class="install" href="${PENPA_REDIRECT_RAW.replace(/\./g, '\\.')}">Install<span class="visually-hidden"> ${PENPA_REDIRECT_NAME.replace('+', '\\+')}</span></a>`), 'the Install link')
  assert.ok(targets(entry[1]).includes(PENPA_REDIRECT_SOURCE), 'a link to the script source on GitHub')
  assert.equal(imgs(entry[1]).length, 1, 'one picture of the solve page')
  assert.deepEqual(screenshots(entry[1]), ['docs/research/penpa-redirect/penpa-redirect.png'])
})

test(`${HOME} splits its rows into a SudokuPad group (the SudokuPad scripts) and an Other group (the Logic Masters scripts, Penpa+ Redirect)`, () => {
  const html = read(HOME)
  const groups = [...html.matchAll(/<h2 class="group">([^<]*)<\/h2>([\s\S]*?)(?=<h2 class="group">|<footer>)/g)].map(m => [m[1], rowsOf(m[2]).map(r => r.match(/<h2>([^<]*)<\/h2>/)[1])])
  assert.deepEqual(groups, [
    ['SudokuPad', ['Pen Tool Extras', 'Text Anywhere', 'Auto Color Cells', 'Dark Page', 'Auto Rules Resizer', 'UI Tweaks', 'Adjustable Grid Labels', 'Puzzle History']],
    ['Other', ['Logic Masters Puzzle Preview', 'Logic Masters List Tools', PENPA_REDIRECT_NAME]]
  ])
})

// Each slideshow's pictures, alt text and captions live once, in site/slideshows.json; `node sync-slides.js` writes them into the pages.
const { SHOWS: SOURCE, slidesOn, syncText, escape: escapeHtml } = require('../sync-slides.js')
const SHOWS = [
  { heading: 'Auto Color Cells', page: CBD, id: 'auto-color-cells' },
  { heading: 'Pen Tool Extras', page: DETAILS, id: 'pen-tool-extras' },
  { heading: 'Text Anywhere', page: DRAW, id: 'text-anywhere' },
  { heading: 'Adjustable Grid Labels', page: LABELS, id: 'adjustable-grid-labels' },
  // A details page's slideshow that the homepage does not show: its card keeps one picture (#1938).
  { heading: 'Dark Page', page: DARK, id: 'dark-page', detailsOnly: true },
  { heading: 'UI Tweaks', page: TWEAKS, id: 'ui-tweaks', detailsOnly: true },
  { heading: 'Logic Masters List Tools', page: LISTS, id: 'logic-masters-list-tools', detailsOnly: true }
]

const showOf = html => html.split('<div class="slideshow">')[1].split(/<h2>What it adds<\/h2>|<\/section>/)[0]
const homeShow = heading => showOf(rowsOf(read(HOME)).find(r => r.includes(`<h2>${heading}</h2>`)))

// Text Anywhere's details page has a second slideshow, of one note before and after, which the homepage does not show.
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

for (const { heading, page: file, id, detailsOnly } of SHOWS) {
  const { dir, slides } = SOURCE[id]
  const lead = SOURCE[id].lead ? ' and a lead' : ''
  test(`slideshows.json's ${heading} is ${slides.length} slides${lead}, each a picture of a file that exists with alt text and a caption`, () => {
    assertSlides(dir, slidesOn(SOURCE[id], HOME))
  })

  for (const page of detailsOnly ? [file] : [HOME, file]) {
    test(`${page} shows ${heading} as slideshows.json says: node sync-slides.js has been run`, () => {
      const raw = fs.readFileSync(path.join(SITE_DIR, page), 'utf8')
      assert.match(raw, new RegExp(`<!-- slideshow:${id} -->`), `${page} has no <!-- slideshow:${id} --> block`)
      assert.deepEqual(syncText(raw, page), { text: raw, problems: [] })
    })
  }

  const animated = slides.filter(s => s.animation)
  if (animated.length) {
    test(`${heading}'s animated slides each have a tracked WebP and a tracked still PNG, both on ${file} and ${HOME}`, () => {
      const pages = (detailsOnly ? [file] : [HOME, file]).map((page) => [page, fs.readFileSync(path.join(SITE_DIR, page), 'utf8')])
      for (const { picture, animation } of animated) {
        assert.match(animation, /\.webp$/, `${animation} is not a WebP`)
        const tracked = execFileSync('git', ['ls-files', '--', dir + animation, dir + picture], { cwd: ROOT, encoding: 'utf8' }).split('\n')
        assert.deepEqual(tracked.filter(Boolean).sort(), [dir + animation, dir + picture].sort(), `${animation} and ${picture} must both be tracked`)
        for (const [page, raw] of pages) {
          assert.ok(raw.includes(`srcset="${pictureAddress(dir + animation)}"`), `${page} has no <source> for ${animation}`)
          assert.ok(raw.includes(`src="${pictureAddress(dir + picture)}"`), `${page} has no still ${picture}`)
        }
      }
      for (const [page, raw] of pages) {
        assert.equal(raw.split(`srcset="${pictureAddress(dir)}`).length - 1, animated.length, `${page} has one WebP <source> per animated slide`)
      }
    })
  }

  if (detailsOnly) continue
  test(`${HOME}'s ${heading} slides each declare the size of their file`, () => {
    const onHome = slidesOn(SOURCE[id], HOME)
    const shown = imgs(homeShow(heading))
    assert.equal(shown.length, onHome.length)
    shown.forEach((img, i) => assertDeclaredAtFileShape(img, `${dir}${onHome[i].picture}`, onHome[i].picture))
  })
}

const assertSectionsInOrder = (file, markers) => {
  const page = read(file)
  assert.match(page, /<body class="details">/)
  assert.match(page, /<script src="slides\.js"><\/script>/)
  const order = markers.map(marker => { const i = page.indexOf(marker); assert.notEqual(i, -1, `site/${file} lacks ${marker}`); return i })
  assert.deepEqual(order, [...order].sort((a, b) => a - b))
}

const DETAIL_CONTENT = DETAIL_PAGES.map(({ page }) => page)

for (const file of DETAIL_PAGES.filter(({ noSlideshow }) => !noSlideshow).map(({ page }) => page)) {
  test(`${file} has the slideshow between the install link and "What it adds"`, () => {
    assertSectionsInOrder(file, ['<p class="lede">', 'class="install"', '<div class="slideshow">', '<h2>What it adds</h2>'])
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

const shared = ({ page, script, name, homePicture }) => {
  test(`${page} has no picture inside its feature grid`, () => {
    const grid = featureGrid(page)
    assert.deepEqual(imgs(grid), [])
  })

  // A script in docs/research/ takes a picture when its header names the picture's file.
  test(`every ${name} picture the site links is in the repo and named by a screenshot script in docs/research/`, () => {
    const research = path.join(ROOT, 'docs', 'research')
    const scripts = /** @type {string[]} */ (fs.readdirSync(research, { recursive: true })).filter(f => f.endsWith('-screenshot.mjs')).map(f => fs.readFileSync(path.join(research, f), 'utf8'))
    const found = [...screenshots(read(page)), ...screenshots(read(HOME)).filter(t => t.endsWith(homePicture))]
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
  for (const { page } of DETAIL_PAGES.filter(({ noSlideshow, pictureAboveShow }) => noSlideshow || pictureAboveShow)) {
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
  assert.deepEqual(syncText(raw, DRAW), { text: raw, problems: [] })
  const { dir, slides } = SOURCE[FORMATTING]
  assertSlides(dir, slides)
})

test('the README has a Text Anywhere row with Details and Install links', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
  assert.match(readme, /^\| Text Anywhere \| .*\[Details\]\(https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/text-anywhere\.html\).*\[Install\]\(https:\/\/raw\.githubusercontent\.com\/chinstrap45\/sudokupad-scripts\/main\/text-anywhere\.user\.js\)/m)
})

shared({
  page: DRAW,
  script: 'text-anywhere',
  name: 'Text Anywhere',
  homePicture: 'text-anywhere-lead.png'
})

shared({
  page: CBD,
  script: 'auto-color-cells',
  name: 'Auto Color Cells',
  homePicture: 'auto-color-cells-lead.png'
})

// #1516: a card's first picture is the script's result, in the 16:10 of the homepage's slide frame, so it fills the frame.
const RESULTS = [
  ['Pen Tool Extras', 'pen-tool-extras/pen-tool-extras-lead.png'],
  ['Text Anywhere', 'text-anywhere/text-anywhere-lead.png'],
  ['Auto Color Cells', 'auto-color-cells/auto-color-cells-lead.png'],
  ['Dark Page', 'dark-page/dark-page-split.png'],
  ['UI Tweaks', 'ui-tweaks/ui-tweaks.png'],
  ['Auto Rules Resizer', 'auto-rules-resizer/auto-rules-resizer.png'],
  ['Adjustable Grid Labels', 'adjustable-grid-labels/adjustable-grid-labels-lead.png']
]
for (const [name, picture] of RESULTS) {
  test(`${HOME}'s ${name} card opens on its result picture, which fills the 16:10 frame`, () => {
    const [first] = imgs(rowsOf(read(HOME)).find(r => r.includes(`<h2>${name}</h2>`)))
    const file = `docs/research/${picture}`
    assert.deepEqual(screenshots(first), [file])
    const [width, height] = assertDeclaredAtFileShape(first, file, name)
    assert.equal(width / height, 16 / 10, `${file} is ${width} by ${height}`)
  })
}

// The details-page frame is as tall as its tallest slide, so a slideshow whose slides differ in shape leaves empty bands; the live test checks the fit itself.
for (const { heading, page: file } of SHOWS) {
  test(`${file}'s ${heading} slides all declare one width and height`, () => {
    const sizes = new Set([...showOf(read(file)).matchAll(/<img class="slide[^>]*? width="(\d+)" height="(\d+)"/g)].map(m => `${m[1]}x${m[2]}`))
    assert.equal(sizes.size, 1, `slide sizes: ${[...sizes].join(', ')}`)
  })
}

// #1108: one summary per script, the same in the README row, the script's @description, the homepage card and the details page.
const README = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
const SUMMARY_SCRIPTS = [
  { name: 'Pen Tool Extras', details: DETAILS },
  { name: 'Text Anywhere', details: DRAW },
  { name: 'Auto Color Cells', details: CBD },
  { name: 'Dark Page', details: DARK },
  { name: 'Auto Rules Resizer', details: RESIZER },
  { name: 'UI Tweaks', details: TWEAKS }
]
const fileOf = name => name.toLowerCase().replace(/ /g, '-') + SCRIPT_SUFFIX
const descriptionOf = name => headerField(fs.readFileSync(path.join(ROOT, fileOf(name)), 'utf8'), 'description')
const readmeRow = name => {
  const row = README.match(new RegExp(`^\\| ${name} \\| (.*) \\| \\[Install\\]\\(`, 'm'))
  assert.ok(row, `the README has no ${name} row`)
  return row[1].replace(/ \[Details\]\([^)]*\)$/, '')
}
const cardOf = name => {
  const row = rowsOf(read(HOME)).find(r => r.includes(`<h2>${name}</h2>`))
  assert.ok(row, `site/${HOME} has no ${name} card`)
  return plain(row.match(/<h2>[^<]*<\/h2>\s*<p>([\s\S]*?)<\/p>/)[1])
}

for (const { name, details } of [...SUMMARY_SCRIPTS, { name: 'Logic Masters Puzzle Preview', details: PREVIEW }]) {
  test(`${name}'s README row says its @description`, () => {
    assert.equal(readmeRow(name), descriptionOf(name))
  })
  test(`${name}'s homepage card opens with its @description`, () => {
    assert.ok(cardOf(name).startsWith(descriptionOf(name)), `the card says: ${cardOf(name)}`)
  })
  if (!details) continue
  test(`${details}'s intro is ${name}'s @description`, () => {
    const lede = read(details).match(/<p class="lede">([\s\S]*?)<\/p>/)
    assert.ok(lede, `site/${details} has no lede`)
    assert.equal(plain(lede[1]), descriptionOf(name))
  })
}

// The README (this repo's published-to-prod scripts) lists neither Penpa+ Redirect, whose script is elsewhere, nor a dev script.
const homeNames = () => rowsOf(read(HOME)).map(r => r.match(/<h2>([^<]*)<\/h2>/)[1])
const homeOrder = () => homeNames().filter(n => n !== PENPA_REDIRECT_NAME && !DEV_SCRIPTS.includes(fileOf(n)))
test("the README's table and its script notes follow the homepage's order", () => {
  const table = [...README.matchAll(/^\| ([^|]*?) \| .* \| \[Install\]\(/gm)].map(m => m[1]).filter(n => n !== 'Script')
  assert.deepEqual(table.filter(n => homeOrder().includes(n)), homeOrder())
  const notes = [...README.matchAll(/^### (.*)$/gm)].map(m => m[1])
  assert.deepEqual(notes, homeNames().filter(n => notes.includes(n)))
  assert.ok(notes.length > 0, 'the README has script notes')
})

test("Pen Tool Extras' README Details link goes to its site page", () => {
  assert.match(README, /^\| Pen Tool Extras \| .*\[Details\]\(https:\/\/chinstrap45\.github\.io\/sudokupad-scripts\/pen-tool-extras\.html\)/m)
})

// Spec #1071: the settings help is said once, so no homepage card repeats that a dialog has Restore defaults.
test(`${HOME} and its cards never say Restore defaults`, () => {
  assert.doesNotMatch(plain(read(HOME)), /Restore defaults/)
  for (const { name } of SUMMARY_SCRIPTS) assert.doesNotMatch(cardOf(name), /Restore defaults/, `the ${name} card repeats Restore defaults`)
  for (const name of ['Dark Page', 'Auto Rules Resizer', 'UI Tweaks']) {
    assert.doesNotMatch(plain(rowsOf(read(HOME)).find(r => r.includes(`<h2>${name}</h2>`))), /Restore defaults/, `the ${name} row repeats Restore defaults`)
  }
})

test(`${HOME}'s footer never names Claude: the header holds the AI credit (#1746)`, () => {
  assert.doesNotMatch(plain(read(HOME).match(/<footer>([\s\S]*?)<\/footer>/)[1]), /Claude/)
})

const DISCORD = 'https://discord.com/users/184770560356646923'
test('the homepage, every details page\'s footer and the troubleshooting page\'s footer link Discord, and the README says how to reach Chris', () => {
  // The homepage's contact line is a sticker above its footer.
  assert.ok(targets(read(HOME)).includes(DISCORD), `site/${HOME} does not link Discord`)
  for (const name of [...DETAIL_CONTENT, TROUBLE]) {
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
  assert.ok(footer.includes('Source on GitHub</a> · <a href="changelog.html">Changelog</a>'), `${HOME}'s footer has no Changelog link beside the source link (Chris, 2026-12-19)`)
  assert.ok(read(TROUBLE).match(/<footer>([\s\S]*?)<\/footer>/)[1].includes('Source on GitHub</a> &middot; <a href="changelog.html">Changelog</a>'), `${TROUBLE}'s footer has no Changelog link beside the source link`)
  for (const page of PAGES.filter(f => f !== HOME && f !== TROUBLE)) {
    const stem = page.replace(/\.html$/, '')
    assert.ok(read(page).includes(`href="changelog.html#${stem}"`), `site/${page} has no link to changelog.html#${stem}`)
  }
})

// #1891: Puzzle History's card leads with the list, in words and in its picture.
test("Puzzle History's card leads with the list and its picture, the backup follows", () => {
  const row = rowsOf(read(HOME)).find(r => r.includes('<h2>Puzzle History</h2>'))
  assert.match(read(HOME), /<section class="row" id="puzzle-history">/)
  assert.match(cardOf('Puzzle History'), /^A list of the puzzles you have played/)
  assert.match(row, /src="\.\.\/docs\/research\/puzzle-history\/puzzle-history-list\.png"/)
  assert.ok(row.indexOf('list of the puzzles') < row.indexOf('backup'), 'the list comes before the backup')
})
