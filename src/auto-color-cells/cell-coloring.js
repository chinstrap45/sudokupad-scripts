// Coloring the board's cells in step with the mode: one undo step per change, the opening and a Restart handled apart.
import { trackRestartUndo } from './restart-undo.js'
import { changedIndices, colorSteps, enteredIndices, entrySignature, isEntryAction, isFogged, isSelectionEntry, planCellColors, planClear, planSwitch, toPlanCell } from './color-plan.js'
import { groupKeys, sameGroups } from './groups.js'
import { cellProfile, withCellProfile } from './profiles.js'
import { outsideGroups, restoredColoring, strippedGivens } from './undo-history.js'

const allCells = (app) => [].concat(app.puzzle.cells).flat(Infinity)

// SudokuPad undoes everything between groupstart and groupend in one step.
function inOneUndoStep (app, fn) {
  app.act({ type: 'groupstart' })
  try {
    return fn()
  } finally {
    app.act({ type: 'groupend' })
  }
}

// SudokuPad's color tool toggles: it adds the key where every selected cell lacks it and removes it
// where every cell holds it; colorSteps only ever adds a key to cells that all lack it.
function runColorOps (app, cells, ops) {
  const savedSelection = [...app.puzzle.selectedCells]
  try {
    colorSteps(cells, ops).forEach(({ type, arg, indices }) => {
      app.deselect()
      app.select(indices.map((i) => cells[i]))
      app.act({ type, arg })
    })
  } finally {
    app.deselect()
    if (savedSelection.length > 0) app.select(savedSelection)
  }
}

// Planned a second time after the first ops: with Multi-color off a cell holds one color, so putting back a
// cell's other colors can take off the group color planned as already there, which must go back on.
export function recolor (session, app, makeOps) {
  const { coloring } = session
  coloring.run(() => {
    const first = allCells(app)
    const ops = makeOps(first.map(toPlanCell))
    if (ops.length === 0) return
    const run = () => {
      runColorOps(app, first, ops)
      const second = allCells(app)
      runColorOps(app, second, makeOps(second.map(toPlanCell)))
    }
    if (app.puzzle.inGroup) run()
    else inOneUndoStep(app, run)
  })
}

const colorEnteredCells = (session, app) => recolor(session, app, (plans) => planCellColors(plans, session.loadGroups(), enteredIndices(plans)))

// SudokuPad's events ignore `{ once: true }` (docs/research/sudokupad-custom-tool.md), so a one-shot handler removes itself, under `feature`'s guard as SudokuPad calls it.
function onProgressLoadedOnce (app, feature, fn) {
  const cancel = () => app.puzzle.removeEventListener('progressloaded', handler)
  const handler = feature.bind((...args) => {
    cancel()
    return fn(...args)
  })
  app.puzzle.addEventListener('progressloaded', handler)
  return cancel
}

// Loading progress resets the board, so a pass before it would be wiped.
// With the wait off there is nothing to wait for, so `fn` runs at once. Returns what cancels the wait.
export function whenProgressLoaded (session, app, fn) {
  const { loading } = session
  const runNow = () => { fn(); return () => {} }
  if (loading.run(() => allCells(app).length > 0, () => true)) return runNow()
  return loading.run(() => onProgressLoadedOnce(app, loading, fn), runNow)
}

// A step that changes no cell profile still holds the one in force, by name only: the board an Undo brings back is colored by it, even after a pick that left no undo step,
// and its groups stay as saved, since a Save in Off mode leaves no undo step to take them back.
export function recordingModeStep (session, app, from, to, step, profiles) {
  const { coloring, loadState, modeHistory } = session
  const inForce = cellProfile(loadState())
  profiles ??= { from: inForce, to: inForce }
  coloring.run(() => {
    const before = app.puzzle.undoStack.length
    step()
    const after = app.puzzle.undoStack.length
    if (after > before) modeHistory.record(after, from, to, profiles)
  })
}

// A change of the cell profile recolors the board as one undo step; a change that leaves the groups as they were colors nothing, so it is none.
export function recolorProfileChange (session, app, oldGroups, groups, profiles) {
  const { mode, restoredAt } = session
  if (!mode.on || sameGroups(oldGroups, groups)) return
  recordingModeStep(session, app, mode, mode, () => recolor(session, app, (plans) => planSwitch(plans, oldGroups, groups, restoredAt)), profiles)
}

