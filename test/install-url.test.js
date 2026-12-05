'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { scriptFiles, scriptSource, guardId } = require('../script-registry.js')
const { loadLib } = require('./load-lib.js')

const { installUrl } = loadLib(['sudokupad'], ['installUrl'])

test('the notice bar\'s Check for an update opens each script\'s own @downloadURL', () => {
  for (const file of scriptFiles()) {
    const source = scriptSource(file)
    assert.equal(installUrl(guardId(source)), /^\/\/ @downloadURL\s+(\S+)$/m.exec(source)?.[1], file)
  }
})
