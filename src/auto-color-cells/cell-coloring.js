import { trackRestartUndo } from './restart-undo.js'
import { changedIndices, colorSteps, enteredIndices, entrySignature, isEntryAction, isFogged, planCellColors, planSwitch, profileOfBoard, replayFromOpening, toPlanCell } from './color-plan.js'
import { isNoMove, isSelectionEntry } from '../../lib/replay-entries.js'
import { groupKeys, sameGroups } from './groups.js'
import { createHiddenColors } from './hidden-colors.js'
import { activeGroups, cellProfile, withCellProfile } from './profiles.js'
import { UNKNOWN_COLORS, outsideGroups, restoredColoring, strippedGivens } from './undo-history.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').PlanCell} PlanCell */
/** @typedef {import('./types.js').ColorOp} ColorOp */
/** @typedef {import('./types.js').StepProfiles} StepProfiles */
/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */

/** @param {App} app */
const allCells = (app) => [].concat(app.puzzle.cells).flat(Infinity)

// The apps whose conflict checks are held back now. SudokuPad checks after each action inside an undo step and at its end, and each check writes the class of every conflicting mark on the
// board, so only the last one is let through (#2151).
const checksHeld = new WeakSet()

// The apps whose board is being colored on opening. SudokuPad saves a second or more after an action, under the puzzle open by then, and one that lands before that puzzle's own progress is read deletes it:
// opening a puzzle asks for no save, and the next opening colors it the same way.
const savesHeld = new WeakSet()

// The actions that are no move.
const SELECTIONS = ['select', 'deselect', 'highlight']

// SudokuPad undoes everything between groupstart and groupend in one step.
/**
 * @template T
 * @param {App} app
 * @param {() => T} fn
 */
function inOneUndoStep (app, fn) {
  app.act({ type: 'groupstart' })
  checksHeld.add(app)
  try {
    return fn()
  } finally {
    checksHeld.delete(app)
    app.act({ type: 'groupend' })
  }
}

// SudokuPad's color tool toggles: it adds the key where every selected cell lacks it and removes it where all hold it; colorSteps only adds a key to cells that all lack it.
/**
 * @param {App} app
 * @param {SudokuCell[]} cells
 * @param {ColorOp[]} ops
 */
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

// Planned twice: with Multi-color off a cell holds one color, so putting back a cell's other colors can take off a group color planned as already there.
/**
 * @param {Session} session
 * @param {App} app
 * @param {(plans: PlanCell[]) => ColorOp[]} makeOps
 * @returns {boolean} whether it changed any cell
 */
function recolor (session, app, makeOps) {
  const { coloring } = session
  return coloring.run(() => {
    const first = allCells(app)
    const ops = makeOps(first.map(toPlanCell))
    if (ops.length === 0) return false
    const run = () => {
      runColorOps(app, first, ops)
      const second = allCells(app)
      runColorOps(app, second, makeOps(second.map(toPlanCell)))
    }
    if (app.puzzle.inGroup) run()
    else inOneUndoStep(app, run)
    return true
  }, () => false)
}

/**
 * @param {Session} session
 * @param {App} app
 */
const colorEnteredCells = (session, app) => recolor(session, app, (plans) => planCellColors(plans, session.loadGroups(), enteredIndices(plans)))

// A puzzle opened or reloaded shows the current choice, whatever profile its saved board was colored with: with coloring on, that profile's colors come off every cell with a digit or center marks and the active profile's go on (with coloring off they are hidden, `hidden-colors.js`).
// A color in no profile's group, and any color on a cell with no digit and no center marks, stays. A board no saved profile colored (or whose profile was deleted or edited since) has only the active profile's colors put on.
/**
 * @param {Session} session
 * @param {App} app
 * @returns {boolean} whether it changed any cell
 */
function colorOpenedBoard (session, app) {
  const { loadState, restoredAt } = session
  /** @type {string[] | undefined} */
  let boardKeys
  return recolor(session, app, (plans) => {
    const state = loadState()
    const found = profileOfBoard(state.profiles, state.active, plans)
    // The profile is read off the first board only: the second pass of `recolor` sees the first one's colors.
    boardKeys ??= found < 0 ? [] : groupKeys(state.profiles[found].groups)
    const groups = activeGroups(state)
    return planCellColors(plans, groups, enteredIndices(plans), [...new Set([...groupKeys(groups), ...boardKeys])], restoredAt)
  })
}

