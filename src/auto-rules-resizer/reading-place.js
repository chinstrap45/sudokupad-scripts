/** @typedef {{ node: Node, offset: number, above: number }} LinePlace */
/** @typedef {LinePlace | { scrollTop: number }} Place The line at the top of the pane, and how far under the content's top it sits; the scroll itself where no line is found. */

/** @param {Element} el */
const computedStyle = (el) => window.getComputedStyle(el)

// The line place each pane was last put back at, and the scroll that gave. While the player has not scrolled since, it is still the place: a fit can wrap the lines elsewhere, and one that starts from
// its own top line and not from the character first held would move the text back a little more each time.
/** @type {WeakMap<HTMLElement, { place: LinePlace, scrollTop: number }>} */
const putBack = new WeakMap()

/** @param {HTMLElement} rules */
function placeStillHeld (rules) {
  const last = putBack.get(rules)
  if (!last || Math.abs(rules.scrollTop - last.scrollTop) >= 1) return null
  const { node, offset } = last.place
  const length = node.nodeType === window.Node.TEXT_NODE ? /** @type {Text} */ (node).length : node.childNodes.length
  return rules.contains(node) && offset <= length ? last.place : null
}

/**
 * @param {HTMLElement} rules
 * @returns {Place | null}
 */
function readingPlace (rules) {
  const held = placeStillHeld(rules)
  if (held) return held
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
  putBack.delete(rules)
  if (!kept) return
  if ('scrollTop' in kept) {
    rules.scrollTop = kept.scrollTop
    return
  }
  const line = lineTop(kept)
  if (line === null) return
  rules.scrollTop += (line - (contentTop(rules) - kept.above)) / paneScale(rules)
  putBack.set(rules, { place: kept, scrollTop: rules.scrollTop })
}

// Visual px per css px of the pane: SudokuPad scales the whole controls column.
/** @param {HTMLElement} rules */
const paneScale = (rules) => (rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1)

export { computedStyle, readingPlace, keepReadingPlace, paneScale }
