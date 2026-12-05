'use strict'
// Writes the folder GitHub Pages deploys: node build-site.js <prod checkout> <dev checkout> <out folder>
// prod's site/ at the root without any DEV_SCRIPTS entry, and under dev/ dev's site/ with a dev copy of every published script (#1529).
const fs = require('node:fs')
const path = require('node:path')
const { RAW } = require('./tag-pictures.js')
const { rewritePages } = require('./site-pages.js')

const DEV_RAW = RAW.replace(/main\/$/, 'dev/')
const DEV_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/dev/'
const SUFFIX = ' (dev)'
const NOINDEX = '<meta name="robots" content="noindex">'
const HEADER = /^\/\/ ==UserScript==$[\s\S]*?^\/\/ ==\/UserScript==$/m
const WARNING = /[ \t]*<p class="warning">[\s\S]*?<\/p>\n?/
// What the dev homepage says instead of prod's warning box (designer audit 3.4, Chris, 2026-12-05). It goes under the title, inside the
// title's card, since text where the box was would sit on the page's stripes.
const DEV_NOTE = '<p class="lede" style="margin-bottom:.5rem">Not on the homepage yet: these can change or break without notice.</p>'
const ROW = /[ \t]*<section class="row[\s\S]*?<\/section>\n?/g

const registryOf = (checkout) => require(path.resolve(checkout, 'script-registry.js'))

// `text` with the one line `line` matches rewritten by `rewrite`. Any other count of such lines stops the build.
function rewriteLine (text, line, rewrite, what) {
  const found = text.match(new RegExp(line, 'gm')) ?? []
  if (found.length !== 1) throw new Error(`${what}: ${found.length} lines, not 1`)
  return text.replace(new RegExp(line, 'm'), rewrite)
}

function devCopy (file, source, needsName) {
  const header = HEADER.exec(source)
  if (header === null) throw new Error(`${file}: no ==UserScript== header`)
  let head = rewriteLine(header[0], '^(// @name[ \\t]+.*\\S)[ \\t]*$', `$1${SUFFIX}`, `${file}: @name`)
  for (const field of ['updateURL', 'downloadURL']) {
    head = rewriteLine(head, `^(// @${field}[ \\t]+).*$`, `$1${DEV_PAGES}${file}`, `${file}: @${field}`)
  }
  const copy = source.replace(header[0], () => head)
  const declaration = '^[ \\t]*const SCRIPT_NAME\\b.*$'
  if (!needsName && !new RegExp(declaration, 'm').test(copy)) return copy
  return rewriteLine(copy, declaration, (line) => {
    const quoted = /^([ \t]*const SCRIPT_NAME = '[^'\\]*)('[ \t]*)$/.exec(line)
    if (quoted === null) throw new Error(`${file}: SCRIPT_NAME is not a plain quoted string`)
    return `${quoted[1]}${SUFFIX}${quoted[2]}`
  }, `${file}: SCRIPT_NAME`)
}

function prodPage (html, devScripts) {
  const links = devScripts.map((file) => `${RAW}${file}"`)
  const text = html.replace(ROW, (row) => links.some((link) => row.includes(link)) ? '' : row)
  const problems = devScripts.filter((file) => text.includes(`/${file}"`)).map((file) => `names ${file}, a DEV_SCRIPTS script, outside a homepage row`)
  return { text, problems }
}

function devPage (html, files, name) {
  const home = name === 'index.html'
  if (home && !WARNING.test(html)) return { text: html, problems: ['has no warning box to take out'] }
  if (home && !html.includes('</h1>')) return { text: html, problems: ['has no title to put the dev sentence under'] }
  let text = files.reduce((page, file) => page.replaceAll(`"${RAW}${file}"`, `"${file}"`), html).replaceAll(RAW, DEV_RAW)
  if (!text.includes('<head>')) return { text, problems: ['has no <head> to take the noindex line'] }
  if (!text.includes(NOINDEX)) text = text.replace('<head>', `<head>\n${NOINDEX}`)
  if (home) text = text.replace(WARNING, '').replace('</h1>', `</h1>\n    ${DEV_NOTE}`)
  return { text, problems: [] }
}

function copySite (checkout, to, rewrite) {
  fs.cpSync(path.join(checkout, 'site'), to, { recursive: true })
  const problems = rewritePages(to, rewrite)
  if (problems.length) throw new Error(problems.join('\n'))
}

function buildSite (prod, dev, out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`)
  const { OTHER_SITE_SCRIPTS, publishedScriptFiles } = registryOf(dev)
  const files = publishedScriptFiles()
  // Every copy is made before anything is written, so a script that stops the build leaves no half-built folder.
  const copies = files.map((file) => [file, devCopy(file, fs.readFileSync(path.join(dev, file), 'utf8'), !OTHER_SITE_SCRIPTS.includes(file))])
  copySite(prod, out, (html) => prodPage(html, registryOf(prod).DEV_SCRIPTS))
  copySite(dev, path.join(out, 'dev'), (html, name) => devPage(html, files, name))
  for (const [file, copy] of copies) fs.writeFileSync(path.join(out, 'dev', file), copy)
}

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
