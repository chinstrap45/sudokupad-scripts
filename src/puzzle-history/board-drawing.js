/* global PuzzleTools, Replay, SvgRenderer */
// Draws the board as a saved progress has it, without loading it: the moves are played on a grid and puzzle of their own, made with SudokuPad's own classes, which save nothing and
// are in no page. Their marks go into a parsed copy of the board's SVG. Kept only as a raster, since the SVG's text can hold clues the fog hides.
import { canvasOf, fogReady, scanBoard } from '../../lib/board-picture.js'
import { readProgress } from '../../lib/saved-progress.js'
import { cellUnder, noteLayer } from './note-layer.js'

// The longer side of a picture, in px, and the most px one cell gets.
const MAX_SIDE_PX = 900
const MAX_CELL_PX = 64
// The layers SudokuPad draws a cell's own content in (`Cell.renderContent`).
const CELL_LAYERS = ['cell-colors', 'cell-highlights', 'cell-errors', 'cell-givens', 'cell-pen', 'cell-pencilmarks', 'cell-candidates', 'cell-values']
const NO_BOX = { x: 0, y: 0, width: 0, height: 0 }

/** @typedef {{ app: any, digits: number, marked: number, empty: boolean }} PlayedBoard `marked` counts the cells with pencil marks; `empty` is a board with nothing of the solver's on it */

/** @returns {Promise<string>} the board's SVG as SudokuPad's own pictures have it, with the page's rules for every mark, on the board now or not */
export async function boardSvgText () {
  const text = await PuzzleTools.puzzleToSvg({ width: MAX_SIDE_PX, height: MAX_SIDE_PX, background: '#fff', showselection: false })
  const root = parse(text)
  // `getSvgCSS` leaves out a rule that matches nothing on the page now, and a digit's rule matches nothing on an empty board: each is handed over under a selector that always does.
  const sheets = [...document.styleSheets].map((sheet) => ({
    rules: [...sheet.cssRules].map((rule) => {
      const { selectorText, style } = /** @type {CSSStyleRule} */ (rule)
      return { cssText: rule.cssText, style, selectorText: selectorText && selectorText !== ':root' ? 'html' : selectorText }
    })
  }))
  root.querySelector('style').append(await PuzzleTools.getSvgCSS(sheets, {}))
  return serialize(root)
}
/** @param {string} text */
const parse = (text) => new window.DOMParser().parseFromString(text, 'image/svg+xml').documentElement
/** @param {Element} root */
const serialize = (root) => new window.XMLSerializer().serializeToString(root)

/**
 * @param {string | null} progress a saved progress; null for the puzzle not started
 * @returns {PlayedBoard}
 */
export function playBoard (progress) {
  const { app } = Framework
  const { grid: { constructor: Grid }, puzzle: { constructor: Puzzle } } = /** @type {any} */ (app)
  /** @type {any} */
  let penColor
  const own = Object.assign(Object.create(app), {
    cellRendering: false,
    disableRendering () {},
    renderCells () {},
    preRestartSavedProgress: undefined,
    // The pen's color is kept with the saved states an Undo goes back to, as SudokuPad's pen tool keeps its own.
    tools: { pen: { setStateColor (/** @type {any} */ color) { penColor = color }, getStateColor: () => penColor } },
    handleToolEventForwarding (/** @type {string} */ name, /** @type {any} */ state) {
      if (name === 'Createstate') state.pencolor = penColor
      if (name === 'Applystate') penColor = state.pencolor
    }
  })
  const parent = document.createElement('div')
  parent.innerHTML = '<div class="cells"></div>'
  const { rows, cols, cells } = app.puzzle
  own.grid = new Grid({ app: own, parent, rows, cols })
  // SudokuPad saves nothing while a replay plays, and here nothing may ever be saved.
  own.puzzle = Object.assign(new Puzzle({ app: own }), { cells: own.grid.getCellList(), replayPlaying: true, saveProgress () {}, undoSelection: 0 })
  own.puzzle.cells.forEach((/** @type {any} */ cell, /** @type {number} */ i) => {
    const { given, givenCentremarks = [], givenCornermarks = [] } = cells[i]
    Object.assign(cell, { given, givenCentremarks, givenCornermarks, candidates: [...givenCentremarks], pencilmarks: [...givenCornermarks] })
  })
  const { foglink } = app.currentPuzzle ?? {}
  if (foglink) {
    const ownCells = (/** @type {any[]} */ list = []) => list.map(({ row, col }) => own.grid.getCell(row, col))
    own.currentPuzzle = { ...app.currentPuzzle, foglink: foglink.map((/** @type {any[][]} */ [trigger, effect]) => [ownCells(trigger), ownCells(effect)]) }
  }
  // Which marks a cell takes depends on whether the fog hides its given.
  if (hasFog(own)) {
    const lit = onBoard(own, () => Framework.features.fog.getLitCells())
    own.puzzle.cells.forEach((/** @type {any} */ cell) => { cell.hideclue = !lit.includes(cell) })
  }
  const { replay } = (progress !== null && readProgress(progress)) || {}
  if (replay !== undefined) Replay.fixReplay(Replay.decode(replay)).actions.forEach((/** @type {string} */ action) => own.puzzle.act(action))
  const marks = own.puzzle.cells.map((/** @type {any} */ cell) => ({
    digit: cell.value !== undefined,
    marked: cell.candidates.some((/** @type {string} */ mark) => !cell.givenCentremarks.includes(mark)) || cell.pencilmarks.some((/** @type {string} */ mark) => !cell.givenCornermarks.includes(mark)),
    other: cell.colours.length > 0 || cell.pen.length > 0
  }))
  return {
    app: own,
    digits: marks.filter((/** @type {any} */ { digit }) => digit).length,
    marked: marks.filter((/** @type {any} */ { marked }) => marked).length,
    empty: !marks.some((/** @type {any} */ { digit, marked, other }) => digit || marked || other)
  }
}

