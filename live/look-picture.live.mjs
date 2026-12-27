import { after, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { decode, pixelsDiffering } from './pixels.mjs'

const dir = mkdtempSync(join(tmpdir(), 'look-picture-'))
after(() => rmSync(dir, { recursive: true, force: true }))

// A slowed core renders a pixel 1 step of 255 off in some channel (about 280 pixels in all, #2119): that is no selection, whose fill is far more.
const STEP = 1
const assertSame = (a, b, why) => assert.equal(pixelsDiffering(decode(a), decode(b), STEP), 0, `${why}: pixels differing by more than ${STEP}`)

const lookAt = (name, snippet) => {
  const snippetFile = join(dir, `${name}.js`)
  const picture = join(dir, `${name}.png`)
  writeFileSync(snippetFile, snippet)
  execFileSync('node', ['live/look.mjs', '--scripts', 'ui-tweaks', '--eval', snippetFile, '--screenshot', picture], { encoding: 'utf8', timeout: 120000 })
  return readFileSync(picture)
}

describe('npm run look --screenshot', () => {
  it('shows no selection the snippet left, so its picture matches one of a page that selected nothing', () => {
    const plain = lookAt('plain', 'return 1')
    const selected = lookAt('selected', 'Framework.app.select([Framework.app.puzzle.cells[40]]); return 1')
    assertSame(plain, selected, 'a selected cell is in the picture')
  })

  it('writes a matching picture when SudokuPad\'s timer in the header has moved on', () => {
    const plain = lookAt('sooner', 'return 1')
    const later = lookAt('later', 'Framework.app.timer.setStartTime(Date.now() - 3600000); return 1')
    assertSame(plain, later, 'the timer is in the picture')
  })
})
