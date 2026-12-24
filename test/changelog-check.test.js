'use strict'
const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { parseChangelogLines } = require('../changelog-check.js')
const { scriptFileByName } = require('../script-registry.js')

const SCRIPT = path.join(__dirname, '..', 'changelog-check.js')

// A temporary repo with one commit, then `commit(files, message)` adds more; `check()` runs the script over base..HEAD.
function makeRepo () {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'changelog-check-'))
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: dir, encoding: 'utf8' })
    assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`)
  }
  git('init', '-q')
  git('config', 'user.email', 't@example.com')
  git('config', 'user.name', 't')
  git('config', 'commit.gpgsign', 'false')
  fs.writeFileSync(path.join(dir, 'README.md'), 'x\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'base')
  git('tag', 'base')
  return {
    commit (file, message) {
      fs.writeFileSync(path.join(dir, file), `${Math.random()}\n`)
      git('add', '-A')
      git('commit', '-q', '-m', message)
    },
    check () {
      const run = spawnSync('node', [SCRIPT, 'base'], { cwd: dir, encoding: 'utf8' })
      return { status: run.status, stderr: run.stderr }
    }
  }
}

describe('changelog-check.js', () => {
  it('fails a script change with no line, naming the script', () => {
    const repo = makeRepo()
    repo.commit('ui-tweaks.user.js', 'Change it')
    const { status, stderr } = repo.check()
    assert.equal(status, 1)
    assert.match(stderr, /ui-tweaks\.user\.js changed but no commit message/)
  })

  it('passes Changelog: none in any commit of the range', () => {
    const repo = makeRepo()
    repo.commit('ui-tweaks.user.js', 'Change it\n\nChangelog: none')
    repo.commit('README.md', 'Later')
    assert.equal(repo.check().status, 0)
  })

  it('passes a line naming a published script', () => {
    const repo = makeRepo()
    repo.commit('ui-tweaks.user.js', 'Change it\n\nChangelog: UI Tweaks: Sliders replace the size pulldowns.')
    assert.equal(repo.check().status, 0)
  })

  it('fails an unknown script name, naming it', () => {
    const repo = makeRepo()
    repo.commit('ui-tweaks.user.js', 'Change it\n\nChangelog: UI Tweak: Sliders.')
    const { status, stderr } = repo.check()
    assert.equal(status, 1)
    assert.match(stderr, /unknown script name "UI Tweak"/)
  })

  it('fails a published name with no sentence after it, naming the line', () => {
    const repo = makeRepo()
    repo.commit('ui-tweaks.user.js', 'Change it\n\nChangelog: UI Tweaks:')
    const { status, stderr } = repo.check()
    assert.equal(status, 1)
    assert.match(stderr, /no sentence in "Changelog: UI Tweaks:"/)
  })

  it('needs no line for color-by-digit.user.js alone or for non-script files', () => {
    const repo = makeRepo()
    repo.commit('color-by-digit.user.js', 'Handover')
    repo.commit('docs.md', 'Docs')
    assert.equal(repo.check().status, 0)
  })

  it('fails a bad name even when no script changed', () => {
    const repo = makeRepo()
    repo.commit('docs.md', 'Docs\n\nChangelog: Nope: x')
    assert.equal(repo.check().status, 1)
  })
})

describe('parseChangelogLines', () => {
  it('reads several lines and none', () => {
    const lines = parseChangelogLines('Title\n\nChangelog: Dark Page: One.\nChangelog: Text Anywhere: Two: more.\nChangelog: none')
    assert.deepEqual(lines.map((l) => [l.name, l.text, l.none]), [['Dark Page', 'One.', undefined], ['Text Anywhere', 'Two: more.', undefined], [undefined, undefined, true]])
  })
})

describe('scriptFileByName', () => {
  it('drops the SudokuPad lead and finds a Logic Masters script', () => {
    assert.equal(scriptFileByName('UI Tweaks'), 'ui-tweaks.user.js')
    assert.equal(scriptFileByName('Logic Masters Puzzle Preview'), 'logic-masters-puzzle-preview.user.js')
    assert.equal(scriptFileByName('Nope'), undefined)
  })

  it('finds Penpa+ Redirect by its @name, not by the one it had in penpa-edit', () => {
    assert.equal(scriptFileByName('Penpa+ Redirect'), 'penpa-redirect.user.js')
    assert.equal(scriptFileByName('Penpa+ to ChinStrap'), undefined)
  })
})