export function setMode (session, app, next) {
  const { loadGroups, restoredAt, showMode } = session
  const { mode } = session
  const was = mode
  showMode(next)
  recordingModeStep(session, app, was, next, () => {
    if (next.on && !was.on) colorEnteredCells(session, app)
    if (!next.on && was.on) recolor(session, app, (plans) => planClear(plans, groupKeys(loadGroups()), restoredAt))
  })
}

// Undo and Redo move the mode and the cell profile with the board: a step that colored or cleared cells is an undo step, so taking it back or putting it again changes them too.
function followUndo (session, app, type) {
  const { modeHistory, loadState, saveState, showMode } = session
  const stackLength = app.puzzle.undoStack.length
  const target = type === 'undo' ? modeHistory.undo(stackLength, cellProfile(loadState())) : modeHistory.redo(stackLength)
  if (target === undefined) return
  if (target.profile) saveState(withCellProfile(loadState(), target.profile))
  showMode(target.mode)
}

// The restart's own coloring is an undo step too.
function colorAfterRestart (session, app) {
  const { mode } = session
  if (mode.on) recordingModeStep(session, app, { on: false }, mode, () => colorEnteredCells(session, app))
}

// An Undo can take back a coloring the mode history does not hold: the load's, or the opening's or a press's after a reload. The button
// must not read On over bare givens, so coloring goes off, and the Redo of that step, which leaves the stack longer than the Undo did, puts it back.
// The player picked no mode, so the saved one stays for the next puzzle.
function followStrippedGivens (session, app, before) {
  const { loadGroups, loadState, restoredOn, restoredAt, modeHistory, showModeOnPage } = session
  const { mode } = session
  const after = allCells(app).map(toPlanCell)
  const groups = loadGroups()
  const restored = restoredColoring(before, after, groups)
  restored.forEach(({ index, keys }) => restoredOn.set(index, new Set([...restoredAt(index), ...keys])))
  if (restored.length > 0 || !mode.on || !strippedGivens(before, after, groups)) return
  const inForce = cellProfile(loadState())
  modeHistory.tookBack(app.puzzle.undoStack.length + 1, { on: false }, mode, { from: inForce, to: inForce })
  showModeOnPage({ on: false })
}

// Coloring an unplayed puzzle is no move of the player's. Its colors become the board SudokuPad's Undo rebuilds from (a saved state at
// an empty undo stack), and its replay entries are held off the replay, so nothing is saved and the puzzle still opens with Start Puzzle.
// The first move puts them back in front of itself, so the saved progress and a replay hold the coloring the later actions build on.
export function createOpening (session, app) {
  const { opening } = session
  let held = null
  const putBack = () => {
    if (!held) return
    app.puzzle.replayStack.unshift(...held)
    held = null
  }
  opening.run(() => {
    const { puzzle } = app
    opening.wrap(puzzle, 'logReplayAct', function (stock, act, elapsed) {
      if (!isSelectionEntry(String(act))) putBack()
      return stock(act, elapsed)
    })
    // A replay or saved progress clears the board before it plays, which SudokuPad does only for a replay that holds something.
    opening.wrap(puzzle, 'replayPlay', function (stock, ...args) {
      putBack()
      return stock(...args)
    })
    // Another puzzle in the same tab has nothing of this one's.
    puzzle.on('loaded', opening.bind(() => {
      if (!held) return
      held = null
      puzzle.stateStack.length = 0
    }))
  })
  return function colorOpening () {
    const unplayed = opening.run(() => app.puzzle.replayStack.every(isSelectionEntry) && app.puzzle.redoStack.length === 0, () => false)
    if (!unplayed) return colorEnteredCells(session, app)
    colorEnteredCells(session, app)
    // SudokuPad saves a moment after an action (`throttleFunc`, utilities.js v0.616.0), so the save the coloring asked for reads the replay with it held off.
    opening.run(() => {
      const { puzzle } = app
      puzzle.undoStack.length = 0
      puzzle.stateStack.length = 0
      puzzle.stateStack.push(puzzle.createState())
      held = puzzle.replayStack.splice(0)
    })
  }
}

// The board an Undo loads from before a Restart ends in the Restart's clears. Its coloring joins their undo step, so taking that step back changes no mode,
// and joins it on the replay too, so a reload takes the same two Undos to an empty board. SudokuPad then puts the Restart's own coloring back on the replay
// and saves (`Puzzle.execUndo`, script.js v0.616.0); the caller takes that off before the save, since the live stack does not hold it. Returns the replay's length without it.
function colorLoadedBoard (session, app) {
  const { coloring } = session
  const { mode } = session
  if (!mode.on) return null
  return coloring.run(() => {
    const { undoStack, replayStack } = app.puzzle
    const undoEnd = undoStack.pop()
    const replayEnd = replayStack.pop()
    app.puzzle.inGroup = true
    try {
      colorEnteredCells(session, app)
    } finally {
      app.puzzle.inGroup = false
      undoStack.push(undoEnd)
      if (replayEnd !== undefined) replayStack.push(replayEnd)
    }
    return replayStack.length
  }, () => null)
}

