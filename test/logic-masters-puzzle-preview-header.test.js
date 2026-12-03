'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { headerField } = require('../userscript-header.js')

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'logic-masters-puzzle-preview.user.js'), 'utf8')
const header = SOURCE.slice(0, SOURCE.indexOf('// ==/UserScript=='))
const patterns = (field) => [...header.matchAll(new RegExp(`^// @${field}\\s+(\\S+)\\s*$`, 'gm'))].map((m) => m[1])
// Tampermonkey's glob: `*` is any text, every other character is itself.
const matches = (pattern, url) => new RegExp(`^${pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(url)
const runsOn = (url) => patterns('match').some((p) => matches(p, url)) && !patterns('exclude').some((p) => matches(p, url))
const PORTAL = 'https://logic-masters.de/Raetselportal/'

test('the preview does not run on the statistics overview, with or without a query string', () => {
  assert.equal(runsOn(`${PORTAL}Statistik/uebersicht.php`), false)
  assert.equal(runsOn(`${PORTAL}Statistik/uebersicht.php?suchliste=beobachtung`), false)
})

test('the preview still runs on the rest of the portal, the rest of Statistik included', () => {
  assert.equal(runsOn(`${PORTAL}Suche/erweitert.php`), true)
  assert.equal(runsOn(`${PORTAL}Statistik/rangliste.php`), true)
})

test('the preview does not run on a puzzle page', () => {
  assert.equal(runsOn(`${PORTAL}Raetsel/zeigen.php?id=1`), false)
})

test('the header links the home page and the issues as support, and claims no license', () => {
  assert.equal(headerField(header, 'homepageURL'), 'https://chinstrap45.github.io/sudokupad-scripts/')
  assert.equal(headerField(header, 'supportURL'), 'https://github.com/chinstrap45/sudokupad-scripts/issues')
  assert.throws(() => headerField(header, 'license'), /has no @license header/) // juggler, who wrote the first version, gave none
})
