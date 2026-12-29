/* global PuzzleTools, SvgRenderer */
// The minimap: while Test Large Puzzle UI is zoomed in, a small picture of the board in a corner of the window, with a box round the part the controls column leaves in view.
import { PRIMARY_BUTTON, writeStyle } from '../../lib/basics.js'
import { fogReady, withBoardImage } from '../../lib/board-picture.js'
import { boxAround } from '../../lib/box-around.js'
import { GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID, GRID_LABELS_SELECTION_CLASSES } from '../../lib/grid-labels-marks.js'
import { trackDrag } from '../../lib/pointer-session.js'
import { BOARD_SELECTOR, CONTROLS_SELECTOR } from '../../lib/sudokupad.js'
import { HALO_LAYER_ID, UI_TWEAKS_STYLE_IDS } from '../../lib/ui-tweaks-halo.js'
import { CLASS_PREFIX, TILED_ATTR } from './names.js'
import { LARGE_PUZZLE } from './first-run.js'
import { BORDER_PX, EDGE_PX, boxOf, cellLinesShow, cornerStyle, gridFrame, mapSize, coveredBy, panToCentre, roomOf } from './minimap-geometry.js'
import { CELL_LINES, boardSvg, createMapFrame, gridOfPuzzle } from './minimap-frame.js'
/** @import { Geometry } from './minimap-geometry.js' */
/** @import { BoardChange } from './minimap-frame.js' */

const MINIMAP_ID = `${CLASS_PREFIX}minimap`
const MINIMAP_STYLE_ID = `${MINIMAP_ID}-style`
// How long after the last change to the board the picture is redrawn: a picture of a huge board keeps the page busy, so a run of quick changes makes one.
export const REDRAW_WAIT_MS = 500
// The size asked of SudokuPad's own SVG; the picture sets its own view and size, so only the call's shape needs one.
const SVG_REQUEST_PX = 96
// The layer the map sits in: over the board, under every dialog and the menu (docs/research/sudokupad-page-layers.md).
const MAP_Z_INDEX = 20
// Events a press or wheel on the map keeps from the board and the tools. Not `mouseup`: SudokuPad ends a drag over its board at it, wherever the drag is let go, and a press that
// began on the map sends none, since its `pointerdown` is prevented. A `touchend` goes to where its touch began, so one heard here is the map's own.
const KEPT_EVENTS = ['pointermove', 'pointerup', 'mousedown', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel']

const CSS = `
#${MINIMAP_ID} { position: fixed; z-index: ${MAP_Z_INDEX}; box-sizing: content-box; background: #fff; border: ${BORDER_PX}px solid #555; box-shadow: 0 1px 6px rgba(0, 0, 0, 0.35); cursor: crosshair; touch-action: none; user-select: none; overflow: hidden; }
#${MINIMAP_ID}[hidden] { display: none; }
#${MINIMAP_ID} canvas { display: block; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box { position: absolute; box-sizing: border-box; border: 2px solid #d02020; background: rgba(208, 32, 32, 0.12); pointer-events: none; }
#${MINIMAP_ID} .${CLASS_PREFIX}minimap-box[hidden] { display: none; }`

// With no top bar, or one scrolled out of the window, the area starts at the window's top: SudokuPad's page can scroll when much is drawn below or beside the grid.
const windowArea = () => ({ left: 0, top: Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0), right: window.innerWidth, bottom: window.innerHeight })
// What UI Tweaks has put on the board that the picture shows: the two styles its options write and whether its halo layer is in the SVG. A change in it is a change to the picture.
const styleKey = () => `${UI_TWEAKS_STYLE_IDS.map((id) => document.getElementById(id)?.textContent ?? '').join('|')}|${document.getElementById(HALO_LAYER_ID) ? 'halo' : ''}`
// Where the board's SVG is on the screen and the part of the board it shows.
const boardView = () => {
  const view = boardSvg().viewBox.baseVal
  return { svgRect: rectOf(boardSvg()), viewBox: { x: view.x, y: view.y, width: view.width, height: view.height } }
}
/** @param {Element} element */
const rectOf = (element) => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom } }

