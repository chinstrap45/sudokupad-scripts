'use strict'
// Writes the folder GitHub Pages deploys: node build-site.js <prod checkout> <dev checkout> <out folder>
// prod's site/ at the root without any DEV_SCRIPTS entry, and under dev/ dev's site/ with a dev copy of every published script (#1529).
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { RAW, TAG_LENGTH, mapPictures, repoPicture, rewritePages } = require('./site-pages.js')

const PROD_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/'
const DEV_PAGES = `${PROD_PAGES}dev/`
const DEV_RAW = RAW.replace(/main\/$/, 'dev/')
const SUFFIX = ' (dev)'
const NOINDEX = '<meta name="robots" content="noindex">'
const HEADER = /^\/\/ ==UserScript==$[\s\S]*?^\/\/ ==\/UserScript==$/m
// The dev homepage's warning sticker, a box of its own under the title's card with a caution-tape edge (Chris, 2026-12-19, bringing
// back the old dev page's sticker in place of designer audit 3.4's one sentence; no "made for testing", which is not so).
const DEV_WARNING = '<p class="warning">⚠️ These scripts are in development: they can break at any time and change without notice. They aren\'t made or supported by SudokuPad or Logic Masters.</p>'
const ROW = /[ \t]*<section class="row[\s\S]*?<\/section>\n?/g

const registryOf = (checkout) => require(path.resolve(checkout, 'script-registry.js'))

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
  const declaration = '^[ \\t]*(?:const|var) SCRIPT_NAME\\b.*$'
  if (!needsName && !new RegExp(declaration, 'm').test(copy)) return copy
  return rewriteLine(copy, declaration, (line) => {
    const quoted = /^([ \t]*(?:const|var) SCRIPT_NAME = (['"])[^'"\\]*)(\2;?[ \t]*)$/.exec(line)
    if (quoted === null) throw new Error(`${file}: SCRIPT_NAME is not a plain quoted string`)
    return `${quoted[1]}${SUFFIX}${quoted[3]}`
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
  if (home && !html.includes('</header>')) return { text: html, problems: ['has no header to put the dev warning under'] }
  let text = files.reduce((page, file) => page.replaceAll(`"${RAW}${file}"`, `"${file}"`), html).replaceAll(RAW, DEV_RAW)
  if (!text.includes('<head>')) return { text, problems: ['has no <head> to take the noindex line'] }
  if (!text.includes(NOINDEX)) text = text.replace('<head>', `<head>\n${NOINDEX}`)
  if (home) text = text.replace('</header>', `</header>\n  ${DEV_WARNING}`)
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

function copySite (checkout, to, pages, rewrite) {
  fs.cpSync(path.join(checkout, 'site'), to, { recursive: true })
  const problems = rewritePages(to, (html, name) => {
    const page = rewrite(html, name)
    // After the rewrite, so a picture of an entry it took off the page is not copied.
    const placed = placePictures(page.text, checkout, to, pages)
    return { text: placed.text, problems: [...page.problems, ...placed.problems] }
  })
  if (problems.length) throw new Error(problems.join('\n'))
}

function buildSite (prod, dev, out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error(`${out} is not empty`)
  const { OTHER_SITE_SCRIPTS, publishedScriptFiles } = registryOf(dev)
  const files = publishedScriptFiles()
  // Every copy is made before anything is written, so a script that stops the build leaves no half-built folder.
  const copies = files.map((file) => [file, devCopy(file, fs.readFileSync(path.join(dev, file), 'utf8'), !OTHER_SITE_SCRIPTS.includes(file))])
  copySite(prod, out, PROD_PAGES, (html) => prodPage(html, registryOf(prod).DEV_SCRIPTS))
  copySite(dev, path.join(out, 'dev'), DEV_PAGES, (html, name) => devPage(html, files, name))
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
