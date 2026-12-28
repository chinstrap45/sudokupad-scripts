/* global Framework */
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUTTON, cellColorsOn, coloredCountOn, GIVEN_COUNT, givensColoredOn, labelOn, LOW_FIVE_HIGH, MENU, MODE_KEY, MODE_STORAGE_KEY, ODD_EVEN, openMenuOn, openSession, pressTo, PROFILES_KEY, reloadSession, SAVED_MODE, savedModeOn, savedProfiles, tools } from './auto-color-cells-fixtures.mjs'
import { colorCell, enter, finishNote, gridPoint, redoAll, redoDepth, restart, selectCell, undoAll, undoDepth } from '../board.mjs'
import { flushSave } from '../all-scripts.mjs'
import { PUZZLE_URL } from '../page.mjs'
import { loadInPlace, openPuzzleStarted, puzzleData } from '../puzzles.mjs'
import { addScripts, reloadWith, scriptSource, useBrowser } from '../session.mjs'
import { settle } from '../settle.mjs'
import * as textAnywhere from '../text-anywhere/text-anywhere-fixtures.mjs'

// Undo never takes back turning coloring off, and no Undo or Redo after it brings a group color back (Chris, 2026-12-27, #2278).
const script = scriptSource('auto-color-cells.user.js')
const browser = useBrowser()

const TWO = [{ name: 'Odd/Even', groups: ODD_EVEN }, { name: 'Low/5/High', groups: LOW_FIVE_HIGH }]
const SAVED_ON = { ...savedProfiles({ profiles: TWO, active: 0 }), [MODE_STORAGE_KEY]: SAVED_MODE.On }
const SAVED_OFF = { ...SAVED_ON, [MODE_STORAGE_KEY]: SAVED_MODE.Off }
// A key of Odd/Even's groups and one of no group.
const GROUP_KEY = '1'
const FREE_KEY = '3'
// (0,0) is a given 5, which Odd/Even gives GROUP_KEY; (0,2), (0,3), (0,5) and (1,1) are empty.
const GIVEN = [0, 0]
const BLANK = [0, 3]

// What the player put on each cell, colors left out.
const entries = (p) => p.evaluate(() => Framework.app.puzzle.cells.map((c) => [c.propGet('normal') ?? '', [...c.propGet('corner')], [...c.propGet('centre')], [...c.propGet('pen')]]))
const coloredCells = async (p) => (await cellColorsOn(p)).flatMap((colors, i) => (colors.length > 0 ? [[Math.floor(i / 9), i % 9, ...colors]] : []))
// The colors SudokuPad drew, not only those the cells hold.
const drawnColors = (p) => p.locator('#cell-colors > *').count()

const undo = async (p) => {
  const depth = await undoDepth(p)
  await p.click('#control-undo')
  assert.equal(await settle(async () => (await undoDepth(p)) !== depth, true), true, 'the Undo changed the undo stack')
}
const redo = async (p) => {
  const depth = await redoDepth(p)
  await p.click('#control-redo')
  assert.equal(await settle(async () => (await redoDepth(p)) !== depth, true), true, 'the Redo changed the redo stack')
}
// SudokuPad loads the board from before a Restart at the first Undo with nothing left to undo since.
const undoPastRestart = async (p) => {
  while (await p.evaluate(() => Framework.app.preRestartSavedProgress !== undefined)) await p.click('#control-undo')
  assert.equal(await settle(async () => (await undoDepth(p)) > 0, true), true, 'the board from before the Restart is back')
}
// SudokuPad saves a state of the board every 100 entries, which its next Undo builds on.
const selectOften = (p) => p.evaluate(() => { for (let i = 0; i < 300; i++) { Framework.app.deselect(); Framework.app.select(Framework.app.grid.getCell(i % 9, 4)) } })
const staysOff = async (p, colors = [], message = '') => {
  assert.deepEqual(await settle(() => coloredCells(p), colors), colors, message)
  assert.equal(await labelOn(p), 'Off', message)
  assert.deepEqual(await savedModeOn(p), SAVED_MODE.Off, message)
}
// Undoes to the first move and redoes to the last, reading every board on the way. SudokuPad's Redo takes a selection along with the move after it, where an Undo takes it alone, so a Redo may pass boards.
const undoneAndRedone = async (p) => {
  const boards = [JSON.stringify(await entries(p))]
  while (await undoDepth(p) > 0) {
    await undo(p)
    boards.push(JSON.stringify(await entries(p)))
    await staysOff(p, [], `after Undo ${boards.length - 1}`)
  }
  let at = boards.length - 1
  while (await redoDepth(p) > 0) {
    await redo(p)
    const now = JSON.stringify(await entries(p))
    const next = boards.lastIndexOf(now, at)
    assert.notEqual(next, -1, `a Redo behind Undo ${at} shows a board the Undos showed: ${now}`)
    at = next
    await staysOff(p, [], `after the Redo of Undo ${at}`)
  }
  assert.equal(boards.indexOf(boards[at]), 0, 'the Redos end at the board the Undos began at')
  return boards
}

