'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { scriptFiles } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const SCRIPT = path.join(ROOT, '.github', 'actions', 'file-issue-once', 'file-issue-once.sh')
// Each workflow's filing steps, by title: a step swapped for something else must fail here.
const WORKFLOWS = {
  'watch.yml': [
    'Watch did not run in Chrome: the live suite could not be checked', 'Tampermonkey test fails in Chrome: a script does not install or run in real Tampermonkey',
    'Watch did not run in Firefox: the live suite could not be checked', 'Tampermonkey test fails in Firefox: a script does not install or run in real Tampermonkey'
  ],
  'fuzz.yml': ['Fuzz did not run: the nightly fuzz could not be checked'],
  'fuzz-score.yml': ['Fuzz score did not run: no score was recorded']
}

function runScript (openTitles, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-issue-once-'))
  try {
    const log = path.join(dir, 'calls.log')
    const gh = path.join(dir, 'gh')
    fs.writeFileSync(gh, '#!/bin/sh\necho "$*" >> "$CALLS"\nif [ "$2" = list ]; then [ -z "$FAIL_LIST" ] || exit 1; printf \'%s\\n\' "$OPEN"; fi\n', { mode: 0o755 })
    const r = spawnSync('bash', [SCRIPT], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, CALLS: log, OPEN: openTitles.join('\n'), GITHUB_REPOSITORY: 'o/r', TITLE: 'T', BODY: 'B', ...env },
      encoding: 'utf8'
    })
    const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []
    return { status: r.status, calls }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

describe('file-issue-once.sh', () => {
  it('files nothing when an open issue has exactly the title', () => {
    const r = runScript(['other', 'T'])
    assert.equal(r.status, 0)
    assert.equal(r.calls.length, 1)
    assert.match(r.calls[0], /^issue list /)
  })

  it('files a bug and needs-info issue, its body ending with the Blocked by section (#805), when no open issue has exactly the title', () => {
    const r = runScript(['other', 'T and more'])
    assert.equal(r.status, 0)
    assert.equal(r.calls[0].split(' ')[0], 'issue')
    // The fake logs the body's own newlines as extra lines.
    assert.equal(r.calls.slice(1).join('\n'), 'issue create --repo o/r --label bug,needs-info --title T --body B\n\n## Blocked by\n\n- None — can start immediately.')
  })

  it('fails when the list fails, rather than filing a possible duplicate blind', () => {
    const r = runScript([], { FAIL_LIST: '1' })
    assert.notEqual(r.status, 0)
    assert.equal(r.calls.length, 1)
    assert.match(r.calls[0], /^issue list /)
  })
})

describe('the workflows', () => {
  for (const [name, titles] of Object.entries(WORKFLOWS)) {
    it(`${name} files each of its issues through the shared action and holds no copy of the block`, () => {
      const yml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', name), 'utf8')
      assert.equal(yml.split('uses: ./.github/actions/file-issue-once').length - 1, titles.length)
      for (const title of titles) assert.ok(yml.includes(`title: '${title}'`), title)
      assert.doesNotMatch(yml, /gh issue (create|list)/)
    })
  }
})

const WORKFLOW_DIR = path.join(ROOT, '.github', 'workflows')
const read = (name) => fs.readFileSync(path.join(WORKFLOW_DIR, name), 'utf8')
const workflowFiles = fs.readdirSync(WORKFLOW_DIR).filter((f) => f.endsWith('.yml'))
const SETUP_ACTION = './.github/actions/setup-repo'

function section (yml, key) {
  const m = new RegExp(`^${key}:.*\\n(?:(?: .*| *#.*)?\\n)*`, 'm').exec(yml)
  assert.ok(m, `no top-level ${key}`)
  return m[0]
}
// The files hold no flow-style steps, so a line starting `      - ` begins one.
function jobs (yml) {
  const body = section(yml, 'jobs')
  return body.split(/\n(?= {2}\w[\w-]*:\n)/).slice(1).map((block) => ({ name: /^\s*(\S+):/.exec(block)[1], block }))
}
function steps (jobBlock) {
  return jobBlock.split(/\n(?= {6}- )/).slice(1)
}
const stepWith = (yml, needle) => {
  const found = jobs(yml).flatMap((j) => steps(j.block)).filter((s) => s.includes(needle))
  assert.equal(found.length, 1, `exactly one step with ${needle}`)
  return found[0]
}
const jobNamed = (yml, name) => jobs(yml).find((j) => j.name === name)?.block ?? assert.fail(`no job ${name}`)
const cancelInProgress = (yml) => /^ {2}cancel-in-progress: (.+)$/m.exec(section(yml, 'concurrency'))?.[1]