/** @param {any} own */
const hasFog = (own) => own.currentPuzzle?.foglight !== undefined

// SudokuPad's fog feature reads the board off `Framework.app`: it is the board of our own for the length of `call`, in which nothing else runs.
/** @template T @param {any} own @param {() => T} call @returns {T} */
function onBoard (own, call) {
  const { app } = Framework
  Framework.app = own
  try {
    return call()
  } finally {
    Framework.app = app
  }
}

// Lifts the fog in `svg` as the digits of the board do.
/** @param {any} own @param {Element} svg */
function liftFog (own, svg) {
  // SudokuPad hides the SVG's parent for a moment to have it drawn again.
  document.createElement('div').append(svg)
  const part = (/** @type {string} */ id) => svg.querySelector(`#${id}`)
  const fog = Object.assign(Object.create(Framework.features.fog), {
    litCells: [], rafId: undefined, pathElem: part('fog-path'), fadeoutElem: part('fog-fadeout'), fadeinElem: part('fog-fadein'), renderFogPuffs () {}
  })
  // It draws nothing while a replay plays.
  const { puzzle: played } = own
  played.replayPlaying = false
  onBoard(own, () => fog.renderFog(true))
  played.replayPlaying = true
}

/**
 * @param {PlayedBoard} board
 * @param {string} svgText `boardSvgText()`
 * @param {TextNote[]} notes the notes to draw on the board, in the order they are drawn; one over a cell the fog hides is left out
 * @param {ColorSet | null} keptColors the note colors to draw them in while Text Anywhere has saved none
 * @returns {Promise<HTMLCanvasElement>} the board with what is drawn round it
 */
export function pictureOfBoard ({ app: own }, svgText, notes, keptColors) {
  if (!fogReady()) throw new Error('the board\'s fog is not whole')
  const svg = parse(svgText)
  CELL_LAYERS.forEach((id) => svg.querySelector(`#${id}`)?.replaceChildren())
  const live = Framework.app.svgRenderer
  own.svgRenderer = Object.assign(Object.create(live), {
    svgElem: svg,
    // SudokuPad measures each text it draws, and Firefox throws for one that is in no page.
    renderPart (/** @type {any} */ options) {
      const part = live.renderPart.call(this, options)
      part.getBBox = () => NO_BOX
      return part
    },
    // Pen Tool Extras puts a mark in its layer of the page's board, from where it is brought back.
    renderPen (/** @type {any} */ options) {
      const part = live.renderPen.call(this, options)
      svg.querySelector('#cell-pen').append(part)
      return part
    }
  })
  if (hasFog(own)) liftFog(own, svg)
  own.cellRendering = true
  own.puzzle.cells.forEach((/** @type {any} */ cell) => { cell.highlighted = false; cell.renderContent(true) })
  const { rows, cols } = own.puzzle
  const cellPx = Math.min(MAX_CELL_PX, MAX_SIDE_PX / Math.max(rows, cols))
  const cellSize = SvgRenderer.CellSize
  // On the page the notes lie over the fog, but the picture shows no more than the solver sees, and a note beside a hidden given can give it away.
  const hidden = (/** @type {TextNote} */ note) => {
    const at = hasFog(own) ? cellUnder(note, cellSize, rows, cols) : null
    return at !== null && own.grid.getCell(...at).hideclue === true
  }
  const layer = noteLayer(notes, { rows, cols, cell: cellSize, cellPx, hidden }, keptColors, svg.ownerDocument)
  if (layer) svg.append(layer)
  return scanBoard(serialize(svg), { rows, cols, cell: cellSize, cellPx }, ({ canvas, bounds: [left, top, right, bottom] }) => {
    const out = canvasOf(right - left, bottom - top)
    out.getContext('2d').drawImage(canvas, -left, -top)
    return out
  })
}
