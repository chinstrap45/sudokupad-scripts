/* global Framework */
// A solve started with no script, or in 1.34.1 or older, can hold strokes with no color action before them, and an Undo then draws them in the color of the stroke it takes back (#2345).
import { before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import * as extras from './pen-tool-extras-fixtures.mjs'
import { restartPuzzle } from '../page.mjs'
import { clickAt, redoOnce, UNDO_PRESSES, undoAll, undoDepth, undoOnce } from '../board.mjs'
import { drawAcross, openPenTool, penDrawn, penEntries, selectPenOnPage } from '../pen.mjs'
import { settle } from '../settle.mjs'
import { addPage, reloadWith, useBrowser } from '../session.mjs'

const browser = useBrowser()
const OLD_LINE = ['1,1:15', '1,2:15']
const NEW_LINE = ['4,1:13', '4,2:13']

describe('Pen Tool Extras: an Undo in a solve started without it', { concurrency: false }, () => {
  let context, p, errors

  const pickColor = (key) => p.click(`.tool-pen button[data-key="${key}"]`)
  const line = (row) => drawAcross(p, row)
  const markCell = async (row, col) => {
    const count = (await penEntries(p)).length
    await clickAt(p, [row + 0.5, col + 0.5])
    assert.equal(await settle(async () => (await penEntries(p)).length, count + 1), count + 1, 'the click drew a mark')
  }
  // With no script SudokuPad leaves a line drawn again after its Undo with no color action of its own.
  const oldSolve = async (more = async () => {}) => {
    await reloadWith(p, [])
    await restartPuzzle(p)
    await openPenTool(p)
    await pickColor(5)
    await line(1)
    await undoOnce(p)
    await line(1)
    await more()
    assert.equal(await p.evaluate(() => Framework.app.puzzle.undoStack.slice(0, 5).some((entry) => entry.startsWith('pc'))), false, 'the first stroke has no color action')
    return penEntries(p)
  }
  const drawInThree = async () => {
    await selectPenOnPage(p, 1, 3)
    await line(4)
  }

  before(async () => {
    ;({ context, p, errors } = await extras.open(browser()))
  })

  for (const how of Object.keys(UNDO_PRESSES)) {
    it(`${how}: older lines and marks keep their color through the Undo and Redo of a new line, and a reload`, async () => {
      const old = await oldSolve(() => markCell(7, 7))
      assert.deepEqual(old, [...OLD_LINE, '7,7:55'])
      await extras.reload(p)
      await drawInThree()
      const both = [...old, ...NEW_LINE].sort()
      assert.deepEqual(await penEntries(p), both)
      await undoOnce(p, how)
      assert.deepEqual(await penEntries(p), old)
      assert.deepEqual(await penDrawn(p), ['pen-1 pencolor-5', 'pen-1 pencolor-5', 'pen-5 pencolor-5'], 'and is drawn in it')
      await redoOnce(p)
      assert.deepEqual(await penEntries(p), both)
      await undoOnce(p, how)
      assert.deepEqual(await penEntries(p), old)
      await extras.reload(p)
      assert.deepEqual(await penEntries(p), old, 'the solve reopens with its colors')
      await reloadWith(p, [])
      assert.deepEqual(await penEntries(p), old, 'and with no script')
    })
  }

  for (const how of Object.keys(UNDO_PRESSES)) {
    it(`${how}, more than 100 actions: each Undo back past the point it was reopened at keeps the colors and the digits, down to the empty board`, async () => {
      const digits = () => p.evaluate(() => Framework.app.puzzle.cells.filter((cell) => cell.value).length)
      const old = await oldSolve(async () => {
        await p.evaluate(() => {
          const { app } = Framework
          for (const cell of app.puzzle.cells.filter((c) => !c.given).slice(0, 34)) {
            app.select(cell)
            app.act({ type: 'value', arg: '1' })
            app.deselect()
          }
        })
        await markCell(7, 7)
        await markCell(7, 3)
      })
      assert.equal(await p.evaluate(() => Framework.app.puzzle.undoStack[Framework.app.puzzle.stateStack[0].actions - 1]), 'vl:1', 'SudokuPad saved a state right after a digit')
      const placed = await digits()
      await extras.reload(p)
      await drawInThree()
      await undoOnce(p, how)
      assert.deepEqual(await penEntries(p), old)
      await redoOnce(p)
      assert.deepEqual(await penEntries(p), [...old, ...NEW_LINE].sort())
      await undoOnce(p, how)
      assert.deepEqual(await penEntries(p), old)
      assert.equal(await digits(), placed)
      await undoOnce(p, how)
      await undoOnce(p, how)
      assert.deepEqual(await penEntries(p), OLD_LINE)
      assert.equal(await digits(), placed)
      // A deselect is undone in a press of its own, so a digit takes two.
      while (await digits() > 0) {
        await undoOnce(p, how)
        assert.deepEqual(await penEntries(p), OLD_LINE)
      }
      await undoAll(p)
      assert.deepEqual(await penEntries(p), [])
      await extras.reload(p)
      assert.deepEqual(await penEntries(p), [])
    })
  }

  it('old strokes of two colors keep both, with Undo pressed back past the point it was reopened at', async () => {
    const old = await oldSolve(async () => { await pickColor(3); await markCell(7, 7) })
    assert.deepEqual(old, [...OLD_LINE, '7,7:53'])
    await extras.reload(p)
    await selectPenOnPage(p, 1, 7)
    await line(4)
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), old)
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), OLD_LINE)
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), [])
    assert.equal(await undoDepth(p), 0, 'the first stroke went in one press')
  })

  // The replay as SudokuPad saved it, read with no script, and the pen strokes after each of its moves; a color action is no step of its own, since the script may have added one. The times are left out: SudokuPad saves none for an action that took no time, and
  // measures it anew at each load, so a slow load gives it one.
  const savedReplay = async () => {
    await reloadWith(p, [])
    return p.evaluate(async () => {
      const { puzzle } = Framework.app
      const withoutTime = (entry) => entry.split('/')[0]
      const entries = puzzle.replayStack.map(withoutTime)
      const progress = puzzle.getProgress()
      const steps = []
      puzzle.on('act', (act) => { if (!act.startsWith('pc')) steps.push(`${withoutTime(act)} ${puzzle.cells.flatMap((c) => c.pen.map((v) => `${c.row},${c.col}:${v}`)).sort().join(' ')}`) })
      puzzle.restartPuzzle()
      steps.length = 0
      await puzzle.loadProgress(progress)
      return { entries, steps }
    })
  }
  const openAndLeave = async () => {
    await extras.reload(p)
    const board = await penEntries(p)
    return { board, ...await savedReplay() }
  }

  const changedSolve = () => oldSolve(async () => {
    await pickColor(6)
    await line(3)
    await pickColor(9)
    await line(7)
    await undoOnce(p)
    assert.ok((await penEntries(p)).includes('1,1:19'), 'SudokuPad\'s Undo changed the first line')
    await pickColor(1)
    await line(5)
  })

  it('a solve whose first line an Undo had already changed keeps its saved replay, entry for entry (#2356)', async () => {
    await changedSolve()
    const board = await penEntries(p)
    const before = await savedReplay()
    const opened = await openAndLeave()
    assert.deepEqual(opened.entries, before.entries)
    assert.deepEqual(opened.steps, before.steps)
    assert.deepEqual(opened.board, board)
  })

  const rightClick = async (at) => {
    await clickAt(p, at, { button: 'right' })
    await extras.releaseSettled(p)
  }

  it('a line erased before the solve was closed, whose color is not known, comes back plain and in its pen after a right click that hits nothing (#2359)', async () => {
    await oldSolve(async () => {
      await pickColor(6)
      await line(3)
      await pickColor(5)
      await line(1)
    })
    const left = ['3,1:16', '3,2:16']
    assert.deepEqual(await penEntries(p), left, 'the line was drawn over and is gone')
    await extras.reload(p)
    await rightClick([6.5, 6.5])
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), [...OLD_LINE, ...left])
    assert.deepEqual([...new Set(await penDrawn(p))].sort(), ['pen-1 pencolor-5', 'pen-1 pencolor-6'])
  })

  it('a solve left as it is, since an Undo had changed its first line, undoes after a right click that hits nothing as with no script (#2359)', async () => {
    await changedSolve()
    // SudokuPad draws the older line in the color of the line undone.
    const undone = ['1,1:11', '1,2:11', '3,1:16', '3,2:16']
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), undone, 'with no script')
    await changedSolve()
    await extras.reload(p)
    await rightClick([6.5, 6.5])
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), undone)
  })

  it('a right click that erases a line in an older solve undoes and redoes with every color kept (#2359)', async () => {
    const old = await oldSolve()
    await extras.reload(p)
    await drawInThree()
    await rightClick([4.5, 2])
    assert.deepEqual(await settle(() => penEntries(p), old), old, 'the new line is erased')
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), [...OLD_LINE, ...NEW_LINE])
    await redoOnce(p)
    assert.deepEqual(await penEntries(p), old)
  })

  it('a solve whose first line never changed color gets it recorded, and its replay shows the same colors at every step (#2356)', async () => {
    await oldSolve(async () => {
      await pickColor(6)
      await line(3)
      await pickColor(1)
      await line(5)
    })
    const before = await savedReplay()
    const opened = await openAndLeave()
    const colors = (entries) => entries.filter((entry) => entry.startsWith('pc'))
    assert.deepEqual(colors(before.entries), ['pc:5', 'pc:6', 'pc:1'])
    assert.deepEqual(colors(opened.entries), ['pc:5', 'pc:5', 'pc:6', 'pc:1'])
    assert.ok(before.steps.some((step) => step.includes('1,1:15')), 'the steps show the line')
    assert.deepEqual(opened.steps, before.steps)
  })

  it('a line undone before the solve was closed comes back with Redo in its color, and keeps it', async () => {
    await oldSolve(() => undoOnce(p))
    await extras.reload(p)
    await redoOnce(p)
    assert.deepEqual(await penEntries(p), OLD_LINE)
    await drawInThree()
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), OLD_LINE)
  })

  it('a solve opened with the pen tool off, which SudokuPad draws in color 1, keeps its real color once the tool is on', async () => {
    await oldSolve()
    await p.evaluate(() => Framework.setSetting('toolpen', false))
    await reloadWith(p, [extras.SCRIPT_FILE])
    await openPenTool(p)
    assert.deepEqual(await penEntries(p), ['1,1:11', '1,2:11'], 'SudokuPad heard no color')
    await drawInThree()
    await extras.reload(p)
    assert.deepEqual(await penEntries(p), [...OLD_LINE, ...NEW_LINE])
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), OLD_LINE)
  })

  it('a solve loaded later on the same page is treated the same', async () => {
    await oldSolve()
    const progress = await p.evaluate(() => Framework.app.puzzle.getProgress())
    await extras.reload(p)
    await restartPuzzle(p)
    await p.evaluate((saved) => Framework.app.puzzle.loadProgress(saved), progress)
    assert.deepEqual(await penEntries(p), OLD_LINE)
    await openPenTool(p)
    await drawInThree()
    await undoOnce(p)
    assert.deepEqual(await penEntries(p), OLD_LINE)
  })

  it('a solve whose strokes all record their color is left as SudokuPad loads it', async () => {
    const stacksOf = (page) => page.evaluate(() => {
      const { undoStack, redoStack, replayStack, stateStack } = Framework.app.puzzle
      return { undoStack, redoStack, replayStack, states: stateStack.length }
    })
    await restartPuzzle(p)
    await openPenTool(p)
    await selectPenOnPage(p, 1, 5)
    await line(1)
    await undoOnce(p)
    await line(1)
    await drawInThree()
    await undoOnce(p)
    const progress = await p.evaluate(() => Framework.app.puzzle.getProgress())
    const load = async (page) => {
      await page.evaluate(async (saved) => { Framework.app.puzzle.restartPuzzle(); await Framework.app.puzzle.loadProgress(saved) }, progress)
    }
    await load(p)
    const withScript = await stacksOf(p)
    const stock = await addPage(context, [])
    await load(stock.p)
    const without = await stacksOf(stock.p)
    await stock.p.close()
    assert.ok(withScript.undoStack.some((entry) => entry.startsWith('pc')))
    assert.deepEqual(withScript, without)
  })

  it('logs no errors', () => assert.deepEqual(errors, []))
})
