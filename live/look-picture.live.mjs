// `npm run look --screenshot` takes its picture with the picture options (live/README.md § The picture options): a run that leaves a cell selected
// writes the same bytes as one that selects nothing, whatever time SudokuPad's timer has reached, which only holds while `look` quiets the page before the picture.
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

  it('writes the same picture when SudokuPad\'s timer in the header has moved on', () => {
    const plain = lookAt('sooner', 'return 1')
    // An hour on, which setStartTime redraws at once: a time the other run cannot show, however slow the machine.
    const later = lookAt('later', 'Framework.app.timer.setStartTime(Date.now() - 3600000); return 1')
    assert.ok(plain.equals(later), 'the timer is in the picture')
  })
})
