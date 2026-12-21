// Where the reader is in the rules (kept across a fit) and how wide a line of them is: reads of the pane's text and its layout.
const computedStyle = (el) => window.getComputedStyle(el)
const READABLE_CHARS = 90

function readingPlace (rules) {
  if (rules.scrollTop === 0) return null
  const r = rules.getBoundingClientRect()
  const style = computedStyle(rules)
  const caret = document.caretPositionFromPoint?.(r.left + (parseFloat(style.paddingLeft) || 0) + 2, contentTop(rules) + 2)
  const at = caret && rules.contains(caret.offsetNode) ? { node: caret.offsetNode, offset: caret.offset } : null
  const line = at ? lineTop(at) : null
  return line === null ? null : { ...at, above: contentTop(rules) - line }
}

// Below the border the fit holds the top padding in.
function contentTop (rules) {
  return rules.getBoundingClientRect().top + rules.clientTop + (parseFloat(computedStyle(rules).paddingTop) || 0)
}

// The top of the line holding a position: the character after it in a text node, else the element at it, which is the
// break of a blank line. Null where the position has no box.
function lineTop ({ node, offset }) {
  let box
  if (node.nodeType === window.Node.TEXT_NODE) {
    const range = document.createRange()
    range.setStart(node, offset)
    range.setEnd(node, offset < node.length ? offset + 1 : offset)
    box = range.getBoundingClientRect()
  } else {
    const child = node.childNodes[offset]
    if (child?.nodeType !== window.Node.ELEMENT_NODE) return null
    box = child.getBoundingClientRect()
  }
  return box.height > 0 ? box.top : null
}

function keepReadingPlace (rules, kept) {
  if (!kept) return
  const line = lineTop(kept)
  if (line === null) return
  rules.scrollTop += (line - (contentTop(rules) - kept.above)) / paneScale(rules)
}

// Visual px per css px of the pane: SudokuPad scales the whole controls column.
const paneScale = (rules) => (rules.offsetWidth > 0 ? rules.getBoundingClientRect().width / rules.offsetWidth : 1)

// The pane's width in css px that sets the rules' average character READABLE_CHARS wide at `fontPx`. The average is the
// rules' own, measured as a canvas sets them, so it holds for any font and any text.
function readableWidth (rules, fontPx) {
  const style = computedStyle(rules)
  const context = document.createElement('canvas').getContext('2d')
  context.font = `${style.fontStyle} ${style.fontWeight} ${fontPx}px ${style.fontFamily}`
  const text = rules.textContent
  const average = text.length > 0 ? context.measureText(text).width / text.length : 0
  const sides = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']
  return Math.ceil(READABLE_CHARS * average + sides.reduce((sum, k) => sum + (parseFloat(style[k]) || 0), 0))
}

export { computedStyle, readingPlace, keepReadingPlace, paneScale, readableWidth }
