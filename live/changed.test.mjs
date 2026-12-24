import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { changedPaths, commentOnlyPaths, HELPER_LIMIT, isAbsent, isCommentOnly, libImportersOf, liveFilesIn, NO_LIVE_DIRS, NO_LIVE_FILES, plan, planFor, reachOf, referencesOf, runLiveFiles, selectLiveFiles } from './changed.mjs'

// The two tables of every script: a slice selects the top-level live files for one (#1276), and the local gate leaves it out (#1932).
const TABLES = ['live/scripts.mjs', 'live/all-scripts.mjs']

// A selection's files and what widened it, without the notes the printed line reads.
const filesOnly = ({ files, widenedBy }) => ({ files, widenedBy })

describe('referencesOf', () => {
  it('reads every relative path written as a string: import, require, createRequire and new URL alike', () => {
    const source = [
      "import { a } from './a.mjs'",
      "const { b } = createRequire(import.meta.url)('../../b.user.js')",
      "readFileSync(new URL('./puzzle-url.txt', import.meta.url), 'utf8')",
      'const t = `./not-${x}.mjs`', // eslint-disable-line no-template-curly-in-string -- the source under test holds a template literal as text
      "const bare = 'node:fs'",
      "scriptSource('dark-page.user.js')"
    ].join('\n')
    assert.deepEqual(referencesOf(source), ['./a.mjs', '../../b.user.js', './puzzle-url.txt'])
  })
})

describe('isAbsent', () => {
  it('is true for the errors that mean the file is not there, and false for any other, which must not read as absent', () => {
    for (const code of ['ENOENT', 'ENOTDIR', 'EISDIR']) assert.equal(isAbsent({ code }), true, code)
    for (const code of ['EACCES', 'EMFILE', 'EIO', undefined]) assert.equal(isAbsent({ code }), false, String(code))
  })
})

describe('reachOf', () => {
  const files = {
    'live/a.live.mjs': "import { x } from './lib/x.mjs'\nimport './table.mjs'\nconst s = require('../b.user.js')\nnew URL('./data.txt', import.meta.url)",
    'live/table.mjs': "scriptSource('t.user.js')",
    't.user.js': '',
    'live/lib/x.mjs': "import { y } from '../../deep/y.js'\nscriptSource('c.user.js')",
    'deep/y.js': "import './z.mjs'",
    'deep/z.mjs': '',
    'b.user.js': "import './only-from-the-script.mjs'",
    'c.user.js': '',
    'only-from-the-script.mjs': '',
    'live/data.txt': "import './only-from-the-data.mjs'",
    'live/only-from-the-data.mjs': '',
    'live/loop.live.mjs': "import './loop.live.mjs'"
  }
  const read = (path) => files[path] ?? null
  const reach = reachOf(['live/a.live.mjs', 'live/loop.live.mjs'], read)

  it('follows a relative reference through every file it reaches, however deep', () => {
    assert.deepEqual([...reach.get('live/a.live.mjs')].sort(), ['b.user.js', 'deep/y.js', 'deep/z.mjs', 'live/a.live.mjs', 'live/data.txt', 'live/lib/x.mjs', 'live/table.mjs'])
  })

  it('reads no further into a script or a data file, though each names a file that exists, and ends on a loop', () => {
    assert.ok(!reach.get('live/a.live.mjs').has('only-from-the-script.mjs'))
    assert.ok(!reach.get('live/a.live.mjs').has('live/only-from-the-data.mjs'))
    assert.deepEqual([...reach.get('live/loop.live.mjs')], ['live/loop.live.mjs'])
  })

  it('leaves out a reference to a file that is not there', () => {
    assert.ok(!reachOf(['live/q.live.mjs'], (path) => path === 'live/q.live.mjs' ? "import './gone.mjs'" : null).get('live/q.live.mjs').has('live/gone.mjs'))
  })

  it('lets a read error other than not-found out, rather than dropping the reference', () => {
    assert.throws(() => reachOf(['live/q.live.mjs'], () => { throw Object.assign(new Error('denied'), { code: 'EACCES' }) }), /denied/)
  })
})

