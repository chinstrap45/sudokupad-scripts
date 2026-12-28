/* global SvgRenderer */
// What part of the board the minimap shows: the grid without the empty rows and columns at its edges, and what is drawn past it.
import { scanBoard } from '../../lib/board-picture.js'
import { PEN_HINT_LAYER_ID } from '../../lib/pen-marks.js'
import { SOLVER_LAYER_IDS } from '../../lib/sudokupad.js'
import { SCAN_CELL_PX, cellsOf, croppedFrame, filledCells, frameOfPixels, gridFrame, reachPastGrid, scanMargins, snapToGrid } from './minimap-geometry.js'
/** @import { Area, Frame } from './minimap-geometry.js' */

/** @typedef {{ type: string, attributeName?: string | null, target: Node & { id?: string, closest?: Element['closest'] }, addedNodes: Iterable<Node>, removedNodes: Iterable<Node> }} BoardChange what a MutationObserver reports of the board; a text's change has a text node for its target */

// The path SudokuPad draws the lines between all cells with.
export const CELL_LINES = '.cell-grid'
// What the player puts on the board, with the preview of a pen line. It is read off the cells, not the pixels, so a digit asks for no scan. UI Tweaks' halo needs no place here: it is the paper's white, which a scan does not see.
const PLAY_LAYERS = ['cell-colors', ...SOLVER_LAYER_IDS, PEN_HINT_LAYER_ID].map((id) => `#${id}`).join(', ')
const PLAY_PROPS = ['normal', 'centre', 'corner', 'colour']
// Layers in which a change asks for no scan: a loaded puzzle's givens change only their look, and the cells say which of them the fog hides.
const SCANLESS_LAYERS = `${PLAY_LAYERS}, #cell-givens, #fog-fogcover`
const NO_MARGINS = [0, 0, 0, 0]

export const gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize })
export const boardSvg = () => Framework.app.svgRenderer.getElem()

/** @param {SudokuCell} cell */
const areaOfCell = ({ row, col }) => ({ left: col, top: row, right: col + 1, bottom: row + 1 })
/** @param {Element} element */
const areaOfElement = (element) => cellsOf(/** @type {SVGGraphicsElement} */ (element).getBBox(), SvgRenderer.CellSize)
// The regions only save a scan, and their lines are in its pixels, so a SudokuPad that lists none here loses nothing else.
/** @returns {Area[]} */
const regionAreas = () => (Framework.app.puzzle.currentPuzzle?.cages ?? [])
  .flatMap((/** @type {any} */ cage) => cage.type === 'region' ? cage.parsedCells ?? [] : []).map(areaOfCell)
// A pen line belongs to one cell and runs into the next, so where it is drawn counts too; one that draws nothing, as Text Anywhere's undo mark, does not count at all.
/**
 * @param {SudokuCell} cell
 * @returns {Area[]}
 */
function areasOfPlay (cell) {
  const lines = Object.entries(cell.childElems).filter(([name]) => name.startsWith('cell-pen ')).map(([, element]) => element)
    .filter((element) => { const { width, height } = element.getBBox(); return width || height })
  return lines.length || PLAY_PROPS.some((prop) => cell.hasProp(prop)) ? [areaOfCell(cell), ...lines.map(areaOfElement)] : []
}

// The cells the fog leaves in view, as one string; empty on a puzzle with no fog.
const litCells = () => {
  const { cells } = Framework.app.puzzle
  return cells[0]?.hideclue === undefined ? '' : cells.flatMap((cell, i) => cell.hideclue ? [] : [i]).join(',')
}

// `find`'s answer, kept while every one of the values it was found from, `from`, is the same.
/** @template T */
function kept () {
  /** @type {{ from: (string | number)[], value: T } | null} */
  let last = null
  /**
   * @param {(string | number)[]} from
   * @param {() => Promise<T>} find
   */
  return async (from, find) => {
    if (!last || last.from.some((value, i) => value !== from[i])) last = { from, value: await find() }
    return last.value
  }
}