const useSession = (saved) => {
  const session = {}
  beforeEach(async () => { Object.assign(session, await openSession(browser(), script, { saved })) })
  afterEach(async () => {
    assert.deepEqual(session.errors, [])
    await session.context.close()
  })
  return session
}
const colored = async (p) => assert.equal(await settle(() => givensColoredOn(p), GIVEN_COUNT), GIVEN_COUNT)
const pickLowFiveHigh = async (p) => {
  await openMenuOn(p)
  await p.locator(`${MENU} [data-act=pick]`).filter({ hasText: 'Low/5/High' }).click()
  await p.locator(MENU).waitFor({ state: 'detached' })
}
const digitsAndMarks = async (p) => {
  await enter(p, 0, 2, '4')
  await selectCell(p, 0, 5)
  await p.evaluate(() => {
    const a = Framework.app
    a.act({ type: 'candidates', arg: '2' })
    a.act({ type: 'pencilmarks', arg: '7' })
    a.act({ type: 'pen', arg: 'a1' })
  })
  await enter(p, 1, 1, '7')
}

describe('coloring turned off after some moves', { concurrency: false }, () => {
  const session = useSession(SAVED_ON)

  it('the first Undo takes back the last move, and Undo to the start and Redo to the end keep coloring off and bring every move back', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    const depth = await undoDepth(p)
    await pressTo(p, 'Off')
    await staysOff(p)
    assert.equal(await undoDepth(p), depth, 'turning coloring off is no undo step')
    assert.equal(await drawnColors(p), 0)
    const played = await entries(p)
    const boards = await undoneAndRedone(p)
    assert.equal(JSON.parse(boards[1])[10][0], '', 'the first Undo takes the last digit')
    assert.deepEqual(await entries(p), played)
    assert.equal(await drawnColors(p), 0)
  })

  it('keeps the moves that could be redone', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    const played = await entries(p)
    await undo(p)
    await undo(p)
    const moves = await redoDepth(p)
    await pressTo(p, 'Off')
    assert.equal(await redoDepth(p), moves)
    await redoAll(p)
    await staysOff(p)
    assert.deepEqual(await entries(p), played)
  })

  it('moves after it undo and redo with it, and a reload, with the script or without, opens the same digits, marks and pen lines', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    await pressTo(p, 'Off')
    await enter(p, 0, 3, '6')
    await enter(p, 0, 2, 'Delete')
    await staysOff(p)
    await undoneAndRedone(p)
    await undo(p)
    await undo(p)
    await undo(p)
    await enter(p, 0, 3, '8')
    await staysOff(p)
    await undoneAndRedone(p)
    const played = await entries(p)
    await flushSave(p)
    await reloadSession(p, script)
    assert.deepEqual(await entries(p), played)
    await staysOff(p)
    await undoneAndRedone(p)
    assert.deepEqual(await entries(p), played)
    await flushSave(p)
    await reloadWith(p, [])
    assert.deepEqual(await entries(p), played)
    assert.equal(await coloredCountOn(p), 0)
  })

  it('Delete on a digit as the next move takes the digit alone, and Delete with nothing to clear keeps the Redos', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    await undo(p)
    await pressTo(p, 'Off')
    const moves = await redoDepth(p)
    await enter(p, BLANK[0], BLANK[1], 'Delete')
    assert.equal(await redoDepth(p), moves)
    await redoAll(p)
    await enter(p, 0, 2, 'Delete')
    const board = await entries(p)
    assert.deepEqual([board[2][0], board[10][0]], ['', '7'])
    await undo(p)
    assert.equal((await entries(p))[2][0], '4')
    await staysOff(p)
  })

  it('a color put on by hand after it undoes and redoes, a group\'s color on a cell that coloring had colored included', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await colorCell(p, GIVEN, GROUP_KEY)
    await colorCell(p, BLANK, FREE_KEY)
    const first = [...GIVEN, GROUP_KEY]
    const both = [first, [...BLANK, FREE_KEY]]
    await staysOff(p, both)
    const colorsSeen = []
    while (await undoDepth(p) > 0) {
      await undo(p)
      colorsSeen.push(await coloredCells(p))
      assert.equal(await labelOn(p), 'Off')
    }
    assert.deepEqual([...new Set(colorsSeen.map((colors) => JSON.stringify(colors)))], [both, [first], []].map((colors) => JSON.stringify(colors)), 'the first Undo takes back a selection')
    await redoAll(p)
    await staysOff(p, both)
    await flushSave(p)
    await reloadWith(p, [])
    assert.deepEqual(await coloredCells(p), both)
  })

  it('a color in no group put on before it stays, and undoes and redoes', async () => {
    const { p } = session
    await colored(p)
    await colorCell(p, BLANK, FREE_KEY)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await staysOff(p, [[...BLANK, FREE_KEY]])
    await undoAll(p)
    await staysOff(p)
    await redoAll(p)
    await staysOff(p, [[...BLANK, FREE_KEY]])
  })

  it('selections made while it is off, enough for SudokuPad to save states of the board, lose no digit at an Undo', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    await pressTo(p, 'Off')
    const played = await entries(p)
    await selectOften(p)
    await enter(p, 0, 3, '6')
    await undo(p)
    assert.deepEqual(await entries(p), played)
    await staysOff(p)
    const withSix = played.map((cell, i) => (i === 3 ? ['6', ...cell.slice(1)] : cell))
    await redo(p)
    assert.deepEqual(await entries(p), withSix)
    await undoAll(p)
    await redoAll(p)
    assert.deepEqual(await entries(p), withSix)
    await staysOff(p)
  })

  it('an Undo of a selection made after an Undo past its first move leaves the group colors off', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await enter(p, 0, 3, '6')
    await undo(p)
    await selectCell(p, 4, 4)
    await selectCell(p, 5, 5)
    const selections = () => p.evaluate(() => Framework.app.puzzle.undoSelection)
    assert.ok(await selections() > 0, 'the selections wait to be undone')
    while (await selections() > 0) {
      await undo(p)
      await staysOff(p)
    }
    await redoAll(p)
    assert.equal((await entries(p))[3][0], '6')
    await staysOff(p)
  })

  it('digits entered in place of an undone profile pick lose their colors too', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pickLowFiveHigh(p)
    await undo(p)
    for (const [col, digit] of /** @type {const} */ ([[3, '6'], [5, '2'], [6, '8'], [7, '2']])) await enter(p, 0, col, digit)
    await pressTo(p, 'Off')
    await undoneAndRedone(p)
  })

  it('a pause before a Restart moves no board on to other colors: the Undos past the Restart leave coloring off', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await p.evaluate(() => Framework.app.handleTimerUnpause({ duration: 2000 }))
    await enter(p, 0, 3, '6')
    await pressTo(p, 'Off')
    await enter(p, 0, 5, '8')
    await restart(p)
    await undoPastRestart(p)
    await undoneAndRedone(p)
  })

  it('a turn-on undone after a Restart: the Undos past it keep coloring off, and the Redo of the turn-on turns it on', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pickLowFiveHigh(p)
    await pressTo(p, 'Off')
    await restart(p)
    await pressTo(p, 'On')
    await undoAll(p)
    await undoPastRestart(p)
    await staysOff(p)
    await redoAll(p)
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await colored(p)
  })

  it('an Undo of a profile pick from before it leaves it off, and no color of either profile comes back', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pickLowFiveHigh(p)
    await enter(p, 0, 5, '6')
    await pressTo(p, 'Off')
    const played = await entries(p)
    await undoneAndRedone(p)
    assert.deepEqual(await entries(p), played)
    assert.equal((await tools(p).getState()).active, 1, 'the Redo of the pick picks it again')
  })

  it('after an Undo and a reload it is still off, with the Redos kept', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    const played = await entries(p)
    await pressTo(p, 'Off')
    await undo(p)
    const moves = await redoDepth(p)
    await flushSave(p)
    await reloadSession(p, script)
    await staysOff(p)
    assert.equal(await redoDepth(p), moves)
    await redoAll(p)
    assert.deepEqual(await entries(p), played)
    await staysOff(p)
    await undoneAndRedone(p)
  })

  for (const keepTime of [false, true]) {
    it(`then a Restart${keepTime ? ' with Keep Time' : ''}: the Undos past it bring the moves back and coloring stays off, after a reload too`, async () => {
      const { p } = session
      await colored(p)
      await digitsAndMarks(p)
      const played = await entries(p)
      await pressTo(p, 'Off')
      await restart(p, { keepTime })
      await staysOff(p)
      await undoPastRestart(p)
      await undoneAndRedone(p)
      await undo(p)
      assert.deepEqual(await entries(p), played)
      await staysOff(p)
      await undo(p)
      await undo(p)
      const undone = await entries(p)
      await flushSave(p)
      await reloadSession(p, script)
      // SudokuPad makes an undo step of the kept time on a reload, script or not, so an Undo from before it takes one move less.
      if (!keepTime) assert.deepEqual(await entries(p), undone)
      await staysOff(p)
    })
  }

  it('pressed after a Restart: the Undos past it bring the moves back and coloring stays off, and the saved progress holds no color of the Restart', async () => {
    const { p } = session
    await colored(p)
    await digitsAndMarks(p)
    const played = await entries(p)
    await restart(p, { keepTime: true })
    await colored(p)
    await enter(p, 0, 3, '6')
    await undo(p)
    await pressTo(p, 'Off')
    await undoPastRestart(p)
    await staysOff(p)
    await flushSave(p)
    const depth = await undoDepth(p)
    await reloadSession(p, script)
    assert.equal(await undoDepth(p), depth, 'a reload has as much to undo')
    await undo(p)
    assert.deepEqual(await entries(p), played)
    await staysOff(p)
  })

  it('then a Restart and a move: the Undos past it show no group color, and neither do the boards SudokuPad saved since', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await restart(p)
    await staysOff(p)
    await selectOften(p)
    await enter(p, 0, 3, '6')
    await undo(p)
    await staysOff(p)
    await undoPastRestart(p)
    await staysOff(p)
    await undoAll(p)
    await staysOff(p)
    await redoAll(p)
    await staysOff(p)
    assert.deepEqual((await entries(p)).slice(2, 4).map(([digit]) => digit), ['', '6'])
  })

  it('pressed after an undone profile pick and a reload: the Redo of the pick shows no colors, and the next move leaves none', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pickLowFiveHigh(p)
    await undo(p)
    await flushSave(p)
    await reloadSession(p, script)
    await pressTo(p, 'Off')
    await redoAll(p)
    await staysOff(p)
    await enter(p, 0, 3, '6')
    await staysOff(p)
    await undoneAndRedone(p)
    await flushSave(p)
    await reloadWith(p, [])
    assert.equal(await coloredCountOn(p), 0)
  })

  it('then its profile is deleted, and a reload before the next move: the group colors stay off, and the next move takes them out of the saved progress', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await colorCell(p, BLANK, GROUP_KEY)
    // The progress is saved before the Off, which asks for no save of its own.
    await flushSave(p)
    await p.evaluate(() => {
      const { puzzle } = Framework.app
      const trigger = puzzle.trigger.bind(puzzle)
      puzzle.trigger = (/** @type {string} */ name, /** @type {any[]} */ ...args) => name === 'progresssaved' ? undefined : trigger(name, ...args)
    })
    await pressTo(p, 'Off')
    await staysOff(p)
    await p.evaluate(([key, state]) => Framework.setData(key, state), /** @type {const} */ ([PROFILES_KEY, { profiles: [TWO[1]], active: 0 }]))
    await reloadSession(p, script)
    await staysOff(p)
    await undoneAndRedone(p)
    await enter(p, 0, 5, '8')
    await staysOff(p)
    await undoneAndRedone(p)
    await flushSave(p)
    await reloadWith(p, [])
    assert.equal(await coloredCountOn(p), 0)
  })

  it('then the puzzle\'s progress is loaded in place: nothing of the board before it comes back', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    const progress = await p.evaluate(() => Framework.app.puzzle.getProgress())
    await colorCell(p, BLANK, GROUP_KEY)
    await pressTo(p, 'Off')
    await p.evaluate((saved) => Framework.app.puzzle.loadProgress(saved), progress)
    assert.equal(await settle(async () => (await entries(p))[2][0], '4'), '4')
    await staysOff(p)
    await enter(p, 0, 5, '6')
    await staysOff(p)
  })

  it('turned on again, it colors the board, and that is an undo step: Undo turns it off, Redo on', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await undo(p)
    await pressTo(p, 'On')
    await colored(p)
    assert.deepEqual((await cellColorsOn(p))[2], [])
    await p.click('#control-undo')
    await settle(() => labelOn(p), 'Off')
    await staysOff(p)
    await p.click('#control-redo')
    assert.equal(await settle(() => labelOn(p), 'On'), 'On')
    await colored(p)
    await pressTo(p, 'Off')
    await undoneAndRedone(p)
    await staysOff(p)
  })

  it('a puzzle opened after it in the tab opens off, with nothing of the first one\'s', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'Off')
    await loadInPlace(p, 'off-second', { source: PUZZLE_URL.replace(/^https?:\/\/[^/]+\//, '') })
    await staysOff(p)
    await colorCell(p, GIVEN, GROUP_KEY)
    await enter(p, 0, 2, '4')
    await staysOff(p, [[...GIVEN, GROUP_KEY]])
    await undoAll(p)
    await staysOff(p)
    await redoAll(p)
    await staysOff(p, [[...GIVEN, GROUP_KEY]])
  })
})

