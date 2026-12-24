/* global PuzzleTools, SvgRenderer */
// The minimap (#1711): while Large Puzzle UI is zoomed in, a small picture of the whole board in a corner of the window, with a box round the part on screen.
// The picture is a raster of the board drawn straight at the map's size on a canvas, redrawn after every change to the board.
import { PRIMARY_BUTTON, writeStyle } from '../../lib/basics.js'
import { MARGIN_CELLS, canvasOf, drawnBounds, fogReady, withBoardImage } from '../../lib/board-picture.js'
import { trackPointer } from '../../lib/pointer-session.js'
import { CLASS_PREFIX } from './names.js'
import { BORDER_PX, EDGE_PX, boxOf, cornerStyle, frameOfPixels, gridFrame, mapSize, panToCentre, reachPastGrid } from './minimap-geometry.js'

export const MINIMAP_ID = `${CLASS_PREFIX}minimap`
const MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`
// How long after the last change to the board the picture is redrawn. 0 draws right after every change; 500 would wait for half a second without one.
export const REDRAW_WAIT_MS = 0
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

const LARGE_PUZZLE = 'largepuzzle'

// What the board is, read from the page: its grid, the live SVG and the window the solver sees it in.
const gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize })
const boardSvg = () => Framework.app.svgRenderer.getElem()
const windowArea = () => ({ left: 0, top: document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0, right: window.innerWidth, bottom: window.innerHeight })
const rectOf = (element) => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom } }

// `options` reads the saved options at each call: `minimap`, `minimapCorner` and `minimapSize`. Returns `start`, which watches the board, and `refresh`,
// to call when an option changes.
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ options: () => Record<string, any>, waitMs?: number }} setup
 */
export function createMinimap (guard, { options, waitMs = REDRAW_WAIT_MS }) {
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
  let frame = null
  let cropKey = null
  let size = { width: 1, height: 1 }
  let drawnSize = ''
  let timer = null
  let running = false
  let again = false
  // The board's place on the screen as last read, with the pan it was read at: a press works out the pan that centres a spot from these two.
  let held = null
  let warned = false

  const wanted = () => options().minimap && Framework.getSetting(LARGE_PUZZLE) && largePuzzle().zoomLevel > 1
  const currentFrame = () => frame ?? gridFrame(gridOfPuzzle())

  // The frame the picture shows: the grid, and what is drawn past it. Found again only when what reaches past the grid, or the fog, has changed.
  async function frameFor (text) {
    const grid = gridOfPuzzle()
    const reach = reachPastGrid(boardSvg().getBBox(), grid)
    if (!reach) {
      cropKey = null
      return gridFrame(grid)
    }
    const revealed = Framework.app.puzzle.cells.reduce((count, cell) => count + (cell.hideclue === false ? 1 : 0), 0)
    const key = `${reach.join(',')}:${revealed}`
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
      return frameOfPixels(drawnBounds(context.getImageData(0, 0, width, height), [inner, inner, width - inner, height - inner]), view, scale)
    })
    cropKey = key
    return found
  }

  // Draws the board onto the canvas; false, with the canvas left alone, where the board is not to be shown (fog not all in place).
  async function drawPicture () {
    if (!fogReady()) return false
    const text = await PuzzleTools.puzzleToSvg({ width: 96, height: 96, background: '#fff', showselection: false })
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
    timer = setTimeout(feature.bind(redraw), waitMs)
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
  const matters = (record) => record.target !== boardSvg() && !record.target.closest?.('defs, #cell-highlights')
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

  // Called at each change to the board's transform, to the window and to an option.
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

  // A press on the map centres the board on that spot, and a drag keeps moving it. Only the primary button acts.
  function press (event) {
    if (event.button !== PRIMARY_BUTTON) return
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

  // Takes the map and its watchers off the page, for a feature that has turned off.
  function remove () {
    watcher.disconnect()
    clearTimeout(timer)
    root?.remove()
  }

  return { start, refresh, remove }
}
