/* global PuzzleTools, SvgRenderer */
// The minimap: while Test Large Puzzle UI is zoomed in, a small picture of the whole board in a corner of the window, with a box round the part on screen.
import { PRIMARY_BUTTON, PRIMARY_HELD, writeStyle } from '../../lib/basics.js'
import { fogReady, scanBoard, withBoardImage } from '../../lib/board-picture.js'
import { boxAround } from '../../lib/box-around.js'
import { GRID_LABELS_GROUP_ID, GRID_LABELS_SELECTION_CLASSES } from '../../lib/grid-labels-marks.js'
import { CAPTURE, trackPointer } from '../../lib/pointer-session.js'
import { BOARD_SELECTOR } from '../../lib/sudokupad.js'
import { HALO_LAYER_ID, UI_TWEAKS_STYLE_IDS } from '../../lib/ui-tweaks-halo.js'
import { CLASS_PREFIX, TILED_ATTR } from './names.js'
import { LARGE_PUZZLE } from './first-run.js'
import { BORDER_PX, EDGE_PX, boxOf, cornerStyle, frameOfPixels, gridFrame, mapSize, coveredBy, panToCentre, reachPastGrid, roomOf, scanMargins, snapToGrid } from './minimap-geometry.js'
/** @import { Frame, Geometry } from './minimap-geometry.js' */

/** @typedef {{ type: string, attributeName?: string | null, target: Node & { id?: string, closest?: Element['closest'] }, addedNodes: Iterable<Node>, removedNodes: Iterable<Node> }} BoardChange what a MutationObserver reports of the board; a text's change has a text node for its target */

const MINIMAP_ID = `${CLASS_PREFIX}minimap`
const MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`
// How long after the last change to the board the picture is redrawn: a picture of a huge board keeps the page busy, so a run of quick changes makes one.
export const REDRAW_WAIT_MS = 500
// The size asked of SudokuPad's own SVG; the picture sets its own view and size, so only the call's shape needs one.
const SVG_REQUEST_PX = 96
// The pixels of one cell while the picture's frame is found, and the layer the map sits in: over the board, under every dialog and the menu (docs/research/sudokupad-page-layers.md).
const SCAN_CELL_PX = 8
const MAP_Z_INDEX = 20
// Events a press or wheel on the map keeps from the board and the tools.
const KEPT_EVENTS = ['pointermove', 'pointerup', 'mousedown', 'touchstart', 'click', 'dblclick', 'contextmenu', 'wheel']
// Kept only when the press began on the map: SudokuPad ends a drag over its board at these, wherever the drag is let go.
const KEPT_RELEASES = ['mouseup', 'touchend']

const CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }`

// With no top bar, or one scrolled out of the window, the area starts at the window's top: SudokuPad's page can scroll when much is drawn below or beside the grid.
const gridOfPuzzle = () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols, cell: SvgRenderer.CellSize })
const boardSvg = () => Framework.app.svgRenderer.getElem()
const windowArea = () => ({ left: 0, top: Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0), right: window.innerWidth, bottom: window.innerHeight })
// What UI Tweaks has put on the board that the picture shows: the two styles its options write and whether its halo layer is in the SVG. A change in it is a change to the picture.
const styleKey = () => `${UI_TWEAKS_STYLE_IDS.map((id) => document.getElementById(id)?.textContent ?? '').join('|')}|${document.getElementById(HALO_LAYER_ID) ? 'halo' : ''}`
/** @param {Element} element */
const rectOf = (element) => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom } }

