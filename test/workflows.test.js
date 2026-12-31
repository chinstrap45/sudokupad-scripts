'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { scriptFiles } = require('../script-registry.js')
const { throwawayRepo, commitAll } = require('./throwaway-repo.js')

const ROOT = path.join(__dirname, '..')
const SCRIPT = path.join(ROOT, '.github', 'actions', 'file-issue-once', 'file-issue-once.sh')
// Each workflow's filing steps, by title: a step swapped for something else must fail here.
const WORKFLOWS = {
  // A matrix job files both browsers' issues: its titles name the browser by `matrix.name`, and the watch.yml tests below expand them for Chrome and Firefox.
  'watch.yml': [
    'Watch did not run in ${{ matrix.name }}: the live suite could not be checked', 'Tampermonkey test fails in ${{ matrix.name }}: a script does not install or run in real Tampermonkey' // eslint-disable-line no-template-curly-in-string
  ],
  'fuzz.yml': ['Fuzz did not run: the nightly fuzz could not be checked', 'Fuzz smoke run failed'],
  'fuzz-score.yml': ['Fuzz score did not run: no score was recorded']
}

function runScript (openTitles, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'file-issue-once-'))
  try {
    const log = path.join(dir, 'calls.log')
    const gh = path.join(dir, 'gh')
    fs.writeFileSync(gh, '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$CALLS"\nif [ "$2" = list ]; then [ -z "$FAIL_LIST" ] || exit 1; printf \'%s\\n\' "$OPEN"; fi\n', { mode: 0o755 })
    const r = spawnSync('bash', [SCRIPT], {
      env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, CALLS: log, OPEN: openTitles.map((title, i) => `${i + 7}\t${title}`).join('\n'), GITHUB_REPOSITORY: 'o/r', TITLE: 'T', BODY: 'B', ...env },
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

  it('leaves a comment on the open issue with exactly the title, and files nothing, when a comment is given (#2337)', () => {
    const r = runScript(['T and more', 'T', 'other'], { COMMENT: 'C' })
    assert.equal(r.status, 0)
    // The fake prints number, tab, title whatever it is asked for, so the filter that makes gh print that is checked here.
    assert.equal(r.calls[0], 'issue list --repo o/r --state open --limit 200 --json number,title --jq .[] | "\\(.number)\\t\\(.title)"')
    assert.deepEqual(r.calls.slice(1), ['issue comment 8 --repo o/r --body C'])
  })

  it('files the issue, with no comment, when a comment is given and no open issue has exactly the title (#2337)', () => {
    const r = runScript(['T and more'], { COMMENT: 'C' })
    assert.equal(r.status, 0)
    assert.match(r.calls[1], /^issue create --repo o\/r --label bug,needs-info --title T --body B$/)
    assert.equal(r.calls.some((call) => call.startsWith('issue comment')), false)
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

describe('the file-issue-once action', () => {
  it('hands the script each of its inputs, so a comment asked for is left (#2337)', () => {
    const action = fs.readFileSync(path.join(path.dirname(SCRIPT), 'action.yml'), 'utf8')
    for (const input of ['title', 'body', 'comment']) {
      assert.ok(action.includes(`\n        ${input.toUpperCase()}: \${{ inputs.${input} }}\n`), input)
    }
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
  const DOWNLOAD = /npx playwright install chromium( \$\{\{ inputs\.firefox == 'true' && 'firefox' \|\| '' \}\})?$/m

  it('installs the packages with npm ci, and Chromium only when asked and not cached, so a job that opens no browser installs none', () => {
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
    const download = actionSteps[stepIndex(DOWNLOAD)]
    assert.match(download, /^ +- run: npx playwright install chromium \$\{\{ inputs\.firefox == 'true' && 'firefox' \|\| '' \}\}$/m, 'one command installs both browsers')
    assert.match(download, missGated)
    assert.match(actionSteps[stepIndex(/npx playwright install-deps firefox$/m)], /if: \$\{\{ inputs\.firefox == 'true' \}\}/)
    assert.ok(stepIndex(DOWNLOAD) < stepIndex(/actions\/cache\/save@v4/), 'installed before the cache is saved')
    const keys = action.match(/^ +key: .*$/gm)
    assert.equal(keys.length, 2)
    for (const key of keys) assert.ok(/\$\{\{ inputs\.firefox == 'true' && '-firefox' \|\| '' \}\}$/.test(key), key)
  })

  it('only the jobs of the watch that open a browser and the repeat job of a pull request ask for Firefox', () => {
    const asking = workflowFiles.flatMap((name) => jobs(read(name)).filter((j) => /^ +firefox: /m.test(j.block)).map((j) => `${name} ${j.name}`))
    assert.deepEqual(asking, ['ci.yml repeat', 'watch.yml live', 'watch.yml tampermonkey'])
  })

  const USERS = [['ci.yml', 'unit', false], ['ci.yml', 'live', true], ['ci.yml', 'repeat-plan', false], ['ci.yml', 'repeat', true], ['fuzz.yml', 'fuzz', true]]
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

  it('ends in one job named test, which runs whatever its parts did and passes only when the unit tests, the live job and, on a pull request, the repeat run did', () => {
    assert.doesNotMatch(test, /^ {4}name:/m)
    assert.match(test, /^ {4}needs: \[unit, live, repeat-plan, repeat\]$/m)
    assert.match(test, /^ {4}if: \$\{\{ always\(\) \}\}$/m)
    assert.match(test, /UNIT: \$\{\{ needs\.unit\.result \}\}\n +LIVE: \$\{\{ needs\.live\.result \}\}/)
    assert.match(test, /EVENT: \$\{\{ github\.event_name \}\}\n +PLAN: \$\{\{ needs\.repeat-plan\.result \}\}\n +PARTS: \$\{\{ needs\.repeat-plan\.outputs\.parts \}\}\n +REPEAT: \$\{\{ needs\.repeat\.result \}\}/)
    const SOME = '[{"browser":"firefox","part":"1/1"}]'
    const passes = (UNIT, LIVE, { EVENT = 'pull_request', PLAN = 'success', PARTS = SOME, REPEAT = 'success' } = {}) =>
      spawnSync('bash', ['-e', '-c', shellOf(test)], { env: { ...process.env, UNIT, LIVE, EVENT, PLAN, PARTS, REPEAT } }).status === 0
    assert.equal(passes('success', 'success'), true)
    assert.equal(passes('success', 'success', { EVENT: 'push', PLAN: 'skipped', PARTS: '', REPEAT: 'skipped' }), true, 'a push to dev repeats nothing')
    assert.equal(passes('success', 'success', { PARTS: '[]', REPEAT: 'skipped' }), true, 'no live test changed')
    assert.equal(passes('success', 'success', { REPEAT: 'skipped' }), false, 'a plan with parts, none of them run')
    for (const bad of ['failure', 'cancelled', 'skipped']) {
      assert.equal(passes(bad, 'success'), false, `unit ${bad}`)
      assert.equal(passes('success', bad), false, `live ${bad}`)
      assert.equal(passes('success', 'success', { PLAN: bad, PARTS: '', REPEAT: 'skipped' }), false, `repeat plan ${bad}`)
      assert.equal(passes('success', 'success', { REPEAT: bad }), false, `repeat ${bad}`)
    }
  })

  it('runs every part of the live files, one failed part not stopping the rest', () => {
    const count = /part: \[(.*)\]/.exec(live)[1].split(', ').map(Number)
    assert.deepEqual(count, count.map((_, i) => i + 1))
    assert.match(live, /run: node live\/run-live\.mjs --part \$\{\{ matrix\.part \}\}\/\$\{\{ strategy\.job-total \}\}$/m)
    assert.match(live, /fail-fast: false/)
  })

  it('repeats the changed live tests of a pull request in the jobs the plan lists, each in its browser, one failed job not stopping the rest (#2253)', () => {
    const [plan, repeat] = [jobNamed(yml, 'repeat-plan'), jobNamed(yml, 'repeat')]
    assert.match(plan, /^ {4}if: \$\{\{ github\.event_name == 'pull_request' \}\}$/m)
    assert.match(plan, /repeat-changed\.mjs --changed HEAD\^1 --plan\)$/m)
    assert.match(repeat, /^ {4}if: \$\{\{ needs\.repeat-plan\.outputs\.parts != '\[\]' \}\}$/m)
    assert.match(repeat, /include: \$\{\{ fromJSON\(needs\.repeat-plan\.outputs\.parts\) \}\}/)
    assert.match(repeat, /LIVE_BROWSER: \$\{\{ matrix\.browser \}\}/)
    assert.match(repeat, /firefox: \$\{\{ matrix\.browser == 'firefox' \}\}/)
    assert.match(repeat, /run: node live\/repeat-changed\.mjs --changed HEAD\^1 --part \$\{\{ matrix\.part \}\}$/m)
    assert.match(repeat, /fail-fast: false/)
    for (const job of [plan, repeat]) assert.match(job, /fetch-depth: 2/, 'the merge commit and the base it is read against')
  })

  it('keeps the recording, which is SudokuPad\'s own code, nowhere: no artifact and no cache of its own', () => {
    assert.doesNotMatch(yml, /upload-artifact|actions\/cache/)
  })

  it('skips the live files for a pull request that changes only docs, and for nothing else', (t) => {
    const docs = steps(live).find((s) => s.includes('id: docs'))
    assert.match(docs, /if: \$\{\{ github\.event_name == 'pull_request' \}\}/, 'a push to dev runs them all')
    const only = (...files) => {
      const { dir, env, git, put } = throwawayRepo(t)
      git('commit', '-q', '--allow-empty', '-m', 'base')
      for (const file of files) put(file, 'x\n')
      git('add', '-A')
      git('commit', '-q', '--allow-empty', '-m', 'change')
      const output = path.join(dir, '.git', 'output')
      fs.writeFileSync(output, '')
      assert.equal(spawnSync('bash', ['-e', '-c', shellOf(docs)], { cwd: dir, env: { ...env, GITHUB_OUTPUT: output } }).status, 0)
      return fs.readFileSync(output, 'utf8') === 'only=true\n'
    }
    assert.equal(only('README.md', 'docs/research/a.png', 'live/README.md'), true)
    assert.equal(only('README.md', 'lib/basics.js'), false)
    assert.equal(only('site/docs/a.js'), false)
    assert.equal(only(), false)
    assert.equal(live.match(/if: \$\{\{ steps\.docs\.outputs\.only != 'true' \}\}/g).length, 2)
  })

  it('has the whole history', () => {
    assert.match(jobNamed(yml, 'unit'), /fetch-depth: 0/)
  })

  it('runs the tests, and runs the lint even when a test fails', () => {
    assert.match(stepWith(yml, 'run: npm test'), /^ {6}- run: npm test$/m)
    const lint = stepWith(yml, 'run: npm run lint')
    assert.match(lint, /if: \$\{\{ !cancelled\(\) \}\}|if: \$\{\{ always\(\) \}\}/)
  })
})

describe('the pull-request workflows', () => {
  it('none runs the fuzz or its smoke test (#2017)', () => {
    const onPullRequest = workflowFiles.filter((f) => /^ {2}pull_request:/m.test(section(read(f), 'on')))
    assert.ok(onPullRequest.includes('ci.yml'))
    for (const name of onPullRequest) {
      assert.doesNotMatch(read(name), /npm run test:fuzz|npm run fuzz:|live\/fuzz\//, name)
    }
  })
})

describe('fuzz.yml: the nightly fuzz', () => {
  const smokeThenFuzz = () => {
    const all = steps(jobNamed(read('fuzz.yml'), 'fuzz'))
    return { all, smoke: all.findIndex((s) => s.includes('run: npm run test:fuzz:smoke')), fuzz: all.findIndex((s) => s.includes('run: npm run fuzz:nightly')) }
  }

  it('runs the smoke test before the fuzz, and a red smoke neither stops the fuzz nor goes unreported (#2017)', () => {
    const { all, smoke, fuzz } = smokeThenFuzz()
    assert.ok(smoke > 0 && smoke < fuzz, 'the smoke test runs before the fuzz')
    assert.match(all[smoke], /^ {8}continue-on-error: true$/m)
    const filing = all.find((s) => s.includes("steps.smoke.outcome == 'failure'"))
    assert.match(filing, /uses: \.\/\.github\/actions\/file-issue-once/)
    assert.match(filing, /if: \$\{\{ always\(\) && /, 'it runs when the fuzz step after the smoke fails too')
    assert.match(filing, /^ {10}comment: ".*\/actions\/runs\/\$\{\{ github\.run_id \}\}/m, 'a red smoke while the issue is open comments on it with the link of the run (#2337)')
  })

  it('keeps the job limit over the smoke test limit and the fuzz limit together (#2017)', async () => {
    const { FUZZ_TIMEOUT_MS } = await import('../live/fuzz/nightly.mjs')
    const { all, smoke } = smokeThenFuzz()
    const smokeMinutes = Number(/^ {8}timeout-minutes: (\d+)$/m.exec(all[smoke])?.[1])
    const jobMinutes = Number(/^ {4}timeout-minutes: (\d+)$/m.exec(jobNamed(read('fuzz.yml'), 'fuzz'))[1])
    assert.ok(smokeMinutes > 0, 'the smoke step has its own limit')
    assert.ok(smokeMinutes + FUZZ_TIMEOUT_MS / 60000 <= jobMinutes, `${smokeMinutes} + ${FUZZ_TIMEOUT_MS / 60000} minutes fit in ${jobMinutes}`)
  })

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

  it('fetches the full history of dev, which the builder counts for a dev copy\'s number (#2123)', () => {
    const dev = jobs(yml).flatMap((j) => steps(j.block)).find((s) => /path: dev$/m.test(s))
    assert.match(dev, /fetch-depth: 0/)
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
    // script-registry.js reads the built scripts' folders off src/.
    fs.mkdirSync(path.join(dir, 'dev', 'src'))
    fs.mkdirSync(path.join(dir, 'dev', 'lib'))
    for (const file of ['build-site.js', 'site-pages.js', 'script-registry.js', 'userscript-header.js', 'lib/basics.js', 'lib/package.json']) fs.copyFileSync(path.join(ROOT, file), path.join(dir, 'dev', file))
    // The builder counts commits, so dev is a repository.
    commitAll(path.join(dir, 'dev'), 'dev')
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

  // A job's matrix entries, `include: - { browser: chromium, name: Chrome, ... }`, read off the file.
  const entriesOf = (name) => [...job(name).matchAll(/^ +- \{ (browser: .*) \}$/gm)].map(([, line]) => Object.fromEntries([...line.matchAll(/(\w+): ('[^']*'|"[^"]*"|[\w/]+)/g)].map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')])))
  // A step as one browser runs it: its `${{ matrix.* }}` filled in.
  const asRun = (entry, text) => text.replace(/\$\{\{ matrix\.(\w+) \}\}/g, (_, key) => entry[key])

  it('runs the live files of each browser in parts, the Tampermonkey test beside them and one report a browser after them (#2268)', () => {
    assert.deepEqual(all.map((j) => j.name), ['live', 'tampermonkey', 'watch'])
    for (const { name, block } of all) {
      assert.match(block, /^ {4}strategy:\n {6}fail-fast: false\n {6}matrix:\n {8}include:\n/m, name)
      assert.match(block, /^ {4}env:\n {6}LIVE_BROWSER: \$\{\{ matrix\.browser \}\}$/m, name)
    }
    for (const name of ['tampermonkey', 'watch']) assert.deepEqual(entriesOf(name).map((e) => [e.browser, e.name]), [['chromium', 'Chrome'], ['firefox', 'Firefox']])
    assert.deepEqual(all.filter((j) => /^ {4}needs:/m.test(j.block)).map((j) => j.name), ['watch'])
    assert.match(job('watch'), /^ {4}needs: live\n {4}if: \$\{\{ !cancelled\(\) \}\}$/m, 'a red part is still reported')
  })

  it('runs every part the report of its browser waits for, each once (#2268)', () => {
    for (const { browser, parts } of entriesOf('watch')) {
      const ran = entriesOf('live').filter((e) => e.browser === browser).map((e) => e.part)
      assert.deepEqual(ran, Array.from({ length: Number(parts) }, (_, i) => `${i + 1}/${parts}`))
    }
  })

  it('neither browser repeats what the setup action does', () => {
    assert.doesNotMatch(yml, /^\s*(- )?(uses|run): .*(setup-node|npm ci|playwright install)/m)
  })

  it('every job checks out the same commit, the one a run by hand names or else the newest on dev when the run started, and then sets up through the action (#1531, #2268)', () => {
    assert.match(section(yml, 'on'), /^ {2}workflow_dispatch:\n {4}inputs:\n {6}ref:$/m)
    assert.match(section(yml, 'env'), /^ {2}TESTED_COMMIT: \$\{\{ inputs\.ref \|\| github\.sha \}\}$/m)
    assert.match(yml, /^run-name: .*inputs\.ref/m)
    for (const { name } of all) {
      assert.match(inJob(name, 'actions/checkout@'), /ref: \$\{\{ env\.TESTED_COMMIT \}\}$/m)
      const list = steps(job(name))
      assert.ok(list.findIndex((s) => s.includes('actions/checkout@')) < list.findIndex((s) => s.includes(SETUP_ACTION)))
    }
    for (const name of ['live', 'tampermonkey']) assert.match(inJob(name, `uses: ${SETUP_ACTION}`), /playwright: true\n +firefox: \$\{\{ matrix\.browser == 'firefox' \}\}$/m)
  })

  it('hands the result of each part, red or green, to the report of its browser, which files the issues and exits 1 when the night is not green (#2268)', () => {
    assert.match(inJob('live', 'npm run watch:live'), /run: npm run watch:live -- --part \$\{\{ matrix\.part \}\}$/m)
    const upload = inJob('live', 'actions/upload-artifact@')
    assert.match(upload, /if: \$\{\{ !cancelled\(\) \}\}/)
    assert.match(upload, /name: live-\$\{\{ matrix\.browser \}\}-\$\{\{ strategy\.job-index \}\}\n +path: live-results$/m)
    assert.match(inJob('watch', 'actions/download-artifact@'), /pattern: live-\$\{\{ matrix\.browser \}\}-\*\n +path: live-results\n +merge-multiple: true$/m)
    assert.match(inJob('watch', 'npm run watch:live -- '), /id: watch\n +run: npm run watch:live -- --parts \$\{\{ matrix\.parts \}\}$/m)
    assert.match(inJob('watch', "title: 'Watch did not run"), /if: \$\{\{ failure\(\) && steps\.watch\.outcome == 'skipped' \}\}/)
  })

  // The Tampermonkey test asks git whether origin/main has a script RAW answers 404 for, and the checkout brings no origin/main.
  it('runs the Tampermonkey test, fetching origin/main before it, and files its issue when the test or a step before it fails', () => {
    assert.match(inJob('tampermonkey', 'git fetch '), /^ +git fetch --no-tags --depth=1 origin main:refs\/remotes\/origin\/main\n +npm run test:tampermonkey$/m)
    assert.match(inJob('tampermonkey', "title: 'Tampermonkey test fails"), /if: \$\{\{ failure\(\) \}\}/)
  })

  it('files each issue of each browser under the title the watch itself files, so the open-issue check matches (#1795)', async () => {
    const { didNotRunIssue } = await import('../live/watch.mjs')
    const titleOf = (step) => /title: '([^']+)'/.exec(step)[1]
    const [didNotRun, tampermonkey] = [titleOf(inJob('watch', "title: 'Watch did not run")), titleOf(inJob('tampermonkey', "title: 'Tampermonkey test fails"))]
    for (const entry of entriesOf('watch')) {
      assert.equal(asRun(entry, didNotRun), didNotRunIssue('x', 'y', { browser: /** @type {'chromium' | 'firefox'} */ (entry.browser) }).title)
      assert.match(asRun(entry, tampermonkey), new RegExp(`^Tampermonkey test fails in ${entry.name}: `))
    }
  })

  it('says in each browser\'s Tampermonkey issue what its own outage can be', () => {
    const [chrome, firefox] = entriesOf('tampermonkey').map((entry) => asRun(entry, inJob('tampermonkey', "title: 'Tampermonkey test fails")))
    assert.match(chrome, /raw\.githubusercontent\.com or Google's CRX endpoint, fails it too/)
    assert.match(firefox, /addons\.mozilla\.org, fails it too/)
  })

  it('runs no timing script in the watch (#2119)', () => {
    assert.doesNotMatch(read('watch.yml'), /time\.mjs/)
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
