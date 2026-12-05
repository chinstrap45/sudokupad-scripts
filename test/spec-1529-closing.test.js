'use strict'
// Spec #1529's closing check: the whole spec at the seam, once. The repo's own tree is built as both checkouts by the shipped CLI, and
// the wiring that makes dev the landing branch is read from the files that ship it.
// Blind to: the Pages deploy itself, GitHub's default-branch setting and Tampermonkey (a dev copy installed beside its prod copy,
// "(dev)" in its list and dialog title, its update address answering). Those are checked by hand once, after the switch-over.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const { publishedScriptFiles, scriptFiles, DEV_SCRIPTS } = require('../script-registry.js')

const ROOT = path.join(__dirname, '..')
const MAIN_RAW = 'https://raw.githubusercontent.com/chinstrap45/sudokupad-scripts/main/'
const DEV_PAGES = 'https://chinstrap45.github.io/sudokupad-scripts/dev/'
const NOINDEX = '<meta name="robots" content="noindex">'
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8')
const htmlIn = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.html'))

test('spec #1529 end to end: prod at the root, dev under /dev/ with dev copies, and dev wired as where work lands', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-1529-'))
  t.after(() => fs.rmSync(out, { recursive: true, force: true }))
  fs.rmdirSync(out)
  const run = spawnSync(process.execPath, [path.join(ROOT, 'build-site.js'), ROOT, ROOT, out], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)

  // Stories 2-5: a dev copy of every published script, a separate Tampermonkey script that shares saved settings.
  for (const file of publishedScriptFiles()) {
    const root = read(ROOT, file)
    const copy = read(out, 'dev', file)
    assert.match(copy, /^\/\/ @name\s+.*\(dev\)$/m, file)
    assert.match(copy, new RegExp(`^// @updateURL\\s+${DEV_PAGES}${file}$`, 'm'), file)
    assert.match(copy, new RegExp(`^// @downloadURL\\s+${DEV_PAGES}${file}$`, 'm'), file)
    for (const kept of [/^\/\/ @namespace .*$/m, /^\/\/ @version .*$/m, /^ *const SCRIPT_ID = .*$/m]) {
      assert.equal(copy.match(kept)?.[0], root.match(kept)?.[0], `${file}: ${kept}`)
    }
    // Story 13: the prod file keeps its address on main.
    assert.match(root, new RegExp(`^// @updateURL\\s+${MAIN_RAW}${file}$`, 'm'), file)
  }
  for (const file of scriptFiles()) assert.match(read(out, 'dev', file), / \(dev\)'\s*$/m, `${file}: SCRIPT_NAME`)

  // Stories 6, 7, 9, 14: dev pages noindex with pictures on dev, prod pages neither; the dev homepage says one sentence, prod keeps its box.
  for (const page of htmlIn(out)) assert.ok(!read(out, page).includes(NOINDEX), `prod ${page}`)
  for (const page of htmlIn(path.join(out, 'dev'))) {
    const html = read(out, 'dev', page)
    assert.ok(html.includes(NOINDEX), `dev ${page}`)
    assert.ok(!html.includes(MAIN_RAW), `dev ${page} names main`)
  }
  const prodHome = read(out, 'index.html')
  const devHome = read(out, 'dev', 'index.html')
  assert.match(prodHome, /class="warning"/)
  assert.doesNotMatch(devHome, /class="warning"/)
  assert.match(devHome, /Not on the homepage yet: these can change or break without notice\./)

  // Story 8: a DEV_SCRIPTS script is on the dev homepage only, and site/dev.html is retired.
  for (const file of DEV_SCRIPTS) {
    assert.ok(!prodHome.includes(file), `prod lists ${file}`)
    assert.ok(devHome.includes(`"${file}"`), `dev lacks ${file}`)
  }
  assert.ok(!fs.existsSync(path.join(ROOT, 'site', 'dev.html')))
  assert.ok(!fs.existsSync(path.join(out, 'dev.html')))

  // Stories 15-17, 10-12: the Pages workflow builds both branches, CI and the watch run on dev, the gate guards dev, promotion is written.
  const pages = read(ROOT, '.github/workflows/pages.yml')
  assert.match(pages, /branches: \[main, dev\]/)
  assert.match(pages, /build-site\.js/)
  assert.match(read(ROOT, '.github/workflows/ci.yml'), /push:\s*\n\s*branches: \[dev\]/)
  assert.match(read(ROOT, '.github/workflows/watch.yml'), /ref: dev/)
  assert.match(read(ROOT, 'hooks/pre-push-main-gate.sh'), /\[ "\$remote_ref" = refs\/heads\/dev \]/)
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/agents/promotion.md')))
  assert.match(read(ROOT, 'AGENTS.md'), /docs\/agents\/promotion\.md/)
})
