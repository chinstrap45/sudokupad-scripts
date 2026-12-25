import { EDGE_PX, autoPaneFit, autoFontPx, offsetFontPx, fontEndsAt, rulesRoom, rulesWidth, clampDrag, draggedPane } from './fit-math.js'
import { noLimits } from './limits.js'

/** @typedef {import('./fit-math.js').Size} Size */
/** @typedef {import('./fit-math.js').Drag} Drag */
/** @typedef {import('./fit-math.js').Sizing} Sizing */
/** @typedef {import('./fit-math.js').GetStyle} GetStyle */

// The nearest ancestor that clips or scrolls, else the parent, so no selector chain of SudokuPad's is hard-coded.
/**
 * @param {HTMLElement} rules
 * @param {GetStyle} getStyle
 */
function rulesContainer (rules, getStyle) {
  for (let el = rules.parentElement; el && el.tagName !== 'BODY'; el = el.parentElement) {
    if (/auto|scroll|hidden|clip/.test(getStyle(el).overflowY)) return el
  }
  return rules.parentElement
}

// The pane's max-height is the room or a drag's, so a size fits when the rules take no more than the room.
/**
 * @param {HTMLElement} rules
 * @param {number} room
 */
const fitsRoom = (rules, room) => rules.scrollHeight <= Math.min(room, rules.clientHeight)

/**
 * @param {HTMLElement} rules
 * @param {number} room
 * @param {number} ownPx
 * @param {number} fontOffsetPx
 */
function fitRulesFont (rules, room, ownPx, fontOffsetPx) {
  /** @param {number} n */
  const fits = (n) => {
    rules.style.fontSize = `${n}px`
    return fitsRoom(rules, room)
  }
  const autoPx = autoFontPx(fits, ownPx)
  const fontPx = offsetFontPx(autoPx, fontOffsetPx, ownPx)
  rules.style.fontSize = `${fontPx}px`
  return { fontPx, fontOffsetPx: fontPx - autoPx }
}

// Automatic hyphens only below this width (css px, about 35 characters a line at SudokuPad's font), where a long word would otherwise break at any letter or overflow. Set with the width, so every fit measures the text as it will be set.
const NARROW_PANE_PX = 360
/**
 * @param {HTMLElement} rules
 * @param {number} width
 * @param {number} natural
 */
function setPaneWidth (rules, width, natural) {
  rules.style.hyphens = width < NARROW_PANE_PX ? 'auto' : 'manual'
  if (width === natural) Object.assign(rules.style, { boxSizing: '', maxWidth: '', width: '' })
  else Object.assign(rules.style, { boxSizing: 'border-box', maxWidth: 'none', width: `${width}px` })
}

/** @type {('overflowWrap' | 'width' | 'maxWidth' | 'boxSizing' | 'fontSize' | 'maxHeight' | 'minHeight' | 'overflowY' | 'hyphens' | 'paddingTop' | 'paddingBottom' | 'borderTop' | 'borderBottom')[]} */
const FIT_STYLES = ['overflowWrap', 'width', 'maxWidth', 'boxSizing', 'fontSize', 'maxHeight', 'minHeight', 'overflowY', 'hyphens', 'paddingTop', 'paddingBottom', 'borderTop', 'borderBottom']

// SudokuPad's top and bottom padding scroll with the text, so a scrolled line would pass under the font bar and the corners that sit
// in them. A transparent border as wide holds still, and the text is clipped at it; the layout is the same, so it goes on after the fit.
/**
 * @param {HTMLElement} rules
 * @param {{ Top: number, Bottom: number }} padding
 */
function holdPadding (rules, padding) {
  for (const side of /** @type {('Top' | 'Bottom')[]} */ (['Top', 'Bottom'])) {
    if (!(padding[side] > 0)) continue
    rules.style[`border${side}`] = `${padding[side]}px solid transparent`
    rules.style[`padding${side}`] = '0px'
  }
}

/**
 * @param {HTMLElement} rules
 * @param {HTMLElement} controls
 */
function clearFit (rules, controls) {
  for (const k of FIT_STYLES) rules.style[k] = ''
  controls.style.translate = ''
}

