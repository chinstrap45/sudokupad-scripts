import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { readUntil, settle, stable } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { gridPoint, typeText } from '../board.mjs'
import { setLongRules } from '../all-scripts.mjs'

const HOME = { width: 1200, height: 900 }
const SMALL = { width: 900, height: 700 }
const WIDE = { width: 1600, height: 500 }
// Right of the grid, level with row 3 (a cell's middle is at .5).
const BESIDE = [3.5, 9.8]
const NEAR_CELLS = 0.15

const browser = useBrowser()

describe('Text Anywhere\'s note beside the board', { concurrency: false }, () => {
  let context, p, errors

  // The first cell's box: a relayout that only moves the board changes it as one that rescales it does.
  const cellSize = () => p.evaluate(() => { const b = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect(); return [b.x, b.y, b.width].map((v) => Math.round(v * 100) / 100).join() })
  const where = () => textAnywhere.noteInCells(p, 'beside')
  const sameSpot = async (expected, message) => {
    await stable(cellSize)
    const found = await settle(async () => {
      const now = await where()
      return now.every((v, i) => Math.abs(v - expected[i]) <= NEAR_CELLS)
    }, true)
    assert.equal(found, true, `${message}: expected ${expected}, found ${await where()}`)
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser()))
    await p.setViewportSize(HOME)
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
  })
  after(async () => { await context.close() })

  it('stays beside the same cells after the window resizes and the rules grow, and is saved in board units', async () => {
    await typeText(p, BESIDE, 'beside')
    const [note] = await textAnywhere.saved(p)
    assert.ok(note.at && !note.fixed, `saved in board units: ${JSON.stringify(note)}`)
    const start = await where()
    assert.ok(start[1] > 9, `the note is right of the grid: ${start}`)
    const size = await cellSize()
    await p.setViewportSize(SMALL)
    await readUntil(cellSize, (v) => v !== size)
    assert.notEqual(await cellSize(), size, 'the window resize moved the board')
    const moved = await cellSize()
    await sameSpot(start, 'after the window resized')
    // The recording's page lays the board out from the window alone, so the rules lengthening moves nothing there; the note is checked after it all the same.
    await setLongRules(p)
    await p.setViewportSize(WIDE)
    await readUntil(cellSize, (v) => v !== moved)
    await sameSpot(start, 'after the rules grew and the window changed again')
  })

  it('a note saved by the earlier version, fixed on the screen, still loads where it was', async () => {
    await p.setViewportSize(HOME)
    await textAnywhere.forgetNotes(p)
    const point = await gridPoint(p, BESIDE)
    await textAnywhere.plantNotes(p, [{ kind: 'text', color: 1, size: 20, opacity: 100, text: 'beside', fixed: point.map(Math.round) }])
    await textAnywhere.reloadOnTextAnywhere(p)
    await settle(() => textAnywhere.texts(p), ['beside'])
    const [x, y] = await textAnywhere.notePoint(p, 'beside')
    assert.ok(Math.abs(x - point[0]) <= 2 && Math.abs(y - point[1]) <= 2, `drawn at ${x},${y}, saved at ${point}`)
    assert.deepEqual(errors, [])
  })
})
