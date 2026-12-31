import { boxAround } from '../../lib/box-around.js'
import { isFirefox } from '../../lib/browser.js'
import { keepInOneLayer } from '../../lib/one-layer.js'
import { PRESS_CLAIM_ATTRIBUTE } from '../../lib/press-claim.js'
import { SVG_NS, CLASS_PREFIX, STYLE_ID, HALO_STYLE_ID } from './names.js'
import { HALO_LAYER_ID } from '../../lib/ui-tweaks-halo.js'
import { RULES_RESIZER_CLASS_PREFIX, writeStyle } from '../../lib/basics.js'
import { HALO_CLASS, HALO_TOP_CLASS, HALO_MIXED_GROUPS, HALO_UNDER_GROUPS, HALO_GROUPS, MIXED_SHAPE_SELECTOR, buildHaloCss } from './board-css.js'
import { MARK_HALO } from './options.js'
import { changesOf, onlyPrefixedClasses, planOf, wholeBoard } from './halo-changes.js'

// A copy keeps its text's class and attributes, so SudokuPad's rules place and size it wherever the board is drawn (its Screenshot copies only some of the page's rules:
// docs/research/sudokupad-screenshot-tool.md). Its paint is frozen inline; its shape only when a rule that does not reach a copy (one scoped to the text's group) shapes the text (fitCopies).
// The one class a copy does not keep is `conflict`: SudokuPad's conflict check takes it off every element of the board that has it, a copy too, which would be two more records to read for each mark.
const PAINT_STYLES = ['display', 'visibility', 'opacity', 'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'paint-order']
const SHAPE_STYLES = ['font-family', 'font-size', 'font-style', 'font-weight', 'font-variant', 'letter-spacing', 'text-transform', 'text-anchor', 'dominant-baseline', 'transform', 'transform-origin']
// What a rule can move, turn or size a covering shape by.
const COVER_STYLES = ['x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'd', 'transform', 'transform-origin', 'translate', 'rotate', 'scale']
/** @typedef {{ paint: string[], shape: string[], misses?: string[][] }} PartLook a part's paint and shape styles, in the order of the two lists, and the shape styles its copies do not get from their classes */
/** @typedef {{ under: Element, over?: Element, markup: string, looks: PartLook[] }} HaloEntry a text's copies, the text's markup they were made from and its parts' looks */
// An element and everything in it, in document order, so a text's parts and its copies' line up by index.
/** @param {Element} element */
const partsOf = (element) => [element, ...element.querySelectorAll('*')]
/**
 * @param {Element} element
 * @param {string[]} names
 */
function stylesOf (element, names) {
  const computed = window.getComputedStyle(element)
  return names.map((name) => computed.getPropertyValue(name))
}

// The looks the copies on the board were made with, by group and then by kind of part. A look that differs from the one here is a change made outside the text's own markup
// (a rule, a class higher up), which can have reached every text.
/** @type {Map<string, Map<string, string>>} */
const madeWith = new Map()
// The parts that share one reading of their styles: those with the same attributes but their place, on them and on what they are in, up to their group. A setter's style and a turned text's
// origin are attributes too. The limit: a rule by position or sibling (`:nth-child`, `+`), by `:has()` or on a text's `x` or `y` can style two parts of one kind differently, and only one is read.
// Not Large Puzzle Tools' `kindOf` (mark-tiles.js), which reads marks alone and leaves out their own style and what they are in.
/**
 * @param {Element} part
 * @param {Element} group
 * @returns {string}
 */
const kindOf = (part, group) => part === group
  ? ''
  : `${kindOf(/** @type {Element} */ (part.parentElement), group)}<${part.tagName}${part.getAttributeNames().map((name) => name === 'x' || name === 'y' ? '' : ` ${name}="${part.getAttribute(name)}"`).join('')}>`
/** @param {Element} text */
const isShown = (text) => text.getClientRects().length > 0

// One reading of the page, before any write: each look is read once, however many texts have it. A look the copies were not made with yet is noted in `madeWith`; one that differs from the noted
// look sets `restyled`.
function createReading () {
  /** @type {Map<string, any>} */
  const read = new Map()
  const reading = {
    restyled: false,
    /**
     * @template T
     * @param {Element} group
     * @param {string} kind
     * @param {() => T} readLook
     * @returns {T}
     */
    note (group, kind, readLook) {
      const key = `${group.id} ${kind}`
      if (read.has(key)) return read.get(key)
      const look = readLook()
      read.set(key, look)
      const made = madeWith.get(group.id) ?? new Map()
      madeWith.set(group.id, made)
      const now = JSON.stringify(look)
      if (!made.has(kind)) made.set(kind, now)
      else if (made.get(kind) !== now) reading.restyled = true
      return look
    },
    /** @param {Element} group */
    opacity: (group) => reading.note(group, 'opacity', () => window.getComputedStyle(group).opacity),
    /**
     * The looks of a text's parts, or null for one that is not shown, which gets no copy.
     * @param {Element} group
     * @param {Element} text
     * @param {boolean} [byKind] whether one text of each kind says whether its kind is shown, as a look over the page needs (#2145); a draw asks of each text
     * @returns {PartLook[] | null}
     */
    text (group, text, byKind = false) {
      const key = `${kindOf(text, group)} shown`
      /** @type {boolean} */
      let shown
      if (byKind) shown = reading.note(group, key, () => isShown(text))
      else {
        shown = isShown(text)
        reading.note(group, key, () => shown)
      }
      return shown ? partsOf(text).map((part) => reading.note(group, kindOf(part, group), () => ({ paint: stylesOf(part, PAINT_STYLES), shape: stylesOf(part, SHAPE_STYLES) }))) : null
    },
    /**
     * The shapes of a mixed group that can hide a text under them.
     * @param {Element} group
     */
    opaqueShapes (group) {
      const shapes = /** @type {SVGGeometryElement[]} */ ([...group.querySelectorAll(MIXED_SHAPE_SELECTOR)])
      const looks = reading.note(group, 'shapes', () => shapes.map((shape) => {
        const { fill, fillOpacity, opacity } = window.getComputedStyle(shape)
        const opaque = fill !== 'none' && !fill.startsWith('rgba') && Number(fillOpacity) === 1 && Number(opacity) === 1 && isShown(shape)
        return opaque ? stylesOf(shape, COVER_STYLES) : null
      }))
      return shapes.filter((_, i) => looks[i])
    }
  }
  return reading
}

/**
 * @param {Element} text
 * @param {PartLook[]} looks
 * @param {boolean} copiedOver
 * @returns {HaloEntry}
 */
function copyText (text, looks, copiedOver) {
  const under = /** @type {Element} */ (text.cloneNode(true))
  for (const [i, part] of partsOf(under).entries()) {
    part.removeAttribute('id')
    part.classList.remove('conflict')
    for (const [at, name] of PAINT_STYLES.entries()) /** @type {SVGElement} */ (part).style.setProperty(name, looks[i].paint[at])
  }
  return { under, over: copiedOver ? /** @type {Element} */ (under.cloneNode(true)) : undefined, markup: text.outerHTML, looks }
}

/**
 * Reads, once for each look, the shape styles a copy in the page does not have as its text has them.
 * @param {Element} copy
 * @param {PartLook[]} looks its text's
 */
function readMisses (copy, looks) {
  for (const [i, part] of partsOf(copy).entries()) {
    const { shape } = looks[i]
    looks[i].misses ??= stylesOf(part, SHAPE_STYLES).flatMap((value, at) => value === shape[at] ? [] : [[SHAPE_STYLES[at], shape[at]]])
  }
}
// Writes on the copies in the page each shape style their classes did not give them. All reads come before the writes, so the page restyles once and not per copy.
/** @param {HaloEntry[]} made */
function fitCopies (made) {
  for (const { under, looks } of made) readMisses(under, looks)
  for (const { under, over, looks } of made) {
    for (const copy of over ? [under, over] : [under]) {
      for (const [i, part] of partsOf(copy).entries()) for (const [name, value] of looks[i].misses ?? []) /** @type {SVGElement} */ (part).style.setProperty(name, value, 'important')
    }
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
/**
 * @param {SVGGeometryElement} shape
 * @returns {BoxedShape}
 */
function boxed (shape) {
  const { left, top, right, bottom } = shape.getBoundingClientRect()
  return { shape, left, top, right, bottom }
}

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

// A cell, in the board's units: far more than a halo reaches past its text's box.
const PAST_COPIES = 64
// The texts the copies are made from fill their box too, so a rect in it makes SudokuPad fit the board no wider.
/** @param {Element} halo */
function boxOfCopies (halo) {
  const boxes = /** @type {SVGGraphicsElement[]} */ ([...halo.querySelectorAll(':scope > g')]).map((group) => group.getBBox()).filter(({ width }) => width > 0)
  return boxes.length === 0 ? null : boxAround(boxes)
}

// Each group's copies by the text they were made from: a change to one text re-copies that text and leaves every other copy in its group the same node.
/** @type {Map<string, Map<Element, HaloEntry>>} */
const haloCopies = new Map()

/** @typedef {import('./halo-changes.js').HaloPlan} HaloPlan */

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
  for (const [id, only] of plan) if (!only) madeWith.delete(id)
  // Reads first: the mixed groups' shapes only when one of them changed, then each text's copy.
  const reading = createReading()
  const shapes = [...plan].some(([id, only]) => HALO_MIXED_GROUPS.includes(id) && (!only || only.size > 0))
    ? [...board.querySelectorAll(HALO_MIXED_GROUPS.map((id) => `#${id}`).join(', '))].flatMap((group) => reading.opaqueShapes(group)).map(boxed)
    : []
  const reads = []
  for (const [id, only] of plan) {
    const source = board.querySelector(`#${id}`)
    if (!source) continue
    // A whole group lists its texts; a change to some of them asks after those alone, so the work does not grow with the texts the group already holds.
    /** @type {Element[]} */
    const texts = only ? [...only].filter((text) => source.contains(text)) : [...source.querySelectorAll('text')]
    const gone = only ? [...only].filter((text) => !texts.includes(text)) : []
    const mixed = HALO_MIXED_GROUPS.includes(id)
    const copiedOver = HALO_UNDER_GROUPS.includes(id)
    // SudokuPad writes a mark's class and parts again at each entry whether or not they changed. In a mixed group a text put back at another place can lie under other shapes.
    const kept = only && !mixed ? haloCopies.get(id) : undefined
    /** @type {[Element, HaloEntry | null][]} */
    const copies = []
    for (const text of texts) {
      const looks = reading.text(source, text)
      if (kept?.get(text)?.markup === text.outerHTML) continue
      copies.push([text, looks && !(mixed && isCovered(/** @type {SVGGraphicsElement} */ (text), shapes)) ? copyText(text, looks, copiedOver) : null])
    }
    reads.push({ id, source, copiedOver, gone, whole: !only, opacity: reading.opacity(source), copies })
  }
  if (reading.restyled) return drawHaloCopies(wholeBoard())
  if (rebuilt) {
    layer?.remove()
    haloCopies.clear()
    layer = document.createElementNS(SVG_NS, 'g')
    layer.id = HALO_LAYER_ID
    layer.setAttribute('pointer-events', 'none')
    // Every copy repeats a text that is there already: described to Windows' accessibility interface too, a large board answers its first press seconds later (#2296).
    layer.setAttribute('aria-hidden', 'true')
    marks.before(layer)
  }
  const halo = childGroup(/** @type {Element} */ (layer), HALO_CLASS)
  const top = childGroup(/** @type {Element} */ (layer), HALO_TOP_CLASS)
  /** @type {HaloEntry[]} */
  const made = []
  for (const { id, source, copiedOver, whole, opacity, copies, gone } of reads) {
    made.push(...copies.flatMap(([, copy]) => copy ? [copy] : []))
    const under = childGroup(halo, id)
    const over = copiedOver ? childGroup(top, id) : undefined
    if (whole) {
      const entries = new Map()
      for (const [text, copy] of copies) if (copy) entries.set(text, copy)
      under.replaceChildren(...[...entries.values()].map((entry) => entry.under))
      over?.replaceChildren(...[...entries.values()].map((entry) => /** @type {Element} */ (entry.over)))
      haloCopies.set(id, entries)
    } else {
      const entries = haloCopies.get(id) ?? new Map()
      haloCopies.set(id, entries)
      for (const text of gone) dropCopies(entries, text)
      // Last to first, so the copy of the next text after each new one is already in `entries` and its walk stops there, not past every later new text.
      for (const [text, entry] of [...copies].reverse()) {
        const old = entries.get(text)
        if (!entry) {
          dropCopies(entries, text)
          continue
        }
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
  const box = isFirefox() ? null : boxOfCopies(halo)
  if (box) keepInOneLayer(halo, box, PAST_COPIES)
}

// This script's own styles that restyle no text: the halo's (written before its copies are made), the color pages' and the dialog's. The options' (`STYLE_ID`) set the digit and mark sizes, so a change to it can restyle the texts.
const OWN_STYLE = `style[id^="${CLASS_PREFIX}"]:not(#${STYLE_ID})`
// A node added to or taken from the board itself that is a halo group or holds one; another script's sibling element (a frame) is no change to a text.
/** @param {Node} node */
const holdsHaloGroup = (node) => node instanceof window.Element && (HALO_GROUPS.includes(node.id) || node.querySelector(HALO_GROUP_IDS) !== null)
const HALO_GROUP_IDS = HALO_GROUPS.map((id) => `#${id}`).join(', ')
const HALO_GROUP_SELECTOR = HALO_GROUPS.map((id) => `#svgrenderer #${id}`).join(', ')
// SudokuPad draws a picture of the board (its Screenshot, and Large Puzzle Tools' minimap after each pause in play) by adding a style to the board and changing the root's attributes, and puts
// both back in the same turn. That restyles no text, and holding the looks against the page would make the browser work the whole board's styles out again (#2066). The same pass finds an attribute
// of anything in the board that was taken off and put back (SudokuPad's conflict check does it to every text, #2135), which changes nothing either.
/** @param {MutationRecord[]} records in the order they happened, those of the board with their old values */
function pictureWork (records) {
  // A node as it was before the first record that names it.
  /** @type {Map<Node, boolean>} */
  const wasIn = new Map()
  // An attribute of the board or of anything in it as it was before the first record that names it, and how many records name it (the board's observer keeps old values; the page's and the roots' do not).
  // One record alone is a write of the same value, which SudokuPad's own marks rely on to be copied again (#2099); only a change and its undoing, two records or more, is a put-back.
  /** @type {Map<Node, Map<string | null, { old: string | null, count: number }>>} */
  const attributeBefore = new Map()
  for (const record of records) {
    const { type, target } = record
    if (type === 'attributes') {
      const { attributeName, oldValue } = record
      // The board's `contains` is asked once for each element, not for each record.
      let before = attributeBefore.get(target)
      if (!before && watchedBoard?.contains(target)) attributeBefore.set(target, before = new Map())
      const seen = before?.get(attributeName)
      if (seen) seen.count++
      else before?.set(attributeName, { old: oldValue, count: 1 })
      // Its lists of nodes are empty, and asking for them makes two objects a record.
      continue
    }
    const { addedNodes, removedNodes } = record
    for (const node of removedNodes) if (!wasIn.has(node)) wasIn.set(node, true)
    for (const node of addedNodes) if (!wasIn.has(node)) wasIn.set(node, false)
  }
  return {
    /** @param {Node} node */
    wasThere: (node) => wasIn.get(node) === true,
    /** @param {Node} node */
    passingStyle: (node) => node instanceof window.Element && node.matches('style, link') && !node.isConnected && wasIn.get(node) === false,
    /** @param {MutationRecord} record */
    putBack: ({ type, target, attributeName }) => {
      const seen = type === 'attributes' ? attributeBefore.get(target)?.get(attributeName) : undefined
      return seen !== undefined && seen.count > 1 && seen.old === /** @type {Element} */ (target).getAttribute(String(attributeName))
    }
  }
}
// Whether something on the page looks other than when the copies were made. A class or a style sheet can restyle every text, and most changes of one restyle none: a tool key held, the
// pointer over the rules. A copy is held against its text too: a rule that did not reach it may have taken a look over from one that did, and the text looks as before.
function isRestyled () {
  const reading = createReading()
  for (const id of HALO_GROUPS) {
    const group = document.querySelector(`#svgrenderer #${id}`)
    if (!group) continue
    reading.opacity(group)
    if (HALO_MIXED_GROUPS.includes(id)) reading.opaqueShapes(group)
    for (const text of group.querySelectorAll('text')) {
      const looks = reading.text(group, text, true)
      if (reading.restyled) return true
      const entry = haloCopies.get(id)?.get(text)
      if (!looks || looks.every(({ misses }) => misses) || entry?.markup !== text.outerHTML) continue
      readMisses(entry.under, looks)
      if (looks.some(({ misses }) => misses?.length)) return true
    }
  }
  return reading.restyled
}
// What one record says, read off the page (the rules that turn it into a change are halo-changes.js's `changesOf`).
/**
 * @param {MutationRecord} record
 * @param {{ wasThere: (node: Node) => boolean, passingStyle: (node: Node) => boolean }} picture
 * @returns {import('./halo-changes.js').Facts}
 */
function factsOf (record, { wasThere, passingStyle }) {
  const { type, target, attributeName, addedNodes, removedNodes } = record
  const element = target instanceof window.Element ? target : target.parentElement
  /** @type {import('./halo-changes.js').Facts} */
  const facts = { inLayer: false, layerNodeGone: false, ignored: false, noChange: false, groupId: null, inText: null, childList: type === 'childList', nodes: [], boardArrival: false, restyling: false }
  if (element?.closest(`#${HALO_LAYER_ID}`)) {
    facts.inLayer = true
    facts.layerNodeGone = [...removedNodes].some(wasThere)
    return facts
  }
  // No style rule reads the press claim these scripts keep on <html>.
  if (!element || element.closest(OWN_STYLE) || attributeName === PRESS_CLAIM_ATTRIBUTE) return { ...facts, ignored: true }
  // Auto Rules Resizer's hover classes on <body> or <html> come and go with the pointer, and no rule of the halo reads them.
  if (attributeName === 'class' && (element === document.body || element === document.documentElement) && onlyPrefixedClasses(record.oldValue, element.getAttribute('class'), RULES_RESIZER_CLASS_PREFIX)) return { ...facts, ignored: true }
  // SudokuPad writes the board's `viewBox` at each `resize`, changed or not, and no text's style comes from it (#2367).
  if (attributeName === 'viewBox' && element.id === 'svgrenderer') return { ...facts, ignored: true }
  // Not this script's own styles, nor a picture's: they change no text.
  const changed = [...addedNodes, ...removedNodes].filter((node) => !(node instanceof window.Element && node.matches(OWN_STYLE)) && !passingStyle(node))
  if (type === 'childList' && changed.length === 0) return { ...facts, noChange: true }
  const group = element.closest(HALO_GROUP_SELECTOR)
  if (group) {
    facts.groupId = group.id
    facts.inText = element.closest('text')
    if (!facts.inText && type === 'childList') {
      facts.nodes = [...addedNodes, ...removedNodes].filter((node) => node instanceof window.Element).map((node) => {
        const el = /** @type {Element} */ (node)
        return { isShape: HALO_MIXED_GROUPS.includes(group.id) && (el.matches(MIXED_SHAPE_SELECTOR) || el.querySelector(MIXED_SHAPE_SELECTOR) !== null), texts: el.matches('text') ? [el] : [...el.querySelectorAll('text')] }
      })
    }
  } else {
    facts.boardArrival = changed.some((node) => (element.id === 'svgrenderer' && holdsHaloGroup(node)) || (node instanceof window.Element && (node.id === 'svgrenderer' || node.querySelector('#svgrenderer'))))
    facts.restyling = element.closest('head') !== null || (type !== 'childList' && (element.id === 'svgrenderer' || element === document.body || element === document.documentElement)) ||
      changed.some((node) => node instanceof window.Element && node.matches('style, link'))
  }
  return facts
}
/** @param {MutationRecord[]} records */
function * changesOfRecords (records) {
  const picture = pictureWork(records)
  for (const record of records) {
    if (!picture.putBack(record)) yield * changesOf(factsOf(record, picture))
  }
}
/** @param {MutationRecord[]} records */
const haloPlanOf = (records) => planOf(changesOfRecords(records), isRestyled)

// The board's own changes, and the page's: the style nodes and the classes and styles of <html> and <body>, where a rule that restyles the texts comes from, and the board's arrival.
/** @type {MutationObserver[]} */
let haloWatches = []
/** @type {Element | null} */
let watchedBoard = null
/** Whether the observers of the copies are running, which the layer's being there does not say: a page with no board has watchers and no layer. */
const isWatchingHalo = () => haloWatches.length > 0
const stopHaloWatches = () => {
  for (const watch of haloWatches) watch.disconnect()
  haloWatches = []
  watchedBoard = null
}
/**
 * The halo the options want: its rule first, then its copies, because copies made before SudokuPad's own stroke is off would keep it. With the feature off the halo is off.
 * @param {Record<string, any>} options
 * @param {{ off: boolean, run: (work: () => void) => void }} digitHalo the digit halo feature, which runs the draws
 */
export function showHalo (options, digitHalo) {
  const wanted = digitHalo.off ? { ...options, [MARK_HALO]: 0 } : options
  writeStyle(HALO_STYLE_ID, buildHaloCss(wanted))
  const on = Boolean(wanted[MARK_HALO])
  if (on !== isWatchingHalo() || digitHalo.off) watchHaloCopies(on, digitHalo)
}

/**
 * @param {boolean} on
 * @param {{ run: (work: () => void) => void }} digitHalo the digit halo feature, which runs the draws
 */
function watchHaloCopies (on, digitHalo) {
  // The observers run before the next paint, so no frame shows stale copies.
  stopHaloWatches()
  haloCopies.clear()
  madeWith.clear()
  document.getElementById(HALO_LAYER_ID)?.remove()
  if (!on) return
  /** @param {MutationRecord[]} records */
  const keepInStep = (records) => digitHalo.run(() => {
    // The observers run one after another, so this one's callback takes what the others have queued, never drops it unread.
    const all = [...records, ...haloWatches.flatMap((watch) => watch.takeRecords())]
    const plan = haloPlanOf(all)
    if (plan.size > 0) drawHaloCopies(plan)
    watchBoard()
    for (const watch of haloWatches) watch.takeRecords()
  })
  const board = new window.MutationObserver(keepInStep)
  const page = new window.MutationObserver(keepInStep)
  const roots = new window.MutationObserver(keepInStep)
  haloWatches = [board, page, roots]
  // <html> and <body> by their own attributes only; the document by what is added or removed; the head by every change.
  roots.observe(document.documentElement, { attributes: true, attributeOldValue: true })
  if (document.body) roots.observe(document.body, { attributes: true, attributeOldValue: true })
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