describe('selectLiveFiles', () => {
  const liveFiles = ['live/startup.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/pen-tool-extras/pen-two.live.mjs', 'live/dark-page/dark.live.mjs', 'live/site-slideshow.live.mjs', 'live/logic-masters-puzzle-preview/lm.live.mjs']
  const reach = new Map(liveFiles.map((f) => [f, new Set(['live/session.mjs'])]))
  reach.get('live/dark-page/dark.live.mjs').add('live/dark-page/dark-fixtures.mjs')
  reach.get('live/startup.live.mjs').add('script-registry.js')
  reach.get('live/pen-tool-extras/pen.live.mjs').add('dark-page.user.js')
  const full = (changed, more = {}) => selectLiveFiles({ changed, liveFiles, reach, ...more })
  const select = (...changed) => filesOnly(full(changed))

  it('selects a changed live file, and nothing for a deleted one', () => {
    assert.deepEqual(select('live/startup.live.mjs'), { files: ['live/startup.live.mjs'], widenedBy: null })
    assert.deepEqual(select('live/gone.live.mjs'), { files: [], widenedBy: null })
  })

  it('selects a changed script\'s own live folder and no top-level file, nor a suite that names the script (#1932)', () => {
    assert.deepEqual(select('pen-tool-extras.user.js').files, ['live/pen-tool-extras/pen-two.live.mjs', 'live/pen-tool-extras/pen.live.mjs'])
    assert.deepEqual(select('dark-page.user.js').files, ['live/dark-page/dark.live.mjs'])
  })

  it('selects only the folder of a script that is not a SudokuPad one, and nothing for the frozen handover', () => {
    assert.deepEqual(select('logic-masters-puzzle-preview.user.js'), { files: ['live/logic-masters-puzzle-preview/lm.live.mjs'], widenedBy: null })
    assert.deepEqual(select('color-by-digit.user.js'), { files: [], widenedBy: null })
  })

  it('selects the live files whose references reach a changed helper, however deep', () => {
    assert.deepEqual(select('live/dark-page/dark-fixtures.mjs').files, ['live/dark-page/dark.live.mjs'])
    assert.deepEqual(select('script-registry.js').files, ['live/startup.live.mjs'])
  })

  it('selects no importer of a helper more than the limit import, and names the helper with its count (#1932)', () => {
    assert.deepEqual(full(['live/session.mjs'], { helperLimit: 5 }), { files: [], widenedBy: null, leftOut: [{ path: 'live/session.mjs', importers: 6 }], commentOnly: [] })
    assert.deepEqual(full(['live/session.mjs'], { helperLimit: 6 }).files, [...liveFiles].sort())
  })

  it('has a limit of ten importers: ten are selected and eleven are left out', () => {
    assert.equal(HELPER_LIMIT, 10)
    const files = Array.from({ length: 11 }, (_, i) => `live/f${i}.live.mjs`)
    const pick = (count) => selectLiveFiles({ changed: ['live/h.mjs'], liveFiles: files, reach: new Map(files.map((f, i) => [f, new Set(i < count ? ['live/h.mjs'] : [])])) })
    assert.equal(pick(10).files.length, 10)
    assert.deepEqual(pick(11).leftOut, [{ path: 'live/h.mjs', importers: 11 }])
  })

  it('leaves a script table\'s importers out the same way, and takes a script\'s folder from its own change (#1932)', () => {
    const tableReach = new Map(liveFiles.map((f) => [f, new Set(TABLES)]))
    const pick = (changed, more) => selectLiveFiles({ changed, liveFiles, reach: tableReach, helperLimit: 2, ...more })
    for (const table of TABLES) assert.deepEqual(pick([table]).files, [], table)
    assert.deepEqual(pick(['live/scripts.mjs', 'pen-tool-extras.user.js']).files, ['live/pen-tool-extras/pen-two.live.mjs', 'live/pen-tool-extras/pen.live.mjs'])
  })

  it('skips a path in the comment-only set, names it, and does not widen for it (#1932)', () => {
    const { files, commentOnly, widenedBy } = full(['pen-tool-extras.user.js', 'surprise.txt'], { commentOnly: new Set(['pen-tool-extras.user.js', 'surprise.txt']) })
    assert.deepEqual({ files, commentOnly, widenedBy }, { files: [], commentOnly: ['pen-tool-extras.user.js', 'surprise.txt'], widenedBy: null })
  })

  it('selects the page checks for a change under site/', () => {
    assert.deepEqual(select('site/index.html'), { files: ['live/site-slideshow.live.mjs'], widenedBy: null })
  })

  it('selects the startup check for a change to the runner, package.json or node-test.js, so one live file runs through it', () => {
    assert.deepEqual(select('package.json'), { files: ['live/startup.live.mjs'], widenedBy: null })
    assert.deepEqual(select('node-test.js').files, ['live/startup.live.mjs'])
  })

  it('selects a script\'s live folder for a change under its src/ folder, and for a shared module its source imports, with its rebuilt root file (#1932)', () => {
    const libImporters = new Map([['lib/colors.js', ['dark-page.user.js']]])
    const pick = (...changed) => filesOnly(full(changed, { libImporters }))
    assert.deepEqual(pick('src/dark-page/page-css.js'), select('dark-page.user.js'))
    assert.deepEqual(pick('lib/colors.js'), select('dark-page.user.js'))
    assert.deepEqual(pick('lib/colors.js', 'dark-page.user.js'), select('dark-page.user.js'))
    assert.deepEqual(pick('lib/other.js'), { files: [], widenedBy: null }, 'a module no built script imports touches none')
  })

  it('places a path no live test reads as touching none: docs, tests, workflows, a helper no live file loads, lib/', () => {
    for (const p of ['docs/a/b.png', 'README.md', 'test/x.test.js', '.github/workflows/ci.yml', 'live/watch.mjs', 'live/fuzz/run.mjs', 'live/changed.test.mjs', 'lib/settings.js', 'lib/settings.test.js', 'sync-menu.js', 'sync-slides.js', 'hooks/pre-push-main-gate.sh', 'perf-baseline.json', 'site-pages.js', 'landing-ref.js', 'build.js']) {
      assert.deepEqual(select(p), { files: [], widenedBy: null }, p)
    }
  })

  it('places a type declaration or a typecheck setup file as touching no live file (#1735)', () => {
    assert.deepEqual(select('types/lib.d.ts', 'tsconfig.json'), { files: [], widenedBy: null })
    assert.deepEqual(select('types/sudokupad.d.ts', 'typecheck.js', 'tsconfig.tools.json'), { files: [], widenedBy: null })
  })

  it('widens to every live file for a path it cannot place, and names the path', () => {
    for (const p of ['package-lock.json', '.nvmrc', 'brand-new-dir/x.js', 'surprise.txt']) {
      assert.deepEqual(select('docs/a.md', p), { files: [...liveFiles].sort(), widenedBy: p }, p)
    }
  })

  it('returns the files sorted and each once', () => {
    const { files } = select('live/startup.live.mjs', 'pen-tool-extras.user.js', 'dark-page.user.js')
    assert.deepEqual(files, [...new Set(files)].sort())
  })
})

