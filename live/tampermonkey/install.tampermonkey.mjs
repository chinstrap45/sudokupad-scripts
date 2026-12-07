import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { headerField, headerVersion } from '../../userscript-header.js'
import { RAW } from '../../tag-pictures.js'
import { newPage, gotoPuzzle, startPuzzle } from '../page.mjs'
import { SCRIPTS } from '../scripts.mjs'
import { PUBLISHED_FILES, publishedSource, SCRIPT_FILES } from '../session.mjs'
import { installedScripts, installScript, launchTampermonkey, serveFiles } from './tampermonkey.mjs'

// Whether git shows the file on main: only a file that is not there may answer 404 at RAW, so a wrong RAW address cannot pass every file as a fresh install.
// Only git's own answers that the path is not in origin/main mean no: "does not exist in 'origin/main'", or, for a file this checkout has,
// "exists on disk, but not in 'origin/main'". No git, no origin/main or any other failure throws and fails the test.
const REPO = fileURLToPath(new URL('../..', import.meta.url))
const onMain = (file) => {
  try {
    execFileSync('git', ['cat-file', '-e', `origin/main:${file}`], { cwd: REPO, stdio: 'pipe' })
    return true
  } catch (e) {
    if (e.status === 128 && /(?:does not exist|exists on disk, but not) in 'origin\/main'/.test(String(e.stderr))) return false
    throw new Error(`could not ask git whether origin/main has ${file}: ${e.message}`)
  }
}
const updated = []

it('every SudokuPad script has a check that it ran', () => {
  assert.deepEqual(SCRIPTS.map((s) => s.file).sort(), SCRIPT_FILES)
})

describe('Tampermonkey', { concurrency: false }, () => {
  let tm, served

  before(async () => {
    tm = await launchTampermonkey()
    served = await serveFiles(Object.fromEntries(PUBLISHED_FILES.map((f) => [f, publishedSource(f)])))
  })
  after(async () => {
    await served?.close()
    await tm?.close()
  })

  for (const file of PUBLISHED_FILES) {
    it(`${file}: main's copy installs, and the checkout's installs over it as an update; with no copy on main, the checkout's installs fresh`, async () => {
      const main = await fetch(RAW + file, { method: 'HEAD' })
      // A script this branch adds has no copy on main: its first install is the checkout's own.
      const there = main.status === 404 ? onMain(file) : undefined
      if (main.status === 404 && !there) {
        assert.equal(await installScript(tm, served.url + file), 'Install', 'Tampermonkey did not offer the checkout\'s copy as a new script')
        return
      }
      assert.equal(main.ok, true, `${RAW + file} answered ${main.status}${there ? ', and git shows the file on main' : ''}`)
      assert.equal(await installScript(tm, RAW + file), 'Install')
      assert.notEqual(await installScript(tm, served.url + file), 'Install', 'Tampermonkey offered the checkout\'s copy as a new script, not an update of main\'s')
      updated.push(file)
    })
  }

  it('at least one script took the update path', () => {
    assert.notEqual(updated.length, 0, 'every file answered 404 at RAW: the update path ran for none')
  })

  it('the dashboard lists each script once, at the checkout\'s @version', async () => {
    const byName = (a, b) => a.name.localeCompare(b.name)
    const expected = PUBLISHED_FILES.map((f) => ({ name: headerField(publishedSource(f), 'name'), version: headerVersion(publishedSource(f)) })).sort(byName)
    assert.deepEqual((await installedScripts(tm)).sort(byName), expected)
  })

  for (const script of SCRIPTS) {
    it(`${script.file} runs on the puzzle page`, async () => {
      const { p, errors } = await newPage(tm.context)
      try {
        await gotoPuzzle(p)
        await startPuzzle(p)
        await script.ready(p)
        await script.act(p)
        assert.deepEqual(errors, [], 'the page raised no error')
      } finally {
        await p.close()
      }
    })
  }
})