// With the wait off, `fn` runs at once. SudokuPad's events ignore `{ once: true }` (docs/research/sudokupad-custom-tool.md), so the handler removes itself.
/**
 * @param {Session} session
 * @param {App} app
 * @param {() => void} fn
 */
export function whenProgressLoaded (session, app, fn) {
  const { loading } = session
  if (loading.run(() => allCells(app).length > 0, () => true)) return fn()
  loading.run(() => {
    const handler = loading.bind(() => {
      app.puzzle.removeEventListener('progressloaded', handler)
      fn()
    })
    app.puzzle.addEventListener('progressloaded', handler)
  }, fn)
}

// Each app's hidden colors, made with its cell coloring.
/** @type {WeakMap<App, ReturnType<typeof createHiddenColors> & { dropOpening: () => boolean }>} */
const hiddenColors = new WeakMap()

// Runs a step that colors the board, and notes from which length of the undo stack its colors are on it.
/**
 * @param {Session} session
 * @param {App} app
 * @param {() => void} step
 */
function notingColors (session, app, step) {
  const hidden = hiddenColors.get(app)
  if (!hidden) return step()
  const before = hidden.stackDepth()
  step()
  hidden.spans.set(hidden.stackDepth() > before ? before + 1 : hidden.boardDepth(), groupKeys(session.loadGroups()))
}

// A step that changes no cell profile still records the one in force, by name only: an Undo's board is colored by it, and its groups stay as saved, since a Save in Off mode leaves no undo step to take them back.
/**
 * @param {Session} session
 * @param {App} app
 * @param {Mode} from
 * @param {Mode} to
 * @param {() => void} step
 * @param {StepProfiles} [profiles]
 */