// Fits the pane to the room below it plus the page's spare height, at SudokuPad's width, widening only as the rules need. Returns the font offset and drag it applied and the ends the shown font is at; null when the pane is not shown (the fit taken off) or has no room yet (the last fit put back).
// The spare height is what the controls column, as SudokuPad laid it out, has above it down to `pageTop` and below it to the window's bottom: a taller pane lifts the column by what would run off the window. Without `useSpare` (the refit is off, so SudokuPad would measure the taller pane) the pane keeps its room.
// `limits` cap the automatic fit, never a drag. The first line starts at least `topClear` visual px below the pane's top; the last ends at least `bottomClear` above its bottom.
/**
 * @param {{ rules: HTMLElement, container: Element, controls: HTMLElement, getStyle: GetStyle, viewport: Size, pageTop: number, useSpare: boolean,
 *   boardRight: number, topClear: number, bottomClear: number, fontOffsetPx: number, box: Drag, limits?: Record<string, any>, readable?: (fontPx: number) => number }} pane
 */
function fitRulesPane ({ rules, container, controls, getStyle, viewport, pageTop, useSpare, boardRight, topClear, bottomClear, fontOffsetPx, box, limits = noLimits(), readable }) {
  const before = FIT_STYLES.map((k) => rules.style[k])
  const movedBefore = controls.style.translate
  // Measure the pane as SudokuPad laid it out: the container wraps the pane, so a room read under the last
  // fit's larger font or wider box is that fit's own height, and every fit would grow the pane again.
  clearFit(rules, controls)
  rules.style.overflowWrap = 'anywhere' // measure a long unbroken word honestly
  const natural = rules.offsetWidth
  if (!(natural > 0)) { // SudokuPad hides the pane of a puzzle with no rules
    clearFit(rules, controls)
    return null
  }
  const home = rules.getBoundingClientRect()
  const column = controls.getBoundingClientRect()
  const scale = home.width / natural
  const ownPx = parseFloat(getStyle(rules).fontSize)
  // SudokuPad scales its padding with the column, and the font bar and the corners that sit in it are not scaled.
  // Whole css px: the padding becomes a border, whose width the browser rounds down.
  const padding = { Top: Math.max(parseFloat(getStyle(rules).paddingTop), Math.ceil(topClear / scale)), Bottom: Math.max(parseFloat(getStyle(rules).paddingBottom), Math.ceil(bottomClear / scale)) }
  const visualRoom = rulesRoom({
    rulesTop: home.top,
    containerBottom: container.getBoundingClientRect().bottom,
    viewportBottom: viewport.height,
    paddingBottom: parseFloat(getStyle(container).paddingBottom) || 0
  })
  if (!(visualRoom > 0)) { // before layout, or a collapsed container: keep the last fit until the next one
    FIT_STYLES.forEach((k, n) => { rules.style[k] = before[n] })
    controls.style.translate = movedBefore
    return null
  }
  // The container's own slack below the pane is part of the column already, so the spare height adds only what is left of it.
  const spare = useSpare ? Math.max(0, column.top - pageTop + viewport.height - column.bottom - Math.max(0, visualRoom - home.height)) : 0
  const room = (visualRoom + spare) / scale
  const autoRoom = limits.maxHeight === null ? room : Math.min(room, limits.maxHeight)
  // SudokuPad caps the pane at 14rem: the fit may use the whole room, never less than SudokuPad gives, and a
  // max auto height holds the pane itself.
  const paneMax = Math.max(room, parseFloat(getStyle(rules).maxHeight) || 0)
  // Before the search, which measures the text with them.
  rules.style.paddingTop = `${padding.Top}px`
  rules.style.paddingBottom = `${padding.Bottom}px`
  rules.style.maxHeight = `${limits.maxHeight === null ? paneMax : Math.min(paneMax, limits.maxHeight)}px`
  /**
   * @param {number} paneWidth
   * @param {number} font
   */
  const fitsAt = (paneWidth, font) => {
    setPaneWidth(rules, paneWidth, natural)
    rules.style.fontSize = `${font}px`
    return fitsRoom(rules, autoRoom)
  }
  const { width, fontPx, fontOffsetPx: appliedOffset } = autoPaneFit({
    natural,
    widthLimit: rulesWidth({ natural, rulesLeft: home.left, scale, viewportWidth: viewport.width, maxWidth: limits.maxWidth }),
    ownPx,
    fontOffsetPx,
    fits: fitsAt,
    readable
  })
  fitsAt(width, fontPx) // the search left the pane at its last try, and the lift is measured on the chosen size
  // A pane taller than SudokuPad's runs the column off the window's bottom: it is lifted by that much, and a drag adds to the lift.
  const lift = Math.max(0, Math.ceil(controls.getBoundingClientRect().bottom - viewport.height))
  if (lift) controls.style.translate = `0px ${-lift}px`
  let applied = clampDrag(box, {
    pane: { left: home.left, right: home.left + width * scale },
    column: controls.getBoundingClientRect(),
    boardRight,
    viewport
  })
  if (applied.x > 0) {
    // A shrink moves the column right by as much, and a column wider than the shrunk pane (Auto Color Cells' button makes it so) then runs past the
    // window's edge: the shrink gives back what passes EDGE_PX from it, or where SudokuPad had the column's edge, if that was further out.
    setPaneWidth(rules, draggedPane({ width, room: autoRoom, box: applied, scale }).width, natural)
    controls.style.translate = `${applied.x}px ${-lift}px`
    const back = Math.min(applied.x, Math.max(0, Math.ceil(controls.getBoundingClientRect().right - Math.max(viewport.width - EDGE_PX, column.right))))
    applied = { ...applied, w: applied.w + back, x: applied.x - back }
    controls.style.translate = lift ? `0px ${-lift}px` : ''
    setPaneWidth(rules, width, natural) // the trial narrowed the pane; the drag's height is read on the fitted one
  }
  // A drag adds to the fitted pane's height: a drag that started from SudokuPad's own height would shrink a pane the fit had grown.
  // The text's own size is read in the box with the text at its automatic size, whatever the A buttons picked, so the drag asks of the text what it asks with no A press.
  const dragging = Boolean(applied.w || applied.h)
  const sideways = Boolean(applied.w && !applied.h)
  const autoFontUndragged = fontPx - appliedOffset
  const pickedRoom = dragging ? rules.offsetHeight : autoRoom
  let autoRoomHeight = pickedRoom
  if (dragging && appliedOffset !== 0) {
    rules.style.fontSize = `${autoFontUndragged}px`
    autoRoomHeight = rules.offsetHeight
    rules.style.fontSize = `${fontPx}px`
  }
  // A sideways drag keeps the height the pane has.
  const startRoom = sideways ? pickedRoom : autoRoomHeight
  const sized = draggedPane({ width, room: startRoom, box: applied, scale })
  // The floor holds the pane taller than a stored shrink asks once a smaller font (the small A) has shortened the fitted pane the shrink is taken from; the column moves only by what the pane gave up, or it ends below the window's bottom.
  const held = Math.max(0, Math.round((sized.room - startRoom) * scale - applied.h))
  if (applied.h < 0 && held) applied = { ...applied, h: applied.h + held, y: applied.y - Math.min(held, Math.max(0, applied.y)) }
  if (dragging) rules.style.maxHeight = `${sized.room}px`
  if (applied.x || applied.y || lift) controls.style.translate = `${applied.x}px ${applied.y - lift}px`
  setPaneWidth(rules, sized.width, natural)
  let shown = { fontPx, fontOffsetPx: appliedOffset }
  if (dragging) {
    // The size the dragged box calls for, with the picked offset on it: the box's height is that of the automatic size, so the text changes by what the box itself asks, as with no A press.
    const autoDraggedRoom = draggedPane({ width, room: autoRoomHeight, box: applied, scale }).room
    const heldMaxHeight = rules.style.maxHeight
    rules.style.maxHeight = `${autoDraggedRoom}px`
    const autoFontDragged = fitRulesFont(rules, autoDraggedRoom, ownPx, 0).fontPx
    rules.style.maxHeight = heldMaxHeight
    const draggedPx = offsetFontPx(autoFontDragged, fontOffsetPx, ownPx)
    const dragged = { fontPx: draggedPx, fontOffsetPx: draggedPx - autoFontDragged }
    // The text may shrink to the held height, never grow into it.
    if (!sideways || dragged.fontPx <= fontPx) shown = dragged
  }
  rules.style.fontSize = `${shown.fontPx}px`
  if (sideways) {
    // A wider pane reflows to fewer lines; the height stays, with blank space below the text (Chris, 2026-11-08).
    rules.style.minHeight = `${startRoom}px`
    rules.style.minHeight = `${startRoom - (rules.offsetHeight - startRoom)}px`
  }
  // SudokuPad sets `overflow-y: scroll`, which draws an empty track beside rules that fit.
  if (rules.scrollHeight <= rules.clientHeight) rules.style.overflowY = 'auto'
  holdPadding(rules, padding)
  return { fontOffsetPx: shown.fontOffsetPx, box: applied, fontEnds: fontEndsAt(shown.fontPx, ownPx) }
}

export { rulesContainer, clearFit, fitRulesPane }
