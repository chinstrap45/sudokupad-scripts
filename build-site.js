'use strict'
// Writes the folder GitHub Pages deploys: node build-site.js <prod checkout> <dev checkout> <out folder>
// prod's site/ at the root, without anything of a DEV_SCRIPTS script; dev's site/ under dev/, with a dev copy of every published script.
const crypto = require('node:crypto')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { RAW, TAG_LENGTH, MENU_BLOCK, mapPictures, pageOf, repoPicture, rewritePages } = require('./site-pages.js')
const { escapeHtml } = require('./lib/basics.js')
const { nameOf, versionConstant } = require('./script-registry.js')
const { VERSION_LINE } = require('./userscript-header.js')

const PROD_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/'
const DEV_PAGES = `${PROD_PAGES}dev/`
const DEV_RAW = RAW.replace(/main\/$/, 'dev/')
// A reference page named by a link is on dev until a promotion, so the dev site's links to the repo read dev (#2122).
const DEV_BLOB_FROM = 'github.com/chinstrap45/sudokupad-scripts/blob/main/'
const DEV_BLOB_TO = 'github.com/chinstrap45/sudokupad-scripts/blob/dev/'
const SUFFIX = ' (dev)'
const NOINDEX = '<meta name="robots" content="noindex">'
const HEADER = /^\/\/ ==UserScript==$[\s\S]*?^\/\/ ==\/UserScript==$/m
// The dev homepage's warning (Chris, 2026-12-19: the old dev page's sticker, in place of designer audit 3.4's one sentence; never "made for testing", which is not so).
const DEV_WARNING = '<p class="warning">⚠️ These scripts are in development: they can break at any time and change without notice. They aren\'t made or supported by SudokuPad or Logic Masters.</p>'
const SCRIPT_LINK = /^<link rel="alternate" href="([^"]*)">\n/gm
const MAIN = /<main\b[^>]*>/
// A script's entry on the homepage before the side menu (#1939): prod is built from a main that still has it until the next promotion.
const ROW = /[ \t]*<section class="row[\s\S]*?<\/section>\n?/g

const registryOf = (checkout) => require(path.resolve(checkout, 'script-registry.js'))

function onlyLine (text, line, what) {
  const found = [...text.matchAll(new RegExp(line, 'gm'))]
  if (found.length !== 1) throw new Error(`${what}: ${found.length} lines, not 1`)
  return found[0]
}

function rewriteLine (text, line, rewrite, what) {
  onlyLine(text, line, what)
  return text.replace(new RegExp(line, 'm'), rewrite)
}

// `nameVariable` is the constant holding the script's name: the Megapack's bundle holds a SCRIPT_NAME for each part, so it has its own, and only that one gets the suffix.
function devCopy (file, source, needsName, nameVariable = 'SCRIPT_NAME') {
  const header = HEADER.exec(source)
  if (header === null) throw new Error(`${file}: no ==UserScript== header`)
  let head = rewriteLine(header[0], '^(// @name[ \\t]+.*\\S)[ \\t]*$', `$1${SUFFIX}`, `${file}: @name`)
  for (const field of ['updateURL', 'downloadURL']) {
    head = rewriteLine(head, `^(// @${field}[ \\t]+).*$`, `$1${DEV_PAGES}${file}`, `${file}: @${field}`)
  }
  // A dev copy's homepage link opens the dev site's page: the prod site has no page for a DEV_SCRIPTS script, and main lacks a new one until a promotion.
  head = head.replace(new RegExp(`^(// @homepageURL[ \\t]+)${PROD_PAGES.replace(/[.]/g, '\\.')}`, 'm'), `$1${DEV_PAGES}`)
  const copy = source.replace(header[0], () => head)
  const declaration = `^[ \\t]*(?:const|var) ${nameVariable}\\b.*$`
  if (!needsName && !new RegExp(declaration, 'm').test(copy)) return copy
  return rewriteLine(copy, declaration, (line) => {
    const quoted = new RegExp(`^([ \\t]*(?:const|var) ${nameVariable} = (['"])(?:(?!\\2)[^\\\\])*)(\\2;?[ \\t]*)$`).exec(line)
    if (quoted === null) throw new Error(`${file}: ${nameVariable} is not a plain quoted string`)
    return `${quoted[1]}${SUFFIX}${quoted[3]}`
  }, `${file}: ${nameVariable}`)
}

// The fork's dev site should catch every puzzle link, so this copy also matches the public site; the dev address starts with the public one, hence the @exclude.
function penpaDevCopy (file, source, needsName, nameVariable) {
  const copy = devCopy(file, source, needsName, nameVariable)
  const [, fork] = onlyLine(copy, '^[ \\t]*(?:const|var) FORK_URL = "([^"]+)";?$', `${file}: FORK_URL`)
  const aimed = rewriteLine(copy, '^([ \\t]*(?:const|var) TARGET_URL = FORK_URL)(;?)$', '$1 + "dev/"$2', `${file}: TARGET_URL`)
  return rewriteLine(aimed, '^// @updateURL', `// @match        ${fork}*\n// @exclude      ${fork}dev/*\n$&`, `${file}: @updateURL`)
}

