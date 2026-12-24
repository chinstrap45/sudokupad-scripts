'use strict'
// Writes the folder GitHub Pages deploys: node build-site.js <prod checkout> <dev checkout> <out folder>
// prod's site/ at the root without any DEV_SCRIPTS script's menu line, homepage <link> or own details page, and under dev/ dev's site/ with a dev copy of every published script (#1529).
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync, spawnSync } = require('node:child_process')
const { RAW, TAG_LENGTH, mapPictures, repoPicture, rewritePages } = require('./site-pages.js')
const { parseChangelogLines } = require('./changelog-check.js')
const { escapeHtml } = require('./lib/basics.js')
const { nameOf } = require('./script-registry.js')

const PROD_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/'
const DEV_PAGES = `${PROD_PAGES}dev/`
const DEV_RAW = RAW.replace(/main\/$/, 'dev/')
const SUFFIX = ' (dev)'
const NOINDEX = '<meta name="robots" content="noindex">'
const HEADER = /^\/\/ ==UserScript==$[\s\S]*?^\/\/ ==\/UserScript==$/m
// The dev homepage's warning, at the top of the overview with a caution-tape edge (Chris, 2026-12-19, bringing back the old dev page's
// sticker in place of designer audit 3.4's one sentence; no "made for testing", which is not so).
const DEV_WARNING = '<p class="warning">⚠️ These scripts are in development: they can break at any time and change without notice. They aren\'t made or supported by SudokuPad or Logic Masters.</p>'
// The side menu's block, which sync-menu.js writes with one script to a line.
const MENU = /[ \t]*<!-- menu -->\n[\s\S]*?<!-- \/menu -->/
const SCRIPT_LINK = /^<link rel="alternate" href="([^"]*)">\n/gm
const MAIN = /<main\b[^>]*>/
// A script's entry on the homepage before the side menu (#1939): prod is built from a main that still has it until the next promotion.
const ROW = /[ \t]*<section class="row[\s\S]*?<\/section>\n?/g

const registryOf = (checkout) => require(path.resolve(checkout, 'script-registry.js'))

// The match of the one line of `text` that `line` matches.
function onlyLine (text, line, what) {
  const found = [...text.matchAll(new RegExp(line, 'gm'))]
  if (found.length !== 1) throw new Error(`${what}: ${found.length} lines, not 1`)
  return found[0]
}

function rewriteLine (text, line, rewrite, what) {
  onlyLine(text, line, what)
  return text.replace(new RegExp(line, 'm'), rewrite)
}

