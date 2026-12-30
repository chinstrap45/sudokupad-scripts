import { EDGE_PX, autoPaneFit, autoFontPx, offsetFontPx, fontEndsAt, sameColumn, rulesRoom, rulesWidth, clampDrag, changesHeight, draggedPane } from './fit-math.js'

/** @typedef {import('./fit-math.js').Size} Size */
/** @typedef {import('./fit-math.js').Drag} Drag */
/** @typedef {import('./fit-math.js').Base} Base */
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

// The automatic font size of the rules in the pane as it stands, at a fixed height.
/**
 * @param {HTMLElement} rules
 * @param {number} ownPx
 */
const fontInPane = (rules, ownPx) => autoFontPx((n) => {
  rules.style.fontSize = `${n}px`
  return rules.scrollHeight <= rules.clientHeight
}, ownPx)

// Automatic hyphens only below this width (css px, about 35 characters a line at SudokuPad's font), where a long word would otherwise break at any letter or overflow. Set with the width, so every fit measures the text as it will be set.
const NARROW_PANE_PX = 360
/**
 * @param {HTMLElement} rules
 * @param {number} width
 */
function setPaneWidth (rules, width) {
  Object.assign(rules.style, { hyphens: width < NARROW_PANE_PX ? 'auto' : 'manual', boxSizing: 'border-box', maxWidth: 'none', width: `${width}px` })
}

/** @type {('overflowWrap' | 'width' | 'maxWidth' | 'boxSizing' | 'fontSize' | 'height' | 'maxHeight' | 'overflowY' | 'hyphens' | 'paddingTop' | 'paddingBottom' | 'borderTop' | 'borderBottom')[]} */
const FIT_STYLES = ['overflowWrap', 'width', 'maxWidth', 'boxSizing', 'fontSize', 'height', 'maxHeight', 'overflowY', 'hyphens', 'paddingTop', 'paddingBottom', 'borderTop', 'borderBottom']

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

// Computed sizes, since `offsetWidth` rounds and a height rounded down scrolls.
/**
 * @param {HTMLElement} rules
 * @param {GetStyle} getStyle
 * @returns {Size}
 */
const cssSizeOf = (rules, getStyle) => ({ width: parseFloat(getStyle(rules).width) || 0, height: parseFloat(getStyle(rules).height) || 0 })

// The size SudokuPad gave the pane when its base was fitted, so that its own layout, which scales the column by the pane's height, comes out the same for any rules.
/**
 * @param {HTMLElement} rules
 * @param {Size} own
 */
function holdOwnSize (rules, own) {
  Object.assign(rules.style, { boxSizing: 'border-box', width: `${own.width}px`, maxWidth: 'none', height: `${own.height}px`, maxHeight: 'none' })
}

/**
 * @typedef {{ rules: HTMLElement, container: Element, controls: HTMLElement, getStyle: GetStyle, viewport: Size, pageTop: number, useSpare: boolean, boardRight: number,
 *   own: Size, limits: import('./fit-math.js').SizeLimits }} Page
 */

// The automatic fit: the pane's place and size for the rules in it, with no drag and no font offset. It takes the room below the pane plus the page's spare height, at SudokuPad's width, widening only as the rules need. Null when there is no room yet.
// The spare height is what the controls column, as SudokuPad laid it out, has above it down to `pageTop` and below it to the window's bottom: a taller pane lifts the column by what would run off the window. Without `useSpare` (the refit is off, so SudokuPad would measure the taller pane) the pane keeps its room.
/**
 * @param {Page} page
 * @param {{ home: DOMRect, column: DOMRect, scale: number, ownPx: number, ownMaxHeight: number }} laid the pane and the column as SudokuPad laid them out
 * @param {boolean} severalSets whether every set of the puzzle's rules is in the pane
 * @returns {Base | null}
 */
