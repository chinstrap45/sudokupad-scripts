// Ctrl+Z, Ctrl+Y and the arrow keys wait out a resize and a move (#1383).
import { after, before, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as textAnywhere from './text-anywhere-fixtures.mjs'
import { settle } from '../settle.mjs'
import { useBrowser } from '../session.mjs'
import { finishNote, gridPoint, undoDepth } from '../board.mjs'
import { middleOf } from '../input.mjs'

const { HANDLES, nearHandle: near } = textAnywhere
// In cells from the grid's top left: the note's middle, and the cell the digit and SudokuPad's cell cursor go to.
const NOTE_AT = [3.5, 4.5]
const CELL_AT = [8.5, 0.5]
const BOTTOM_RIGHT = 3
const DRAG_PX = 60
// How long a check waits to see that nothing more happens, well past the 120 ms after which a pointer held still draws its move again.
const QUIET_MS = 700

const browser = useBrowser()

describe('Text Anywhere\'s keys held during a resize and a move', { concurrency: false }, () => {
  let context, p, errors, noteBox

  const saved = () => textAnywhere.saved(p)
  const cursor = () => textAnywhere.cellCursor(p)
  const wait = () => p.evaluate((ms) => new Promise((resolve) => window.setTimeout(resolve, ms)), QUIET_MS)
  const selectNote = async () => p.mouse.click(...middleOf(await noteBox('N')))
  const handle = async () => middleOf(await p.locator(HANDLES).nth(BOTTOM_RIGHT).boundingBox())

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
    // Two digits with the second undone give SudokuPad's undo a step to lose and its redo a step to take, and the cell stays selected for the arrows to move.
    await p.click(textAnywhere.DIGIT_BUTTON)
    await p.mouse.click(...await gridPoint(p, CELL_AT))
    await p.keyboard.press('5')
    const floor = await undoDepth(p)
    await p.keyboard.press('6')
    assert.equal(await undoDepth(p) > floor, true, 'the second digit is a step')
    await p.keyboard.press('Control+z')
    assert.equal(await settle(() => undoDepth(p), floor), floor, 'the second digit is undone')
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
      let held
      assert.equal(depth > 0, true, 'SudokuPad has a step to lose')
      await heldDrag(await from(), async () => {
        await p.keyboard.press('Control+y')
        // Ctrl ends a move there, with its one undo mark (six or seven entries); a resize sends none.
        held = await undoDepth(p)
        assert.equal(gesture === 'move' ? held - depth >= 6 && held - depth <= 7 : held === depth, true, `Ctrl+Y brought back no step (${held - depth} entries added)`)
        // Ctrl's switch to Centre ended the selection, so the next move ends the gesture with the button still down: the press is held all the same.
        await p.mouse.move(...await gridPoint(p, NOTE_AT), { steps: 4 })
        await textAnywhere.frames(p)
        await p.keyboard.press('Control+z')
        assert.equal(await undoDepth(p), held, 'Ctrl+Z took no step')
      })
      await textAnywhere.pickTextAnywhere(p)
      const released = await undoDepth(p)
      await p.keyboard.press('Control+y')
      if (gesture === 'move') {
        // The release sent one undo mark, which ended the redo: Ctrl+Y has nothing to bring back, and Ctrl+Z takes the move's mark.
        assert.equal(released, held, 'the release added no step')
        assert.equal(await undoDepth(p), released, 'Ctrl+Y after the release has no redo')
        await p.keyboard.press('Control+z')
        assert.equal(await settle(() => undoDepth(p), depth), depth, 'Ctrl+Z after the release takes the move\'s mark back')
        return
      }
      assert.equal(await settle(async () => await undoDepth(p) > depth, true), true, 'Ctrl+Y after the release reaches SudokuPad')
      await p.keyboard.press('Control+z')
      assert.equal(await settle(() => undoDepth(p), depth), depth, 'Ctrl+Z after the release takes the redone step back')
      await p.keyboard.press('Control+z')
      assert.equal(await settle(() => undoDepth(p), depth - 1), depth - 1, 'Ctrl+Z after the release reaches SudokuPad')
    })

    it(`arrow keys during a ${gesture} move neither the note nor the cell cursor, and nudge again after the release`, async () => {
      const cells = await cursor()
      assert.equal(cells.length, 1, 'a cell is selected')
      let held
      await heldDrag(await from(), async () => {
        // A move held still draws once more, snapped to a nearby line. Its timer is the page's and due before `wait`'s, so it has fired however slow the box is, and `frames` lets it draw.
        await wait()
        await textAnywhere.frames(p)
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

  for (const [gesture, from] of Object.entries(gestures)) {
    it(`after a ${gesture} whose release the page never saw, Ctrl+Z reaches SudokuPad`, async () => {
      const depth = await undoDepth(p)
      const start = await from()
      await p.mouse.move(...start)
      await p.mouse.down()
      try {
        const at = [start[0] + DRAG_PX, start[1] + DRAG_PX]
        await p.mouse.move(...at, { steps: 8 })
        await textAnywhere.frames(p)
        // The next move with the button up is how the page learns of the release.
        await textAnywhere.moveWithButtonUp(p, at)
        await p.keyboard.press('Control+z')
        assert.equal(await settle(() => undoDepth(p), depth - 1), depth - 1, 'Ctrl+Z took a step')
      } finally {
        await p.mouse.up()
      }
    })
  }

  it('leaves no page error', () => assert.deepEqual(errors, []))
})