// A change SudokuPad would drop is not wrapped in a group: an empty group still empties the redo
// stack and leaves a dead undo step.
function mayChange (action, cell) {
  if (action.type === 'value') return cell.propVisible('normal')
  if (action.type === 'candidates') return cell.propVisible('centre')
  const plan = toPlanCell(cell)
  return plan.value !== '' || plan.centre.length > 0
}

// A change SudokuPad already runs inside its own group (a paste) has its color changes added to that
// group; opening a second would end it early. Replays and loading progress bypass app.act; Undo and Redo go through it.
export function installCellColoring (session, app) {
  const { coloring, modeHistory, loadGroups } = session
  coloring.run(() => {
    const restartUndo = trackRestartUndo(app, coloring.bind)
    // The replay length to cut the Restart's coloring back to at the next forced save, which `Puzzle.execUndo` makes in the same turn as its push; a later turn finds it cleared.
    let cutReplayAtSave = null
    coloring.wrap(app.puzzle, 'saveProgress', function (stock, force) {
      if (force && cutReplayAtSave !== null) {
        const putBack = this.replayStack.splice(cutReplayAtSave)
        this.replayStack.push(...outsideGroups(putBack))
        cutReplayAtSave = null
      }
      return stock(force)
    })
    const coloredEntry = (stock, action) => {
      if (!session.mode.on || !isEntryAction(action)) return stock(action)
      const touched = [...app.puzzle.selectedCells]
      if (!touched.some((cell) => mayChange(action, cell))) return stock(action)
      const all = allCells(app)
      const indices = touched.map((cell) => all.indexOf(cell))
      const before = touched.map((cell) => entrySignature(toPlanCell(cell)))
      const foggedBefore = all.map(isFogged)
      const enter = () => {
        const result = stock(action)
        const entryChanged = changedIndices(before, touched.map((cell) => entrySignature(toPlanCell(cell)))).map((i) => indices[i])
        const fogChanged = changedIndices(foggedBefore, allCells(app).map(isFogged))
        const changed = [...new Set([...entryChanged, ...fogChanged])]
        recolor(session, app, (plans) => planCellColors(plans, loadGroups(), changed))
        return result
      }
      return app.puzzle.inGroup ? enter() : inOneUndoStep(app, enter)
    }
    coloring.wrap(app, 'act', function (stock, action) {
      if (action?.type === 'undo' || action?.type === 'redo') {
        // The stack the Restart left holds its coloring, so the Undo that finds only that is shown an empty stack, on which SudokuPad loads the board.
        const loadsBeforeRestart = action.type === 'undo' && restartUndo.loadsBoard()
        if (loadsBeforeRestart) {
          // The board it loads ends in the Restart's clears, and arrives after `act` returns.
          onProgressLoadedOnce(app, coloring, () => {
            cutReplayAtSave = colorLoadedBoard(session, app)
            setTimeout(() => { cutReplayAtSave = null })
          })
          coloring.run(() => { app.puzzle.undoStack.length = 0 })
        }
        // A copy of each cell's colors: SudokuPad's array is the one the Undo changes.
        const before = action.type === 'undo' && !loadsBeforeRestart ? allCells(app).map(toPlanCell).map((cell) => ({ ...cell, colours: [...cell.colours] })) : null
        const undone = stock(action)
        if (loadsBeforeRestart) modeHistory.restoreBeforeRestart()
        else followUndo(session, app, action.type)
        if (before) followStrippedGivens(session, app, before)
        return undone
      }
      // A new action empties SudokuPad's redo stack, and the mode steps that could have been redone go with it.
      const hadRedo = app.puzzle.redoStack.length > 0
      const result = coloredEntry(stock, action)
      if (hadRedo && app.puzzle.redoStack.length === 0) modeHistory.forgetRedo()
      return result
    })
    // SudokuPad makes a new board object at a Restart only when something was entered; with nothing entered it keeps the one from before the earlier Restart.
    let keptBoard = app.preRestartSavedProgress
    app.on('restarted', coloring.bind(() => {
      modeHistory.restart(app.preRestartSavedProgress === keptBoard)
      keptBoard = app.preRestartSavedProgress
      colorAfterRestart(session, app)
    }))
  })
}