// The Megapack holds the redirect as a part, so its dev copy goes to the fork's dev site as the redirect's own does.
const DEV_COPIES = { 'penpa-redirect.user.js': penpaDevCopy, 'puzzle-megapack.user.js': (file, source, needsName) => penpaDevCopy(file, source, needsName, 'MEGAPACK_NAME') }
const devCopyOf = (file, source, needsName) => (DEV_COPIES[file] ?? devCopy)(file, source, needsName)

// A dev copy's number (#2123): the committed version with its patch raised by the commits that changed the built file, so it rises with each change between
// promotions, which raise no version, and stays put without one. Three parts, never more: Tampermonkey sorts 1.1.1.1.1 below 1.1.1.1.
function commitsTo (checkout, file) {
  const git = (...args) => execFileSync('git', args, { cwd: checkout, encoding: 'utf8' }).trim()
  return Number(git('rev-list', '--count', 'HEAD', '--', file))
}

function numbered (file, copy, count, constant) {
  const bumped = (major, minor, patch) => `${major}.${minor}.${Number(patch) + count}`
  const text = rewriteLine(copy, VERSION_LINE.source, (_, head, major, minor, patch, tail) => `${head}${bumped(major, minor, patch)}${tail}`, `${file}: @version`)
  const declaration = `^([ \\t]*(?:const|var) ${constant} = (['"]))(\\d+)\\.(\\d+)\\.(\\d+)(\\2;?[ \\t]*)$`
  const found = [...text.matchAll(new RegExp(declaration, 'gm'))]
  if (found.length > 1) throw new Error(`${file}: ${found.length} ${constant} lines, not 1`)
  return found.length === 0 ? text : text.replace(new RegExp(declaration, 'm'), (_, head, _quote, major, minor, patch, tail) => `${head}${bumped(major, minor, patch)}${tail}`)
}

const withoutMenuLines = (html, scripts) => html.replace(MENU_BLOCK, (menu) => menu.split('\n').filter((line) => !scripts.some((file) => line.includes(`href="${pageOf(file)}"`))).join('\n'))

function prodPage (html, devScripts) {
  const links = devScripts.map((file) => `${RAW}${file}`)
  const text = withoutMenuLines(html, devScripts)
    .replace(SCRIPT_LINK, (line, link) => links.includes(link) ? '' : line)
    .replace(ROW, (row) => links.some((link) => row.includes(`${link}"`)) ? '' : row)
  const problems = devScripts.filter((file) => text.includes(`/${file}"`)).map((file) => `names ${file}, a DEV_SCRIPTS script, outside its homepage <link>`)
  for (const file of devScripts) if (text.includes(`"${pageOf(file)}`)) problems.push(`links ${pageOf(file)}, the details page of ${file}, a DEV_SCRIPTS script, outside the side menu`)
  return { text, problems }
}

function devPage (html, files, name) {
  const home = name === 'index.html'
  if (home && !MAIN.test(html)) return { text: html, problems: ['has no <main> to put the dev warning in'] }
  let text = files.reduce((page, file) => page.replaceAll(`"${RAW}${file}"`, `"${file}"`), html).replaceAll(RAW, DEV_RAW).replaceAll(DEV_BLOB_FROM, DEV_BLOB_TO)
  if (!text.includes('<head>')) return { text, problems: ['has no <head> to take the noindex line'] }
  if (!text.includes(NOINDEX)) text = text.replace('<head>', `<head>\n${NOINDEX}`)
  if (home) text = text.replace(MAIN, (tag) => `${tag}\n  ${DEV_WARNING}`)
  return { text, problems: [] }
}

