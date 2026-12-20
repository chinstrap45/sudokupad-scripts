import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { changedPaths, installersOf, isAbsent, libImportersOf, liveFilesIn, NO_LIVE_DIRS, NO_LIVE_FILES, plan, planFor, reachOf, referencesOf, runLiveFiles, selectLiveFiles } from './changed.mjs'

// The two tables of every script, which select the top-level live files only (#1276).
const TABLES = ['live/scripts.mjs', 'live/all-scripts.mjs']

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
    assert.deepEqual(referencesOf(source), ['./a.mjs', '../../b.user.js', './puzzle-url.txt', 'dark-page.user.js'])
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
    'live/a.live.mjs': "import { x } from './lib/x.mjs'\nimport './table.mjs'\nconst s = require('../b.user.js')\nnew URL('./data.txt', import.meta.url)\nscriptSource('own.user.js')",
    'live/table.mjs': "scriptSource('t.user.js')",
    't.user.js': '',
    'own.user.js': '',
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

  it('follows a relative reference through every file it reaches, however deep, and a bare script name written in the test\'s own file, but not one in a shared file', () => {
    assert.deepEqual([...reach.get('live/a.live.mjs')].sort(), ['b.user.js', 'deep/y.js', 'deep/z.mjs', 'live/a.live.mjs', 'live/data.txt', 'live/lib/x.mjs', 'live/table.mjs', 'own.user.js'])
  })

  it('follows a bare script name in a helper inside the test\'s own script folder, and not one in another script\'s folder or in a shared file such as script-registry.js', () => {
    const tree = {
      'live/one/t.live.mjs': "import './helper.mjs'\nimport '../other/helper.mjs'\nimport '../../script-registry.js'",
      'live/one/helper.mjs': "scriptSource('mine.user.js')",
      'live/other/helper.mjs': "scriptSource('theirs.user.js')",
      'script-registry.js': "const all = ['listed.user.js']",
      'mine.user.js': '',
      'theirs.user.js': '',
      'listed.user.js': ''
    }
    const got = reachOf(['live/one/t.live.mjs'], (path) => tree[path] ?? null).get('live/one/t.live.mjs')
    assert.deepEqual([...got].sort(), ['live/one/helper.mjs', 'live/one/t.live.mjs', 'live/other/helper.mjs', 'mine.user.js', 'script-registry.js'])
  })

  it('reads no further into a script or a data file, though each names a file that exists, and ends on a loop', () => {
    assert.ok(!reach.get('live/a.live.mjs').has('only-from-the-script.mjs'))
    assert.ok(!reach.get('live/a.live.mjs').has('live/only-from-the-data.mjs'))
    assert.deepEqual([...reach.get('live/loop.live.mjs')], ['live/loop.live.mjs'])
  })

  it('leaves out a reference to a file that is not there', () => {
    assert.ok(!reachOf(['live/q.live.mjs'], (path) => path === 'live/q.live.mjs' ? "import './gone.mjs'" : null).get('live/q.live.mjs').has('live/gone.mjs'))
  })

  it('counts a script\'s own module a live file reaches as that script too, since a change under src/ is placed as the script', () => {
    const tree = { 'live/one/t.live.mjs': "require('../../src/b/b.js')", 'src/b/b.js': '' }
    const got = reachOf(['live/one/t.live.mjs'], (path) => tree[path] ?? null).get('live/one/t.live.mjs')
    assert.deepEqual([...got].sort(), ['b.user.js', 'live/one/t.live.mjs', 'src/b/b.js'])
  })

  it('lets a read error other than not-found out, rather than dropping the reference', () => {
    assert.throws(() => reachOf(['live/q.live.mjs'], () => { throw Object.assign(new Error('denied'), { code: 'EACCES' }) }), /denied/)
  })
})

