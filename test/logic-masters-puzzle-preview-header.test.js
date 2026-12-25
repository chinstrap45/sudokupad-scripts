'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'src', 'logic-masters-puzzle-preview', 'header.txt'), 'utf8')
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

test('the preview does not run on the comments-on-my-puzzles page, with or without a query string', () => {
  assert.equal(runsOn(`${PORTAL}Eigene/kommentare.php`), false)
  assert.equal(runsOn(`${PORTAL}Eigene/kommentare.php?seite=2`), false)
})

test('the preview still runs on the rest of the portal, the rest of Statistik included', () => {
  assert.equal(runsOn(`${PORTAL}Suche/erweitert.php`), true)
  assert.equal(runsOn(`${PORTAL}Statistik/rangliste.php`), true)
  assert.equal(runsOn(`${PORTAL}Eigene/raetsel.php`), true)
})

test('the preview does not run on a puzzle page', () => {
  assert.equal(runsOn(`${PORTAL}Raetsel/zeigen.php?id=1`), false)
})