describe('isCommentOnly (#1932)', () => {
  const same = (a, b) => assert.equal(isCommentOnly(a, b), true)
  const differ = (a, b) => assert.equal(isCommentOnly(a, b), false)

  it('is true when only whole comment lines and blank lines differ, line comments and block comments alike', () => {
    same('const a = 1\n// old\nconst b = 2', 'const a = 1\n\n// new note\n// more\nconst b = 2')
    same('const a = 1\n/* one */\nconst b = 2', 'const a = 1\n/*\n * two\n * lines\n */\nconst b = 2')
    same('/** @param {number} x */\nf(x)', '/** @param {string} x */\nf(x)')
  })

  it('is false when a code line differs, and for a line holding code and a trailing comment, whose comment counts as code', () => {
    differ('const a = 1', 'const a = 2')
    differ('const a = 1 // one', 'const a = 1 // two')
    differ('f() /* one */', 'f() /* two */')
    differ('/* c */ f(1)', '/* c */ f(2)')
    differ('a()\n/* c */ b()', 'a()\n/* d */ b()')
    differ('/*\n * c\n */ f(1)', '/*\n * c\n */ f(2)')
    differ('a()', 'a()\nb()')
  })

  it('reads a userscript header as code, except @version and @description (#1993), and a const VERSION line as the version only', () => {
    const head = (extra, version) => `// ==UserScript==\n// @name  A\n// @version ${version}\n${extra}// ==/UserScript==\nvar VERSION = "${version}";\nrun()`
    same(head('', '1.0.1'), head('', '1.0.2'))
    same(head('', '1.0.1').replace('var', 'const'), head('', '1.0.2').replace('var', 'const'))
    same('// ==UserScript==\n// @version 1.0.1\n// ==/UserScript==', '// ==UserScript==\n// @version 1.0.2\n// ==/UserScript==')
    same(head('// @description Old words.\n', '1.0.1'), head('// @description New words.\n', '1.0.2'))
    differ(head('// @description Old words.\n// @match https://x/*\n', '1.0.1'), head('// @description New words.\n// @match https://y/*\n', '1.0.1'))
    differ(head('', '1.0.1'), head('// @match https://x/*\n', '1.0.1'))
    differ(head('', '1.0.1').replace('run()', 'run(1)'), head('', '1.0.2'))
  })
})