// `current` is the frame last found, `find` finds it for the board drawn as `text`, and `drawingsChanged` is told of the changes a picture shows, or of none when some may have been missed.
export function createMapFrame () {
  /** @type {Frame | null} */
  let frame = null
  // Raised at each change that asks for a scan.
  let changes = 0
  /** @type {ReturnType<typeof kept<Frame>>} */
  const past = kept()
  /** @type {ReturnType<typeof kept<Awaited<ReturnType<typeof findDrawn>>>>} */
  const drawn = kept()

  const current = () => frame ?? gridFrame(gridOfPuzzle())

  // A change to a part no longer on the board counts by the record of its removal: SudokuPad empties a digit's text before it takes it away.
  /** @param {BoardChange[]} [records] */
  function drawingsChanged (records) {
    if (!records || records.some(({ target }) => target.isConnected && !(target.closest ? target : target.parentElement)?.closest?.(SCANLESS_LAYERS))) changes++
  }

  // The grid and what is drawn past it. The scan is of the drawn pixels, so what the fog hides decides nothing but when it runs.
  /**
   * @param {string} text
   * @param {number[]} reach
   */
  function framePastGrid (text, reach) {
    const grid = gridOfPuzzle()
    return scanBoard(text, { ...grid, cellPx: SCAN_CELL_PX, margins: scanMargins(reach) }, ({ bounds, view, scale }) => snapToGrid(frameOfPixels(bounds, view, scale), grid))
  }

  // What the puzzle's own drawings reach, `areas`, and the cells where the player's could reach further, `rim`.
  /**
   * @param {string} text
   * @param {number[] | null} reach
   * @returns {Promise<{ areas: Area[], rim: SudokuCell[] }>}
   */
  async function findDrawn (text, reach) {
    const grid = gridOfPuzzle()
    const covered = filledCells(grid, regionAreas())
    const regions = covered ? [covered] : []
    // Regions that reach every side leave nothing to crop, as on an ordinary board.
    if (covered && !covered.left && !covered.top && covered.right === grid.cols && covered.bottom === grid.rows) return { areas: regions, rim: [] }
    const margins = reach ? scanMargins(reach) : NO_MARGINS
    const seen = await scanBoard(text, { ...grid, cellPx: SCAN_CELL_PX, margins, omit: `${CELL_LINES}, ${PLAY_LAYERS}`, atLeastGrid: false },
      ({ bounds, view, scale }) => Number.isFinite(bounds[0]) ? [cellsOf(frameOfPixels(bounds, view, scale), grid.cell)] : [])
    // A raster of the board can leave out a picture at an address, so the place of each is read off the board. One in the `defs`, as a fog's own picture, is drawn nowhere itself.
    const pictures = [...boardSvg().querySelectorAll('image')].filter((image) => !image.closest('defs'))
    const areas = [...regions, ...seen, ...pictures.map(areaOfElement)]
    const inner = filledCells(grid, areas)
    const rim = Framework.app.puzzle.cells.filter(({ row, col }) => !inner || row <= inner.top || row >= inner.bottom - 1 || col <= inner.left || col >= inner.right - 1)
    return { areas, rim }
  }

  /** @param {string} text */
  async function find (text) {
    const grid = gridOfPuzzle()
    // Read before the first wait: a change made during a scan asks for another.
    const [changesNow, lit] = [changes, litCells()]
    const { x, y, width, height } = boardSvg().getBBox()
    const reach = reachPastGrid({ x, y, width, height }, grid)
    const outer = reach ? await past([...[x, y, x + width, y + height].map(Math.round), lit], () => framePastGrid(text, reach)) : gridFrame(grid)
    const { areas, rim } = await drawn([changesNow, lit], () => findDrawn(text, reach))
    frame = croppedFrame(outer, grid, filledCells(grid, [...areas, ...rim.flatMap(areasOfPlay)]))
    return frame
  }

  return { current, find, drawingsChanged }
}
