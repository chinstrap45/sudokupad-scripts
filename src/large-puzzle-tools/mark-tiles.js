// Mark tiles. SudokuPad repaints every center and corner mark on the board at any change, even a selection (docs/research/large-puzzle-speed.md § The tiles prototype). On a board
// of more than one tile, copies of the marks are drawn in tiles over the board, each an SVG of its own, so a change repaints only its own tile. SudokuPad's marks stay in the
// board and stay the truth: each is switched off (`display: none`, by TILED_ATTR and a rule that holds only on the page's board) once its copy is made, and the board's own SVG,
// which a screenshot, the minimap and Puzzle History's pictures copy, still holds every mark.
import { writeStyle } from '../../lib/basics.js'
import { watchPageStyles } from '../../lib/page-style-watch.js'
import { CLASS_PREFIX, TILED_ATTR, TILES_ID } from './names.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
// The side of a tile in cells; 14 was the first size tried, not a tuned one.
export const TILE_CELLS = 14
const STYLE_ID = `${TILES_ID}-style`
const MARK_CLASS = `${CLASS_PREFIX}mark`
// The board's two groups of marks, in the order SudokuPad draws them (the corner marks, then the center marks over them).
export const MARK_GROUPS = ['cell-pencilmarks', 'cell-candidates']
// What a copy needs of the page's styles: a copy sits outside `#svgrenderer`, so the rules that style a mark do not reach it and its own style holds each value.
const COPIED_STYLES = [
  'display', 'visibility', 'opacity', 'transform', 'transform-origin', 'transform-box',
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'paint-order',
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-stretch', 'letter-spacing', 'word-spacing', 'text-transform', 'text-anchor', 'text-rendering', 'white-space',
  'dominant-baseline', 'alignment-baseline', 'baseline-shift'
]
// Only the board's own SVG: the same attribute in a picture of the board (another SVG, with no `#board` over it) switches nothing off.
const TILES_CSS = `#board #svgrenderer [${TILED_ATTR}] { display: none !important; }
#${TILES_ID} { position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: visible; pointer-events: none; user-select: none; }
#${TILES_ID} svg { position: absolute; overflow: visible; pointer-events: none; }`

/**
 * Whether a grid is more than one tile, so that it gets tiles: a board that fits in one has nothing to gain.
 * @param {{ rows: number, cols: number }} grid
 */
export const needsTiles = ({ rows, cols }) => rows > TILE_CELLS || cols > TILE_CELLS

/**
 * The tile a mark belongs to, from its text's `x` and `y` (the middle of its cell, in the board's units), as `{ row, col }` in tiles.
 * @param {number} x
 * @param {number} y
 * @param {number} cell the cell's side in the board's units
 */
export const tileOf = (x, y, cell) => ({ row: Math.floor(y / cell / TILE_CELLS), col: Math.floor(x / cell / TILE_CELLS) })

/** @param {{ row: number, col: number }} tile */
export const tileKey = ({ row, col }) => `${row},${col}`

/**
 * A tile's square in the board's units.
 * @param {{ row: number, col: number }} tile
 * @param {number} cell
 */
export const tileRect = ({ row, col }, cell) => ({ x: col * TILE_CELLS * cell, y: row * TILE_CELLS * cell, size: TILE_CELLS * cell })

// What decides a mark's style: its tag, its class, and the count and value its attribute rules read.
/** @param {Element} element */
export const kindOf = (element) => `${element.tagName}|${element.getAttribute('class') ?? ''}|${element.getAttribute('data-count') ?? ''}|${element.getAttribute('data-val') ?? ''}`

// What a copy is made from: SudokuPad writes a mark's class and parts again whether or not they changed, so a mark is copied again only when this differs.
/** @param {Element} mark */
const signatureOf = (mark) => `${mark.getAttribute('x')}|${mark.getAttribute('y')}|${mark.getAttribute('class')}|${mark.getAttribute('style')}|${mark.getAttribute('data-count')}|${mark.getAttribute('data-val')}|${mark.innerHTML}`

const styleText = (element) => {
  const computed = window.getComputedStyle(element)
  return COPIED_STYLES.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(';')
}

// `source` reads, by name at each call: `grid` (`{ rows, cols }`), `cell` (the cell's side), `board` (the board's SVG) and `halo` (whether UI Tweaks' halo is on the board).
// `isOn` is the Speed fixes switch. Returns `start`, `refresh` (for an option that changed) and `remove` (for a feature that has turned off, which switches SudokuPad's marks back on).
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ grid: () => { rows: number, cols: number }, cell: () => number, board: () => SVGSVGElement, halo: () => boolean, isOn: () => unknown }} source
 */
