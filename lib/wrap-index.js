/* eslint-disable no-unused-vars */
/**
 * @param {number} index
 * @param {number} delta
 * @param {number} count
 */
const wrapIndex = (index, delta, count) => (((index + delta) % count) + count) % count
