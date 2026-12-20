// A drag over a line of another line type (pen page) replaces it; over its own type it erases. Real mouse drags; the checks read `cell.pen` and the undo stack.
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { captureConsoleErrors } from '../page.mjs'
import { gridPoint, undoAll } from '../board.mjs'
import { drag, penEntries, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'

const browser = useBrowser()

describe('a drag over another line type', { concurrency: false }, () => {
  let context, p, errors

  const entries = () => penEntries(p)
  const undo = () => p.click('#control-undo')
  // The row's segments from column `from` to column `to`, dragged in the selected pen. A press exactly on a stroke starts no drag, so it starts a little off.
  const along = (row, from = 2, to = 4) => drag(p, [[row + 0.6, from + 0.6], [row + 0.6, to + 0.6]])
  const pen = (page, key) => selectPenOnPage(p, page, key)
  const drawn = async (page, key, row, from, to) => { await pen(page, key); await along(row, from, to) }
  const stored = (row, ...cells) => cells.map(([col, value]) => `${row},${col}:${value}`)

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser(), { seed: captureConsoleErrors }))
  })
  beforeEach(async () => {
    await undoAll(p)
  })
  after(async () => {
    await context.close()
    assert.deepEqual(errors, [])
  })

  const CASES = [
    ['a solid line over a dashed line', [2, 1], '1a', [1, 2], '12'],
    ['a dashed line over an arrow line', [3, 1], '1j', [2, 2], '1b'],
    ['an arrow line over a solid line', [1, 1], '11', [3, 2], '1l']
  ]
  for (const [name, under, was, over, becomes] of CASES) {
    it(`${name} replaces it, and one undo brings it back`, async () => {
      const first = stored(2, [2, was], [3, was])
      await drawn(...under, 2)
      assert.deepEqual(await entries(), first)
      await drawn(...over, 2)
      assert.deepEqual(await entries(), stored(2, [2, becomes], [3, becomes]))
      await undo()
      assert.deepEqual(await settle(entries, first), first)
    })
  }

  it('a drag over empty, other-type and own-type segments draws the empty ones, replaces the others and keeps its own, color and all, as one undo step the replay and a reload keep', async () => {
    await drawn(2, 1, 2, 3, 4) // dashed, pen 1, on col 3
    await drawn(1, 3, 2, 4, 5) // solid, pen 3, on col 4
    const before = stored(2, [3, '1a'], [4, '13'])
    const replay = () => p.evaluate(() => Framework.app.getReplay())
    assert.deepEqual(await entries(), before)
    await drawn(1, 2, 2, 2, 5) // solid, pen 2, from an empty segment
    const after = stored(2, [2, '12'], [3, '12'], [4, '13'])
    assert.deepEqual(await entries(), after)
    await undo()
    assert.deepEqual(await settle(entries, before), before)
    await p.click('#control-redo')
    assert.deepEqual(await settle(entries, after), after)
    const taken = await replay()
    await undoAll(p)
    assert.deepEqual(await settle(entries, []), [])
    await p.evaluate((r) => Framework.app.loadReplay(r), taken)
    assert.deepEqual(await settle(entries, after), after)
    await extras.reload(p)
    assert.deepEqual(await settle(entries, after), after)
  })

  it('a drag that starts on another type draws over it, though a later segment holds its own type', async () => {
    await drawn(2, 1, 2, 2, 3)
    await drawn(1, 3, 2, 3, 4)
    await drawn(1, 2, 2, 2, 4)
    assert.deepEqual(await entries(), stored(2, [2, '12'], [3, '13']))
  })

  it('a drag that starts on its own type erases that type, whatever the color or arrow direction, and leaves the other types', async () => {
    await drawn(3, 1, 2, 3, 4) // arrow, pen 1, drawn rightwards
    await drawn(2, 1, 2, 2, 3) // dashed
    await pen(3, 5)
    await drag(p, [[2.6, 4.6], [2.6, 2.6]]) // leftwards, from the arrow line on to the dashed one
    assert.deepEqual(await entries(), stored(2, [2, '1a']))
  })

  it('with line color pickup on, a drag from a line takes its type, so it erases that line and replaces none', async () => {
    await drawn(2, 1, 2, 2, 4) // dashed
    await pen(1, 3) // solid
    await p.evaluate(() => Framework.setData('PenColor_dragcolor', true))
    await extras.reload(p)
    await pen(1, 3)
    await along(2)
    assert.deepEqual(await entries(), [])
  })

  it("a throw in the script's own line type check turns line replace off, and the drag is SudokuPad's own", async () => {
    await p.evaluate(() => Framework.removeData('PenColor_dragcolor'))
    await extras.reload(p)
    const warnings = []
    p.on('console', (m) => warnings.push(m.text()))
    // An entry with no `slice`, which the type check reads and SudokuPad's own cellHasPen does not.
    await p.evaluate(() => Framework.app.grid.getCell(2, 2).pen.push({ 0: '1' }))
    await pen(1, 1)
    await p.mouse.move(...await gridPoint(p, [2.6, 2.6]))
    await p.mouse.down()
    await p.mouse.move(...await gridPoint(p, [2.6, 4.6]), { steps: 8 })
    await p.mouse.up()
    assert.equal(await settle(() => warnings.some((w) => w.startsWith('pen-tool-extras: line replace skipped because SudokuPad changed:')), true), true)
    // The skip's own warning, and SudokuPad choking on the planted entry, are what the test made happen. The page is closed first, since
    // Firefox can deliver that error after the warning.
    await context.close()
    errors.length = 0
  })
})