describe('commentOnlyPaths (#1932)', () => {
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })

  const repo = (run) => {
    const dir = mkdtempSync(join(tmpdir(), 'comment-only-'))
    try {
      git(dir, 'init', '-q', '-b', 'dev')
      git(dir, 'config', 'user.email', 't@example.com')
      git(dir, 'config', 'user.name', 't')
      run(dir)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  const put = (dir, name, text) => { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text) }

  it('names the changed .js, .mjs and src header.txt files whose changes since the ref are comments only, and no new, deleted or other file', () => {
    repo((dir) => {
      put(dir, 'a.js', 'const a = 1\n// c\n')
      put(dir, 'b.mjs', 'const b = 1\n')
      put(dir, 'gone.js', '// c\n')
      put(dir, 'n.md', '// c\n')
      put(dir, 'src/s/header.txt', '// ==UserScript==\n// @version 1\n// ==/UserScript==\n')
      git(dir, 'add', '.')
      git(dir, 'commit', '-q', '-m', 'base')
      put(dir, 'a.js', 'const a = 1\n// changed\n// more\n')
      put(dir, 'b.mjs', 'const b = 2\n')
      rmSync(join(dir, 'gone.js'))
      put(dir, 'n.md', '// d\n')
      put(dir, 'new.js', '// c\n')
      put(dir, 'src/s/header.txt', '// ==UserScript==\n// @version 2\n// ==/UserScript==\n')
      assert.deepEqual(commentOnlyPaths('HEAD', ['a.js', 'b.mjs', 'gone.js', 'n.md', 'new.js', 'src/s/header.txt'], dir), ['a.js', 'src/s/header.txt'])
    })
  })

  it('reads the change from where the branch left the ref, not from the ref itself', () => {
    repo((dir) => {
      put(dir, 'a.js', 'const a = 1\n// c\n')
      git(dir, 'add', '.')
      git(dir, 'commit', '-q', '-m', 'base')
      git(dir, 'switch', '-q', '-c', 'topic')
      git(dir, 'switch', '-q', 'dev')
      put(dir, 'a.js', 'const a = 2\n// c\n')
      git(dir, 'commit', '-qam', 'dev moves on')
      git(dir, 'switch', '-q', 'topic')
      put(dir, 'a.js', 'const a = 1\n// changed\n')
      git(dir, 'commit', '-qam', 'comment')
      assert.deepEqual(commentOnlyPaths('dev', ['a.js'], dir), ['a.js'])
    })
  })
})