describe('coloring turned off in another puzzle', { concurrency: false }, () => {
  const session = useSession(SAVED_ON)

  it('keeps a group\'s color put by hand on a cell with no digit when this one opens, and after the next move', async () => {
    const { p } = session
    await colored(p)
    await enter(p, 0, 2, '4')
    await colorCell(p, BLANK, GROUP_KEY)
    await flushSave(p)
    await p.evaluate(([key, off]) => Framework.setData(key, off), /** @type {const} */ ([MODE_KEY, SAVED_MODE.Off]))
    await reloadSession(p, script)
    await staysOff(p, [[...BLANK, GROUP_KEY]])
    await enter(p, 0, 5, '6')
    await staysOff(p, [[...BLANK, GROUP_KEY]])
    await undo(p)
    await staysOff(p, [[...BLANK, GROUP_KEY]])
  })
})

describe('coloring turned off on a puzzle not played yet', { concurrency: false }, () => {
  const session = useSession(SAVED_ON)

  it('leaves nothing to undo and no coloring under the first move', async () => {
    const { p } = session
    await colored(p)
    await pressTo(p, 'Off')
    await staysOff(p)
    assert.equal(await undoDepth(p), 0)
    await p.evaluate(() => Framework.app.restartPuzzle())
    await staysOff(p)
    await enter(p, 0, 2, '4')
    await staysOff(p)
    const colors = await p.evaluate(() => Framework.app.puzzle.replayStack.filter((entry) => entry.startsWith('co')).length)
    assert.equal(colors, 0)
    await undoneAndRedone(p)
  })

  it('a group\'s color put by hand on a given afterwards undoes and redoes, and the boards SudokuPad saves hold no coloring', async () => {
    const { p } = session
    await colored(p)
    await pressTo(p, 'Off')
    await selectOften(p)
    await enter(p, 0, 2, '4')
    await undo(p)
    await staysOff(p)
    await colorCell(p, GIVEN, GROUP_KEY)
    await enter(p, 0, 2, '4')
    await undo(p)
    await staysOff(p, [[...GIVEN, GROUP_KEY]])
    await redo(p)
    await staysOff(p, [[...GIVEN, GROUP_KEY]])
  })
})

