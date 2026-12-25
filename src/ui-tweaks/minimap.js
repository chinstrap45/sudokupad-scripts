/* global PuzzleTools, SvgRenderer */
// The minimap: while Test Large Puzzle UI is zoomed in, a small picture of the whole board in a corner of the window, with a box round the part on screen.
import { PRIMARY_BUTTON, writeStyle } from '../../lib/basics.js'
import { MARGIN_CELLS, canvasOf, drawnBounds, fogReady, withBoardImage } from '../../lib/board-picture.js'
import { GRID_LABELS_GROUP_ID, GRID_LABELS_SELECTION_CLASSES } from '../../lib/grid-labels-marks.js'
import { trackPointer } from '../../lib/pointer-session.js'
import { CLASS_PREFIX } from './names.js'
import { HALO_LAYER_ID } from './board-css.js'
import { BORDER_PX, EDGE_PX, boxOf, cornerStyle, frameOfPixels, gridFrame, mapSize, panToCentre, reachPastGrid, snapToGrid } from './minimap-geometry.js'
/** @import { Frame, Geometry } from './minimap-geometry.js' */

/** @typedef {{ type: string, target: Node & { id?: string, closest?: Element['closest'] }, addedNodes: Iterable<Node>, removedNodes: Iterable<Node> }} BoardChange what a MutationObserver reports of the board; a text's change has a text node for its target */

const MINIMAP_ID = `${CLASS_PREFIX}minimap`
const MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`
// How long after the last change to the board the picture is redrawn.
export const REDRAW_WAIT_MS = 0
// The size asked of SudokuPad's own SVG; the picture sets its own view and size, so only the call's shape needs one.
const SVG_REQUEST_PX = 96
// The pixels of one cell while the picture's frame is found, and the layer the map sits in: over the board, under every dialog and the menu (docs/research/sudokupad-page-layers.md).
const SCAN_CELL_PX = 8
const MAP_Z_INDEX = 20
// Events a press or wheel on the map keeps from the board and the tools.
const KEPT_EVENTS = ['pointermove', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel']

const CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }`

// SudokuPad's own setting and feature for the Test Large Puzzle UI.
export const LARGE_PUZZLE = 'largepuzzle'

// With no top bar the window starts at the top of the page.
const gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize })
const boardSvg = () => Framework.app.svgRenderer.getElem()
const windowArea = () => ({ left: 0, top: document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0, right: window.innerWidth, bottom: window.innerHeight })
/** @param {Element} element */
const rectOf = (element) => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom } }

// `options` reads the saved options at each call: `minimap`, `minimapCorner` and `minimapSize`. Returns `start`, which watches the board, `optionsChanged`, to call when an
// option or the halo changes, and `remove`, for a feature that has turned off.
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ options: () => Record<string, any> }} setup
 */
