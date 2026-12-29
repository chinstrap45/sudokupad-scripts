/** @typedef {{ node: Node, offset: number, above: number } | { scrollTop: number }} Place The line at the top of the pane, and how far under the content's top it sits; the scroll itself where no line is found. */

/** @param {Element} el */
const computedStyle = (el) => window.getComputedStyle(el)
const READABLE_CHARS = 90

/**
 * @param {HTMLElement} rules
 * @returns {Place | null}
 */
function readingPlace (rules) {
  if (rules.scrollTop === 0) return null
  const r = rules.getBoundingClientRect()
  const style = computedStyle(rules)
  const caret = document.caretPositionFromPoint?.(r.left + (parseFloat(style.paddingLeft) || 0) + 2, contentTop(rules) + 2)
  const at = caret && rules.contains(caret.offsetNode) ? { node: caret.offsetNode, offset: caret.offset } : null
  const line = at ? lineTop(at) : null
  // A dialog's overlay over the pane hides its lines from the caret lookup.
  return line === null ? { scrollTop: rules.scrollTop } : { ...at, above: contentTop(rules) - line }
}

// Below the border the fit holds the top padding in.
/** @param {HTMLElement} rules */
function contentTop (rules) {
  return rules.getBoundingClientRect().top + rules.clientTop + (parseFloat(computedStyle(rules).paddingTop) || 0)
}

// The top of the line holding a position: the character after it in a text node, else the element at it, which is the
// break of a blank line. Null where the position has no box.
/** @param {{ node: Node, offset: number }} at */
function lineTop ({ node, offset }) {
  let box
  if (node.nodeType === window.Node.TEXT_NODE) {
    const range = document.createRange()
    range.setStart(node, offset)
    range.setEnd(node, offset < /** @type {Text} */ (node).length ? offset + 1 : offset)
    box = range.getBoundingClientRect()
  } else {
    const child = node.childNodes[offset]
    if (child?.nodeType !== window.Node.ELEMENT_NODE) return null
    box = /** @type {Element} */ (child).getBoundingClientRect()
  }
  return box.height > 0 ? box.top : null
}

/**
 * @param {HTMLElement} rules
 * @param {Place | null} kept
 */
function keepReadingPlace (rules, kept) {
  if (!kept) return
  if ('scrollTop' in kept) {
    rules.scrollTop = kept.scrollTop
    return
  }
  const line = lineTop(kept)
  if (line === null) return
  rules.scrollTop += (line - (contentTop(rules) - kept.above)) / paneScale(rules)
}

// Visual px per css px of the pane: SudokuPad scales the whole controls column.
/** @param {HTMLElement} rules */
const paneScale = (rules) => (rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1)

// The pane's width in css px that sets the rules' average character READABLE_CHARS wide at `fontPx`. The average is the
// rules' own, measured as a canvas sets them, so it holds for any font and any text.
/**
 * @param {HTMLElement} rules
 * @param {number} fontPx
 */
function readableWidth (rules, fontPx) {
  const style = computedStyle(rules)
  const context = document.createElement('canvas').getContext('2d')
  context.font = `${style.fontStyle} ${style.fontWeight} ${fontPx}px ${style.fontFamily}`
  const text = rules.textContent
  const average = text.length > 0 ? context.measureText(text).width / text.length : 0
  /** @type {('paddingLeft' | 'paddingRight' | 'borderLeftWidth' | 'borderRightWidth')[]} */
  const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']
  return Math.ceil(READABLE_CHARS * average + sides.reduce((sum, k) => sum + (parseFloat(style[k]) || 0), 0))
}

export { computedStyle, readingPlace, keepReadingPlace, paneScale, readableWidth }