describe('coloring on a puzzle with no givens', { concurrency: false }, () => {
  const opened = async (p, id) => {
    await openPuzzleStarted(p, puzzleData({ id }))
    await addScripts(p, [{ code: script }])
    await p.locator(BUTTON).waitFor({ state: 'visible' })
  }

  describe('turned off with moves to redo', { concurrency: false }, () => {
    const session = useSession(SAVED_ON)

    it('after a profile pick that changed no cell: the Redos show no color of the profile before it', async () => {
      const { p } = session
      await opened(p, 'off-undo-pick')
      await enter(p, 0, 2, '4')
      await enter(p, 0, 3, '5')
      await undoAll(p)
      if (await labelOn(p) === 'Off') await pressTo(p, 'On')
      await pickLowFiveHigh(p)
      assert.ok(await redoDepth(p) > 0, 'the pick kept the Redos')
      await pressTo(p, 'Off')
      await redoAll(p)
      assert.deepEqual((await entries(p)).slice(2, 4).map(([digit]) => digit), ['4', '5'])
      await staysOff(p)
    })
  })

  describe('turned off after a profile pick', { concurrency: false }, () => {
    const session = useSession(SAVED_ON)

    it('then a Restart: a color of the picked profile put by hand undoes and redoes with the moves after it', async () => {
      const { p } = session
      const hand = [[4, 4, LOW_FIVE_HIGH[0].key]]
      await opened(p, 'off-undo-restart')
      await enter(p, 0, 2, '4')
      await pickLowFiveHigh(p)
      const picked = await undoDepth(p)
      await pressTo(p, 'Off')
      await restart(p)
      await colorCell(p, [4, 4], hand[0][2])
      for (let i = 0; i < 36 && await undoDepth(p) <= picked + 3; i++) await enter(p, 5 + Math.floor(i / 9), i % 9, '5')
      assert.ok(await undoDepth(p) > picked + 3, 'more entries than before the Restart')
      while ((await entries(p))[45][0] === '5') {
        await undo(p)
        await staysOff(p, hand)
      }
    })
  })

  describe('never turned on', { concurrency: false }, () => {
    const session = useSession(SAVED_OFF)

    it('keeps a group\'s color put by hand on a digit through a reload, an Undo and the next move', async () => {
      const { p } = session
      const hand = [[0, 2, GROUP_KEY]]
      await opened(p, 'off-undo-hand')
      await enter(p, 0, 2, '5')
      await colorCell(p, [0, 2], GROUP_KEY)
      await enter(p, 0, 3, '6')
      await flushSave(p)
      await reloadSession(p, script)
      await staysOff(p, hand)
      await undo(p)
      await staysOff(p, hand)
      await enter(p, 0, 5, '4')
      await staysOff(p, hand)
      await flushSave(p)
      await reloadWith(p, [])
      assert.deepEqual(await coloredCells(p), hand)
    })
  })
})

