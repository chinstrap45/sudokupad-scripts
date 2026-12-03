/* eslint-disable no-unused-vars */
// `left` is positive going left of the start of the text's baseline; `ascent` and `descent` are above and below it.
const INK_KEYS = ['left', 'right', 'ascent', 'descent']

// Reads the ink of any text in `element`'s computed font (SudokuPad sizes its fonts in the board's units, which a canvas takes as pixels). `weight` replaces the element's own.
// A browser that lacks one of INK_KEYS gives `undefined`, which would draw nothing and say nothing, so it throws instead. `fontAscent`, the font's own, is not checked: a caller that
// reads it checks it, so a browser without it loses only that caller.
/**
 * @param {Element} element
 * @param {string | number} [weight]
 */
function inkReader (element, weight) {
  const style = window.getComputedStyle(element)
  const context = document.createElement('canvas').getContext('2d')
  context.font = `${style.fontStyle} ${weight ?? style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  return (text) => {
    const metrics = context.measureText(text)
    const ink = { left: metrics.actualBoundingBoxLeft, right: metrics.actualBoundingBoxRight, ascent: metrics.actualBoundingBoxAscent, descent: metrics.actualBoundingBoxDescent, fontAscent: metrics.fontBoundingBoxAscent }
    for (const key of INK_KEYS) {
      if (!Number.isFinite(ink[key])) throw new Error(`the browser gave no ${key} measure for the ink of "${text}"`)
    }
    return ink
  }
}