describe('planFor (#1932)', () => {
  it('drops what the comment-only seam names, against the ref it is given, and asks it nothing in a slice', () => {
    const asked = []
    const commentOnly = (ref, paths) => { asked.push([ref, paths]); return ['pen-tool-extras.user.js'] }
    const changed = () => ['pen-tool-extras.user.js']
    assert.deepEqual(planFor(['--changed', 'origin/dev'], changed, commentOnly).files, [])
    assert.deepEqual(asked, [['origin/dev', ['pen-tool-extras.user.js']]])
    assert.ok(planFor(['--changed', 'origin/dev', '--whole-scripts'], changed, commentOnly).files.length > 0)
    assert.equal(asked.length, 1)
  })
})

describe('selectLiveFiles with wholeScripts: the slice scope (#1698)', () => {
  const liveFiles = ['live/startup.live.mjs', 'live/dark-page/dark.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/pen-tool-extras/pen-two.live.mjs', 'live/site-slideshow.live.mjs']
  const reach = new Map(liveFiles.map((f) => [f, new Set([f])]))
  reach.get('live/pen-tool-extras/pen.live.mjs').add('dark-page.user.js').add('lib/colors.js')
  reach.get('live/startup.live.mjs').add('live/session.mjs')
  const libImporters = new Map([['lib/colors.js', ['dark-page.user.js']]])
  const select = (...changed) => filesOnly(selectLiveFiles({ changed, liveFiles, reach, libImporters, wholeScripts: true }))

  it('selects every live file of a changed script\'s folder and no other, not the suites that name or install it', () => {
    for (const path of ['dark-page.user.js', 'src/dark-page/page-css.js', 'lib/colors.js']) {
      assert.deepEqual(select(path), { files: ['live/dark-page/dark.live.mjs'], widenedBy: null }, path)
    }
    assert.deepEqual(select('pen-tool-extras.user.js').files, ['live/pen-tool-extras/pen-two.live.mjs', 'live/pen-tool-extras/pen.live.mjs'])
  })

  it('selects for a path that is no script\'s what the live gate selects, and widens on one it cannot place', () => {
    assert.deepEqual(select('live/session.mjs'), { files: ['live/startup.live.mjs'], widenedBy: null })
    assert.deepEqual(select('docs/a.md'), { files: [], widenedBy: null })
    assert.deepEqual(select('dark-page.user.js', 'surprise.txt'), { files: [...liveFiles].sort(), widenedBy: 'surprise.txt' })
  })
})

describe('the slice scope keeps the older reach rules (#1698, #1932)', () => {
  const liveFiles = ['live/a.live.mjs', 'live/sub/b.live.mjs', 'live/sub/c.live.mjs']
  const reach = new Map(liveFiles.map((f) => [f, new Set([f, 'live/session.mjs'])]))
  const pick = (changed) => selectLiveFiles({ changed, liveFiles, reach, wholeScripts: true, helperLimit: 1 }).files

  it('selects every live file that reaches a helper, however many, and every top-level file for a script table', () => {
    assert.deepEqual(pick(['live/session.mjs']), [...liveFiles].sort())
    assert.deepEqual(pick(['live/scripts.mjs']), ['live/a.live.mjs'])
  })
})

describe('the command line', () => {
  it('npm run test:live:scripts selects the whole folder of a changed script, against the ref it is given (#1698)', () => {
    const [node, file, ...args] = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts['test:live:scripts'].split(' ')
    assert.deepEqual([node, file], ['node', 'live/changed.mjs'])
    const asked = []
    const { files } = planFor([...args, '--changed', 'origin/spec-9'], (ref) => { asked.push(ref); return ['ui-tweaks.user.js'] })
    assert.deepEqual(asked, ['origin/spec-9'])
    assert.deepEqual(files, liveFilesIn().filter((f) => f.startsWith('live/ui-tweaks/')))
  })
})