function fitBase ({ rules, container, controls, getStyle, viewport, pageTop, useSpare, boardRight, own, limits }, { home, column, scale, ownPx, ownMaxHeight }, severalSets) {
  const visualRoom = rulesRoom({
    rulesTop: home.top,
    containerBottom: container.getBoundingClientRect().bottom,
    viewportBottom: viewport.height,
    paddingBottom: parseFloat(getStyle(container).paddingBottom) || 0
  })
  if (!(visualRoom > 0)) return null
  // The container's own slack below the pane is part of the column already, so the spare height adds only what is left of it.
  const spare = useSpare ? Math.max(0, column.top - pageTop + viewport.height - column.bottom - Math.max(0, visualRoom - home.height)) : 0
  const room = (visualRoom + spare) / scale
  const autoRoom = limits.maxHeight === null ? room : Math.min(room, limits.maxHeight)
  // SudokuPad caps the pane at 14rem: the fit may use the whole room, never less than SudokuPad gives, and a
  // max auto height holds the pane itself.
  const paneMax = Math.max(room, ownMaxHeight)
  rules.style.height = ''
  rules.style.maxHeight = `${limits.maxHeight === null ? paneMax : Math.min(paneMax, limits.maxHeight)}px`
  /**
   * @param {number} paneWidth
   * @param {number} font
   */
  const fitsAt = (paneWidth, font) => {
    setPaneWidth(rules, paneWidth)
    rules.style.fontSize = `${font}px`
    return rules.scrollHeight <= Math.min(autoRoom, rules.clientHeight)
  }
  const { width, fontPx } = autoPaneFit({
    natural: own.width,
    widthLimit: rulesWidth({ natural: own.width, rulesLeft: home.left, scale, viewportWidth: viewport.width, maxWidth: limits.maxWidth }),
    ownPx,
    fits: fitsAt
  })
  fitsAt(width, fontPx) // the search left the pane at its last try, and the height and the lift are measured on the chosen size
  // The longest set in smaller text can end above the room's bottom, and a shorter one needs all of the room to keep SudokuPad's size.
  if (severalSets && fontPx < ownPx) rules.style.height = `${Math.max(autoRoom, cssSizeOf(rules, getStyle).height)}px`
  // A pane taller than SudokuPad's runs the column off the window's bottom: it is lifted by that much, and a drag adds to the lift.
  const lift = Math.max(0, Math.ceil(controls.getBoundingClientRect().bottom - viewport.height))
  return {
    left: home.left,
    top: home.top - lift,
    width,
    height: cssSizeOf(rules, getStyle).height,
    boardRight,
    own,
    column: { left: column.left, top: column.top, width: column.width, height: column.height },
    window: { width: viewport.width, height: viewport.height },
    limits: { maxWidth: limits.maxWidth, maxHeight: limits.maxHeight }
  }
}