describe('installersOf', () => {
  const installers = (files) => {
    const read = (path) => files[path] ?? null
    const roots = Object.keys(files).filter((f) => f.endsWith('.live.mjs'))
    return [...installersOf(roots, reachOf(roots, read), read)].sort()
  }

  it('names a live file that calls a helper reading the whole list, through the SCRIPT_FILES or the SCRIPTS table', () => {
    assert.deepEqual(installers({
      'live/a.live.mjs': "import { installAll } from './p.mjs'\ndescribe('x', () => { installAll(page) })",
      'live/b.live.mjs': "import { SCRIPT_FILES } from './s.mjs'\nrulesPage(size, SCRIPT_FILES)",
      'live/c.live.mjs': "import { openWithAll } from './t.mjs'\nawait openWithAll(browser())",
      'live/p.mjs': 'export async function installAll (p) {\n  const files = SCRIPT_FILES.filter(Boolean)\n}',
      'live/t.mjs': 'const FILES = SCRIPTS.map((script) => script.file)\nexport async function openWithAll (b) {\n  return openWith(b, FILES)\n}',
      'live/s.mjs': 'export const SCRIPT_FILES = scriptFiles()'
    }), ['live/a.live.mjs', 'live/b.live.mjs', 'live/c.live.mjs'])
  })

  it('follows a helper that calls another helper, however deep, and a constant holding the list', () => {
    assert.deepEqual(installers({
      'live/a.live.mjs': "import { attack } from './h.mjs'\nattack(page)",
      'live/b.live.mjs': "const ORDERS = [['a', SCRIPT_FILES]]\ndescribe('x', () => ORDERS.forEach(run))",
      'live/h.mjs': "import { loadScripts } from './t.mjs'\nexport async function attack (p) {\n  await loadScripts(p)\n}",
      'live/t.mjs': 'const FILES = SCRIPTS.map((script) => script.file)\nexport async function loadScripts (p) {\n  await addScripts(p, FILES)\n}'
    }), ['live/a.live.mjs', 'live/b.live.mjs'])
  })

  it('names no live file that only imports another export of a helper module, or reads SCRIPT_FILES as names, or mentions a helper in a comment', () => {
    assert.deepEqual(installers({
      'live/a.live.mjs': "import { openPuzzleId, NOTICE_BAR } from './p.mjs'\nimport { isSkipLine } from './g.mjs'\n// installAll(page) is not called here\nopenPuzzleId(page)",
      'live/p.mjs': "export const NOTICE_BAR = '#n'\nexport const openPuzzleId = async (p) => p\nexport async function installAll (p) {\n  return SCRIPT_FILES\n}",
      'live/g.mjs': 'export const isSkipLine = (text) => SCRIPT_FILES.map((f) => f).includes(text) && SCRIPT_FILES.includes(text)'
    }), [])
  })
})

