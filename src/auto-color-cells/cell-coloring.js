import { autoKey, keyOfDigitMap } from './color-plan.js'
import { SVG_NAMESPACE } from '../../lib/element.js'
import { writeStyle } from '../../lib/basics.js'

/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */

/** @param {App} app */
const allCells = (app) => [].concat(app.puzzle.cells).flat(Infinity)

export const LAYER_ID = 'auto-color-layer'
// As SudokuPad's own `#cell-colors`. SudokuPad's Screenshot keeps a rule that starts with a board layer's id.
const LAYER_CSS = `#${LAYER_ID} { opacity: var(--cell-color-opacity); pointer-events: none; }`

/** @type {Map<number, { key: string, element: Element }>} */
const painted = new Map()

/** @param {App} app */
function layerOf (app) {
  const found = document.getElementById(LAYER_ID)
  if (found) return found
  const layer = document.createElementNS(SVG_NAMESPACE, 'g')
  layer.id = LAYER_ID
  writeStyle(`${LAYER_ID}-style`, LAYER_CSS)
  app.svgRenderer.getElem().querySelector('#cell-colors').before(layer)
  return layer
}

// Brings the layer in line with the board, the mode and the profile, and touches only the cells whose color differs. It reads the board and writes nothing to it.
/**
 * @param {Session} session
 * @param {App} app
 */
export function paint (session, app) {
  session.coloring.run(() => {
    const layer = layerOf(app)
    const keyOfDigit = keyOfDigitMap(session.mode.on ? session.loadGroups() : [])
    const cells = allCells(app)
    for (const [index, { element }] of painted) if (index >= cells.length) { element.remove(); painted.delete(index) }
    cells.forEach((cell, index) => {
      const key = autoKey(cell, keyOfDigit)
      const was = painted.get(index)
      // A new board empties every layer, this one too.
      if (was && was.key === key && was.element.parentNode === layer) return
      was?.element.remove()
      painted.delete(index)
      if (key === undefined) return
      const element = app.svgRenderer.renderCellWedge({ target: LAYER_ID, className: `cell-color color-${key}`, a1: 25, a2: 385, center: [cell.row + 0.5, cell.col + 0.5] })
      painted.set(index, { key, element })
    })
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

/**
 * @param {Session} session
 * @param {App} app
 * @param {Mode} next
 */
export function setMode (session, app, next) {
  session.showMode(next)
  paint(session, app)
}

/**
 * @param {Session} session
 * @param {App} app
 */
export function installCellColoring (session, app) {
  const { coloring } = session
  let due = false
  // Once for all the actions of one turn (a group, an Undo, a whole loaded progress), and after SudokuPad's own listeners, the fog's among them.
  const repaint = () => {
    if (due) return
    due = true
    queueMicrotask(() => { due = false; paint(session, app) })
  }
  coloring.run(() => {
    for (const event of ['act', 'loaded', 'reset', 'start', 'replaystep', 'replaydone']) app.puzzle.on(event, coloring.bind(repaint))
    app.puzzle.on('progressloaded', coloring.bind(() => { session.openPuzzle(); repaint() }))
    app.on('restarted', coloring.bind(repaint))
    if (allCells(app).length > 0) { session.openPuzzle(); paint(session, app) }
  })
}