// Gives the pane its place and size, then fits the text in it. The place and size are `base`'s, or a new automatic fit's when there is none or it was made for another layout, plus the drag: they never follow the text.
// Returns the font offset and drag it applied, the drag with the base it was applied to, and the ends the shown font is at; null when the pane is not shown (the fit taken off) or has no room yet (the last fit put back).
// `own` is the pane's size as SudokuPad lays it out. `withAllSets` runs the automatic fit with every set of the puzzle's rules in the pane, and tells it whether there are any; the text is then fitted to the one shown. `limits` cap the automatic fit, never a drag. The first line starts at least `topClear` visual px below the pane's top; the last ends at least `bottomClear` above its bottom.
/** @param {Page & { base: Base | undefined, topClear: number, bottomClear: number, fontOffsetPx: number, box: Drag, withAllSets: (fit: (severalSets: boolean) => Base | null) => Base | null }} pane */
function fitRulesPane ({ base, topClear, bottomClear, fontOffsetPx, box, withAllSets, ...page }) {
  const { rules, controls, getStyle, viewport, own } = page
  const before = FIT_STYLES.map((k) => rules.style[k])
  const movedBefore = controls.style.translate
  clearFit(rules, controls)
  if (!(rules.offsetWidth > 0)) return null // SudokuPad hides the pane of a puzzle with no rules
  const ownMaxHeight = parseFloat(getStyle(rules).maxHeight) || 0
  holdOwnSize(rules, own)
  rules.style.overflowWrap = 'anywhere' // measure a long unbroken word honestly
  const home = rules.getBoundingClientRect()
  const column = controls.getBoundingClientRect()
  const scale = home.width / own.width
  const ownPx = parseFloat(getStyle(rules).fontSize)
  // SudokuPad scales its padding with the column, and the font bar and the corners that sit in it are not scaled.
  // Whole css px: the padding becomes a border, whose width the browser rounds down.
  const padding = { Top: Math.max(parseFloat(getStyle(rules).paddingTop), Math.ceil(topClear / scale)), Bottom: Math.max(parseFloat(getStyle(rules).paddingBottom), Math.ceil(bottomClear / scale)) }
  // Before the fits, which measure the text with them.
  rules.style.paddingTop = `${padding.Top}px`
  rules.style.paddingBottom = `${padding.Bottom}px`
  const held = base && sameColumn(base.column, column) ? base : withAllSets((severalSets) => fitBase(page, { home, column, scale, ownPx, ownMaxHeight }, severalSets))
  if (!held) { // before layout, or a collapsed container: keep the last fit until the next one
    FIT_STYLES.forEach((k, n) => { rules.style[k] = before[n] })
    controls.style.translate = movedBefore
    return null
  }
  // From where SudokuPad has the pane now to its place in the base and `x` and `y` past it. Two decimals: a float's rounding error is no move.
  /** @param {{ x: number, y: number }} [move] */
  const moveColumn = ({ x, y } = { x: 0, y: 0 }) => {
    const [right, down] = [held.left - home.left + x, held.top - home.top + y].map((px) => Math.round(px * 100) / 100)
    controls.style.translate = right || down ? `${right}px ${down}px` : ''
  }
  rules.style.maxHeight = 'none'
  rules.style.height = `${held.height}px`
  setPaneWidth(rules, held.width)
  moveColumn()
  let applied = clampDrag(box, {
    pane: { left: held.left, right: held.left + held.width * scale },
    column: controls.getBoundingClientRect(),
    boardRight: held.boardRight,
    viewport
  })
  /** @param {Drag} drag */
  const sizeWith = (drag) => draggedPane({ width: held.width, room: held.height, box: drag, scale })
  if (applied.x > 0) {
    // A shrink moves the column right by as much, and a column wider than the shrunk pane (Auto Color Cells' button makes it so) then runs past the
    // window's edge: the shrink gives back what passes EDGE_PX from it, or where SudokuPad had the column's edge, if that was further out.
    setPaneWidth(rules, sizeWith(applied).width)
    moveColumn({ x: applied.x, y: 0 })
    const back = Math.min(applied.x, Math.max(0, Math.ceil(controls.getBoundingClientRect().right - Math.max(viewport.width - EDGE_PX, column.right))))
    applied = { ...applied, w: applied.w + back, x: applied.x - back }
    setPaneWidth(rules, held.width)
  }
  const undraggedFontPx = fontInPane(rules, ownPx)
  const sized = sizeWith(applied)
  // The floor holds the pane taller than a shrink saved over a taller base asks; the column moves only by what the pane gave up, or it ends below the window's bottom.
  const unshrunk = Math.max(0, Math.round((sized.room - held.height) * scale - applied.h))
  if (applied.h < 0 && unshrunk) applied = { ...applied, h: applied.h + unshrunk, y: applied.y - Math.min(unshrunk, Math.max(0, applied.y)) }
  setPaneWidth(rules, sized.width)
  rules.style.height = `${sized.room}px`
  moveColumn(applied)
  const heightDragged = changesHeight(applied)
  const draggedFontPx = applied.w || heightDragged ? fontInPane(rules, ownPx) : undraggedFontPx
  // In a pane dragged only sideways the text may shrink to the height, never grow into it (Chris, 2026-11-08).
  const autoPx = heightDragged ? draggedFontPx : Math.min(undraggedFontPx, draggedFontPx)
  const fontPx = offsetFontPx(autoPx, fontOffsetPx, ownPx)
  rules.style.fontSize = `${fontPx}px`
  // SudokuPad sets `overflow-y: scroll`, which draws an empty track beside rules that fit.
  if (rules.scrollHeight <= rules.clientHeight) rules.style.overflowY = 'auto'
  holdPadding(rules, padding)
  return { fontOffsetPx: fontPx - autoPx, box: { ...applied, base: held }, fontEnds: fontEndsAt(fontPx, ownPx) }
}

export { rulesContainer, clearFit, cssSizeOf, holdOwnSize, fitRulesPane }
