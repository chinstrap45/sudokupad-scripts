// Ctrl+Z, Ctrl+Y and the arrow keys wait out a resize and a move (#1383).
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { finishNote, gridPoint, undoDepth } from '../board.mjs'
import { middleOf } from '../input.mjs'

const { HANDLES } = textAnywhere
// In cells from the grid's top left: the note's middle, and the cell the digit and SudokuPad's cell cursor go to.
const NOTE_AT = [3.5, 4.5]
const CELL_AT = [8.5, 0.5]
const BOTTOM_RIGHT = 3
const DRAG_PX = 60
const NEAR_PX = 1.5
// How long a check waits to see that nothing more happens.
const QUIET_MS = 700

const browser = useBrowser()

describe('Text Anywhere\'s keys held during a resize and a move', { concurrency: false }, () => {
  let context, p, errors, noteBox

  const saved = () => textAnywhere.saved(p)
  const cursor = () => p.evaluate(() => Framework.app.puzzle.selectedCells.map((c) => [c.row, c.col]))
  const wait = () => p.evaluate((ms) => new Promise((resolve) => window.setTimeout(resolve, ms)), QUIET_MS)
  const selectNote = async () => p.mouse.click(...middleOf(await noteBox('N')))
  const handle = async () => middleOf(await p.locator(HANDLES).nth(BOTTOM_RIGHT).boundingBox())
  const near = (a, b) => Math.abs(a - b) <= NEAR_PX

  // Presses at `from` and drags by DRAG_PX each way, leaving the button down for `during`.
  const heldDrag = async (from, during) => {
    await p.mouse.move(...from)
    await p.mouse.down()
    try {
      await p.mouse.move(from[0] + DRAG_PX, from[1] + DRAG_PX, { steps: 8 })
      await during()
    } finally {
      await p.mouse.up()
    }
  }

  before(async () => {
    ;({ context, p, errors } = await textAnywhere.open(browser(), { contextOptions: { viewport: { width: 1200, height: 900 } } }))
    ;({ noteBox } = textAnywhere.tools(p))
  })
  after(async () => { await context.close() })
  beforeEach(async () => {
    await textAnywhere.forgetNotes(p)
    await textAnywhere.reloadOnTextAnywhere(p)
    await p.mouse.click(...await gridPoint(p, NOTE_AT))
    await p.keyboard.type('N')
    await finishNote(p)
    await finishNote(p)
    // A digit in a cell gives SudokuPad's undo something to lose, and the cell stays selected for the arrows to move.
    await p.click(textAnywhere.DIGIT_BUTTON)
    await p.mouse.click(...await gridPoint(p, CELL_AT))
    await p.keyboard.press('5')
    await textAnywhere.pickTextAnywhere(p)
    await selectNote()
  })

  const gestures = {
    resize: handle,
    move: async () => middleOf(await noteBox('N'))
  }

  for (const [gesture, from] of Object.entries(gestures)) {
    it(`Ctrl+Z and Ctrl+Y during a ${gesture} leave SudokuPad's undo stack alone, and Ctrl+Z works again after the release`, async () => {
      const depth = await undoDepth(p)
      assert.equal(depth > 0, true, 'SudokuPad has a step to lose')
      await heldDrag(await from(), async () => {
        await p.keyboard.press('Control+z')
        assert.equal(await undoDepth(p), depth, 'Ctrl+Z took no step')
        await p.keyboard.press('Control+y')
        assert.equal(await undoDepth(p), depth, 'Ctrl+Y added no step')
      })
      await textAnywhere.pickTextAnywhere(p)
      await p.keyboard.press('Control+z')
      assert.equal(await settle(() => undoDepth(p), depth - 1), depth - 1, 'Ctrl+Z after the release reaches SudokuPad')
    })

    it(`arrow keys during a ${gesture} move neither the note nor the cell cursor, and nudge again after the release`, async () => {
      const cells = await cursor()
      assert.equal(cells.length, 1, 'a cell is selected')
      let held
      await heldDrag(await from(), async () => {
        // A move held still redraws once more, snapped to a nearby line.
        await wait()
        const before = JSON.stringify(await noteBox('N'))
        await p.keyboard.press('ArrowRight')
        await p.keyboard.press('ArrowDown')
        await p.keyboard.press('Shift+ArrowRight')
        await wait()
        held = await noteBox('N')
        assert.equal(JSON.stringify(held), before, 'the note did not move or change size under the arrows')
      })
      assert.deepEqual(await cursor(), cells, 'the cell cursor did not move')
      const released = await noteBox('N')
      assert.equal(near(released.x, held.x) && near(released.y, held.y), true, `the release left the note at ${released.x}, ${released.y}; it was at ${held.x}, ${held.y}`)
      await p.keyboard.press('ArrowRight')
      assert.equal(await settle(async () => (await noteBox('N')).x > released.x, true), true, 'an arrow after the release nudges')
    })

    it(`an arrow held into a ${gesture} stops nudging at the press, and its nudge is kept`, async () => {
      const at0 = (await saved())[0].at
      await p.keyboard.down('ArrowRight')
      try {
        // The press comes at once, while the handles are still near where the first nudge left them.
        const start = await from()
        await p.mouse.move(...start)
        await p.mouse.down()
        try {
          const pressed = (await noteBox('N')).x
          assert.notDeepEqual((await saved())[0].at, at0, 'the nudge was saved at the press')
          await wait()
          assert.equal((await noteBox('N')).x, pressed, 'the note stopped at the press')
        } finally {
          await p.mouse.up()
        }
      } finally {
        await p.keyboard.up('ArrowRight')
      }
    })
  }

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
