// A board's SVG text can hold clues the fog hides, so a picture is a raster of it, never the SVG itself.

// The layers SudokuPad's fog feature masks (feature/fog.js, `FoggedLayers`).
const FOGGED_LAYERS = ['background', 'underlay', 'arrows', 'cages', 'overlay', 'cell-givens']
const FOG_MASK = 'url(#fog-mask-fog)'
export const MARGIN_CELLS = 3

// A fog puzzle's board shows no more than the solver sees only once every part of the fog is on it, so anything missing means no picture.
export function fogReady () {
  const { app } = Framework
  const { puzzle } = app
  if (![app.currentPuzzle, puzzle.currentPuzzle].some((each) => each?.foglight !== undefined)) return true
  const fog = Framework.features?.fog
  const svg = app.svgRenderer.getElem()
  return Boolean(fog) && fog.rafId === undefined &&
    Boolean(svg.querySelector('#fog-fogcover > rect') && svg.querySelector('#fog-mask-fog')) &&
    FOGGED_LAYERS.every((id) => svg.querySelector(`#${id}`)?.getAttribute('mask') === FOG_MASK) &&
    puzzle.cells.every((cell) => typeof cell.hideclue === 'boolean')
}

// [left, top, right, bottom] of `frame`, widened to the drawn (non-white) pixels.
/**
 * @param {{ data: ArrayLike<number>, width: number }} image
 * @param {number[]} frame
 */
export function drawnBounds ({ data, width }, frame) {
  const bounds = [...frame]
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 250 && data[i + 1] > 250 && data[i + 2] > 250) continue
    const x = (i / 4) % width
    const y = Math.floor(i / 4 / width)
    bounds[0] = Math.min(bounds[0], x)
    bounds[1] = Math.min(bounds[1], y)
    bounds[2] = Math.max(bounds[2], x + 1)
    bounds[3] = Math.max(bounds[3], y + 1)
  }
  return bounds
}

/**
 * @param {number} width
 * @param {number} height
 */
export const canvasOf = (width, height) => Object.assign(document.createElement('canvas'), { width, height })

// Draws `text`, the board's SVG, over `viewBox` ([x, y, width, height] in board units) at `width` by `height` px, without the parts the selector `omit` names, and hands `use` the image.
/**
 * @template T
 * @param {string} text
 * @param {{ viewBox: number[], width: number, height: number, omit?: string }} frame
 * @param {(image: HTMLImageElement) => T} use
 * @returns {Promise<T>}
 */
export async function withBoardImage (text, { viewBox, width, height, omit }, use) {
  const root = new window.DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  root.setAttribute('viewBox', viewBox.join(' '))
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  if (omit) root.querySelectorAll(omit).forEach((part) => part.remove())
  // Not a blob's address: `createObjectURL` waits for Chrome's browser process, which on Windows with accessibility on is busy for up to 80 s after a very large board
  // opens, and the page stands still that long (#2258).
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new window.XMLSerializer().serializeToString(root))}`
  const image = Object.assign(new window.Image(), { src })
  await image.decode()
  return use(image)
}

// Draws `text`, the board of `rows` by `cols` cells of `cell` units, with `margins` cells round it ([left, top, right, bottom], MARGIN_CELLS each unless given), at `cellPx` px a cell,
// without the parts the selector `omit` names, and finds the pixels it draws.
// `use` gets the drawn `canvas`, the `bounds` ([left, top, right, bottom] in its px, at least the grid; with `atLeastGrid` off those of the drawing alone, infinite when nothing is drawn), the `view` in board units and the `scale` (px a unit).
/**
 * @template T
 * @param {string} text
 * @param {{ rows: number, cols: number, cell: number, cellPx: number, margins?: number[], omit?: string, atLeastGrid?: boolean }} board
 * @param {(scan: { canvas: HTMLCanvasElement, bounds: number[], view: { x: number, y: number, width: number, height: number }, scale: number }) => T} use
 * @returns {Promise<T>}
 */
export function scanBoard (text, { rows, cols, cell, cellPx, margins = Array(4).fill(MARGIN_CELLS), omit, atLeastGrid = true }, use) {
  const [left, top, right, bottom] = margins.map((cells) => cells * cell)
  const view = { x: -left, y: -top, width: left + cols * cell + right, height: top + rows * cell + bottom }
  const scale = cellPx / cell
  const [width, height] = [view.width * scale, view.height * scale]
  return withBoardImage(text, { viewBox: [view.x, view.y, view.width, view.height], width, height, omit }, (image) => {
    const canvas = canvasOf(width, height)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0, width, height)
    const least = atLeastGrid ? [left * scale, top * scale, width - right * scale, height - bottom * scale] : [Infinity, Infinity, -Infinity, -Infinity]
    const bounds = drawnBounds(context.getImageData(0, 0, width, height), least)
    return use({ canvas, bounds, view, scale })
  })
}