describe('live/README.md on the paths with no live effect', () => {
  it('names every path the live gate gives no live effect (#1735)', () => {
    const readme = readFileSync(new URL('./README.md', import.meta.url), 'utf8')
    const paragraph = readme.split('\n\n').find((p) => p.includes('touch no live file by themselves'))
    for (const name of [...NO_LIVE_DIRS.map((d) => `${d}/`), ...NO_LIVE_FILES]) assert.ok(paragraph.includes(`\`${name}\``), name)
  })
})

describe('changedPaths', () => {
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
  const write = (cwd, file, text) => { mkdirSync(dirname(join(cwd, file)), { recursive: true }); writeFileSync(join(cwd, file), text) }

  it('lists what the branch committed, what is edited and what is new, a rename and a deletion included', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'changed-'))
    try {
      git(cwd, 'init', '-q', '-b', 'main')
      git(cwd, 'config', 'user.email', 't@example.test')
      git(cwd, 'config', 'user.name', 't')
      for (const f of ['keep.txt', 'edit.txt', 'move.txt', 'gone.txt']) write(cwd, f, f)
      git(cwd, 'add', '-A')
      git(cwd, 'commit', '-q', '-m', 'base')
      git(cwd, 'checkout', '-q', '-b', 'work')
      write(cwd, 'committed.txt', 'x')
      git(cwd, 'mv', 'move.txt', 'moved.txt')
      git(cwd, 'rm', '-q', 'gone.txt')
      git(cwd, 'add', '-A')
      git(cwd, 'commit', '-q', '-m', 'work')
      write(cwd, 'edit.txt', 'edited')
      write(cwd, 'untracked.txt', 'u')
      assert.deepEqual(changedPaths('main', cwd), ['committed.txt', 'edit.txt', 'gone.txt', 'move.txt', 'moved.txt', 'untracked.txt'])
    } finally { rmSync(cwd, { recursive: true, force: true }) }
  })

  it('throws for a ref git cannot read, never an empty list', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'changed-'))
    try {
      git(cwd, 'init', '-q', '-b', 'main')
      assert.throws(() => changedPaths('no-such-ref', cwd))
    } finally { rmSync(cwd, { recursive: true, force: true }) }
  })
})

describe('libImportersOf', () => {
  const files = {
    'src/a/a.js': "import { x } from '../../lib/x.js'\nimport { local } from './local.js'",
    'src/a/local.js': "import { y } from '../../lib/y.js'",
    'lib/x.js': "import { z } from './z.js'",
    'lib/y.js': '',
    'lib/z.js': '',
    'src/b/b.js': "import { y } from '../../lib/y.js'"
  }
  const read = (path) => files[path] ?? null
  const filesIn = (folder) => Object.keys(files).filter((f) => f.startsWith(`${folder}/`))

  it('names each shared module by the root files of the scripts that import it, directly or through another module', () => {
    const importers = libImportersOf({ 'a.user.js': 'src/a', 'b.user.js': 'src/b' }, read, filesIn)
    assert.deepEqual([...importers].sort(), [['lib/x.js', ['a.user.js']], ['lib/y.js', ['a.user.js', 'b.user.js']], ['lib/z.js', ['a.user.js']]])
  })

  it('names the real tree\'s Dark Page for the modules it imports', () => {
    const importers = libImportersOf({ 'dark-page.user.js': 'src/dark-page' })
    assert.deepEqual(importers.get('lib/color-math.js'), ['dark-page.user.js'])
    assert.equal(importers.has('lib/panel.js'), false)
  })
})