// `options` reads the saved options at each call: `minimap`, `minimapCorner` and `minimapSize`. Returns `start`, which watches the board, `optionsChanged`, to call when an
// option changes, `panBy`, which the two-finger scroll moves the view with, and `remove`, for a feature that has turned off. A change to UI Tweaks' halo or sizes is seen by the map itself (`styleKey`).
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
  const mapFrame = createMapFrame()
  let size = { width: 1, height: 1 }
  let drawnSize = ''
  /** @type {number | ReturnType<typeof setTimeout> | null} */
  let timer = null
  let running = false
  let again = false
  // The next picture is drawn without the wait: its size has changed, or the wait was over while another picture was drawn.
  let atOnce = false
  // Whether the canvas holds a picture of the board, kept while the map is hidden. The first picture of a very large board takes 0.3 s of the page, so until it is drawn each zoom or pan
  // puts it off again, and it comes once the board has been still for the wait (#2136).
  let pictured = false
  // Whether a picture has been tried on this page: until then nothing has looked for what is drawn past the grid.
  let looked = false
  // Whether the board has changed since the picture was last asked for. The watcher keeps running while the map is hidden, so a map that comes back over an unchanged board shows
  // the picture and the crop it had, and one over a changed board draws once (#2288).
  let stale = true
  // The board's place on the screen as last read, with the pan it was read at: a press works out the pan that centres a spot from these two.
  /** @type {{ geometry: Geometry, pan: number[] } | null} */
  let held = null
  let warned = false
  // The board's SVG the watcher is set on, which it stays on while the map is hidden.
  /** @type {Element | null} */
  let watched = null
  // `styleKey` as the picture was last asked for: a later one that differs asks for another picture.
  let pictureStyle = ''

  const wanted = () => options().minimap && Framework.getSetting(LARGE_PUZZLE) && largePuzzle().zoomLevel > 1

  // Draws the board onto the canvas; false, with the canvas left alone, where the board is not to be shown (fog not all in place).
  async function drawPicture () {
    if (!fogReady()) return false
    pictureStyle = styleKey()
    const text = await PuzzleTools.puzzleToSvg({ width: SVG_REQUEST_PX, height: SVG_REQUEST_PX, background: '#fff', showselection: false })
    // The fog can have moved while the board's styles were read.
    if (!fogReady()) return false
    const frame = await mapFrame.find(text)
    placeMap()
    const omit = cellLinesShow(frame, size, SvgRenderer.CellSize) ? undefined : CELL_LINES
    await withBoardImage(text, { viewBox: [frame.x, frame.y, frame.width, frame.height], width: size.width, height: size.height, omit }, (image) => {
      // Drawn in software: the graphics card loses a line much thinner than a pixel or draws it far too dark (#2272).
      const context = canvas.getContext('2d', { willReadFrequently: true })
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
    size = mapSize(mapFrame.current(), options().minimapSize, { width: area.right - area.left - gap, height: area.bottom - area.top - gap })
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
      stale = false
      let drawn = false
      try {
        drawn = await drawPicture()
      } catch (error) {
        if (!warned) console.warn(`${feature.label}: the picture could not be drawn, so the map shows the board's outline:`, error)
        warned = true
      }
      looked = true
      // A picture that did not come is tried again when the map comes back, whatever the board did.
      if (!drawn) stale = true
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

  // The part of the board in its room, from where the board and the controls column are now; no new picture.
  function moveBox () {
    // A map not yet drawn has its first picture waiting; one that is drawn and has changed size draws again at once.
    if (placeMap() && pictured) { atOnce = true; schedule() }
    const geometry = { ...boardView(), frame: mapFrame.current(), size }
    held = { geometry, pan: [...largePuzzle().panPos] }
    const place = boxOf(geometry, viewRoom())
    // Hidden with no size, since its border would still show.
    box.hidden = !place.width
    Object.assign(box.style, { left: `${place.left}px`, top: `${place.top}px`, width: `${place.width}px`, height: `${place.height}px` })
  }

  // A change to the board's marks: not the selection's highlight, and not the work a picture makes of the SVG (its root attributes, its styles).
  // Adjustable Grid Labels' selection highlight is no change to the board either: what it paints in the labels' two groups on every selection, the bands and the corner name (lib/grid-labels-marks.js).
  /** @param {Node & { classList?: DOMTokenList }} node */
  const isSelectionMark = (node) => GRID_LABELS_SELECTION_CLASSES.some((name) => node.classList?.contains(name))
  /** @param {BoardChange} record */
  const selectionMarksOnly = (record) => record.type === 'childList' && [GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID].includes(record.target.id) && [...record.addedNodes, ...record.removedNodes].every(isSelectionMark)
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
  // The board has changed since the picture: a map in view draws it after the wait, and a hidden one when it comes back.
  const markStale = () => {
    stale = true
    if (shown) schedule()
  }
  const watcher = new window.MutationObserver(feature.bind((records) => {
    // A hidden map is stale from its first change, so the rest are not read.
    if (!shown && stale) return
    const changes = records.filter(matters)
    mapFrame.drawingsChanged(changes)
    if (changes.length || styleChanged()) markStale()
  }))
  const headWatcher = new window.MutationObserver(feature.bind(() => { if (styleChanged()) markStale() }))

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
        if (shown) { shown = false; clearTimeout(timer); root.hidden = true }
        return
      }
      if (!root) build()
      if (!shown) {
        shown = true
        root.hidden = false
        const board = boardSvg()
        if (watched !== board) {
          watcher.disconnect()
          watched = board
          watcher.observe(board, { subtree: true, attributes: true, childList: true, characterData: true })
          stale = true
        }
        // A map that opens shows the board as it is now, whatever changed while it was hidden, once the zoom that opened it has stopped; one over a board that has not changed keeps its picture.
        if (!pictured || stale || styleChanged()) {
          mapFrame.drawingsChanged()
          schedule()
        }
      } else if (!pictured && !running) {
        schedule()
      }
      moveBox()
    })
  }

  // The size and corner are placed by `moveBox`, and a map that has just opened draws itself.

  // Where the board ends, for a press: the whole grid, also where the map is cropped, and what the map shows past it, with Adjustable Grid Labels' labels, which hide themselves from every picture. Before the first picture is tried the board's
  // own bounds stand in, which also count what is drawn there and shows nothing.
  function boardEdges () {
    const parts = looked ? [GRID_LABELS_GROUP_ID, GRID_LABELS_NUMBERS_ID].map((id) => /** @type {SVGGraphicsElement | null} */ (/** @type {unknown} */ (document.getElementById(id)))) : [boardSvg()]
    return boxAround([gridFrame(gridOfPuzzle()), mapFrame.current(), ...parts.map((part) => part?.getBBox()).filter((bounds) => bounds?.width)])
  }

  // The part of the window the board has room in: the page below the top bar, without the controls column.
  function viewRoom () {
    const controls = document.querySelector(CONTROLS_SELECTOR)
    return roomOf(windowArea(), controls ? rectOf(controls) : null)
  }

  // The two-finger scroll moves the view by (dx, dy) px of the screen, by the rule of a press on the map: the board stops at the edge of the room it has (#2215). The map need not be
  // on: the board's own frame stands in for the map, one px of it to a px of the screen, and no map covers a spot.
  /**
   * @param {number} dx
   * @param {number} dy
   */
  function panBy (dx, dy) {
    const lp = largePuzzle()
    // SudokuPad draws a zoom up to a frame or two after `zoomLevel` and `panPos` change: drawn now, so the move reads the board where they put it (#2242).
    lp.rawUpdateTransform()
    const { svgRect, viewBox } = boardView()
    const geometry = { svgRect, viewBox, frame: viewBox, size: { width: svgRect.right - svgRect.left, height: svgRect.bottom - svgRect.top } }
    const room = viewRoom()
    const spot = [(room.left + room.right) / 2 + dx - svgRect.left, (room.top + room.bottom) / 2 + dy - svgRect.top]
    lp.panPos = panToCentre(geometry, room, [...lp.panPos], spot[0], spot[1], { left: 0, right: 0, top: 0, bottom: 0 }, boardEdges())
    lp.updateTransform()
  }

  // A press on the map centres the board on that spot, and a drag keeps moving it; the board stops at the edge of the room it has (#2214).
  // A cancelled drag (Escape, a lost window, a move with no button held) leaves the view where it is, where Auto Rules Resizer's and Text Anywhere's put things back: a view is no change to undo.
  /** @param {PointerEvent} event */
  function press (event) {
    if (event.button !== PRIMARY_BUTTON) return
    // SudokuPad draws a zoom up to a frame or two after `zoomLevel` and `panPos` change: drawn now, so the press reads the board where they put it (#2242).
    largePuzzle().rawUpdateTransform()
    moveBox()
    const edges = boardEdges()
    /** @param {PointerEvent} at */
    const centre = (at) => {
      const inner = root.getBoundingClientRect()
      const lp = largePuzzle()
      const room = viewRoom()
      lp.panPos = panToCentre(held.geometry, room, held.pan, at.clientX - inner.left - root.clientLeft, at.clientY - inner.top - root.clientTop, coveredBy(room, rectOf(root)), edges)
      lp.updateTransform()
    }
    centre(event)
    trackDrag(window, {
      move: feature.bind((at) => { at.stopPropagation(); centre(at) }),
      end: feature.bind((_released, at) => at?.stopPropagation())
    })
  }

  // Auto Rules Resizer's corners and a button added to the column move or resize it with no change to the board's transform.
  function watchColumn () {
    const column = document.querySelector(CONTROLS_SELECTOR)
    if (!column) return
    const follow = feature.bind(() => { if (shown) moveBox() })
    new window.MutationObserver(follow).observe(column, { attributes: true, attributeFilter: ['style'] })
    // Its place is all in its style, and its size is not.
    new window.ResizeObserver(follow).observe(column)
  }

  let started = false
  // The watchers of the board's transform (a zoom, a pan, the board put at its size after a resize), of the controls column and of the window's size and scroll, once.
  function start () {
    if (started) return
    started = true
    new window.MutationObserver(feature.bind(refresh)).observe(document.querySelector(BOARD_SELECTOR), { attributes: true, attributeFilter: ['style'] })
    headWatcher.observe(document.head, { childList: true, subtree: true, characterData: true })
    watchColumn()
    window.addEventListener('resize', feature.bind(refresh))
    window.addEventListener('scroll', feature.bind(refresh))
    refresh()
  }

  // For a feature that has turned off. The observers and the window's listeners `start` added stay, idle while the feature is off.
  function remove () {
    watcher.disconnect()
    watched = null
    headWatcher.disconnect()
    clearTimeout(timer)
    root?.remove()
  }

  return { start, optionsChanged: refresh, remove, panBy }
}
