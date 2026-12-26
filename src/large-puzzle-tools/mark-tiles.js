// Mark tiles. SudokuPad repaints every center and corner mark on the board at any change, even a selection (docs/research/large-puzzle-speed.md § The tiles prototype). On a board
// of more than one tile, copies of the marks are drawn in tiles over the board, each an SVG of its own, so a change repaints only its own tile. SudokuPad's marks stay in the
// board and stay the truth: each is switched off (`display: none`, by TILED_ATTR and a rule that holds only on the page's board) once its copy is made, and the board's own SVG,
// which a screenshot, the minimap and Puzzle History's pictures copy, still holds every mark. UI Tweaks' halo of the marks is drawn here too, in each tile under its marks (#2003): a copy
// of each mark in the halo's paint, read off the halo's own layer, so the halo is not repainted at each change either.
import { writeStyle } from '../../lib/basics.js'
import { keepInOneLayer } from '../../lib/one-layer.js'
import { watchPageStyles } from '../../lib/page-style-watch.js'
import { CLASS_PREFIX, TILED_ATTR, TILES_ID } from './names.js'

const SVG_NS = 'http://www.w3.org/2000/svg'
// The side of a tile in cells; 14 was the first size tried, not a tuned one.
export const TILE_CELLS = 14
const STYLE_ID = `${TILES_ID}-style`
const MARK_CLASS = `${CLASS_PREFIX}mark`
const HALO_CLASS = `${CLASS_PREFIX}mark-halo`
// The board's two groups of marks, in the order SudokuPad draws them (the corner marks, then the center marks over them).
const MARK_GROUPS = ['cell-pencilmarks', 'cell-candidates']
// The halo is drawn in the order of UI Tweaks' layer, the center marks' halo and then the corner marks'; every halo lies under every mark.
const HALO_ORDER = [...MARK_GROUPS].reverse()
// What the halo's paint is read from, on a copy in UI Tweaks' layer: the rest of a halo copy's style is its mark's own.
const HALO_PAINT = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linejoin', 'stroke-linecap', 'paint-order']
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
 * A tile's place in the board's units. The last tiles end with the grid: one that reached past the board would make the page larger, so that it scrolls.
 * @param {{ row: number, col: number }} tile
 * @param {number} cell
 * @param {{ rows: number, cols: number }} grid
 */
export const tileRect = ({ row, col }, cell, { rows, cols }) => ({
  x: col * TILE_CELLS * cell,
  y: row * TILE_CELLS * cell,
  width: Math.min(TILE_CELLS, cols - col * TILE_CELLS) * cell,
  height: Math.min(TILE_CELLS, rows - row * TILE_CELLS) * cell
})

// What decides a mark's style: its tag, its class, and the count and value its attribute rules read. A digit (a `tspan`) also takes the count of the mark it sits in, which makes the
// digits of a long center mark smaller (#2108); its own class says given or conflict.
/** @param {Element} element */
export const kindOf = (element) => {
  const own = `${element.tagName}|${element.getAttribute('class') ?? ''}|${element.getAttribute('data-count') ?? ''}|${element.getAttribute('data-val') ?? ''}`
  const mark = element.parentElement
  return mark?.tagName === 'text' ? `${own}|${mark.getAttribute('data-count') ?? ''}` : own
}

// What a copy is made from: SudokuPad writes a mark's class and parts again whether or not they changed, so a mark is copied again only when this differs.
/** @param {Element} mark */
const signatureOf = (mark) => `${mark.getAttribute('x')}|${mark.getAttribute('y')}|${mark.getAttribute('class')}|${mark.getAttribute('style')}|${mark.getAttribute('data-count')}|${mark.getAttribute('data-val')}|${mark.innerHTML}`

/** @param {Element} element */
const styleText = (element) => {
  const computed = window.getComputedStyle(element)
  return COPIED_STYLES.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(';')
}

// `source` reads, by name at each call: `grid` (`{ rows, cols }`), `cell` (the cell's side), `board` (the board's SVG), `halo` (UI Tweaks' halo layer in the board, or null) and
// `puzzleTools` (SudokuPad's `PuzzleTools`).
// `isOn` is the Speed fixes switch. Returns `start`, `refresh` (for an option that changed) and `remove` (for a feature that has turned off, which switches SudokuPad's marks back on).
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ grid: () => { rows: number, cols: number }, cell: () => number, board: () => SVGSVGElement, halo: () => Element | null, puzzleTools: () => any, isOn: () => unknown }} source
 */