// `options` reads the saved options at each call: `minimap`, `minimapCorner` and `minimapSize`. Returns `start`, which watches the board, `optionsChanged`, to call when an
// option changes, and `remove`, for a feature that has turned off. A change to UI Tweaks' halo or sizes is seen by the map itself (`styleKey`).
/**
 * @param {Guard} guard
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
  // The next picture is drawn without the wait: its size has changed, or the wait was over while another picture was drawn.
  let atOnce = false
  // Whether the canvas holds a picture of the board since the map opened. The first picture of a very large board takes 0.3 s of the page, so until it is drawn each zoom or pan
  // puts it off again, and it comes once the board has been still for the wait (#2136).
  let pictured = false
  // Whether a picture has been tried on this page: until then nothing has looked for what is drawn past the grid.
  let looked = false
  // The board's place on the screen as last read, with the pan it was read at: a press works out the pan that centres a spot from these two.
  /** @type {{ geometry: Geometry, pan: number[] } | null} */
  let held = null
  let warned = false
  // `styleKey` as the picture was last asked for: a later one that differs asks for another picture.
  let pictureStyle = ''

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
    const found = await scanBoard(text, { rows: grid.rows, cols: grid.cols, cell: cellSize, cellPx: SCAN_CELL_PX, margins: scanMargins(reach) }, ({ bounds: drawn, view, scale }) => snapToGrid(frameOfPixels(drawn, view, scale), grid))
    cropKey = key
    return found
  }

  // Draws the board onto the canvas; false, with the canvas left alone, where the board is not to be shown (fog not all in place).
  async function drawPicture () {
    if (!fogReady()) return false
    pictureStyle = styleKey()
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
    timer = null
    if (running) { again = true; return }
    running = true
    try {
      if (!shown) return
      atOnce = false
      let drawn = false
      try {
        drawn = await drawPicture()
      } catch (error) {
        if (!warned) console.warn(`${feature.label}: the picture could not be drawn, so the map shows the board's outline:`, error)
        warned = true
      }
      looked = true
      canvas.style.display = drawn ? 'block' : 'none'
      if (drawn && shown) pictured = true
      moveBox()
    } finally {
      running = false
      // The wait of a change made meanwhile is over, so its picture comes at once; with a timer set, a later change is still waiting and its picture shows both.
      if (again && timer === null) { atOnce = true; schedule() }
      again = false
    }
  }

  function schedule () {
    clearTimeout(timer)
    timer = setTimeout(feature.bind(redraw), atOnce ? 0 : REDRAW_WAIT_MS)
  }

  // The part of the board in the window, from where the board is now; no new picture.
  function moveBox () {
    // A map not yet drawn has its first picture waiting; one that is drawn and has changed size draws again at once.
    if (placeMap() && pictured) { atOnce = true; schedule() }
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
  // The halo's layer is a copy of the board's texts, which an older UI Tweaks makes again after every picture, so a change in it asks for no picture (#1975); a change to the halo itself
  // is seen in `styleKey`, which the board's root and the head are checked for, and so is no redraw on an idle page.
  /** @param {BoardChange} record */
  const inHaloLayer = (record) => record.target.closest?.(`#${HALO_LAYER_ID}`)
  // Switching a mark off for its tile (mark-tiles.js) changes nothing the picture shows, and a picture that asked for another would be asked for again by the change it made.
  /** @param {BoardChange} record */
  const tilingOnly = (record) => record.type === 'attributes' && record.attributeName === TILED_ATTR
  /** @param {BoardChange} record */
  const matters = (record) => record.target !== boardSvg() && !tilingOnly(record) && !record.target.closest?.('defs, #cell-highlights') && !selectionMarksOnly(record) && !inHaloLayer(record)
  const styleChanged = () => styleKey() !== pictureStyle
  const watcher = new window.MutationObserver(feature.bind((records) => { if (records.some(matters) || styleChanged()) schedule() }))
  const headWatcher = new window.MutationObserver(feature.bind(() => { if (shown && styleChanged()) schedule() }))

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
    let pressedHere = false
    window.addEventListener('pointerdown', feature.bind((event) => { pressedHere = event.composedPath().includes(root) }), CAPTURE)
    for (const type of KEPT_RELEASES) root.addEventListener(type, feature.bind((event) => { if (pressedHere) keep(event) }), { passive: false })
    root.addEventListener('pointerdown', feature.bind((event) => { keep(event); press(event) }), { passive: false })
    document.body.append(root)
  }

  function refresh () {
    feature.run(() => {
      if (!wanted()) {
        if (shown) { shown = false; pictured = false; watcher.disconnect(); clearTimeout(timer); root.hidden = true; canvas.style.display = 'none' }
        return
      }
      if (!root) build()
      if (!shown) {
        shown = true
        root.hidden = false
        // A map that opens shows the board as it is now, whatever changed while it was hidden, once the zoom that opened it has stopped.
        watcher.observe(boardSvg(), { subtree: true, attributes: true, childList: true, characterData: true })
        schedule()
      } else if (!pictured && !running) {
        schedule()
      }
      moveBox()
    })
  }

  // The size and corner are placed by `moveBox`, and a map that has just opened draws itself.

  // Where the board ends, for a press: the map's frame, with Adjustable Grid Labels' labels, which hide themselves from every picture. Before the first picture is tried the board's
  // own bounds stand in, which also count what is drawn there and shows nothing.
  function boardEdges () {
    const drawn = /** @type {SVGGraphicsElement | null} */ (looked ? document.getElementById(GRID_LABELS_GROUP_ID) : boardSvg())?.getBBox()
    return drawn?.width ? boxAround([currentFrame(), drawn]) : currentFrame()
  }

  // A press on the map centres the board on that spot, and a drag keeps moving it; the board stops at the edge of the room it has (#2214).
  // Escape leaves the view where the drag took it, as SudokuPad's own drag of the board does: nothing of the puzzle was changed, so there is nothing to put back.
  /** @param {PointerEvent} event */
  function press (event) {
    if (event.button !== PRIMARY_BUTTON) return
    const edges = boardEdges()
    /** @param {PointerEvent} at */
    const centre = (at) => {
      const inner = root.getBoundingClientRect()
      const lp = largePuzzle()
      const area = windowArea()
      const controls = document.querySelector('#controls')
      const room = roomOf(area, controls ? rectOf(controls) : null)
      lp.panPos = panToCentre(held.geometry, room, held.pan, at.clientX - inner.left - root.clientLeft, at.clientY - inner.top - root.clientTop, coveredBy(room, rectOf(root)), edges)
      lp.updateTransform()
    }
    centre(event)
    const finish = () => {
      stop()
      window.removeEventListener('keydown', escape, CAPTURE)
      window.removeEventListener('blur', finish)
    }
    const escape = feature.bind((key) => {
      if (key.key !== 'Escape') return
      key.preventDefault()
      key.stopPropagation()
      finish()
    })
    const stop = trackPointer(window, {
      move: feature.bind((at) => {
        // The button was let go where the page could not hear it, outside the window.
        if (!(at.buttons & PRIMARY_HELD)) return finish()
        at.stopPropagation()
        centre(at)
      }),
      end: feature.bind((at) => { at.stopPropagation(); finish() })
    })
    window.addEventListener('keydown', escape, CAPTURE)
    window.addEventListener('blur', finish)
  }

  let started = false
  // The watchers of the board's transform (a zoom, a pan, the board put at its size after a resize) and of the window's size and scroll, once.
  function start () {
    if (started) return
    started = true
    new window.MutationObserver(feature.bind(refresh)).observe(document.querySelector(BOARD_SELECTOR), { attributes: true, attributeFilter: ['style'] })
    headWatcher.observe(document.head, { childList: true, subtree: true, characterData: true })
    window.addEventListener('resize', feature.bind(refresh))
    window.addEventListener('scroll', feature.bind(refresh))
    refresh()
  }

  // For a feature that has turned off. The observer and the resize listener `start` added stay, idle while the feature is off.
  function remove () {
    watcher.disconnect()
    headWatcher.disconnect()
    clearTimeout(timer)
    root?.remove()
  }

  return { start, optionsChanged: refresh, remove }
}
