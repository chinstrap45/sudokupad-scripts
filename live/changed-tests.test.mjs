// Blind to the live files themselves: which tests of a real one run is the repeat run's own log to show (live/repeat-changed.mjs).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { changedTests } from './changed-tests.mjs'

const FILE = `import { describe, it, before } from 'node:test'
import { open } from './page.mjs'
const helper = () => 1
describe('alone', () => {
  it('one', () => { helper() })
  it('two', () => { open() })
})
describe('shared', () => {
  let p
  before(async () => { p = await open() })
  it('first', () => { p.a() })
  it('second', () => { p.b() })
  describe('inner', () => {
    it('third', () => { p.c() })
    it('fourth', () => { p.d() })
  })
  it('last', () => { p.e() })
})
for (const mode of ['x', 'y']) {
  describe(\`mode \${mode} (1)\`, () => { it('five ' + mode, () => {}) })
}
`
const edited = (...pairs) => {
  let text = FILE
  for (const [from, to] of pairs) {
    assert.equal(text.split(from).length, 2, from)
    text = text.replace(from, () => to)
  }
  return changedTests(FILE, text)
}
const PATHS = ['alone one', 'alone two', 'shared first', 'shared second', 'shared inner third', 'shared inner fourth', 'shared last', 'mode x (1) five x', 'mode y (1) five y']
const matching = (patterns, more) => [...PATHS, ...more].filter((path) => patterns.some((pattern) => new RegExp(pattern).test(path)))
// The paths a change judges and the ones it runs beside them, or 'whole file'.
const chosen = (choice, ...more) => choice && (choice.only === null ? 'whole file' : { judged: matching(choice.judged, more), only: matching(choice.only, more) })
const just = (...paths) => ({ judged: paths, only: paths })

describe('changedTests', () => {
  it('is the whole file for a new one', () => {
    assert.deepEqual(changedTests(null, FILE), { judged: ['[\\s\\S]*'], only: null, share: 1 })
  })

  it('is null when nothing but comments, spacing or a removed test changed', () => {
    assert.equal(changedTests(FILE, FILE), null)
    assert.equal(edited(["it('one', () => { helper() })", "// why\n  it('one', () => {\n    helper()\n  })"]), null)
    assert.equal(edited(["  it('two', () => { open() })\n", '']), null)
  })

  it('is the edited test, and a new one, alone', () => {
    assert.deepEqual(chosen(edited(['{ helper() }', '{ helper(); helper() }'])), just('alone one'))
    assert.deepEqual(chosen(edited(["  it('two'", "  it('new', () => {})\n  it('two'"]), 'alone new'), just('alone new'))
    assert.equal(edited(['{ helper() }', '{ helper(); helper() }']).share, 1 / 8)
  })

  it('runs the tests above a changed one too when a `let` stands above them, and judges only the changed one', () => {
    assert.deepEqual(chosen(edited(['p.b()', 'p.bb()'])), { judged: ['shared second'], only: ['shared first', 'shared second'] })
    const fourth = edited(['p.d()', 'p.dd()'])
    assert.deepEqual(chosen(fourth), { judged: ['shared inner fourth'], only: ['shared first', 'shared second', 'shared inner third', 'shared inner fourth'] })
    assert.equal(fourth.share, 4 / 8)
  })

  it('is every test of a new or renamed describe', () => {
    assert.deepEqual(chosen(edited(["describe('alone'", "describe('renamed'"]), 'renamed one', 'renamed two'), just('renamed one', 'renamed two'))
  })

  it('is the whole file when a helper, a hook, an import\'s source or a loop\'s table changed', () => {
    for (const change of /** @type {[string, string][]} */ ([
      ['helper = () => 1', 'helper = () => 2'], ['p = await open()', 'p = await open(1)'], ["'./page.mjs'", "'./other.mjs'"], ["['x', 'y']", "['x']"], ["describe('alone', ", "describe('alone', { concurrency: false }, "], ['  before(async () => { p = await open() })\n', '']
    ])) assert.equal(chosen(edited(change)), 'whole file', change[1])
  })

  it('is only the tests that use it for a new import or helper, and the whole file when an older line already used its name or it runs something', () => {
    const uses = /** @type {[string, string]} */ (['{ helper() }', '{ more() }'])
    assert.deepEqual(chosen(edited(["{ open } from './page.mjs'", "{ open, more } from './page.mjs'"], uses)), just('alone one'))
    assert.deepEqual(chosen(edited(['const helper', 'const more = () => open(1)\nconst helper'], uses)), just('alone one'))
    assert.equal(chosen(edited(['  let p\n', '  let p\n  const helper = () => 2\n'])), 'whole file')
    assert.equal(chosen(edited(['const helper', 'const more = open()\nconst helper'], uses)), 'whole file')
  })

  it('matches a title made when the file runs, and reads what is special in a pattern as itself', () => {
    assert.deepEqual(chosen(edited(["'five ' + mode, () => {}", "'five ' + mode, () => { open() }"]), 'mode x 1 five x'), just('mode x (1) five x', 'mode y (1) five y'))
  })
})
