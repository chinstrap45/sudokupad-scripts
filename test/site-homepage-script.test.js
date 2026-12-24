'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { existsSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const SITE = join(__dirname, '..', 'site')

// Enough of a page to run site/homepage.js as it ships. Blind to a real browser: a drag and a key on the divider are
// live/site-slideshow.live.mjs's.
const runHomepage = (hash) => {
  const went = []
  const style = {}
  const range = { value: '34', addEventListener: (type, handler) => { range[type] = handler } }
  const compare = { style: { setProperty: (name, value) => { style[name] = value } }, querySelector: () => range }
  const location = { hash, replace: (to) => went.push(to) }
  vm.runInNewContext(readFileSync(join(SITE, 'homepage.js'), 'utf8'), { document: { querySelector: () => compare }, location })
  return { went, style, range }
}

// penpa-edit's Settings links #penpa-redirect, and installed copies of Puzzle History link #puzzle-history.
test("the homepage's two old addresses lead to those scripts' pages, and no other address leaves it", () => {
  for (const [hash, page] of [['#puzzle-history', 'puzzle-history.html'], ['#penpa-redirect', 'penpa-redirect.html']]) {
    assert.deepEqual(runHomepage(hash).went, [page])
    assert.ok(existsSync(join(SITE, page)), page)
  }
  for (const hash of ['', '#', '#constructor', '#dark-page']) assert.deepEqual(runHomepage(hash).went, [], hash)
})

test('moving the divider moves where the second picture starts', () => {
  const { style, range } = runHomepage('')
  range.value = '71'
  range.input()
  assert.deepEqual(style, { '--at': '71%' })
})
