'use strict'
// Penpa+ Redirect run on a page as the browser runs it: a link in, the address it moves the page to out, or null when it leaves the page alone.
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { compareVersions, headerField, headerVersion } = require('../userscript-header.js')
const { scriptFromSrc } = require('./script-from-src.js')

const PENPA = 'https://swaroopg92.github.io/penpa-edit/'
const ZWEGNER = 'https://zwegner.github.io/penpa-edit/'
const FORK = 'https://chinstrap45.github.io/penpa-edit/'
const FILE = 'penpa-redirect.user.js'

function redirectOf (href) {
  let target = null
  vm.runInNewContext(fs.readFileSync(scriptFromSrc(FILE), 'utf8'), { document: {}, location: { href, replace: (url) => { target = url } } })
  return target
}

describe('Penpa+ Redirect', () => {
  it('sends a solve link to solve.html, keeping its # data byte for byte', () => {
    assert.equal(redirectOf(PENPA + 'index.html#m=solve&p=abc%2Fdef'), FORK + 'solve.html#m=solve&p=abc%2Fdef')
  })

  it('sends a solve link on the bare page to solve.html', () => {
    assert.equal(redirectOf(PENPA + '#m=solve&p=abc%2Fdef'), FORK + 'solve.html#m=solve&p=abc%2Fdef')
  })

  it('sends a ?-style solve link to solve.html, keeping its query', () => {
    assert.equal(redirectOf(PENPA + '?m=solve&p=abc'), FORK + 'solve.html?m=solve&p=abc')
  })

  it('keeps an edit link on the same path', () => {
    assert.equal(redirectOf(PENPA + '#m=edit&p=abc'), FORK + '#m=edit&p=abc')
    assert.equal(redirectOf(PENPA + 'index.html#m=edit&p=abc'), FORK + 'index.html#m=edit&p=abc')
  })

  it('keeps a link with no m= on the same path, query and # data kept', () => {
    assert.equal(redirectOf(PENPA + 'index.html?x=1#p=abc'), FORK + 'index.html?x=1#p=abc')
  })

  it('sends the bare page to the bare page', () => {
    assert.equal(redirectOf(PENPA), FORK)
  })

  it('does not take m=solvex or a p= value containing m=solve for a solve link', () => {
    assert.equal(redirectOf(PENPA + '#m=solvex&p=abc'), FORK + '#m=solvex&p=abc')
    assert.equal(redirectOf(PENPA + '#m=edit&p=xm=solve'), FORK + '#m=edit&p=xm=solve')
  })

  it('leaves a link carrying the Penpa+ button\'s mark where it is, whichever page and part holds it', () => {
    for (const origin of [PENPA, ZWEGNER]) {
      for (const tail of ['#m=edit&p=abc&l=solvedup&ui=penpa', 'index.html#m=solve&p=abc&ui=penpa', '?m=solve&p=abc&ui=penpa', '?ui=penpa&m=edit&p=abc']) {
        assert.equal(redirectOf(origin + tail), null, tail)
      }
    }
  })

  it('still sends a link whose ui is another value, or whose p= value only contains the mark', () => {
    assert.equal(redirectOf(PENPA + '#m=edit&p=abc&ui=penpax'), FORK + '#m=edit&p=abc&ui=penpax')
    assert.equal(redirectOf(PENPA + '#m=edit&p=xui=penpa'), FORK + '#m=edit&p=xui=penpa')
  })

  it('sends a link to Zach Wegner\'s copy where the same Penpa+ link would go, data unchanged', () => {
    for (const tail of ['index.html#m=solve&p=abc%2Fdef', '#m=solve&p=abc', '?m=solve&p=abc', '#m=edit&p=abc', 'index.html?x=1#p=abc', '']) {
      assert.equal(redirectOf(ZWEGNER + tail), redirectOf(PENPA + tail), tail)
    }
    assert.equal(redirectOf(ZWEGNER + '#m=solve&p=abc'), FORK + 'solve.html#m=solve&p=abc')
  })

  it('leaves another path of those sites alone', () => {
    assert.equal(redirectOf('https://zwegner.github.io/other/#m=solve&p=abc'), null)
  })

  it('leaves ChinStrap\'s version alone, solve.html and index.html both', () => {
    assert.equal(redirectOf(FORK + 'solve.html#m=solve&p=abc'), null)
    assert.equal(redirectOf(FORK + 'index.html#m=solve&p=abc'), null)
  })
})

describe('Penpa+ Redirect\'s header', () => {
  const header = fs.readFileSync(path.join(__dirname, '..', 'src', 'penpa-redirect', 'header.txt'), 'utf8')

  // Tampermonkey knows a script by its @namespace and @name: another of either installs as a second script beside the copy from penpa-edit.
  it('keeps the @name and @namespace the copies installed from penpa-edit have, at a version above their last', () => {
    assert.equal(headerField(header, 'name'), 'Penpa+ to ChinStrap')
    assert.equal(headerField(header, 'namespace'), 'https://github.com/chinstrap45/penpa-edit')
    assert.ok(compareVersions(headerVersion(header), '1.5.0') > 0, `${headerVersion(header)} is not above 1.5.0`)
  })

  it('runs at document start on Penpa+ and on Zach Wegner\'s copy, and nowhere else', () => {
    assert.deepEqual([...header.matchAll(/^\/\/ @match\s+(.*)$/gm)].map((m) => m[1]), [PENPA + '*', ZWEGNER + '*'])
    assert.equal(headerField(header, 'run-at'), 'document-start')
  })
})
