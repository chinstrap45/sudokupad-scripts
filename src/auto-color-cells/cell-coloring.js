import { watchPageStyles } from '../../lib/page-style-watch.js'
import { isSelectionEntry } from '../../lib/replay-entries.js'
import { showColors } from './color-layer.js'
import { shownColors, toPlanCell } from './color-plan.js'
import { takeOffOldColors } from './old-colors.js'
import { isVisibleOnCell } from './palette-layout.js'

/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */

// Kept between paints, since each read puts a probe on the page.
/** @type {Map<string, boolean>} */
const keyVisibility = new Map()

/** @param {string} key */
function isVisibleKey (key) {
  const known = keyVisibility.get(key)
  if (known !== undefined) return known
  const visible = isVisibleOnCell(key)
  keyVisibility.set(key, visible)
  return visible
}

// Brings the layer in line with the board, the mode and the profile. It reads the board and writes nothing to it.
/**
 * @param {Session} session
 * @param {App} app
 */
export function paintBoard (session, app) {
  session.coloring.run(() => {
    const { cells } = app.puzzle
    showColors(app, cells, session.mode.on ? shownColors(cells.map(toPlanCell), session.loadGroups(), isVisibleKey) : [])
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
  if (loading.run(() => app.puzzle.cells.length > 0, () => true)) return fn()
  loading.run(() => {
    const handler = loading.bind(() => {
      app.puzzle.removeEventListener('progressloaded', handler)
      fn()
    })
    app.puzzle.addEventListener('progressloaded', handler)
  }, fn)
}

/**
 * @param {Session} session
 * @param {App} app
 * @param {Mode} next
 */
export function setMode (session, app, next) {
  session.showMode(next)
  paintBoard(session, app)
}

/**
 * @param {Session} session
 * @param {App} app
 */
export function installCellColoring (session, app) {
  const { coloring } = session
  let due = false
  // Once for all the actions of one turn (a group, an Undo, a whole saved progress), and after SudokuPad's own listeners, the fog's among them.
  const repaint = () => {
    if (due) return
    due = true
    queueMicrotask(() => { due = false; paintBoard(session, app) })
  }
  // SudokuPad writes its palette's colors in the root's style, and UI Tweaks the rules of its color pages in the head; neither says so.
  const paletteChanged = () => {
    if ([...keyVisibility].every(([key, visible]) => isVisibleOnCell(key) === visible)) return
    keyVisibility.clear()
    repaint()
  }
  // The board of a replay file, or of an Undo past a Restart, comes with a 'progressloaded' of its own that is no puzzle opening.
  let opening = true
  coloring.run(() => {
    watchPageStyles(coloring.bind(paletteChanged), { attributes: true })
    const { puzzle } = app
    puzzle.on('act', coloring.bind((/** @type {string} */ entry) => { if (!isSelectionEntry(entry)) repaint() }))
    for (const event of ['start', 'replaydone']) puzzle.on(event, coloring.bind(repaint))
    // Every puzzle opened in the tab, the ones of a pack among them.
    puzzle.on('loaded', coloring.bind(() => {
      opening = true
      session.openPuzzle()
      repaint()
    }))
    puzzle.on('progressloaded', coloring.bind(() => {
      if (opening) takeOffOldColors(session, app)
      opening = false
      repaint()
    }))
    if (puzzle.cells.length === 0) return
    session.openPuzzle()
    takeOffOldColors(session, app)
    paintBoard(session, app)
  })
}
