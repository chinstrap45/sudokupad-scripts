import { SVG_NS, CLASS_PREFIX, STYLE_ID } from './names.js'
import { HALO_LAYER_ID, HALO_CLASS, HALO_TOP_CLASS, HALO_MIXED_GROUPS, HALO_UNDER_GROUPS, HALO_GROUPS, MIXED_SHAPE_SELECTOR } from './board-css.js'

// A copy keeps its text's class and attributes, so SudokuPad's rules place and size it wherever the board is drawn (its Screenshot copies only some of the page's rules:
// docs/research/sudokupad-screenshot-tool.md). Its paint is frozen inline; its shape only when a rule that does not reach a copy (one scoped to the text's group) shapes the text (fitCopies).
const PAINT_STYLES = ['display', 'visibility', 'opacity', 'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'paint-order']
const SHAPE_STYLES = ['font-family', 'font-size', 'font-style', 'font-weight', 'font-variant', 'letter-spacing', 'text-transform', 'text-anchor', 'dominant-baseline', 'transform', 'transform-origin']
/** @typedef {{ under: Element, over?: Element, shape: string[][] }} ShapedCopy a text's copies, and its shape styles part by part */
// An element and everything in it, in document order, so a text's parts and its copies' line up by index.
/** @param {Element} element */
const partsOf = (element) => [element, ...element.querySelectorAll('*')]
/**
 * @param {Element} text
 * @param {boolean} copiedOver
 * @returns {ShapedCopy}
 */
function copyText (text, copiedOver) {
  const under = /** @type {Element} */ (text.cloneNode(true))
  const from = partsOf(text)
  const shape = []
  for (const [i, part] of partsOf(under).entries()) {
    const computed = window.getComputedStyle(from[i])
    part.removeAttribute('id')
    for (const name of PAINT_STYLES) /** @type {SVGElement} */ (part).style.setProperty(name, computed.getPropertyValue(name))
    shape.push(SHAPE_STYLES.map((name) => computed.getPropertyValue(name)))
  }
  return { under, over: copiedOver ? /** @type {Element} */ (under.cloneNode(true)) : undefined, shape }
}

// Writes on the copies in the page each shape style their classes did not give them. All reads come before the writes, so the page restyles once and not per copy.
/** @param {ShapedCopy[]} made */
function fitCopies (made) {
  const misses = []
  for (const { under, over, shape } of made) {
    const overParts = over ? partsOf(over) : []
    for (const [i, part] of partsOf(under).entries()) {
      const computed = window.getComputedStyle(part)
      for (const [at, name] of SHAPE_STYLES.entries()) {
        if (computed.getPropertyValue(name) !== shape[i][at]) misses.push({ parts: [part, overParts[i]], name, value: shape[i][at] })
      }
    }
  }
  for (const { parts, name, value } of misses) {
    for (const part of parts) if (part) /** @type {SVGElement} */ (part).style.setProperty(name, value, 'important')
  }
}

/**
 * @param {Element} parent
 * @param {string} cls
 */
function childGroup (parent, cls) {
  const found = [...parent.children].find((child) => child.getAttribute('class') === cls)
  if (found) return found
  const made = parent.appendChild(document.createElementNS(SVG_NS, 'g'))
  made.setAttribute('class', cls)
  return made
}

// Each with its box on the screen, read once for all the texts it is held against. Plain numbers, since a big board compares them millions of times.
/** @typedef {{ shape: SVGGeometryElement, left: number, top: number, right: number, bottom: number }} BoxedShape */
/** @returns {BoxedShape[]} */
const opaqueShapes = () => /** @type {SVGGeometryElement[]} */ ([...document.querySelectorAll(HALO_MIXED_GROUPS.map((id) => `#svgrenderer #${id} ${MIXED_SHAPE_SELECTOR}`).join(', '))])
  .filter((shape) => {
    const { fill, fillOpacity, opacity } = window.getComputedStyle(shape)
    return fill !== 'none' && !fill.startsWith('rgba') && Number(fillOpacity) === 1 && Number(opacity) === 1
  })
  .map((shape) => {
    const { left, top, right, bottom } = shape.getBoundingClientRect()
    return { shape, left, top, right, bottom }
  })

// Far more than the rounding of the boxes, measured under turned and scaled shapes: under 0.0001 px in Chromium, 0.03 px in Firefox.
const BOX_SLACK_PX = 1
// Whether a later shape hides the text's middle. A copy would bring such a text back over it.
// The document order and the outline are slow to ask, so only of the shapes whose box holds the middle. A turned text's box on the screen has the same middle.
/**
 * @param {SVGGraphicsElement} text
 * @param {BoxedShape[]} shapes
 */
function isCovered (text, shapes) {
  const onScreen = text.getBoundingClientRect()
  const x = onScreen.left + onScreen.width / 2
  const y = onScreen.top + onScreen.height / 2
  const near = shapes.filter(({ left, top, right, bottom }) => x >= left - BOX_SLACK_PX && x <= right + BOX_SLACK_PX && y >= top - BOX_SLACK_PX && y <= bottom + BOX_SLACK_PX)
  if (near.length === 0) return false
  const box = text.getBBox()
  const middle = new window.DOMPoint(box.x + box.width / 2, box.y + box.height / 2).matrixTransform(text.getCTM() ?? undefined)
  return near.some(({ shape }) => Boolean(text.compareDocumentPosition(shape) & window.Node.DOCUMENT_POSITION_FOLLOWING) &&
    shape.isPointInFill(middle.matrixTransform(shape.getCTM()?.inverse())))
}

// SudokuPad's fog hides a layer's clues by a mask on the layer, so the copies of its texts carry what the layer is hidden by.
/**
 * @param {Element} copies
 * @param {Element} source
 * @param {string} opacity the source's computed opacity, read before any write
 */
function hideAs (copies, source, opacity) {
  for (const name of ['mask', 'clip-path']) {
    const value = source.getAttribute(name)
    if (value === null) copies.removeAttribute(name)
    else copies.setAttribute(name, value)
  }
  ;/** @type {SVGElement} */ (copies).style.opacity = opacity
}

// Each group's copies by the text they were made from: a change to one text re-copies that text and leaves every other copy in its group the same node.
/** @typedef {{ under: Element, over?: Element }} HaloEntry */
/** @type {Map<string, Map<Element, HaloEntry>>} */
const haloCopies = new Map()

// What a redraw does: a group id to the texts to re-copy, or null for the whole group.
/** @typedef {Map<string, Set<Element> | null>} HaloPlan */
/** @returns {HaloPlan} */
const wholeBoard = () => new Map(HALO_GROUPS.map(/** @returns {[string, null]} */ (id) => [id, null]))

/**
 * Null when the text is not shown or a shape covers it. The copy stays detached, so the reads write nothing to the page.
 * @param {Element} text
 * @param {BoxedShape[] | undefined} shapes the opaque shapes of a mixed group
 * @param {boolean} copiedOver
 */
function readCopy (text, shapes, copiedOver) {
  const shown = text.getClientRects().length > 0 && !(shapes && isCovered(/** @type {SVGGraphicsElement} */ (text), shapes))
  return shown ? copyText(text, copiedOver) : null
}

/**
 * @param {Map<Element, HaloEntry>} entries
 * @param {Element} text
 */
function dropCopies (entries, text) {
  entries.get(text)?.under.remove()
  entries.get(text)?.over?.remove()
  entries.delete(text)
}

/** @param {HaloPlan} plan */
function drawHaloCopies (plan) {
  const board = document.querySelector('#svgrenderer')
  if (!board) return
  const givens = board.querySelector('#cell-givens')
  if (!givens) throw new Error('#cell-givens is missing from the board')
  const marks = board.querySelector('#cell-pencilmarks')
  if (!marks) throw new Error('#cell-pencilmarks is missing from the board')
  /** @type {Element | null} */
  let layer = document.getElementById(HALO_LAYER_ID)
  const rebuilt = !layer || layer.nextElementSibling !== marks
  if (rebuilt) plan = wholeBoard()
  // Reads first: the mixed groups' shapes only when one of them changed, then each text's copy.
  const shapes = [...plan].some(([id, only]) => HALO_MIXED_GROUPS.includes(id) && (!only || only.size > 0)) ? opaqueShapes() : undefined
  const reads = []
  for (const [id, only] of plan) {
    const source = board.querySelector(`#${id}`)
    if (!source) continue
    const mixed = HALO_MIXED_GROUPS.includes(id)
    // A whole group lists its texts; a change to some of them asks after those alone, so the work does not grow with the texts the group already holds.
    /** @type {Element[]} */
    const texts = only ? [...only].filter((text) => source.contains(text)) : [...source.querySelectorAll('text')]
    const gone = only ? [...only].filter((text) => !texts.includes(text)) : []
    const copiedOver = HALO_UNDER_GROUPS.includes(id)
    reads.push({ id, source, copiedOver, gone, whole: !only, opacity: window.getComputedStyle(source).opacity, copies: texts.map(/** @returns {[Element, ShapedCopy | null]} */ (text) => [text, readCopy(text, mixed ? shapes : undefined, copiedOver)]) })
  }
  if (rebuilt) {
    layer?.remove()
    haloCopies.clear()
    layer = document.createElementNS(SVG_NS, 'g')
    layer.id = HALO_LAYER_ID
    layer.setAttribute('pointer-events', 'none')
    marks.before(layer)
  }
  const halo = childGroup(/** @type {Element} */ (layer), HALO_CLASS)
  const top = childGroup(/** @type {Element} */ (layer), HALO_TOP_CLASS)
  /** @type {ShapedCopy[]} */
  const made = []
  for (const { id, source, copiedOver, whole, opacity, copies, gone } of reads) {
    made.push(...copies.flatMap(([, copy]) => copy ? [copy] : []))
    const under = childGroup(halo, id)
    const over = copiedOver ? childGroup(top, id) : undefined
    if (whole) {
      const entries = new Map()
      for (const [text, copy] of copies) if (copy) entries.set(text, { under: copy.under, over: copy.over })
      under.replaceChildren(...[...entries.values()].map((entry) => entry.under))
      over?.replaceChildren(...[...entries.values()].map((entry) => /** @type {Element} */ (entry.over)))
      haloCopies.set(id, entries)
    } else {
      const entries = haloCopies.get(id) ?? new Map()
      haloCopies.set(id, entries)
      for (const text of gone) dropCopies(entries, text)
      // Last to first, so the copy of the next text after each new one is already in `entries` and its walk stops there, not past every later new text.
      for (const [text, copy] of [...copies].reverse()) {
        const old = entries.get(text)
        if (!copy) {
          dropCopies(entries, text)
          continue
        }
        const entry = { under: copy.under, over: copy.over }
        if (old) {
          old.under.replaceWith(entry.under)
          if (old.over && entry.over) old.over.replaceWith(entry.over)
        } else {
          // A new copy goes before the copy of the next text after it, so the copies stay in the texts' order.
          const walk = document.createTreeWalker(source, window.NodeFilter.SHOW_ELEMENT)
          walk.currentNode = text
          let next
          while (!next && walk.nextNode()) next = entries.get(/** @type {Element} */ (walk.currentNode))
          under.insertBefore(entry.under, next?.under ?? null)
          if (over && entry.over) over.insertBefore(entry.over, next?.over ?? null)
        }
        entries.set(text, entry)
      }
    }
    hideAs(under, source, opacity)
    if (over) hideAs(over, source, opacity)
  }
  fitCopies(made)
}

// This script's own styles that restyle no text: the halo's (written before its copies are made), the color pages' and the dialog's. The options' (`STYLE_ID`) set the digit and mark sizes, so a change to it re-copies.
const OWN_STYLE = `style[id^="${CLASS_PREFIX}"]:not(#${STYLE_ID})`
// A node added to or taken from the board itself that is a halo group or holds one; another script's sibling element (a frame) is no change to a text.
/** @param {Node} node */
const holdsHaloGroup = (node) => node instanceof window.Element && (HALO_GROUPS.includes(node.id) || node.querySelector(HALO_GROUP_IDS) !== null)
const HALO_GROUP_IDS = HALO_GROUPS.map((id) => `#${id}`).join(', ')
const HALO_GROUP_SELECTOR = HALO_GROUPS.map((id) => `#svgrenderer #${id}`).join(', ')
// SudokuPad draws a picture of the board (its Screenshot, and Large Puzzle Tools' minimap after each pause in play) by adding a style to the board and changing the root's attributes, and puts
// both back in the same turn. That restyles no text, so no copy is made again for it (#2066).
/** @param {MutationRecord[]} records in the order they happened, those of the board with their old values */
function pictureWork (records) {
  // A node or root attribute as it was before the first record that names it.
  /** @type {Map<Node, boolean>} */
  const wasIn = new Map()
  /** @type {Map<string | null, string | null>} */
  const rootBefore = new Map()
  for (const { type, target, attributeName, oldValue, addedNodes, removedNodes } of records) {
    if (type === 'attributes' && target === watchedBoard && !rootBefore.has(attributeName)) rootBefore.set(attributeName, oldValue)
    for (const node of removedNodes) if (!wasIn.has(node)) wasIn.set(node, true)
    for (const node of addedNodes) if (!wasIn.has(node)) wasIn.set(node, false)
  }
  return {
    /** @param {Node} node */
    passingStyle: (node) => node instanceof window.Element && node.matches('style, link') && !node.isConnected && wasIn.get(node) === false,
    /** @param {MutationRecord} record */
    rootPutBack: ({ type, target, attributeName }) => type === 'attributes' && target === watchedBoard &&
      rootBefore.get(attributeName) === watchedBoard?.getAttribute(String(attributeName))
  }
}
// The texts a record touched, or a whole group when a record cannot say which text it changed (a shape of one mixed group can cover or uncover a text of another).
// A class or a style sheet that may have restyled the texts re-copies every group.
/** @param {MutationRecord[]} records */
function haloPlanOf (records) {
  /** @type {HaloPlan} */
  const plan = new Map()
  /** @param {string[]} ids */
  const whole = (ids) => ids.forEach((id) => plan.set(id, null))
  /**
   * @param {string} id
   * @param {Element | undefined} [text]
   */
  const touch = (id, text) => {
    const only = plan.get(id)
    if (only === null) return
    if (!plan.has(id)) plan.set(id, new Set())
    if (text) /** @type {Set<Element>} */ (plan.get(id)).add(text)
  }
  const { passingStyle, rootPutBack } = pictureWork(records)
  for (const record of records) {
    if (rootPutBack(record)) continue
    const { type, target, addedNodes, removedNodes } = record
    const element = target instanceof window.Element ? target : target.parentElement
    if (!element || element.closest(`#${HALO_LAYER_ID}`) || element.closest(OWN_STYLE)) continue
    // Not this script's own styles, nor a picture's: they change no text.
    const changed = [...addedNodes, ...removedNodes].filter((node) => !(node instanceof window.Element && node.matches(OWN_STYLE)) && !passingStyle(node))
    if (type === 'childList' && changed.length === 0) continue
    const group = element.closest(HALO_GROUP_SELECTOR)
    if (group) {
      const ids = HALO_MIXED_GROUPS.includes(group.id) ? HALO_MIXED_GROUPS : [group.id]
      const inText = element.closest('text')
      if (inText) touch(group.id, inText)
      else if (type !== 'childList') whole(ids)
      else {
        for (const node of [...addedNodes, ...removedNodes]) {
          if (!(node instanceof window.Element)) continue
          if (ids === HALO_MIXED_GROUPS && (node.matches(MIXED_SHAPE_SELECTOR) || node.querySelector(MIXED_SHAPE_SELECTOR))) whole(ids)
          else for (const text of node.matches('text') ? [node] : node.querySelectorAll('text')) touch(group.id, text)
        }
        touch(group.id)
      }
    } else if ((element.id === 'svgrenderer' && (type !== 'childList' || changed.some(holdsHaloGroup))) || element.closest('head') ||
      (type !== 'childList' && (element === document.body || element === document.documentElement)) ||
      changed.some((node) => node instanceof window.Element && (node.id === 'svgrenderer' || node.querySelector('#svgrenderer') || node.matches('style, link')))) {
      return wholeBoard()
    }
  }
  return plan
}

// The board's own changes, and the page's: the style nodes and the classes and styles of <html> and <body>, where a rule that restyles the texts comes from, and the board's arrival.
/** @type {MutationObserver[]} */
let haloWatches = []
/** @type {Element | null} */
let watchedBoard = null
const stopHaloWatches = () => {
  for (const watch of haloWatches) watch.disconnect()
  haloWatches = []
  watchedBoard = null
}
// The observers run before the next paint, so no frame shows stale copies.
/**
 * @param {boolean} on
 * @param {{ run: (work: () => void) => void }} digitHalo the digit halo feature, which runs the draws
 */
export function watchHaloCopies (on, digitHalo) {
  stopHaloWatches()
  haloCopies.clear()
  document.getElementById(HALO_LAYER_ID)?.remove()
  if (!on) return
  /** @param {MutationRecord[]} records */
  const keepInStep = (records) => digitHalo.run(() => {
    // The observers run one after another, so this one's callback takes what the others have queued, never drops it unread.
    const plan = haloPlanOf([...records, ...haloWatches.flatMap((watch) => watch.takeRecords())])
    if (plan.size > 0) drawHaloCopies(plan)
    watchBoard()
    for (const watch of haloWatches) watch.takeRecords()
  })
  const board = new window.MutationObserver(keepInStep)
  const page = new window.MutationObserver(keepInStep)
  const roots = new window.MutationObserver(keepInStep)
  haloWatches = [board, page, roots]
  // <html> and <body> by their own attributes only; the document by what is added or removed; the head by every change.
  roots.observe(document.documentElement, { attributes: true })
  if (document.body) roots.observe(document.body, { attributes: true })
  page.observe(document.documentElement, { subtree: true, childList: true })
  page.observe(document.head, { subtree: true, childList: true, attributes: true, characterData: true })
  const watchBoard = () => {
    const now = document.querySelector('#svgrenderer')
    if (now === watchedBoard) return
    board.disconnect()
    watchedBoard = now
    if (now) board.observe(now, { subtree: true, childList: true, attributes: true, attributeOldValue: true, characterData: true })
  }
  watchBoard()
  digitHalo.run(() => drawHaloCopies(wholeBoard()))
  for (const watch of haloWatches) watch.takeRecords()
}