function devCopy (file, source, needsName) {
  const header = HEADER.exec(source)
  if (header === null) throw new Error(`${file}: no ==UserScript== header`)
  let head = rewriteLine(header[0], '^(// @name[ \\t]+.*\\S)[ \\t]*$', `$1${SUFFIX}`, `${file}: @name`)
  for (const field of ['updateURL', 'downloadURL']) {
    head = rewriteLine(head, `^(// @${field}[ \\t]+).*$`, `$1${DEV_PAGES}${file}`, `${file}: @${field}`)
  }
  // A dev copy's homepage link opens the dev site's page: the prod site has no page for a DEV_SCRIPTS script, and main lacks a new one until a promotion (#1938).
  head = head.replace(new RegExp(`^(// @homepageURL[ \\t]+)${PROD_PAGES.replace(/[.]/g, '\\.')}`, 'm'), `$1${DEV_PAGES}`)
  const copy = source.replace(header[0], () => head)
  const declaration = '^[ \\t]*(?:const|var) SCRIPT_NAME\\b.*$'
  if (!needsName && !new RegExp(declaration, 'm').test(copy)) return copy
  return rewriteLine(copy, declaration, (line) => {
    const quoted = /^([ \t]*(?:const|var) SCRIPT_NAME = (['"])[^'"\\]*)(\2;?[ \t]*)$/.exec(line)
    if (quoted === null) throw new Error(`${file}: SCRIPT_NAME is not a plain quoted string`)
    return `${quoted[1]}${SUFFIX}${quoted[3]}`
  }, `${file}: SCRIPT_NAME`)
}

// Someone trying the fork's dev site wants every puzzle link there, so this copy also catches links to its public site. The dev site's address starts with
// the public one, hence the @exclude.
function penpaDevCopy (file, source, needsName) {
  const copy = devCopy(file, source, needsName)
  const [, fork] = onlyLine(copy, '^[ \\t]*(?:const|var) FORK_URL = "([^"]+)";?$', `${file}: FORK_URL`)
  const aimed = rewriteLine(copy, '^([ \\t]*(?:const|var) TARGET_URL = FORK_URL)(;?)$', '$1 + "dev/"$2', `${file}: TARGET_URL`)
  return rewriteLine(aimed, '^// @updateURL', `// @match        ${fork}*\n// @exclude      ${fork}dev/*\n$&`, `${file}: @updateURL`)
}

// The scripts whose dev copy changes more than its name and addresses.
const DEV_COPIES = { 'penpa-redirect.user.js': penpaDevCopy }
const devCopyOf = (file, source, needsName) => (DEV_COPIES[file] ?? devCopy)(file, source, needsName)

// A script's own details page, which a DEV_SCRIPTS script has no prod copy of (#1938): details pages are named for their script's file.
const ownPage = (file) => file.replace(/\.user\.js$/, '.html')

const withoutMenuLines = (html, scripts) => html.replace(MENU, (menu) => menu.split('\n').filter((line) => !scripts.some((file) => line.includes(`href="${ownPage(file)}"`))).join('\n'))

function prodPage (html, devScripts) {
  const links = devScripts.map((file) => `${RAW}${file}`)
  const text = withoutMenuLines(html, devScripts)
    .replace(SCRIPT_LINK, (line, link) => links.includes(link) ? '' : line)
    .replace(ROW, (row) => links.some((link) => row.includes(`${link}"`)) ? '' : row)
  const problems = devScripts.filter((file) => text.includes(`/${file}"`)).map((file) => `names ${file}, a DEV_SCRIPTS script, outside its homepage <link>`)
  // The details page the prod site leaves off (#1938), linked by its relative name.
  for (const file of devScripts) if (text.includes(`"${ownPage(file)}`)) problems.push(`links ${ownPage(file)}, the details page of ${file}, a DEV_SCRIPTS script, outside the side menu`)
  return { text, problems }
}

function devPage (html, files, name) {
  const home = name === 'index.html'
  if (home && !MAIN.test(html)) return { text: html, problems: ['has no <main> to put the dev warning in'] }
  let text = files.reduce((page, file) => page.replaceAll(`"${RAW}${file}"`, `"${file}"`), html).replaceAll(RAW, DEV_RAW)
  if (!text.includes('<head>')) return { text, problems: ['has no <head> to take the noindex line'] }
  if (!text.includes(NOINDEX)) text = text.replace('<head>', `<head>\n${NOINDEX}`)
  if (home) text = text.replace(MAIN, (tag) => `${tag}\n  ${DEV_WARNING}`)
  return { text, problems: [] }
}

// Copies each picture the page names from the checkout to img/<blob hash>-<file name> beside the pages, and points the page at the
// copy: a changed picture gets a new name, so no cache serves old bytes. A preview picture is fetched by a chat site, so its
// address is absolute.
function placePictures (html, checkout, to, pages) {
  const problems = []
  const text = mapPictures(html, (address, preview) => {
    const file = repoPicture(address)
    // Left as it is: until a promotion, prod is built from a main whose pages still name raw GitHub addresses, which main serves.
    // test/site.test.js refuses such an address in this checkout's site/.
    if (file === null) return address
    let bytes
    try {
      bytes = fs.readFileSync(path.join(checkout, file))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      problems.push(`names the picture ${file}, which its checkout does not have`)
      return address
    }
    const hash = crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
    const name = `img/${hash.slice(0, TAG_LENGTH)}-${path.basename(file)}`
    fs.mkdirSync(path.join(to, 'img'), { recursive: true })
    fs.writeFileSync(path.join(to, name), bytes)
    return preview ? `${pages}${name}` : name
  })
  return { text, problems }
}

// `omit` names pages left off the copy, so they are neither rewritten nor checked.
function copySite (checkout, to, pages, rewrite, omit = []) {
  fs.cpSync(path.join(checkout, 'site'), to, { recursive: true })
  for (const name of omit) fs.rmSync(path.join(to, name), { force: true })
  const problems = rewritePages(to, (html, name) => {
    const page = rewrite(html, name)
    // After the rewrite, so a picture of an entry it took off the page is not copied.
    const placed = placePictures(page.text, checkout, to, pages)
    return { text: placed.text, problems: [...page.problems, ...placed.problems] }
  })
  if (problems.length) throw new Error(problems.join('\n'))
}

const HISTORY_FILE = 'changelog-history.json'

// The changes made before the changelog line existed (#1764): changelog-history.json in a checkout, { cutoff, entries: [{ date, script, text }] },
// written by hand and checked by Chris. `cutoff` is the boundary: git lines are read only from commits not in its history, so a change is
// listed once. A checkout without the file reads all of its history.
function historyFile (checkout) {
  const file = path.join(checkout, HISTORY_FILE)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { cutoff: undefined, entries: [] }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const isDate = (date) => DATE.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && new Date(`${date}T00:00:00Z`).toISOString().startsWith(date)

// The changelog entries of a checkout, newest first: { date (UTC, YYYY-MM-DD), file, name, text }, one per distinct changelog line of a
// commit (#1763), a squash repeating a branch commit's line listing it once, and one per history file entry. `fileByName` is the
// checkout's own name lookup. Merge commits are left out, so a promotion that merges does not list its commits twice. A git line naming
// no published script, or with no sentence, is left out with a warning, since a pushed commit cannot be mended; a history entry with
// such a name, or with a date that is no YYYY-MM-DD, stops the build.
function changelogEntries (checkout, fileByName, leaveOut) {
  const { cutoff, entries: filed } = historyFile(checkout)
  if (cutoff !== undefined && spawnSync('git', ['-C', checkout, 'merge-base', '--is-ancestor', cutoff, 'HEAD']).status !== 0) {
    throw new Error(`${HISTORY_FILE}: cutoff ${cutoff} is not in the history of ${checkout}`)
  }
  const range = cutoff === undefined ? ['HEAD'] : ['HEAD', `^${cutoff}`]
  const log = execFileSync('git', ['-C', checkout, 'log', '--no-merges', '--format=%h%x01%ct%x01%B%x00', ...range], { encoding: 'utf8', maxBuffer: 1 << 28 })
  const fromGit = log.split('\0').filter((commit) => commit.trim() !== '').flatMap((commit) => {
    const [sha, seconds, message] = commit.trim().split('\x01')
    const date = new Date(Number(seconds) * 1000).toISOString().slice(0, 10)
    const lines = new Map()
    for (const line of parseChangelogLines(message)) {
      if (line.none) continue
      const file = fileByName(line.name)
      if (file === undefined || line.text === '') console.warn(`changelog: ${sha} "${line.raw}" ${file === undefined ? 'names no published script' : 'has no sentence'}; left out`)
      else lines.set(`${line.name}\0${line.text}`, { date, file, name: line.name, text: line.text })
    }
    return [...lines.values()]
  })
  // The file is kept oldest first; reversed, a day's later entry comes first, as git's do.
  const fromFile = filed.map(({ date, script, text }) => {
    if (!isDate(date)) throw new Error(`${HISTORY_FILE}: "${date}" (${script}) is not a YYYY-MM-DD date`)
    const file = fileByName(script)
    if (file === undefined) throw new Error(`${HISTORY_FILE}: "${script}" (${date}) names no published script`)
    return { date, file, name: script, text }
  }).reverse()
  // Array.prototype.sort is stable, so a day keeps git's entries before the file's, each newest first.
  return [...fromGit, ...fromFile].filter((entry) => !leaveOut.includes(entry.file)).sort((a, b) => b.date.localeCompare(a.date))
}

// A checkout's published scripts as [file, name], each named from that checkout's own file, and its name lookup: prod's page is built from
// what main publishes and calls it, not dev's (#1761 review).
function changelogScripts (checkout) {
  const scripts = registryOf(checkout).publishedScriptFiles().map((file) => [file, nameOf(fs.readFileSync(path.join(checkout, file), 'utf8'))])
  return { scripts, fileByName: (name) => scripts.find(([, scriptName]) => scriptName === name)?.[0] }
}

// One site's changelog page, its DEV_SCRIPTS left out when `leaveOut` names them.
function changelogFor (checkout, leaveOut) {
  const { scripts, fileByName } = changelogScripts(checkout)
  return changelogPage(changelogEntries(checkout, fileByName, leaveOut), scripts.filter(([file]) => !leaveOut.includes(file)), menuOf(checkout, leaveOut))
}

// The side menu as the checkout's own homepage has it, with no line marked, since the changelog page is not in it. Undefined for a main
// from before the side menu (#1939), whose style.css has no rules for it, until the next promotion.
function menuOf (checkout, leaveOut) {
  const [menu] = MENU.exec(fs.readFileSync(path.join(checkout, 'site', 'index.html'), 'utf8')) ?? []
  return menu && withoutMenuLines(menu.replace(' aria-current="page"', ''), leaveOut)
}

const stemOf = (file) => file.replace(/\.user\.js$/, '')

// The page frame is built here and not kept in site/: site/ holds only pages a person writes, and this one is filled from the history. `#<script file stem>` opens it filtered.
function changelogPage (entries, scripts, menu) {
  const dates = [...new Set(entries.map((entry) => entry.date))]
  const body = dates.length === 0
    ? '  <p>Nothing is listed here yet.</p>\n'
    : dates.map((date) => `  <h2>${date}</h2>\n  <ul class="changelog">\n${entries.filter((entry) => entry.date === date).map((entry) => `    <li data-script="${stemOf(entry.file)}"><strong>${escapeHtml(entry.name)}</strong> ${escapeHtml(entry.text)}</li>`).join('\n')}\n  </ul>\n`).join('')
  const filters = ['<a href="changelog.html" data-filter="">All</a>', ...scripts.map(([file, name]) => `<a href="changelog.html#${stemOf(file)}" data-filter="${stemOf(file)}">${escapeHtml(name)}</a>`)].join('\n    ')
  const [open, close] = menu
    ? [`<body>\n<div class="page">\n${menu}\n  <main class="details">`, '\n  </main>\n</div>']
    : ['<body class="details">\n  <p class="back"><a href="index.html">&larr; All scripts</a></p>', '']
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Changelog: ChinStrap's Puzzle Scripts</title>
<meta name="description" content="What changed in each script, newest first.">
<meta name="theme-color" content="#5f519e">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="Fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="Nunito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
${open}
  <h1>Changelog</h1>
  <p class="filters">
    ${filters}
  </p>
${body}  <footer><a href="https://github.com/chinstrap45/sudokupad-scripts">Source on GitHub</a><br>Questions, bugs or suggestions? Message me on Discord: <a href="https://discord.com/users/184770560356646923">@ChinStrap</a></footer>${close}
  <script>
    function filterChangelog () {
      var stem = location.hash.slice(1)
      document.querySelectorAll('.changelog li').forEach(function (li) { li.hidden = stem !== '' && li.dataset.script !== stem })
      document.querySelectorAll('h2').forEach(function (h) { h.hidden = !h.nextElementSibling.querySelector('li:not([hidden])') })
      document.querySelectorAll('[data-filter]').forEach(function (a) { a.classList.toggle('current', a.dataset.filter === stem) })
    }
    addEventListener('hashchange', filterChangelog)
    filterChangelog()
  </script>
</body>
</html>
`
}

function buildSite (prod, dev, out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`)
  const { OTHER_SITE_SCRIPTS, publishedScriptFiles } = registryOf(dev)
  const prodDevScripts = registryOf(prod).DEV_SCRIPTS
  const files = publishedScriptFiles()
  // Every copy is made before anything is written, so a script that stops the build leaves no half-built folder.
  const copies = files.map((file) => [file, devCopyOf(file, fs.readFileSync(path.join(dev, file), 'utf8'), !OTHER_SITE_SCRIPTS.includes(file))])
  copySite(prod, out, PROD_PAGES, (html) => prodPage(html, prodDevScripts), prodDevScripts.map(ownPage))
  copySite(dev, path.join(out, 'dev'), DEV_PAGES, (html, name) => devPage(html, files, name))
  fs.writeFileSync(path.join(out, 'changelog.html'), changelogFor(prod, prodDevScripts))
  fs.writeFileSync(path.join(out, 'dev', 'changelog.html'), devPage(changelogFor(dev, []), files, 'changelog.html').text)
  for (const [file, copy] of copies) fs.writeFileSync(path.join(out, 'dev', file), copy)
}

if (require.main === module) {
  const args = process.argv.slice(2)
  if (args.length !== 3) {
    console.error('usage: node build-site.js <prod checkout> <dev checkout> <out folder>')
    process.exitCode = 2
  } else {
    try {
      buildSite(args[0], args[1], args[2])
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
}

module.exports = { devCopyOf }