describe('every workflow', () => {
  for (const name of workflowFiles) {
    it(`${name}: every job has a time limit under the 6 hours GitHub gives a job, so a hung run fails`, () => {
      const all = jobs(read(name))
      assert.ok(all.length > 0)
      for (const { name: job, block } of all) {
        const minutes = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(block)?.[1])
        assert.ok(minutes > 0 && minutes < 360, `${name} job ${job}: timeout-minutes is ${minutes}`)
      }
    })
  }
})

describe('the setup action', () => {
  const dir = path.join(ROOT, '.github', 'actions', 'setup-repo')
  const action = fs.readFileSync(path.join(dir, 'action.yml'), 'utf8')

  it('is composite and sets up Node from .nvmrc alone, a bare major version, pinning none of its own', () => {
    assert.match(fs.readFileSync(path.join(ROOT, '.nvmrc'), 'utf8'), /^\d+\s*$/)
    assert.match(action, /^ {2}using: composite$/m)
    assert.match(action, /uses: actions\/setup-node@v6\n\s+with:\n\s+node-version-file: \.nvmrc\n/)
    assert.doesNotMatch(action, /^\s+node-version: /m)
  })

  const actionSteps = action.split(/\n(?= {4}- )/)
  const gated = /if: \$\{\{ inputs\.playwright == 'true' \}\}/
  const missGated = /if: \$\{\{ inputs\.playwright == 'true' && steps\.chromium-cache\.outputs\.cache-hit != 'true' \}\}/
  const stepIndex = (re) => actionSteps.findIndex((s) => re.test(s))
  const DOWNLOAD = /npx playwright install chromium$/m

  it('installs the packages with npm ci, and Chromium only when asked and not cached, so the CI job stays browserless', () => {
    assert.match(action, /run: npm ci$/m)
    assert.match(action, /inputs:\n {2}playwright:\n(?: {4}.*\n)*? {4}default: 'false'/)
    const download = actionSteps[stepIndex(DOWNLOAD)]
    assert.ok(download, 'a Chromium download step')
    assert.doesNotMatch(download, /--with-deps/)
    assert.match(download, missGated)
    const deps = actionSteps[stepIndex(/npx playwright install-deps chromium$/m)]
    assert.ok(deps, 'a system-packages step')
    assert.match(deps, gated)
    assert.doesNotMatch(deps, /cache-hit/, 'the apt packages are not in the cache, so they install every run')
  })

  it('caches ~/.cache/ms-playwright keyed on the Playwright version in the lockfile, so a new Playwright is a new key (#1207)', () => {
    const version = actionSteps.find((s) => s.includes('id: playwright-version'))
    assert.ok(version, 'a step reading the version')
    assert.match(version, /package-lock\.json/)
    assert.match(version, /node_modules\/playwright-core/)
    assert.match(version, /^\s+version=\$\(node -p /m, 'a plain assignment, which fails the step when the lockfile has no entry')
    assert.match(version, /echo "version=\$version" >> "\$GITHUB_OUTPUT"/)
    const restore = actionSteps.find((s) => s.includes('id: chromium-cache'))
    assert.ok(restore, 'a restore step')
    assert.match(restore, /uses: actions\/cache\/restore@v4/)
    assert.match(restore, gated)
    const save = actionSteps.find((s) => s.includes('uses: actions/cache/save@v4'))
    assert.ok(save, 'a save step, so a later failure in the job does not lose the browser')
    assert.match(save, missGated)
    for (const step of [restore, save]) {
      assert.match(step, /path: ~\/\.cache\/ms-playwright$/m)
      assert.match(step, /key: .*runner\.os.*steps\.playwright-version\.outputs\.version/)
    }
    const order = [version, restore, actionSteps[stepIndex(DOWNLOAD)], save].map((s) => actionSteps.indexOf(s))
    assert.deepEqual(order, [...order].sort((x, y) => x - y), 'version, restore, download, save, in that order')
  })

  it('installs Firefox and its system packages only when asked, under a cache key of its own, or a Chromium-only cache would hit and leave Firefox out', () => {
    assert.match(action, /\n {2}firefox:\n(?: {4}.*\n)*? {4}default: 'false'/)
    const download = actionSteps[stepIndex(/npx playwright install firefox$/m)]
    assert.match(download, /if: \$\{\{ inputs\.firefox == 'true' && steps\.chromium-cache\.outputs\.cache-hit != 'true' \}\}/)
    assert.match(actionSteps[stepIndex(/npx playwright install-deps firefox$/m)], /if: \$\{\{ inputs\.firefox == 'true' \}\}/)
    assert.ok(stepIndex(/npx playwright install firefox$/m) < stepIndex(/actions\/cache\/save@v4/), 'installed before the cache is saved')
    const keys = action.match(/^ +key: .*$/gm)
    assert.equal(keys.length, 2)
    for (const key of keys) assert.ok(/\$\{\{ inputs\.firefox == 'true' && '-firefox' \|\| '' \}\}$/.test(key), key)
  })

  it('only the Firefox job of the watch asks for Firefox, so the pull-request workflows install Chromium alone', () => {
    const asking = workflowFiles.flatMap((name) => jobs(read(name)).filter((j) => /^ +firefox: /m.test(j.block)).map((j) => `${name} ${j.name}`))
    assert.deepEqual(asking, ['watch.yml watch-firefox'])
  })

  const USERS = [['ci.yml', 'unit', false], ['ci.yml', 'live', true], ['fuzz-pr.yml', 'fuzz', true], ['fuzz.yml', 'fuzz', true]]
  for (const [name, job, playwright] of USERS) {
    it(`${name} ${job} sets up through the action after its checkout, and repeats none of it${playwright ? ', asking for Chromium' : ', without Chromium'}`, () => {
      const yml = read(name)
      const all = steps(jobNamed(yml, job))
      const setup = all.filter((s) => s.includes(`uses: ${SETUP_ACTION}`))
      assert.equal(setup.length, 1)
      assert.equal(/playwright: '?true'?/.test(setup[0]), playwright)
      const checkout = all.findIndex((s) => s.includes('actions/checkout@'))
      assert.ok(checkout >= 0, 'a checkout step')
      assert.ok(checkout < all.findIndex((s) => s.includes(SETUP_ACTION)), 'a local action exists only after the checkout')
      assert.doesNotMatch(yml, /^\s*(- )?(uses|run): .*(setup-node|npm ci|playwright install)/m)
    })
  }
})

describe('ci.yml (#1027)', () => {
  const yml = read('ci.yml')

  it('starts one run for a push to a pull request: pull_request for any branch, push for dev only', () => {
    const on = section(yml, 'on')
    assert.match(on, /^ {2}push:\n {4}branches: \[dev\]$/m)
    assert.match(on, /^ {2}pull_request:/m)
  })

  it('cancels a superseded pull-request run and never a run on dev, whose every push has a group of its own so none waits behind another to be dropped', () => {
    const concurrency = section(yml, 'concurrency')
    assert.match(concurrency, /group: .*pull_request\.number.*github\.sha/)
    assert.match(cancelInProgress(yml), /github\.event_name == 'pull_request'/)
  })

  const live = jobNamed(yml, 'live')
  const test = jobNamed(yml, 'test')
  const shellOf = (step) => step.split('run: |\n')[1].replace(/^ {10}/gm, '')

  it('ends in one job named test, which runs whatever its parts did and passes only when the unit tests and the live job both did', () => {
    assert.doesNotMatch(test, /^ {4}name:/m)
    assert.match(test, /^ {4}needs: \[unit, live\]$/m)
    assert.match(test, /^ {4}if: \$\{\{ always\(\) \}\}$/m)
    assert.match(test, /UNIT: \$\{\{ needs\.unit\.result \}\}\n +LIVE: \$\{\{ needs\.live\.result \}\}/)
    const passes = (UNIT, LIVE) => spawnSync('bash', ['-e', '-c', shellOf(test)], { env: { ...process.env, UNIT, LIVE } }).status === 0
    assert.equal(passes('success', 'success'), true)
    for (const bad of ['failure', 'cancelled', 'skipped']) {
      assert.equal(passes(bad, 'success'), false, `unit ${bad}`)
      assert.equal(passes('success', bad), false, `live ${bad}`)
    }
  })

  it('runs every part of the live files, one failed part not stopping the rest', () => {
    const count = /part: \[(.*)\]/.exec(live)[1].split(', ').map(Number)
    assert.deepEqual(count, count.map((_, i) => i + 1))
    assert.match(live, /run: node live\/run-live\.mjs --part \$\{\{ matrix\.part \}\}\/\$\{\{ strategy\.job-total \}\}$/m)
    assert.match(live, /fail-fast: false/)
  })

  it('keeps the recording, which is SudokuPad\'s own code, nowhere: no artifact and no cache of its own', () => {
    assert.doesNotMatch(yml, /upload-artifact|actions\/cache/)
  })

  it('skips the live files for a pull request that changes only docs, and for nothing else', (t) => {
    const only = (...files) => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-docs-'))
      t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
      const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
      const git = (...args) => assert.equal(spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd: dir, env }).status, 0, args.join(' '))
      git('init', '-q')
      git('commit', '-q', '--allow-empty', '-m', 'base')
      for (const file of files) {
        fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
        fs.writeFileSync(path.join(dir, file), 'x\n')
      }
      git('add', '-A')
      git('commit', '-q', '--allow-empty', '-m', 'change')
      const output = path.join(dir, '.git', 'output')
      fs.writeFileSync(output, '')
      const docs = steps(live).find((s) => s.includes('id: docs'))
      assert.equal(spawnSync('bash', ['-e', '-c', shellOf(docs)], { cwd: dir, env: { ...env, GITHUB_OUTPUT: output } }).status, 0)
      return fs.readFileSync(output, 'utf8') === 'only=true\n'
    }
    assert.equal(only('README.md', 'docs/research/a.png', 'live/README.md'), true)
    assert.equal(only('README.md', 'lib/basics.js'), false)
    assert.equal(only('site/docs/a.js'), false)
    assert.equal(only(), false)
    assert.equal(live.match(/if: \$\{\{ steps\.docs\.outputs\.only != 'true' \}\}/g).length, 2)
  })

  it('has the history, for the version-bump test', () => {
    assert.match(jobNamed(yml, 'unit'), /fetch-depth: 0/)
  })

  it('runs the tests, and runs the lint even when a test fails', () => {
    assert.match(stepWith(yml, 'run: npm test'), /^ {6}- run: npm test$/m)
    const lint = stepWith(yml, 'run: npm run lint')
    assert.match(lint, /if: \$\{\{ !cancelled\(\) \}\}|if: \$\{\{ always\(\) \}\}/)
  })
})

