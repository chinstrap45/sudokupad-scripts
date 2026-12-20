// Where to press a bottom right handle, from its box. Its middle is the open box's corner, so it is rounded outward:
// Firefox hit-tests a whole pixel, which rounded down is in the box.
/** @type {(handle: { x: number, y: number, width: number, height: number }) => [number, number]} */
export const cornerPress = ({ x, y, width, height }) => [Math.ceil(x + width / 2), Math.ceil(y + height / 2)]
