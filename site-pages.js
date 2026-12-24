'use strict'
// What the site's tools share: the walk over the pages of site/, a script's own page, the side menu's block, how a page addresses a picture of this repo, and RAW.
const fs = require('node:fs')
const path = require('node:path')

const SITE_DIR = path.join(__dirname, 'site')
// Where installed copies and the site's install links load a script from.
const RAW = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/'

// A script's own details page: details pages are named for their script's file.
const pageOf = (file) => file.replace(/\.user\.js$/, '.html')
// The side menu's block, which sync-menu.js writes with one script to a line; its group is the block's indent.
const MENU_BLOCK = /^([ \t]*)<!-- menu -->\n[\s\S]*?\n[ \t]*<!-- \/menu -->/gm

// A page of site/ names a picture by its path in the repo, so it shows when opened from the checkout; build-site.js renames it.
const FROM_SITE = '../'
// How much of a picture's git blob hash its built name carries.
const TAG_LENGTH = 7
const pictureAddress = (file) => `${FROM_SITE}${file}`
const repoPicture = (address) => address.startsWith(FROM_SITE) ? address.slice(FROM_SITE.length) : null

const COMMENT = /(<!--[\s\S]*?-->)/
const PICTURE_ADDRESS = /(<(?:img|source)\b[^>]*?\b(?:src|srcset)="|<meta property="og:image" content=")([^"]*)"/g

// Every picture address of a page replaced by to(address, preview), `preview` true for the og:image one. Comments are left alone: a
// commented-out picture may name a file that no longer exists.
const mapPictures = (html, to) => html.split(COMMENT).map((part, i) =>
  i % 2 ? part : part.replace(PICTURE_ADDRESS, (_, head, address) => `${head}${to(address, head.startsWith('<meta'))}"`)).join('')

const picturesOn = (html) => {
  const found = []
  mapPictures(html, (address) => { found.push(address); return address })
  return found
}

const rewritePages = (dir, rewrite) => fs.readdirSync(dir).filter(f => f.endsWith('.html')).flatMap(name => {
  const page = path.join(dir, name)
  const html = fs.readFileSync(page, 'utf8')
  const { text, problems } = rewrite(html, name)
  if (text !== html) fs.writeFileSync(page, text)
  return problems.map(problem => `${name}: ${problem}`)
})

const runOnSite = (rewrite) => {
  const problems = rewritePages(SITE_DIR, rewrite)
  for (const problem of problems) console.error(problem)
  if (problems.length) process.exitCode = 1
}

module.exports = { SITE_DIR, RAW, TAG_LENGTH, MENU_BLOCK, pageOf, pictureAddress, repoPicture, mapPictures, picturesOn, rewritePages, runOnSite }
