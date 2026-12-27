import { SVG_NAMESPACE } from './element.js'
/**
 * Keeps a see-through group of many small parts in one drawing layer of Chromium's, by a clear rect behind them that fills `box` and reaches `reach` past it. Chromium joins two parts into
 * one layer only when little empty space lies between them, and each part with a CSS transform (a corner mark, a turned text) counts by itself. A see-through group left in several layers is
 * not joined to what is under it, and what is drawn later is held against each of them, so every action is slow (docs/research/large-puzzle-speed.md § The see-through halo).
 * @param {Element} group
 * @param {{ x: number, y: number, width: number, height: number }} box
 * @param {number} [reach] the same at each call for a group, since only the first one draws it: a stroke, which Chromium's `getBBox`, and so SudokuPad's fit of the board, leaves out (Firefox's counts it)
 */
export function keepInOneLayer (group, { x, y, width, height }, reach = 0) {
  let rect = group.firstElementChild
  if (rect?.tagName !== 'rect') {
    rect = document.createElementNS(SVG_NAMESPACE, 'rect')
    rect.setAttribute('fill', 'transparent')
    rect.setAttribute('stroke', 'transparent')
    rect.setAttribute('stroke-width', String(2 * reach))
    group.prepend(rect)
  }
  // Written only when it differs, since a write makes the browser paint the group again.
  for (const [name, value] of Object.entries({ x, y, width, height })) if (rect.getAttribute(name) !== String(value)) rect.setAttribute(name, String(value))
}