describe('fuzz-pr.yml: the fuzz smoke (#724, #1747)', () => {
  const yml = read('fuzz-pr.yml')
  const paths = () => section(yml, 'on').split('paths:\n')[1].split('\n').map((l) => /^ {6}- (.+)$/.exec(l)?.[1]).filter(Boolean)
  const covered = (file) => paths().some((p) => p === file || (p.endsWith('/**') && file.startsWith(p.slice(0, -2))))

  it('runs on pull requests only, and files no other trigger', () => {
    assert.match(section(yml, 'on'), /^ {2}pull_request:\n {4}paths:\n/m)
    assert.doesNotMatch(section(yml, 'on'), /^ {2}(push|schedule|workflow_dispatch):/m)
  })

  it('runs on a change to the fuzz harness or the lockfile (a new Playwright is a new Chromium)', () => {
    for (const file of ['live/fuzz/fuzz.mjs', 'live/fuzz/fuzz.smoke.mjs', 'package-lock.json']) assert.ok(covered(file), file)
  })

  it('does not run on a change to a script or lib/ alone', () => {
    for (const file of [...scriptFiles(), 'lib/sudokupad.js', 'src/dark-page/page-color.js']) assert.ok(!covered(file), file)
  })

  it('runs on a change to any harness module the fuzz imports from outside live/fuzz/, found by following its imports', async () => {
    const { fuzzImports } = await import('../live/fuzz/imports.mjs')
    // lib/, src/ and the scripts are the code under test, which starts no smoke.
    const outside = [...fuzzImports()].filter((f) => !f.startsWith('live/fuzz/') && !f.startsWith('lib/') && !f.startsWith('src/') && !scriptFiles().includes(f))
    for (const file of ['live/session.mjs', 'script-registry.js', 'live/puzzle-url.txt']) assert.ok(outside.includes(file), `the walk reached ${file}`)
    for (const file of outside) assert.ok(covered(file), `${file} is imported by the fuzz and no path of fuzz-pr.yml covers it`)
  })

  it('runs the smoke test on every run it starts, and no Tampermonkey or live test', () => {
    const smoke = stepWith(yml, 'run: npm run test:fuzz:smoke')
    assert.doesNotMatch(smoke, /^ {8}if:/m)
    assert.doesNotMatch(yml, /test:tampermonkey|test:live/)
  })

  it('is advisory: it files no issue and comments nothing, so its token only reads (#1030)', () => {
    assert.match(yml, /^permissions:\n {2}contents: read\n\n/m)
    assert.doesNotMatch(yml, /file-issue-once|gh issue|gh pr|gh api|: write/)
  })

  it('cancels a superseded run, since the run on the old head is worthless', () => {
    assert.equal(cancelInProgress(yml), 'true')
  })
})

