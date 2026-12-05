// `npm run look --screenshot` takes its picture with the picture options (live/README.md § The picture options): a run that leaves a cell selected
// writes the same bytes as one that selects nothing, and a later run the same as a sooner one, which only holds while `look` quiets the page before the picture.
import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'look-picture-'))
after(() => rmSync(dir, { recursive: true, force: true }))

const lookAt = (name, snippet) => {
  const snippetFile = join(dir, `${name}.js`)
  const picture = join(dir, `${name}.png`)
  writeFileSync(snippetFile, snippet)
  execFileSync('node', ['live/look.mjs', '--scripts', 'ui-tweaks', '--eval', snippetFile, '--screenshot', picture], { encoding: 'utf8', timeout: 120000 })
  return readFileSync(picture)
}

describe('npm run look --screenshot', () => {
  it('shows no selection the snippet left, so its picture equals one of a page that selected nothing', () => {
    const plain = lookAt('plain', 'return 1')
    const selected = lookAt('selected', 'Framework.app.select([Framework.app.puzzle.cells[40]]); return 1')
    assert.ok(plain.equals(selected), 'a selected cell is in the picture')
  })

  it('writes the same picture a second later, though SudokuPad\'s timer in the header has ticked on by then', () => {
    const plain = lookAt('sooner', 'return 1')
    // The snippet returns only once the header timer reads a later second, so the two pictures are at least that far apart in the puzzle's time.
    const later = lookAt('later', `await new Promise((resolve) => {
      const poll = setInterval(() => { if (Framework.app.timer.elapsedTime >= 1000) { clearInterval(poll); resolve() } }, 50)
    }); return 1`)
    assert.ok(plain.equals(later), 'the timer is in the picture')
  })
})