// Copies each picture to img/<blob hash>-<file name> beside the pages and points the page at it: a changed picture gets a new name, so no cache
// serves old bytes. A preview picture is fetched by a chat site, so its address is absolute.
function placePictures (html, checkout, to, pages) {
  const problems = []
  const text = mapPictures(html, (address, preview) => {
    const file = repoPicture(address)
    // Left as it is: until a promotion, prod is built from a main whose pages still name raw GitHub addresses (test/site.test.js refuses them in this checkout's site/).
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

// The `script` value of a change to every SudokuPad script.
const ALL_SCRIPTS = 'All SudokuPad scripts'

// changelog-history.json, newest first: [{ heading, scripts: [{ script, new, changes: [sentence] }] }] (docs/agents/site.md § The changelog page).
// Names are read from the checkout's own files: prod's page is built from what main publishes and calls it, not dev's.
function changelogSections (checkout, leaveOut) {
  const file = path.join(checkout, HISTORY_FILE)
  // main has none until the first promotion that ships it.
  const sections = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
  const files = new Map(registryOf(checkout).publishedScriptFiles().map((name) => [nameOf(fs.readFileSync(path.join(checkout, name), 'utf8')), name]))
  return sections.map(({ heading, scripts }) => {
    if (!heading) throw new Error(`${HISTORY_FILE}: a section has no heading`)
    const kept = scripts.filter(({ script }) => {
      if (script !== ALL_SCRIPTS && !files.has(script)) throw new Error(`${HISTORY_FILE}: "${script}" (${heading}) names no published script`)
      return !leaveOut.includes(files.get(script))
    })
    return { heading, scripts: kept }
  }).filter(({ scripts }) => scripts.length > 0)
}

// The side menu as the checkout's own homepage has it, with no line marked, since the changelog page is not in it. Undefined for a main
// from before the side menu (#1939), which has a row per script and whose style.css has no rules for the menu, until the next promotion;
// any other homepage without the block stops the build.
function menuOf (checkout, leaveOut) {
  const home = fs.readFileSync(path.join(checkout, 'site', 'index.html'), 'utf8')
  const menu = home.match(MENU_BLOCK)?.[0]
  if (menu === undefined) {
    if (home.search(ROW) !== -1) return undefined
    throw new Error(`site/index.html of ${checkout} has no <!-- menu --> block for the changelog page's side menu`)
  }
  return withoutMenuLines(menu.replace(' aria-current="page"', ''), leaveOut)
}

// The checkout's homepage's preview card: its picture and size, its alt text, the site name and the card kind. Empty for a main from before it.
const CARD_TAGS = /^<meta (?:property="og:(?:image|site_name)[^"]*"|name="twitter:card")[^>]*>\n/gm
function cardTagsOf (checkout) {
  const home = fs.readFileSync(path.join(checkout, 'site', 'index.html'), 'utf8')
  const tags = home.match(CARD_TAGS) ?? []
  // A homepage with a card the pattern misses (reformatted tags) would ship a changelog with no picture and fail nothing.
  if (tags.length === 0 && home.includes('og:image')) throw new Error(`site/index.html of ${checkout} has og:image tags that the changelog page's card pattern does not read`)
  return tags.join('')
}

// Built here and not kept in site/, which holds only pages a person writes.
function changelogPage (sections, menu, cardTags) {
  const list = ({ script, new: isNew, changes }) => `  <h3>${escapeHtml(script)}${isNew ? ' (new)' : ''}</h3>\n  <ul>\n${changes.map((change) => `    <li>${escapeHtml(change)}</li>\n`).join('')}  </ul>\n`
  const body = sections.length === 0
    ? '  <p>Nothing is listed here yet.</p>\n'
    : sections.map(({ heading, scripts }) => `  <h2>${escapeHtml(heading)}</h2>\n${scripts.map(list).join('')}`).join('')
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
<meta property="og:type" content="website">
<meta property="og:title" content="Changelog: ChinStrap's Puzzle Scripts">
<meta property="og:description" content="What changed in each script, newest first.">
${cardTags}<meta name="theme-color" content="#5f519e">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="Fredoka.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="Nunito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
</head>
${open}
  <h1>Changelog</h1>
${body}  <footer><a href="https://github.com/chinstrap45/sudokupad-scripts">Source on GitHub</a><br>Questions, bugs or suggestions? Message me on Discord: <a href="https://discord.com/users/184770560356646923">@ChinStrap</a></footer>${close}
</body>
</html>
`
}

function buildSite (prod, dev, out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`)
  const { OTHER_SITE_SCRIPTS, publishedScriptFiles } = registryOf(dev)
  const prodDevScripts = registryOf(prod).DEV_SCRIPTS
  const files = publishedScriptFiles()
  // A shallow clone counts too few commits, so a dev copy's number would fall and Tampermonkey would stop updating it.
  if (execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: dev, encoding: 'utf8' }).trim() !== 'false') throw new Error(`${dev} is a shallow clone: a dev copy's number counts its commits, so fetch the full history`)
  // Every copy is made before anything is written, so a script that stops the build leaves no half-built folder.
  const copies = files.map((file) => [file, numbered(file, devCopyOf(file, fs.readFileSync(path.join(dev, file), 'utf8'), !OTHER_SITE_SCRIPTS.includes(file)), commitsTo(dev, file), versionConstant(file))])
  copySite(prod, out, PROD_PAGES, (html) => prodPage(html, prodDevScripts), prodDevScripts.map(pageOf))
  copySite(dev, path.join(out, 'dev'), DEV_PAGES, (html, name) => devPage(html, files, name))
  // Its preview picture is the homepage's, so it is placed as the homepage's is.
  const writeChangelog = (checkout, to, pages, html) => {
    const placed = placePictures(html, checkout, to, pages)
    if (placed.problems.length) throw new Error(`changelog.html: ${placed.problems.join('\n')}`)
    fs.writeFileSync(path.join(to, 'changelog.html'), placed.text)
  }
  writeChangelog(prod, out, PROD_PAGES, changelogPage(changelogSections(prod, prodDevScripts), menuOf(prod, prodDevScripts), cardTagsOf(prod)))
  writeChangelog(dev, path.join(out, 'dev'), DEV_PAGES, devPage(changelogPage(changelogSections(dev, []), menuOf(dev, []), cardTagsOf(dev)), files, 'changelog.html').text)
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

module.exports = { devCopyOf, DEV_WARNING }