export function createMinimap (guard, { options }) {
  const { minimap: feature } = guard.features
  const largePuzzle = () => Framework.features[LARGE_PUZZLE]
  /** @type {HTMLElement} */
  let root
  /** @type {HTMLCanvasElement} */
  let canvas
  /** @type {HTMLElement} */
  let box
  let shown = false
  // What the picture shows, in board units, and the key of what it was found from.
  /** @type {Frame | null} */
  let frame = null
  /** @type {string | null} */
  let cropKey = null
  let size = { width: 1, height: 1 }
  let drawnSize = ''
  /** @type {number | ReturnType<typeof setTimeout> | null} */
  let timer = null
  let running = false
  let again = false
  // The board's place on the screen as last read, with the pan it was read at: a press works out the pan that centres a spot from these two.
  /** @type {{ geometry: Geometry, pan: number[] } | null} */
  let held = null
  let warned = false

  const wanted = () => options().minimap && Framework.getSetting(LARGE_PUZZLE) && largePuzzle().zoomLevel > 1
  const currentFrame = () => frame ?? gridFrame(gridOfPuzzle())

  // The frame the picture shows: the grid, and what is drawn past it. Found again only when the board's bounds, to the unit, or the fog have changed;
  // the scan is of the drawn pixels, so what the fog hides decides nothing but when it runs.
  /** @param {string} text */
  async function frameFor (text) {
    const grid = gridOfPuzzle()
    const bounds = boardSvg().getBBox()
    const reach = reachPastGrid(bounds, grid)
    if (!reach) {
      cropKey = null
      return gridFrame(grid)
    }
    const revealed = Framework.app.puzzle.cells.reduce((count, cell) => count + (cell.hideclue === false ? 1 : 0), 0)
    const key = `${[bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height].map(Math.round).join(',')}:${revealed}`
    if (key === cropKey && frame) return frame
    const { cell: cellSize } = grid
    const margin = MARGIN_CELLS * cellSize
    const view = { x: -margin, y: -margin, width: grid.cols * cellSize + 2 * margin, height: grid.rows * cellSize + 2 * margin }
    const scale = SCAN_CELL_PX / cellSize
    const [width, height] = [view.width * scale, view.height * scale]
    const found = await withBoardImage(text, { viewBox: [view.x, view.y, view.width, view.height], width, height }, (image) => {
      const scan = canvasOf(width, height)
      const context = scan.getContext('2d', { willReadFrequently: true })
      context.drawImage(image, 0, 0, width, height)
      const inner = margin * scale
      return snapToGrid(frameOfPixels(drawnBounds(context.getImageData(0, 0, width, height), [inner, inner, width - inner, height - inner]), view, scale), grid)
    })
    cropKey = key
    return found
  }

  // Draws the board onto the canvas; false, with the canvas left alone, where the board is not to be shown (fog not all in place).
  async function drawPicture () {
    if (!fogReady()) return false
    const text = await PuzzleTools.puzzleToSvg({ width: SVG_REQUEST_PX, height: SVG_REQUEST_PX, background: '#fff', showselection: false })
    // The fog can have moved while the board's styles were read.
    if (!fogReady()) return false
    frame = await frameFor(text)
    placeMap()
    await withBoardImage(text, { viewBox: [frame.x, frame.y, frame.width, frame.height], width: size.width, height: size.height }, (image) => {
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, size.width, size.height)
      context.drawImage(image, 0, 0, size.width, size.height)
    })
    return true
  }

  // The map's size and corner; true when the size has changed, which leaves the canvas blank until it is drawn again.
  function placeMap () {
    const area = windowArea()
    const gap = 2 * (EDGE_PX + BORDER_PX)
    size = mapSize(currentFrame(), options().minimapSize, { width: area.right - area.left - gap, height: area.bottom - area.top - gap })
    const sizeKey = `${size.width}x${size.height}`
    Object.assign(root.style, { left: '', right: '', top: '', bottom: '', width: `${size.width}px`, height: `${size.height}px` }, cornerStyle(options().minimapCorner, area.top))
    if (sizeKey === drawnSize) return false
    drawnSize = sizeKey
    canvas.width = size.width
    canvas.height = size.height
    return true
  }

  async function redraw () {
    if (running) { again = true; return }
    running = true
    try {
      if (!shown) return
      let drawn = false
      try {
        drawn = await drawPicture()
      } catch (error) {
        if (!warned) console.warn(`${feature.label}: the picture could not be drawn, so the map shows the board's outline:`, error)
        warned = true
      }
      canvas.style.display = drawn ? 'block' : 'none'
      moveBox()
    } finally {
      running = false
      if (again) { again = false; schedule() }
    }
  }

  function schedule () {
    clearTimeout(timer)
    timer = setTimeout(feature.bind(redraw), REDRAW_WAIT_MS)
  }

  // The part of the board in the window, from where the board is now; no new picture.
  function moveBox () {
    if (placeMap()) schedule()
    const view = boardSvg().viewBox.baseVal
    const geometry = { svgRect: rectOf(boardSvg()), viewBox: { x: view.x, y: view.y, width: view.width, height: view.height }, frame: currentFrame(), size }
    held = { geometry, pan: [...largePuzzle().panPos] }
    const place = boxOf(geometry, windowArea())
    Object.assign(box.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px` })
  }

  // A change to the board's marks: not the selection's highlight, and not the work a picture makes of the SVG (its root attributes, its styles).
  // Adjustable Grid Labels' selection highlight is no change to the board either: what it paints in the labels' group on every selection, the bands and the corner name (lib/grid-labels-marks.js).
  /** @param {Node & { classList?: DOMTokenList }} node */
  const isSelectionMark = (node) => GRID_LABELS_SELECTION_CLASSES.some((name) => node.classList?.contains(name))
  /** @param {BoardChange} record */
  const selectionMarksOnly = (record) => record.type === 'childList' && record.target.id === GRID_LABELS_GROUP_ID && [...record.addedNodes, ...record.removedNodes].every(isSelectionMark)
  // The halo's layer is a copy of the board's texts that changes whenever the picture's own work changes the board, so a change in it asks for no picture (#1975); a change to the halo itself asks through `optionsChanged`.
  /** @param {BoardChange} record */
  const inHaloLayer = (record) => record.target.closest?.(`#${HALO_LAYER_ID}`)
  /** @param {BoardChange} record */
  const matters = (record) => record.target !== boardSvg() && !record.target.closest?.('defs, #cell-highlights') && !selectionMarksOnly(record) && !inHaloLayer(record)
  const watcher = new window.MutationObserver(feature.bind((records) => { if (records.some(matters)) schedule() }))

  function build () {
    writeStyle(MINIMAP_STYLE_ID, CSS)
    root = document.createElement('div')
    root.id = MINIMAP_ID
    root.hidden = true
    canvas = document.createElement('canvas')
    box = document.createElement('div')
    box.className = `${CLASS_PREFIX}minimap-box`
    root.append(canvas, box)
    const keep = feature.bind((event) => { event.preventDefault(); event.stopPropagation() })
    for (const type of KEPT_EVENTS) root.addEventListener(type, keep, { passive: false })
    root.addEventListener('pointerdown', feature.bind((event) => { keep(event); press(event) }), { passive: false })
    document.body.append(root)
  }

  function refresh () {
    feature.run(() => {
      if (!wanted()) {
        if (shown) { shown = false; watcher.disconnect(); clearTimeout(timer); root.hidden = true }
        return
      }
      if (!root) build()
      if (!shown) {
        shown = true
        root.hidden = false
        // A map that opens shows the board as it is now, whatever changed while it was hidden.
        watcher.observe(boardSvg(), { subtree: true, attributes: true, childList: true, characterData: true })
        schedule()
      }
      moveBox()
    })
  }

  // Asks for a new picture too: the map shows the halo, whose own changes `matters` leaves out.
  function optionsChanged () {
    refresh()
    feature.run(() => { if (shown) schedule() })
  }

  // A press on the map centres the board on that spot, and a drag keeps moving it.
  /** @param {PointerEvent} event */
  function press (event) {
    if (event.button !== PRIMARY_BUTTON) return
    /** @param {PointerEvent} at */
    const centre = (at) => {
      const inner = root.getBoundingClientRect()
      const lp = largePuzzle()
      lp.panPos = panToCentre(held.geometry, windowArea(), held.pan, at.clientX - inner.left - root.clientLeft, at.clientY - inner.top - root.clientTop)
      lp.updateTransform()
    }
    centre(event)
    trackPointer(window, {
      move: feature.bind((at) => { at.stopPropagation(); centre(at) }),
      end: feature.bind((at) => at.stopPropagation())
    })
  }

  let started = false
  // The watchers of the board's transform (a zoom, a pan, the board put at its size after a resize) and of the window, once.
  function start () {
    if (started) return
    started = true
    const watchBoard = () => {
      const board = document.getElementById('board')
      if (!board) return false
      new window.MutationObserver(feature.bind(refresh)).observe(board, { attributes: true, attributeFilter: ['style'] })
      return true
    }
    if (!watchBoard()) {
      const wait = new window.MutationObserver(feature.bind(() => { if (watchBoard()) wait.disconnect() }))
      wait.observe(document.body, { childList: true, subtree: true })
    }
    window.addEventListener('resize', feature.bind(refresh))
    refresh()
  }

  // For a feature that has turned off. The observer and the resize listener `start` added stay, idle while the feature is off.
  function remove () {
    watcher.disconnect()
    clearTimeout(timer)
    root?.remove()
  }

  return { start, optionsChanged, remove }
}
