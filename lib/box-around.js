// The smallest box that holds every one of `boxes`, in whatever units they share; at least one box.
/** @typedef {{ x: number, y: number, width: number, height: number }} Box */
/**
 * @param {Box[]} boxes
 * @returns {Box}
 */
export function boxAround (boxes) {
  const x = Math.min(...boxes.map((box) => box.x))
  const y = Math.min(...boxes.map((box) => box.y))
  return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y }
}