function recordingModeStep (session, app, from, to, step, profiles) {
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

/**
 * @param {Session} session
 * @param {App} app
 * @param {Group[]} oldGroups
 * @param {Group[]} groups
 * @param {StepProfiles} [profiles]
 */
export function recolorProfileChange (session, app, oldGroups, groups, profiles) {
  const { mode, restoredAt } = session
  if (!mode.on || sameGroups(oldGroups, groups)) return
  recordingModeStep(session, app, mode, mode, () => notingColors(session, app, () => { recolor(session, app, (plans) => planSwitch(plans, oldGroups, groups, restoredAt)) }), profiles)
}

/**
 * @param {Session} session
 * @param {App} app
 * @param {Mode} next
 */
export function setMode (session, app, next) {
  const { showMode, coloring } = session
  const was = session.mode
  showMode(next)
  if (next.on === was.on) return
  if (!next.on) {
    coloring.run(() => turnOff(session, app))
    return
  }
  recordingModeStep(session, app, was, next, () => notingColors(session, app, () => {
    const hidden = hiddenColors.get(app)
    if (!hidden?.any()) return colorEnteredCells(session, app)
    inOneUndoStep(app, () => {
      hidden.takeOff()
      colorEnteredCells(session, app)
    })
  }))
}

// No action and no undo step (Chris, 2026-12-27): the group colors are hidden until the player's next move takes them off.
/**
 * @param {Session} session
 * @param {App} app
 */
function turnOff (session, app) {
  const hidden = hiddenColors.get(app)
  if (!hidden) return
  const unplayed = hidden.dropOpening()
  session.modeHistory.turnOff()
  hidden.spans.set(hidden.boardDepth(), groupKeys(session.loadGroups()))
  hidden.refresh()
  if (!unplayed) return
  // Nothing on the undo stack holds an unplayed puzzle's coloring any more.
  hidden.forget()
  hidden.spans.open(null)
}

// A step that colored or cleared cells is an undo step, so Undo and Redo move the mode and cell profile with the board.
/**
 * @param {Session} session
 * @param {App} app
 * @param {string} type
 * @returns {boolean}
 */
function followUndo (session, app, type) {
  const { modeHistory, loadState, saveState, showMode, showModeOnPage, holdProfile } = session
  const stackLength = app.puzzle.undoStack.length
  const inForce = cellProfile(loadState())
  const target = type === 'undo' ? modeHistory.undo(stackLength, inForce) : modeHistory.redo(stackLength)
  if (target === undefined) return false
  // A step that moved no profile saves none: a page holding a profile of its own does not save it for other puzzles with an Off or On.
  // A step the player did not take (`followStrippedGivens`) moves this page only: the saved mode and the saved pick stay as the player left them.
  if (target.profile && (target.profile.groups || target.profile.name !== inForce.name)) {
    const state = withCellProfile(loadState(), target.profile)
    if (target.pageOnly) holdProfile(state.active)
    else saveState(state)
  }
  if (target.pageOnly) showModeOnPage(target.mode)
  else showMode(target.mode)
  return true
}

// An Undo or Redo the mode history knows nothing of (a step from before a reload, or the load's own) can bring back the colors of another profile, or colors while coloring is off: the button and the next digit follow the board.
// That is for this page only: what is saved for other puzzles stays, as for an Undo that takes the colors off (`followStrippedGivens`).
/**
 * @param {Session} session
 * @param {App} app
 * @param {PlanCell[] | null} before The board before a Redo, copied.
 * @returns {boolean} whether a saved profile colored the board
 */
function followBoardProfile (session, app, before) {
  const { loadState, holdProfile, showModeOnPage, mode } = session
  const state = loadState()
  const after = allCells(app).map(toPlanCell)
  const found = profileOfBoard(state.profiles, state.active, after)
  // A Redo that takes back the colors an Undo of this kind brought: the button goes Off with them (an Undo's own case is `followStrippedGivens`).
  if (found < 0 && before && mode.on && strippedGivens(before, after, activeGroups(state))) showModeOnPage({ on: false })
  if (found >= 0 && (found !== state.active || !mode.on)) {
    holdProfile(found)
    showModeOnPage({ on: true })
  }
  return found >= 0
}

// A puzzle opened with moves to redo keeps its board, since a recoloring is an action and would empty the redo stack: the button and the next digit follow the board, on this page only.
// A board no saved profile colored reads Off, unless it has nothing for the current choice to color.
/**
 * @param {Session} session
 * @param {App} app
 */
function followOpenedBoard (session, app) {
  if (followBoardProfile(session, app, null)) return
  const plans = allCells(app).map(toPlanCell)
  if (planCellColors(plans, session.loadGroups(), enteredIndices(plans)).length > 0) session.showModeOnPage({ on: false })
}

// The restart's own coloring is an undo step too.
/**
 * @param {Session} session
 * @param {App} app
 */
function colorAfterRestart (session, app) {
  const { mode } = session
  if (mode.on) recordingModeStep(session, app, { on: false }, mode, () => { colorEnteredCells(session, app) })
}

// An Undo can take back a coloring the mode history does not hold (the load's, the opening's, or a press's after a reload). The button must not read On over bare givens, so coloring goes off, and the Redo of that step, which leaves the stack longer than the Undo did, puts it back.
// The saved mode stays for the next puzzle: the player picked none.
/**
 * @param {Session} session
 * @param {App} app
 * @param {PlanCell[]} before
 */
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

// Coloring an unplayed puzzle is no move: its colors become the board Undo rebuilds from (a saved state at an empty undo stack) and its steps are held off both stacks, so nothing is saved, there is nothing to undo and the puzzle still opens with Start Puzzle.
// The first move puts them back under itself, on the undo stack and the replay alike: a reload plays the player's own Undos and Redos over the replay, and one step more there than on the live stack shifts every Redo by one (#2031).
/**
 * @param {Session} session
 * @param {App} app
 */
function createOpening (session, app) {
  const { opening } = session
  /** @type {{ undo: unknown[], replay: string[] } | null} */
  let held = null
  const putBack = () => {
    if (!held) return
    const { puzzle } = app
    const { undo, replay } = held
    held = null
    puzzle.replayStack.splice(0, Infinity, ...replayFromOpening(replay, puzzle.replayStack, puzzle.undoStack))
    puzzle.undoStack.unshift(...undo)
    // The base board holds the coloring, and a state saved since counts its actions without it; Undo then rebuilds from the empty board until SudokuPad saves the next state.
    puzzle.stateStack.length = 0
  }
  opening.run(() => {
    const { puzzle } = app
    // With the coloring held off, an Undo or Redo can only be of a selection.
    opening.wrap(puzzle, 'logReplayAct', function (stock, act, elapsed) {
      if (!isNoMove(String(act))) putBack()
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
  // The coloring of a puzzle still unplayed leaves nothing behind when coloring is turned off; the selections and the kept time stay.
  const drop = () => {
    if (!held) return false
    const { undo, replay } = held
    held = null
    app.puzzle.undoStack.unshift(...outsideGroups(undo.map(String)))
    app.puzzle.replayStack.unshift(...outsideGroups(replay))
    app.puzzle.stateStack.length = 0
    return true
  }
  /** @param {ReturnType<typeof createHiddenColors>} hidden */
  const colorOpening = (hidden) => {
    hidden.putBack()
    session.openPuzzle()
    hidden.spans.open(UNKNOWN_COLORS)
    // With coloring off nothing is an action, so a puzzle left with moves to redo keeps them.
    if (!session.mode.on) return hidden.refresh()
    if (!app.puzzle.redoStack.map(String).every(isNoMove)) return followOpenedBoard(session, app)
    const unplayed = opening.run(() => app.puzzle.replayStack.every(isNoMove) && app.puzzle.redoStack.map(String).every(isSelectionEntry), () => false)
    savesHeld.add(app)
    try {
      notingColors(session, app, () => { colorOpenedBoard(session, app) })
    } finally {
      savesHeld.delete(app)
    }
    if (!unplayed) return
    hidden.spans.open(groupKeys(session.loadGroups()))
    opening.run(() => {
      const { puzzle } = app
      // The script can start between SudokuPad's 'loaded' and 'progressloaded', and then the second pass finds the first one's coloring in place.
      held = { undo: [...(held?.undo ?? []), ...puzzle.undoStack.splice(0)], replay: [...(held?.replay ?? []), ...puzzle.replayStack.splice(0)] }
      puzzle.stateStack.splice(0, Infinity, puzzle.createState())
    })
  }
  return { colorOpening, drop, heldSteps: () => held?.undo.length ?? 0 }
}

// The board an Undo loads from before a Restart ends in the Restart's clears. Its coloring joins their undo step, so taking it back changes no mode, and their replay entry, so a reload takes the same two Undos.
/**
 * @param {Session} session
 * @param {App} app
 */
function colorLoadedBoard (session, app) {
  const { coloring } = session
  const { mode } = session
  if (!mode.on) return
  coloring.run(() => {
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
  })
}

// A change SudokuPad would drop is not wrapped in a group: an empty group still empties the redo stack and leaves a dead undo step.
/**
 * @param {{ type: string }} action
 * @param {SudokuCell} cell
 */
function mayChange (action, cell) {
  if (action.type === 'value') return cell.propVisible('normal')
  if (action.type === 'candidates') return cell.propVisible('centre')
  const plan = toPlanCell(cell)
  return plan.value !== '' || plan.centre.length > 0
}

// A change SudokuPad already groups (a paste) gets its color changes added to that group: a second group would end it early. Replays and loading progress bypass app.act; Undo and Redo go through it.
/**
 * @param {Session} session
 * @param {App} app
 */
export function installCellColoring (session, app) {
  const opening = createOpening(session, app)
  const hidden = createHiddenColors(session, app, { heldSteps: opening.heldSteps, runPlan: (makeOps) => recolor(session, app, makeOps) })
  const { spans } = hidden
  const colorOpening = () => opening.colorOpening(hidden)
  const { coloring, modeHistory, loadGroups } = session
  coloring.run(() => {
    hiddenColors.set(app, { ...hidden, dropOpening: opening.drop })
    const restartUndo = trackRestartUndo(app, coloring.bind)
    // On a finished board none is held: SudokuPad's Check on Finish looks at the last digit's own check before it says the puzzle is solved.
    coloring.wrap(app, 'check', (stock, opts) => checksHeld.has(app) && opts?.checkConflicts && !app.puzzle.isCompleted() ? undefined : stock(opts))
    // The Restart's own coloring in the replay, which the Undo past the Restart puts behind the replay it loads, and saves (`Puzzle.execUndo`, script.js v0.621.1), though no undo step holds it.
    let restartColoring = { start: 0, length: 0 }
    // The length of the replay that Undo loaded: the coloring behind it is cut at the forced save, which comes in the same turn as the push; a later turn finds it cleared.
    /** @type {number | null} */
    let loadedReplay = null
    coloring.wrap(app.puzzle, 'saveProgress', function (stock, force) {
      if (savesHeld.has(app)) return undefined
      if (force && loadedReplay !== null) {
        this.replayStack.splice(loadedReplay + restartColoring.start, restartColoring.length)
        loadedReplay = null
      }
      return stock(force)
    })
    // SudokuPad saves a state of the board as the undo stack grows, a selection's entry included, and Undo builds on it.
    coloring.wrap(app.puzzle, 'logUndoAct', (stock, act) => hidden.withStackColors(() => stock(act)))
    // An Undo past a Restart loads the board from before it, which arrives after `act` returns and is no puzzle opening.
    let restartBoardDue = false
    // Every puzzle opened in the tab, the ones of a pack among them, and a replay file's board: loading progress resets the board, wiping an earlier pass.
    // With or without coloring on: an Off page still takes off the colors another profile left.
    app.puzzle.on('loaded', coloring.bind(() => {
      restartBoardDue = false
      hidden.forget()
    }))
    app.puzzle.on('reset', coloring.bind(hidden.forget))
    app.puzzle.on('progressloaded', coloring.bind(() => {
      if (!restartBoardDue) return colorOpening()
      restartBoardDue = false
      colorLoadedBoard(session, app)
      loadedReplay = app.puzzle.replayStack.length
      setTimeout(() => { loadedReplay = null })
      // The moves undone since the Restart are put behind this board's stack to redo.
      spans.set(hidden.stackDepth() + 1, UNKNOWN_COLORS)
      hidden.refresh()
    }))
    /**
     * @param {(action: unknown) => unknown} stock
     * @param {{ type: string, arg?: unknown }} action
     */
    const coloredEntry = (stock, action) => {
      if (!isEntryAction(action)) return stock(action)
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
    // With coloring off, a move on a board whose undo stack holds group colors takes them off in its own undo step.
    /**
     * @param {(action: unknown) => unknown} stock
     * @param {{ type: string, arg?: string }} action
     */
    const moveWhileOff = (stock, action) => {
      const { puzzle } = app
      // SudokuPad drops a clear that finds nothing to clear.
      const changesNothing = !action || SELECTIONS.includes(action.type) || (action.type === 'clear' && puzzle.findHighestCellProp(puzzle.selectedCells, action.arg) === undefined)
      if (changesNothing || spans.at(hidden.boardDepth()) === null) return stock(action)
      const startsGroup = action.type === 'groupstart'
      // The group's own start comes back here and takes the colors off.
      if (hidden.any() && !startsGroup && !puzzle.inGroup) return inOneUndoStep(app, () => stock(action))
      const before = hidden.stackDepth()
      if (!startsGroup) hidden.takeOff()
      const result = stock(action)
      if (startsGroup) hidden.takeOff()
      if (hidden.stackDepth() > before) spans.set(before + 1, null)
      return result
    }
    // A new action empties SudokuPad's redo stack, and the steps that could have been redone go with it.
    /**
     * @param {(action: unknown) => unknown} stock
     * @returns {(action: unknown) => unknown}
     */
    const forgettingRedo = (stock) => (action) => {
      const hadRedo = app.puzzle.redoStack.length > 0
      const depth = hadRedo ? hidden.boardDepth() : 0
      const result = stock(action)
      if (hadRedo && app.puzzle.redoStack.length === 0) {
        modeHistory.forgetRedo()
        spans.forgetAbove(depth)
      }
      return result
    }
    coloring.wrap(app, 'act', function (stock, action) {
      if (action?.type === 'undo' || action?.type === 'redo') {
        // The stack the Restart left holds its coloring, so the Undo that finds only that is shown an empty stack, on which SudokuPad loads the board.
        const loadsBeforeRestart = action.type === 'undo' && restartUndo.loadsBoard()
        if (loadsBeforeRestart) {
          restartBoardDue = true
          coloring.run(() => { app.puzzle.undoStack.length = 0 })
        }
        const wasOn = session.chosenMode.on
        hidden.putBack()
        // Copied: the Undo changes SudokuPad's own array.
        const before = wasOn && !loadsBeforeRestart ? allCells(app).map(toPlanCell).map((cell) => ({ ...cell, colours: [...cell.colours] })) : null
        const undone = stock(action)
        if (loadsBeforeRestart) {
          modeHistory.restoreBeforeRestart()
          spans.restoreBeforeRestart()
          return undone
        }
        const known = followUndo(session, app, action.type)
        if (before && action.type === 'undo') followStrippedGivens(session, app, before)
        // With coloring off by the player's choice the board's colors are hidden, not followed.
        if (!known && wasOn) followBoardProfile(session, app, action.type === 'redo' ? before : null)
        hidden.refresh()
        return undone
      }
      return (session.mode.on ? coloredEntry : moveWhileOff)(forgettingRedo(stock), action)
    })
    app.on('restarted', coloring.bind(() => {
      const sameBoard = restartUndo.sameBoard()
      const start = app.puzzle.replayStack.length
      modeHistory.restart(sameBoard)
      spans.restart(sameBoard, session.mode.on ? groupKeys(loadGroups()) : null)
      colorAfterRestart(session, app)
      restartColoring = { start, length: app.puzzle.replayStack.length - start }
    }))
    if (allCells(app).length > 0) colorOpening()
  })
}
