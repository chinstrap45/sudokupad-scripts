/**
 * @param {number} index
 * @param {number} delta
 * @param {number} count
 */
export const wrapIndex = (index, delta, count) => (((index + delta) % count) + count) % count