describe('selectLiveFiles', () => {
  const liveFiles = ['live/startup.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/pen-tool-extras/pen-two.live.mjs', 'live/dark-page/dark.live.mjs', 'live/site-slideshow.live.mjs', 'live/logic-masters-puzzle-preview/lm.live.mjs']
  const reach = new Map(liveFiles.map((f) => [f, new Set(['live/session.mjs'])]))
  reach.get('live/dark-page/dark.live.mjs').add('live/dark-page/dark-fixtures.mjs')
  reach.get('live/startup.live.mjs').add('script-registry.js')
  const scripts = ['pen-tool-extras.user.js', 'dark-page.user.js']
  const select = (...changed) => selectLiveFiles({ changed, liveFiles, reach, scripts })

  it('selects a changed live file, and nothing for a deleted one', () => {
    assert.deepEqual(select('live/startup.live.mjs'), { files: ['live/startup.live.mjs'], widenedBy: null })
    assert.deepEqual(select('live/gone.live.mjs'), { files: [], widenedBy: null })
  })

  it('selects a changed script\'s own live folder and every top-level live file, which load every script', () => {
    assert.deepEqual(select('pen-tool-extras.user.js').files, ['live/pen-tool-extras/pen-two.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/site-slideshow.live.mjs', 'live/startup.live.mjs'])
  })

  it('selects the live files that install every SudokuPad script for a change to any SudokuPad script, and for no other script', () => {
    const installers = new Set(['live/dark-page/dark.live.mjs'])
    const pick = (...changed) => selectLiveFiles({ changed, liveFiles, reach, scripts, installers }).files
    assert.ok(pick('pen-tool-extras.user.js').includes('live/dark-page/dark.live.mjs'))
    assert.deepEqual(pick('logic-masters-puzzle-preview.user.js'), ['live/logic-masters-puzzle-preview/lm.live.mjs'])
  })

  it('selects only the folder of a script that is not a SudokuPad one, and nothing for the frozen handover', () => {
    assert.deepEqual(select('logic-masters-puzzle-preview.user.js'), { files: ['live/logic-masters-puzzle-preview/lm.live.mjs'], widenedBy: null })
    assert.deepEqual(select('color-by-digit.user.js'), { files: [], widenedBy: null })
  })

  it('selects the live files whose references reach a changed helper, however deep', () => {
    assert.deepEqual(select('live/dark-page/dark-fixtures.mjs').files, ['live/dark-page/dark.live.mjs'])
    assert.deepEqual(select('live/session.mjs').files, [...liveFiles].sort())
    assert.deepEqual(select('script-registry.js').files, ['live/startup.live.mjs'])
  })

  it('selects only the top-level live files for a change to a script table, though every live file reaches it', () => {
    const tableReach = new Map(liveFiles.map((f) => [f, new Set(TABLES)]))
    const pick = (...changed) => selectLiveFiles({ changed, liveFiles, reach: tableReach, scripts })
    for (const table of TABLES) {
      assert.deepEqual(pick(table), { files: ['live/site-slideshow.live.mjs', 'live/startup.live.mjs'], widenedBy: null }, table)
    }
  })

  it('takes a script\'s folder from its own changed script, not from a table changed beside it', () => {
    const tableReach = new Map(liveFiles.map((f) => [f, new Set(['live/scripts.mjs'])]))
    const { files } = selectLiveFiles({ changed: ['live/scripts.mjs', 'pen-tool-extras.user.js'], liveFiles, reach: tableReach, scripts })
    assert.deepEqual(files, ['live/pen-tool-extras/pen-two.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/site-slideshow.live.mjs', 'live/startup.live.mjs'])
  })

  it('selects the page checks for a change under site/', () => {
    assert.deepEqual(select('site/index.html'), { files: ['live/site-slideshow.live.mjs'], widenedBy: null })
  })

  it('selects the startup check for a change to the runner, package.json or node-test.js, so one live file runs through it', () => {
    assert.deepEqual(select('package.json'), { files: ['live/startup.live.mjs'], widenedBy: null })
    assert.deepEqual(select('node-test.js').files, ['live/startup.live.mjs'])
  })

  it('selects a script\'s live files for a change under its src/ folder, and for a shared module its source imports', () => {
    const libImporters = new Map([['lib/colors.js', ['dark-page.user.js']]])
    const pick = (...changed) => selectLiveFiles({ changed, liveFiles, reach, scripts, libImporters })
    assert.deepEqual(pick('src/dark-page/page-css.js'), select('dark-page.user.js'))
    assert.deepEqual(pick('lib/colors.js'), select('dark-page.user.js'))
    assert.deepEqual(pick('lib/other.js'), { files: [], widenedBy: null }, 'a module no built script imports touches none')
  })

  it('places a path no live test reads as touching none: docs, tests, workflows, a helper no live file loads, lib/', () => {
    for (const p of ['docs/a/b.png', 'README.md', 'test/x.test.js', '.github/workflows/ci.yml', 'live/watch.mjs', 'live/fuzz/run.mjs', 'live/changed.test.mjs', 'lib/settings.js', 'lib/settings.test.js', 'sync-slides.js', 'hooks/pre-push-main-gate.sh', 'perf-baseline.json', 'site-pages.js', 'landing-ref.js', 'build-site.js', 'build.js']) {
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

describe('selectLiveFiles with wholeScripts: the slice scope (#1698)', () => {
  const liveFiles = ['live/startup.live.mjs', 'live/dark-page/dark.live.mjs', 'live/pen-tool-extras/pen.live.mjs', 'live/pen-tool-extras/pen-two.live.mjs', 'live/site-slideshow.live.mjs']
  const reach = new Map(liveFiles.map((f) => [f, new Set([f])]))
  reach.get('live/pen-tool-extras/pen.live.mjs').add('dark-page.user.js').add('lib/colors.js')
  reach.get('live/startup.live.mjs').add('live/session.mjs')
  const scripts = ['pen-tool-extras.user.js', 'dark-page.user.js']
  const installers = new Set(['live/pen-tool-extras/pen-two.live.mjs'])
  const libImporters = new Map([['lib/colors.js', ['dark-page.user.js']]])
  const select = (...changed) => selectLiveFiles({ changed, liveFiles, reach, scripts, installers, libImporters, wholeScripts: true })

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

  it('maps a script to its folder, the top-level files and startup', () => {
    const { files } = pick('pen-tool-extras.user.js')
    assert.ok(files.includes('live/startup.live.mjs'))
    assert.ok(files.some((f) => f.startsWith('live/pen-tool-extras/')))
    assert.ok(!files.some((f) => f.startsWith('live/auto-rules-resizer/')))
  })

  it('selects only a Logic Masters script\'s own folder for a change to it, on SudokuPad\'s live files', () => {
    for (const name of ['logic-masters-puzzle-preview', 'logic-masters-list-tools']) {
      const { files } = pick(`${name}.user.js`)
      assert.ok(files.length > 0, name)
      assert.ok(files.every((f) => f.startsWith(`live/${name}/`)), `${name}: ${files.length} files`)
    }
  })

  it('selects a suite in another script\'s folder that names the changed script by bare name', () => {
    assert.ok(pick('dark-page.user.js').files.some((f) => f.startsWith('live/pen-tool-extras/')))
  })

  it('selects the suites that install every SudokuPad script, wherever they are, for a change to a SudokuPad script, and not for a Logic Masters one', () => {
    const { files } = pick('text-anywhere.user.js')
    for (const f of ['live/adjustable-grid-labels/adjustable-grid-labels.live.mjs', 'live/attacks-replay.live.mjs', 'live/attacks-puzzle-shapes.live.mjs', 'live/attacks-puzzle-changes.live.mjs', 'live/dark-page/dark-page.live.mjs']) assert.ok(files.includes(f), f)
    assert.equal(pick('logic-masters-list-tools.user.js').files.length, 1)
  })

  it('selects, for a changed script-registry.js, every live file that imports session.mjs, which requires it', () => {
    const { files } = pick('script-registry.js')
    const naming = liveFilesIn().filter((f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').includes('session.mjs'))
    assert.ok(naming.length > 20)
    assert.deepEqual(naming.filter((f) => !files.includes(f)), [])
  })

  it('maps a shared helper to everything that loads it', () => {
    assert.ok(pick('live/session.mjs').files.includes('live/startup.live.mjs'))
    assert.ok(pick('live/board.mjs').files.length > 5)
    assert.ok(pick('live/board.mjs').files.length < liveFilesIn().length)
  })

  it('maps a script table to the top-level live files only, and a table with a script to that script\'s folder too', () => {
    const topLevel = liveFilesIn().filter((f) => !f.slice('live/'.length).includes('/'))
    for (const table of TABLES) assert.deepEqual(pick(table), { files: topLevel, widenedBy: null, total: liveFilesIn().length }, table)
    const { files } = pick(...TABLES, 'auto-color-cells.user.js')
    assert.deepEqual(files, pick('auto-color-cells.user.js').files)
    assert.ok(files.some((f) => f.startsWith('live/auto-color-cells/')))
    assert.ok(!files.some((f) => f.startsWith('live/pen-tool-extras/')))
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