describe('the pull-request workflows', () => {
  it('none runs the fuzz hunt (#1747)', () => {
    const onPullRequest = workflowFiles.filter((f) => /^ {2}pull_request:/m.test(section(read(f), 'on')))
    assert.ok(onPullRequest.includes('fuzz-pr.yml'))
    for (const name of onPullRequest) {
      assert.doesNotMatch(read(name), /npm run test:fuzz(?!:smoke)|npm run fuzz:|live\/fuzz\/(run|nightly)\.mjs/, name)
    }
  })
})

describe('fuzz.yml: the nightly fuzz', () => {
  it('never cancels a run in progress, so no two runs overlap and none is dropped', () => {
    assert.equal(cancelInProgress(read('fuzz.yml')), 'false')
  })

  it('may read its earlier runs and has the history, which is how it skips a night with nothing changed (#1750)', () => {
    const yml = read('fuzz.yml')
    assert.match(section(yml, 'permissions'), /^ {2}actions: read$/m)
    assert.match(stepWith(yml, 'actions/checkout@'), /fetch-depth: 0$/m)
  })
})

describe('fuzz-score.yml: the monthly fuzz score (#1749)', () => {
  const yml = read('fuzz-score.yml')
  const job = (name) => jobs(yml).find((j) => j.name === name).block
  const matrix = (name, key) => new RegExp(`^ {8}${key}: \\[(.+)\\]$`, 'm').exec(job(name))[1].split(', ')

  it('runs monthly and by hand, and no two runs overlap or cancel', () => {
    assert.match(section(yml, 'on'), /schedule:\n {4}- cron: '\d+ \d+ 1 \* \*'\n {2}workflow_dispatch:/)
    assert.equal(cancelInProgress(yml), 'false')
  })

  it('sweeps every script, one job each, and runs every part of the planted bugs', () => {
    assert.deepEqual(matrix('mutants', 'script').map((s) => `${s}.user.js`).sort(), [...scriptFiles()].sort())
    const shards = matrix('plants', 'shard')
    assert.deepEqual(shards, shards.map((_, i) => String(i + 1)))
    assert.match(job('plants'), new RegExp(`--shard \\$\\{\\{ matrix\\.shard \\}\\}/${shards.length} `))
  })

  it('limits each sweep job well under GitHub\'s 3 hours', () => {
    for (const name of ['mutants', 'plants']) assert.ok(Number(/^ {4}timeout-minutes: (\d+)$/m.exec(job(name))[1]) <= 120, name)
  })

  it('scores after the parts even when one failed, and only that job may write issues', () => {
    assert.match(job('score'), /needs: \[mutants, plants\]\n(?: {4}#.*\n)? {4}if: \$\{\{ !cancelled\(\) \}\}/)
    assert.equal(yml.split('issues: write').length, 2)
    assert.match(job('score'), /issues: write/)
  })
})

describe('pages.yml (#1531)', () => {
  const yml = read('pages.yml')
  const build = () => stepWith(yml, 'build-site.js')

  it('deploys on a push to main or dev, whatever the path, and by hand', () => {
    const on = section(yml, 'on')
    assert.match(on, /^ {2}push:\n {4}branches: \[main, dev\]$/m)
    assert.match(on, /^ {2}workflow_dispatch:/m)
    assert.doesNotMatch(on, /paths/)
  })

  it('checks out main as prod and dev as dev', () => {
    const checkouts = jobs(yml).flatMap((j) => steps(j.block)).filter((s) => s.includes('actions/checkout@'))
    assert.deepEqual(checkouts.map((s) => [/ref: (\S+)/.exec(s)?.[1], /path: (\S+)/.exec(s)?.[1]]), [['main', 'prod'], ['dev', 'dev']])
  })

  // Two small checkouts that differ, so a command that reads either one in the other's place builds the wrong site.
  it('builds the two-site folder with a command that runs from those two checkouts, and deploys that folder', (t) => {
    const command = /run: (node .*build-site\.js .*)$/m.exec(build())?.[1]
    assert.ok(command, 'a step that runs the site builder')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-'))
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
    const home = (who) => `<!DOCTYPE html>\n<html>\n<head>\n</head>\n<body>\n<!-- menu -->\n<nav></nav>\n<!-- /menu -->\n<main>\n<h1>${who}</h1>\n</main>\n</body>\n</html>\n`
    for (const name of ['prod', 'dev']) {
      fs.mkdirSync(path.join(dir, name, 'site'), { recursive: true })
      fs.writeFileSync(path.join(dir, name, 'site', 'index.html'), home(name))
    }
    fs.writeFileSync(path.join(dir, 'prod', 'script-registry.js'), 'module.exports = { DEV_SCRIPTS: [], publishedScriptFiles: () => [] }\n')
    fs.mkdirSync(path.join(dir, 'dev', 'lib'))
    for (const file of ['build-site.js', 'site-pages.js', 'script-registry.js', 'userscript-header.js', 'lib/basics.js', 'lib/package.json']) fs.copyFileSync(path.join(ROOT, file), path.join(dir, 'dev', file))
    const r = spawnSync('bash', ['-e', '-c', command], { cwd: dir, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const out = /path: (\S+)/.exec(stepWith(yml, 'actions/upload-pages-artifact@'))[1]
    assert.match(fs.readFileSync(path.join(dir, out, 'index.html'), 'utf8'), /<h1>prod<\/h1>/)
    assert.match(fs.readFileSync(path.join(dir, out, 'dev', 'index.html'), 'utf8'), /<h1>dev<\/h1>/)
  })
})

describe('watch.yml (#1026)', () => {
  const yml = read('watch.yml')
  const all = jobs(yml)
  const job = (name) => all.find((j) => j.name === name).block
  const inJob = (name, needle) => {
    const found = steps(job(name)).filter((s) => s.includes(needle))
    assert.equal(found.length, 1, `exactly one step of ${name} with ${needle}`)
    return found[0]
  }

  it('runs one job for Chrome and one for Firefox, neither waiting on the other (#1795)', () => {
    assert.deepEqual(all.map((j) => j.name), ['watch', 'watch-firefox'])
    assert.doesNotMatch(yml, /^ +needs:/m)
    assert.match(job('watch-firefox'), /^ {4}env:\n {6}LIVE_BROWSER: firefox$/m)
    assert.doesNotMatch(job('watch'), /LIVE_BROWSER|firefox/)
  })

  it('neither job repeats what the setup action does', () => {
    assert.doesNotMatch(yml, /^\s*(- )?(uses|run): .*(setup-node|npm ci|playwright install)/m)
  })

  for (const [name, playwrightInputs] of [['watch', ['playwright']], ['watch-firefox', ['playwright', 'firefox']]]) {
    describe(`the ${name} job`, () => {
      it('sets up through the action after its checkout of dev (#1531), asking for its browsers, and repeats none of it', () => {
        const setup = inJob(name, `uses: ${SETUP_ACTION}`)
        for (const input of playwrightInputs) assert.match(setup, new RegExp(`^ +${input}: true$`, 'm'))
        assert.match(inJob(name, 'actions/checkout@'), /ref: dev$/m)
        const list = steps(job(name))
        assert.ok(list.findIndex((s) => s.includes('actions/checkout@')) < list.findIndex((s) => s.includes(SETUP_ACTION)))
      })

      it('runs the full live suite through watch:live, which files the issue and exits 1 when the night is not green', () => {
        assert.match(inJob(name, 'run: npm run watch:live'), /id: watch/)
      })

      // The Tampermonkey test asks git whether origin/main has a script RAW answers 404 for, and the checkout of dev brings no origin/main.
      it('runs the Tampermonkey test unless the watch never ran, fetching origin/main before it, and files its issue', () => {
        const step = inJob(name, 'npm run test:tampermonkey\n')
        assert.match(step, /^ +git fetch --no-tags --depth=1 origin main:refs\/remotes\/origin\/main\n +npm run test:tampermonkey$/m)
        assert.match(step, /if: \$\{\{ !cancelled\(\) && steps\.watch\.outcome != 'skipped' \}\}/)
        assert.match(inJob(name, "title: 'Tampermonkey test fails"), /if: \$\{\{ failure\(\) && steps\.tampermonkey\.outcome == 'failure' \}\}/)
        assert.match(inJob(name, "title: 'Watch did not run"), /if: \$\{\{ failure\(\) && steps\.watch\.outcome == 'skipped' \}\}/)
      })

      it('has the suite save failure evidence to a folder and uploads that folder even when the watch is red (#1211)', () => {
        const dir = /LIVE_EVIDENCE_DIR: (\$\{\{ runner\.temp \}\}\/[\w-]+)/.exec(inJob(name, 'run: npm run watch:live'))?.[1]
        assert.ok(dir, 'the watch step sets LIVE_EVIDENCE_DIR under runner.temp')
        const upload = inJob(name, 'uses: actions/upload-artifact@')
        assert.ok(upload.split('\n').some((line) => line.trim() === `path: ${dir}`), 'the upload takes that folder')
        assert.match(upload, /if: \$\{\{ !cancelled\(\) \}\}/)
      })
    })
  }

  it('uploads the two jobs\' evidence under two artifact names, which one run cannot share', () => {
    const names = all.map((j) => /^ +name: (live-evidence[\w-]*)$/m.exec(j.block)?.[1])
    assert.deepEqual(names, ['live-evidence', 'live-evidence-firefox'])
  })

  it('says in the Firefox Tampermonkey issue that an outage at addons.mozilla.org fails it too', () => {
    assert.match(inJob('watch-firefox', "title: 'Tampermonkey test fails"), /addons\.mozilla\.org/)
  })

  it('times the shipped steps in the Chrome job alone', () => {
    assert.ok(inJob('watch', 'node live/time.mjs'))
    assert.doesNotMatch(job('watch-firefox'), /time\.mjs/)
  })

  it('runs every night, and may file issues and read its earlier runs, which is how it sees a skipped night', () => {
    assert.match(section(yml, 'on'), /schedule:\n {4}- cron: '\d+ \d+ \* \* \*'/)
    assert.match(section(yml, 'on'), /^ {2}workflow_dispatch:/m)
    assert.match(section(yml, 'permissions'), /issues: write/)
    assert.match(section(yml, 'permissions'), /^ {2}actions: read$/m)
  })

  it('never cancels a run in progress, so two nights do not each file the bug', () => {
    assert.equal(cancelInProgress(yml), 'false')
  })

  it('keeps nothing between nights: the recording is made again each run, so no Actions cache holds a version or a run time', () => {
    assert.doesNotMatch(yml, /actions\/cache/)
  })
})