export function createMarkTiles (guard, source) {
  const { markTiles: feature } = guard.features
  let active = false
  /** @type {HTMLElement | null} */
  let layer = null
  /** @type {Element[]} */
  let groups = []
  // Each tiled mark of SudokuPad's, and the copy of it and the tile the copy is in.
  /** @type {Map<Element, { copy: Element, halo: Element | null, tile: string, signature: string }>} */
  let copies = new Map()
  /** @type {Map<string, SVGSVGElement>} */
  let tiles = new Map()
  /** @type {Map<string, string>} */
  let styles = new Map()
  /** @type {Map<string, Element>} */
  let samples = new Map()
  let origin = { left: 0, top: 0, unit: 1 }
  // The halo as last read, by mark group (its paint and the opacity its layer gives it), and that as text; null with no halo on the board.
  /** @type {{ opacity: number, groups: Record<string, { paint: string, opacity: number }> } | null} */
  let haloLook = null
  let haloKey = ''
  /** @type {MutationObserver[]} */
  let watchers = []
  let timer = 0

  const groupsOf = () => MARK_GROUPS.map((id) => source.board().querySelector(`#${id}`))
  /** @param {any} node */
  const isMark = (node) => node.nodeType === 1 && groups.includes(node.parentNode)
  /** @param {any} node */
  const markOf = (node) => {
    let at = node
    while (at && !isMark(at)) at = at.parentNode
    return at
  }
  const wanted = () => Boolean(source.isOn()) && needsTiles(source.grid())

  // A style is read while its mark is switched on: the browser gives no position or size for a mark that is off.
  /** @param {Element} element */
  function readStyle (element) {
    const off = element.closest(`[${TILED_ATTR}]`)
    off?.removeAttribute(TILED_ATTR)
    const read = styleText(element)
    off?.setAttribute(TILED_ATTR, '')
    return read
  }

  /** @param {Element} element */
  function styleOf (element) {
    const key = kindOf(element)
    const known = styles.get(key)
    if (known !== undefined) return known
    const read = readStyle(element)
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

  // The halo's paint for each group of marks, read off a text put for the read in UI Tweaks' layer, where the page's rules that draw the halo reach it; the opacity is the
  // layer's (its strength, one for the whole halo: two halos of different groups that overlap show one even shade) and each group's own. The text is taken out at once.
  // Null with no halo, and a group the layer has no place for has none.
  function readHalo () {
    const haloLayer = source.halo()
    if (!haloLayer) return null
    /** @type {Record<string, { paint: string, opacity: number }>} */
    const looks = {}
    let layerOpacity = 1
    for (const id of MARK_GROUPS) {
      const group = haloLayer.querySelector(`.${id}`)
      if (!group) continue
      const probe = group.appendChild(document.createElementNS(SVG_NS, 'text'))
      const computed = window.getComputedStyle(probe)
      const paint = HALO_PAINT.map((name) => `${name}:${computed.getPropertyValue(name)}`).join(';')
      probe.remove()
      layerOpacity = 1
      for (let at = group.parentElement; at; at = at.parentElement) {
        layerOpacity *= Number(window.getComputedStyle(at).opacity)
        if (at === haloLayer) break
      }
      looks[id] = { paint, opacity: Number(window.getComputedStyle(group).opacity) }
    }
    return { opacity: layerOpacity, groups: looks }
  }

  // Whether the halo differs from the one the copies were made with; each tile's halo groups take its opacity.
  function restyleHalo () {
    const look = readHalo()
    const key = JSON.stringify(look)
    if (key === haloKey) return false
    haloKey = key
    haloLook = look
    for (const tile of tiles.values()) setHaloOpacity(tile)
    return true
  }

  /** @param {SVGSVGElement} tile */
  function setHaloOpacity (tile) {
    /** @type {SVGElement} */ (tile.querySelector('[data-halo-layer]')).style.opacity = String(haloLook?.opacity ?? 1)
    for (const id of MARK_GROUPS) /** @type {SVGElement} */ (tile.querySelector(`[data-halo="${id}"]`)).style.opacity = String(haloLook?.groups[id]?.opacity ?? 1)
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

  // The view box goes with the size: a puzzle of another size loaded in the page keeps the tiles.
  /**
   * @param {string} key
   * @param {SVGSVGElement} tile
   */
  function placeTile (key, tile) {
    const [row, col] = key.split(',').map(Number)
    const grid = source.grid()
    // A tile past the end of a smaller grid holds no mark any more.
    if (row * TILE_CELLS >= grid.rows || col * TILE_CELLS >= grid.cols) {
      tile.remove()
      tiles.delete(key)
      return
    }
    const { x, y, width, height } = tileRect({ row, col }, source.cell(), grid)
    // Written only when it differs: the browser lays out and paints a whole tile again for a view box written with the same value, and every picture of the board places the tiles.
    const viewBox = `${x} ${y} ${width} ${height}`
    if (tile.getAttribute('viewBox') !== viewBox) tile.setAttribute('viewBox', viewBox)
    // No reach, and in Firefox too: the tile clips what is drawn past it, and SudokuPad does not measure a tile to fit the board.
    keepInOneLayer(/** @type {Element} */ (tile.querySelector('[data-halo-layer]')), { x, y, width, height })
    Object.assign(tile.style, { left: `${origin.left + x * origin.unit}px`, top: `${origin.top + y * origin.unit}px`, width: `${width * origin.unit}px`, height: `${height * origin.unit}px` })
  }

  /** @param {string} key */
  function tileFor (key) {
    let tile = tiles.get(key)
    if (tile) return tile
    tile = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, 'svg'))
    tile.setAttribute('class', `${CLASS_PREFIX}tile`)
    const halo = tile.appendChild(document.createElementNS(SVG_NS, 'g'))
    halo.setAttribute('data-halo-layer', '')
    for (const [parent, attribute, ids] of /** @type {[Element, string, string[]][]} */ ([[halo, 'data-halo', HALO_ORDER], [tile, 'data-group', MARK_GROUPS]])) {
      for (const id of ids) {
        const group = parent.appendChild(document.createElementNS(SVG_NS, 'g'))
        group.setAttribute(attribute, id)
      }
    }
    setHaloOpacity(tile)
    tiles.set(key, tile)
    placeTile(key, tile)
    ;/** @type {HTMLElement} */ (layer).append(tile)
    return tile
  }

  /**
   * @param {Element} tile
   * @param {Element} mark
   */
  const groupIn = (tile, mark) => /** @type {Element} */ (tile.querySelector(`[data-group="${/** @type {Element} */ (mark.parentNode).id}"]`))

  /**
   * @param {Element} tile
   * @param {Element} mark
   */
  const haloGroupIn = (tile, mark) => /** @type {Element} */ (tile.querySelector(`[data-halo="${/** @type {Element} */ (mark.parentNode).id}"]`))

  // The halo of a mark: its copy again, painted as the halo is; null when the halo has nothing for the mark's group.
  /** @param {Element} mark @param {Element} copy */
  function haloOf (mark, copy) {
    const paint = haloLook?.groups[/** @type {Element} */ (mark.parentNode).id]?.paint
    if (paint === undefined) return null
    const halo = /** @type {Element} */ (copy.cloneNode(true))
    for (const part of [halo, ...halo.querySelectorAll('*')]) part.setAttribute('style', `${part.getAttribute('style')};${paint}`)
    halo.setAttribute('class', HALO_CLASS)
    return halo
  }

  // Reads for every mark come before any write, so the page restyles once for a batch and not for each mark.
  /** @param {Element[]} marks */
  function copyMarks (marks) {
    // A mark with no position of its own is left as SudokuPad drew it, not put in the first tile and switched off.
    const placed = marks.filter((mark) => Number.isFinite(parseFloat(mark.getAttribute('x'))) && Number.isFinite(parseFloat(mark.getAttribute('y'))))
    const made = placed.map((mark) => {
      const at = tileOf(parseFloat(mark.getAttribute('x')), parseFloat(mark.getAttribute('y')), source.cell())
      const copy = copyOf(mark)
      return { mark, key: tileKey(at), copy, halo: haloOf(mark, copy), signature: signatureOf(mark) }
    })
    for (const { mark, key, copy, halo, signature } of made) {
      const held = copies.get(mark)
      const tile = tileFor(key)
      if (held && held.tile === key) {
        held.copy.replaceWith(copy)
        if (held.halo && halo) held.halo.replaceWith(halo)
        else {
          held.halo?.remove()
          if (halo) haloGroupIn(tile, mark).append(halo)
        }
      } else {
        held?.copy.remove()
        held?.halo?.remove()
        groupIn(tile, mark).append(copy)
        if (halo) haloGroupIn(tile, mark).append(halo)
      }
      copies.set(mark, { copy, halo, tile: key, signature })
      mark.setAttribute(TILED_ATTR, '')
    }
  }

  /** @param {Element} mark */
  function dropMark (mark) {
    copies.get(mark)?.copy.remove()
    copies.get(mark)?.halo?.remove()
    copies.delete(mark)
  }

  /** @param {any[]} records what the MutationObserver reports of the board */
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
    haloKey = ''
    restyleHalo()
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
    haloLook = null
    haloKey = ''
    active = false
  }

  // Which marks and whether the marks are SudokuPad's current ones: a puzzle loaded in the page, or a board drawn again, has other groups.
  function refresh () {
    feature.run(() => {
      const board = source.board()
      const current = MARK_GROUPS.map((id) => board.querySelector(`#${id}`))
      if (active && (!wanted() || current.some((group, i) => group !== groups[i]) || layer?.previousElementSibling !== board)) deactivate()
      if (!active && wanted()) activate()
      // UI Tweaks' halo coming, going or changing (its layer is in the board) is a change to every mark's halo.
      else if (active && restyleHalo()) copyMarks([...copies.keys()].filter((mark) => mark.isConnected))
    })
  }

  /**
   * The halo of every mark, in one group, in the board's units, which the board's own SVG lacks while the tiles draw it. Null with no halo or no tiles.
   */
  function haloPicture () {
    if (!active || !haloLook) return null
    const all = document.createElementNS(SVG_NS, 'g')
    all.setAttribute('opacity', String(haloLook.opacity))
    for (const id of HALO_ORDER) {
      if (!haloLook.groups[id]) continue
      const group = all.appendChild(document.createElementNS(SVG_NS, 'g'))
      group.setAttribute('opacity', String(haloLook.groups[id].opacity))
      for (const tile of tiles.values()) for (const halo of tile.querySelectorAll(`[data-halo="${id}"] > *`)) group.append(halo.cloneNode(true))
    }
    return all
  }

  // The first element of each kind on the board, read in one pass.
  const elementsByKind = () => {
    /** @type {Map<string, Element>} */
    const found = new Map()
    for (const group of groups) for (const element of group.querySelectorAll('*')) if (!found.has(kindOf(element))) found.set(kindOf(element), element)
    return found
  }

  // A page style that changed (Dark Page, a size option, a setting): each kind of mark is read again from its sample, and every copy made again if one differs.
  function pageStyleChanged () {
    clearTimeout(timer)
    timer = window.setTimeout(feature.bind(() => {
      if (!active) return
      const haloChanged = restyleHalo()
      let differs = false
      /** @type {Map<string, Element> | null} */
      let onBoard = null
      for (const [key, held] of [...samples]) {
        // A sample that left the board, or that SudokuPad reused for a mark of another kind, is no change of style (#2117): another element of its kind stands in, and a kind with none is forgotten.
        const sample = held.isConnected && kindOf(held) === key ? held : (onBoard ??= elementsByKind()).get(key)
        if (!sample) {
          samples.delete(key)
          styles.delete(key)
          continue
        }
        samples.set(key, sample)
        if (readStyle(sample) !== styles.get(key)) {
          differs = true
          break
        }
      }
      if (!differs && !haloChanged) return
      if (differs) {
        styles = new Map()
        samples = new Map()
      }
      copyMarks([...copies.keys()].filter((mark) => mark.isConnected))
    }), 0)
  }

  let started = false
  function start () {
    if (started) return
    started = true
    // The board's SVG is sized by its style and view box; a window resize and a new puzzle change what the tiles lie on. A script started with the page finds SudokuPad's empty 9x9
    // board, and the puzzle that then loads need not change the board's children, so this is also what sees that the board now needs tiles, or no longer does.
    const place = feature.bind(() => { if (active && wanted()) placeLayer(); else refresh() })
    new window.MutationObserver(place).observe(source.board(), { attributes: true, attributeFilter: ['style', 'viewBox'] })
    new window.MutationObserver(feature.bind(refresh)).observe(source.board(), { childList: true })
    new window.MutationObserver(feature.bind(pageStyleChanged)).observe(document.body, { attributes: true, attributeFilter: ['class'] })
    watchPageStyles(feature.bind(() => { if (active && !document.getElementById(STYLE_ID)) writeStyle(STYLE_ID, TILES_CSS); pageStyleChanged() }))
    window.addEventListener('resize', place)
    // Every picture of the board is `puzzleToSvg`'s, which some of SudokuPad's features hold from their load, so what it calls by name right before it serializes the board is wrapped.
    // The halo is in the board for that turn alone, never painted. Of two pictures
    // started at once the second is serialized before the first one's removal has run, so it takes the first one's halo out itself.
    /** @type {Element | null} */
    let inBoard = null
    feature.wrap(source.puzzleTools(), 'injectSvgStyles', (stock, ...args) => {
      inBoard?.remove()
      const halo = inBoard = haloPicture()
      if (halo) {
        queueMicrotask(() => halo.remove())
        source.halo()?.before(halo)
      }
      return stock(...args)
    })
    refresh()
  }

  return { start, refresh, remove: deactivate }
}