describe('coloring turned on, then off', { concurrency: false }, () => {
  const session = useSession(SAVED_OFF)

  it('an Undo of the turn-on leaves coloring off, and the moves and hand colors from before it undo and redo', async () => {
    const { p } = session
    await colorCell(p, BLANK, GROUP_KEY)
    await enter(p, 0, 2, '4')
    await pressTo(p, 'On')
    await colored(p)
    await enter(p, 0, 5, '6')
    await pressTo(p, 'Off')
    await staysOff(p)
    const played = await entries(p)
    const hand = [[...BLANK, GROUP_KEY]]
    const seen = []
    while (await undoDepth(p) > 0) {
      await undo(p)
      assert.equal(await labelOn(p), 'Off')
      seen.push(JSON.stringify([await coloredCells(p), (await entries(p))[2][0]]))
    }
    // The hand color was on the board while coloring was off, so the boards from then show it.
    assert.deepEqual([...new Set(seen)], [[[], '4'], [hand, '4'], [hand, ''], [[], '']].map((board) => JSON.stringify(board)))
    await redoAll(p)
    assert.deepEqual(await entries(p), played)
    await staysOff(p)
  })
})

describe('coloring turned off with Text Anywhere', { concurrency: false }, () => {
  it('a note before it and one after it undo and redo in order with the digits', async () => {
    const { context, p, errors } = await openSession(browser(), script, { saved: SAVED_ON, also: [textAnywhere.script] })
    const note = async (at, text) => {
      await textAnywhere.pickTextAnywhere(p)
      await p.mouse.click(...await gridPoint(p, at))
      await p.keyboard.type(text)
      await finishNote(p)
    }
    const shows = async (want) => {
      assert.deepEqual(await settle(() => textAnywhere.texts(p), want), want)
      await staysOff(p)
    }
    try {
      await colored(p)
      await p.locator(textAnywhere.TOOL_BUTTON).waitFor({ state: 'visible' })
      await note([2.5, 2.5], '15')
      await pressTo(p, 'Off')
      await note([4.5, 4.5], '27')
      await shows(['15', '27'])
      const until = async (want, press) => {
        for (let i = 0; i < 8 && JSON.stringify(await textAnywhere.texts(p)) !== JSON.stringify(want); i++) await press(p)
        await shows(want)
      }
      await until(['15'], undo)
      await until([], undo)
      await until(['15'], redo)
      await until(['15', '27'], redo)
      assert.deepEqual(errors, [])
    } finally { await context.close() }
  })
})