describe('the real tree', () => {
  const pick = (...changed) => plan({ changed })

  it('has live files to select from, found under live/', () => {
    assert.ok(liveFilesIn().length > 20)
    assert.ok(liveFilesIn().every((f) => f.endsWith('.live.mjs')))
  })

  it('maps a script to its own folder only, no top-level file (#1932)', () => {
    const { files } = pick('pen-tool-extras.user.js')
    assert.ok(files.length > 0)
    assert.ok(files.every((f) => f.startsWith('live/pen-tool-extras/')), `${files.length} files`)
  })

  it('selects only a Logic Masters script\'s own folder for a change to it', () => {
    for (const name of ['logic-masters-puzzle-preview', 'logic-masters-list-tools']) {
      const { files } = pick(`${name}.user.js`)
      assert.ok(files.length > 0, name)
      assert.ok(files.every((f) => f.startsWith(`live/${name}/`)), `${name}: ${files.length} files`)
    }
  })

  it('selects Penpa+ Redirect\'s live test for a change to build-site.js, which makes the dev copy it runs', () => {
    assert.deepEqual(pick('build-site.js').files, ['live/penpa-redirect/penpa-redirect.live.mjs'])
  })

  it('selects no importer of live/board.mjs, which more than ten live files import, and names it with its count (#1932)', () => {
    const { files, leftOut } = pick('live/board.mjs')
    assert.deepEqual(files, [])
    assert.equal(leftOut.length, 1)
    assert.equal(leftOut[0].path, 'live/board.mjs')
    assert.ok(leftOut[0].importers > 10)
  })

  it('leaves out the importers of session.mjs, script-registry.js and a script table, none of which selects a live file (#1932)', () => {
    for (const path of ['live/session.mjs', 'script-registry.js', ...TABLES]) {
      const { files, leftOut } = pick(path)
      assert.deepEqual([files, leftOut.map((l) => l.path)], [[], [path]], path)
    }
  })

  it('selects, for a lib/ edit and its rebuilt root files, only the folders of the scripts that import it (#1932)', () => {
    const importers = libImportersOf(createRequire(import.meta.url)('../script-registry.js').SOURCE_FOLDERS).get('lib/hold-to-edit.js')
    assert.ok(importers.length > 0)
    const { files } = pick('lib/hold-to-edit.js', ...importers)
    assert.ok(files.length > 0)
    assert.deepEqual(files, [...new Set(importers.flatMap((root) => liveFilesIn().filter((f) => f.startsWith(`live/${root.replace('.user.js', '')}/`))))].sort())
  })

  it('maps site/ to the slideshow check, and docs to nothing', () => {
    assert.deepEqual(pick('site/index.html').files, ['live/site-slideshow.live.mjs'])
    assert.deepEqual(pick('docs/research/x.md', 'AGENTS.md').files, [])
    assert.equal(pick('docs/research/x.md', 'AGENTS.md').widenedBy, null)
  })

  it('with wholeScripts selects all of UI Tweaks\' folder for a change to it, and nothing else (#1698)', () => {
    const folder = liveFilesIn().filter((f) => f.startsWith('live/ui-tweaks/'))
    assert.ok(folder.length > 0)
    assert.deepEqual(plan({ changed: ['ui-tweaks.user.js'], wholeScripts: true }).files, folder)
  })

  it('widens on a path it cannot place', () => {
    assert.equal(pick('package-lock.json').files.length, liveFilesIn().length)
    assert.equal(pick('package-lock.json').widenedBy, 'package-lock.json')
  })
})

describe('runLiveFiles (#1332)', () => {
  it('waits for the load before it runs the files, logs what the wait found, and returns the run\'s status', async () => {
    const events = []
    const status = await runLiveFiles(['live/a.live.mjs'], {
      wait: async () => { events.push('wait'); return { waitedMs: 0, load: 2, ranAnyway: false } },
      run: (args) => { events.push(args.join(' ')); return { status: 3 } },
      log: (line) => events.push(line)
    })
    assert.deepEqual(events, ['wait', 'load wait: 1-minute load 2.0 under 8', 'run test:live:files -- live/a.live.mjs'])
    assert.equal(status, 3)
  })

  it('a run killed by a signal has no status and is a failure', async () => {
    const status = await runLiveFiles(['live/a.live.mjs'], { wait: async () => ({ waitedMs: 0, load: 2, ranAnyway: false }), run: () => ({ status: null }), log: () => {} })
    assert.equal(status, 1)
  })
})