export function createMarkTiles (guard, source) {
  const { markTiles: feature } = guard.features
  let active = false
  /** @type {HTMLElement | null} */
  let layer = null
  /** @type {Element[]} */
  let groups = []
  // Each tiled mark of SudokuPad's, and the copy of it and the tile the copy is in.
  /** @type {Map<Element, { copy: Element, tile: string, signature: string }>} */
  let copies = new Map()
  /** @type {Map<string, SVGSVGElement>} */
  let tiles = new Map()
  /** @type {Map<string, string>} */
  let styles = new Map()
  /** @type {Map<string, Element>} */
  let samples = new Map()
  let origin = { left: 0, top: 0, unit: 1 }
  /** @type {MutationObserver[]} */
  let watchers = []
  let timer = 0

  const groupsOf = () => MARK_GROUPS.map((id) => source.board().querySelector(`#${id}`))
  const isMark = (node) => node.nodeType === 1 && groups.includes(node.parentNode)
  const markOf = (node) => {
    let at = node
    while (at && !isMark(at)) at = at.parentNode
    return at
  }
  const wanted = () => Boolean(source.isOn()) && needsTiles(source.grid()) && !source.halo()

  // A style is read while its mark is switched on: the browser gives no position or size for a mark that is off.
  /** @param {Element} element */
  function styleOf (element) {
    const key = kindOf(element)
    const known = styles.get(key)
    if (known !== undefined) return known
    const off = element.closest(`[${TILED_ATTR}]`)
    off?.removeAttribute(TILED_ATTR)
    const read = styleText(element)
    off?.setAttribute(TILED_ATTR, '')
    styles.set(key, read)
    samples.set(key, element)
    return read
  }

  // The copy of a mark: its text and parts with their own style, and no class or data, so nothing of the page's styles or scripts matches it.
  /** @param {Element} mark */
  function copyOf (mark) {
    const copy = /** @type {Element} */ (mark.cloneNode(true))
    const from = [mark, ...mark.querySelectorAll('*')]
    const to = [copy, ...copy.querySelectorAll('*')]
    to.forEach((part, i) => {
      for (const { name } of [...part.attributes]) if (name === 'class' || name.startsWith('data-') || name === 'style') part.removeAttribute(name)
      part.setAttribute('style', styleOf(from[i]))
    })
    copy.setAttribute('class', MARK_CLASS)
    return copy
  }

  function placeLayer () {
    const svg = source.board()
    const box = svg.getBoundingClientRect()
    const base = /** @type {HTMLElement} */ (layer).getBoundingClientRect()
    const view = svg.viewBox.baseVal
    const width = Number.parseFloat(window.getComputedStyle(svg).width)
    if (!(width > 0) || !(view.width > 0)) return
    const unit = width / view.width
    // The board is scaled and moved as a whole, so a ratio of its own box to its own size is the scale it is under.
    const scale = box.width / width
    origin = { left: (box.left - base.left) / scale - view.x * unit, top: (box.top - base.top) / scale - view.y * unit, unit }
    for (const [key, tile] of tiles) placeTile(key, tile)
  }

  /**
   * @param {string} key
   * @param {SVGSVGElement} tile
   */
  function placeTile (key, tile) {
    const [row, col] = key.split(',').map(Number)
    const { x, y, size } = tileRect({ row, col }, source.cell())
    Object.assign(tile.style, { left: `${origin.left + x * origin.unit}px`, top: `${origin.top + y * origin.unit}px`, width: `${size * origin.unit}px`, height: `${size * origin.unit}px` })
  }

  function tileFor (key) {
    let tile = tiles.get(key)
    if (tile) return tile
    const [row, col] = key.split(',').map(Number)
    const { x, y, size } = tileRect({ row, col }, source.cell())
    tile = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, 'svg'))
    tile.setAttribute('viewBox', `${x} ${y} ${size} ${size}`)
    tile.setAttribute('class', `${CLASS_PREFIX}tile`)
    for (const id of MARK_GROUPS) {
      const group = document.createElementNS(SVG_NS, 'g')
      group.setAttribute('data-group', id)
      tile.append(group)
    }
    tiles.set(key, tile)
    placeTile(key, tile)
    ;/** @type {HTMLElement} */ (layer).append(tile)
    return tile
  }

  const groupIn = (tile, mark) => /** @type {Element} */ (tile.querySelector(`[data-group="${/** @type {Element} */ (mark.parentNode).id}"]`))

  // Reads for every mark come before any write, so the page restyles once for a batch and not for each mark.
  /** @param {Element[]} marks */
  function copyMarks (marks) {
    const made = marks.map((mark) => {
      const at = tileOf(Number(mark.getAttribute('x')) || 0, Number(mark.getAttribute('y')) || 0, source.cell())
      return { mark, key: tileKey(at), copy: copyOf(mark), signature: signatureOf(mark) }
    })
    for (const { mark, key, copy, signature } of made) {
      const held = copies.get(mark)
      const tile = tileFor(key)
      if (held && held.tile === key) held.copy.replaceWith(copy)
      else {
        held?.copy.remove()
        groupIn(tile, mark).append(copy)
      }
      copies.set(mark, { copy, tile: key, signature })
      mark.setAttribute(TILED_ATTR, '')
    }
  }

  function dropMark (mark) {
    copies.get(mark)?.copy.remove()
    copies.delete(mark)
  }

  function changed (records) {
    /** @type {Set<Element>} */
    const dirty = new Set()
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName === TILED_ATTR) continue
        const mark = markOf(record.target)
        if (mark) dirty.add(mark)
      } else if (record.type === 'characterData') {
        const mark = markOf(record.target)
        if (mark) dirty.add(mark)
      } else {
        for (const node of record.removedNodes) if (copies.has(node)) dropMark(node)
        for (const node of record.addedNodes) if (isMark(node)) dirty.add(node)
        if (!groups.includes(record.target)) {
          const mark = markOf(record.target)
          if (mark) dirty.add(mark)
        }
      }
    }
    const marks = [...dirty].filter((mark) => mark.isConnected && isMark(mark) && copies.get(mark)?.signature !== signatureOf(mark))
    for (const mark of copies.keys()) if (!mark.isConnected) dropMark(mark)
    if (marks.length > 0) copyMarks(marks)
  }

  function activate () {
    groups = /** @type {Element[]} */ (groupsOf())
    if (groups.some((group) => !group)) { groups = []; return }
    writeStyle(STYLE_ID, TILES_CSS)
    layer = document.createElement('div')
    layer.id = TILES_ID
    source.board().after(layer)
    active = true
    placeLayer()
    copyMarks(groups.flatMap((group) => [...group.children]))
    const watcher = new window.MutationObserver(feature.bind(changed))
    for (const group of groups) watcher.observe(group, { subtree: true, childList: true, attributes: true, characterData: true })
    watchers.push(watcher)
  }

  function deactivate () {
    for (const watcher of watchers) watcher.disconnect()
    watchers = []
    for (const mark of copies.keys()) mark.removeAttribute(TILED_ATTR)
    for (const group of groups) for (const mark of group.querySelectorAll(`[${TILED_ATTR}]`)) mark.removeAttribute(TILED_ATTR)
    layer?.remove()
    layer = null
    copies = new Map()
    tiles = new Map()
    styles = new Map()
    samples = new Map()
    groups = []
    active = false
  }

  // Which marks and whether the marks are SudokuPad's current ones: a puzzle loaded in the page, or a board drawn again, has other groups.
  function refresh () {
    feature.run(() => {
      const board = source.board()
      const current = MARK_GROUPS.map((id) => board.querySelector(`#${id}`))
      if (active && (!wanted() || current.some((group, i) => group !== groups[i]) || layer?.previousElementSibling !== board)) deactivate()
      if (!active && wanted()) activate()
    })
  }

  // A page style that changed (Dark Page, a size option, a setting): each kind of mark is read again from its sample, and every copy made again if one differs.
  function pageStyleChanged () {
    clearTimeout(timer)
    timer = window.setTimeout(feature.bind(() => {
      if (!active) return
      const differs = [...samples].some(([key, sample]) => {
        if (!sample.isConnected) return true
        const off = sample.closest(`[${TILED_ATTR}]`)
        off?.removeAttribute(TILED_ATTR)
        const read = styleText(sample)
        off?.setAttribute(TILED_ATTR, '')
        return read !== styles.get(key)
      })
      if (!differs) return
      styles = new Map()
      samples = new Map()
      copyMarks([...copies.keys()].filter((mark) => mark.isConnected))
    }), 0)
  }

  let started = false
  function start () {
    if (started) return
    started = true
    const place = feature.bind(() => { if (active) placeLayer() })
    // The board's SVG is sized by its style and view box; a window resize and a new puzzle change what the tiles lie on.
    new window.MutationObserver(place).observe(source.board(), { attributes: true, attributeFilter: ['style', 'viewBox'] })
    new window.MutationObserver(feature.bind(refresh)).observe(source.board(), { childList: true })
    new window.MutationObserver(feature.bind(pageStyleChanged)).observe(document.body, { attributes: true, attributeFilter: ['class'] })
    watchPageStyles(feature.bind(() => { if (active && !document.getElementById(STYLE_ID)) writeStyle(STYLE_ID, TILES_CSS); pageStyleChanged() }))
    window.addEventListener('resize', place)
    refresh()
  }

  return { start, refresh, remove: deactivate }
}
