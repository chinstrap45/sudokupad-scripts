// Drawing a puzzle's board as a picture, and the check that the board shows no more than the solver sees: shared by Puzzle History's pictures
// and UI Tweaks' minimap. A board's SVG text can hold clues the fog hides, so a picture is a raster of it, never the SVG itself.

// The layers SudokuPad's fog feature masks (feature/fog.js, `FoggedLayers`).
const FOGGED_LAYERS = ['background', 'underlay', 'arrows', 'cages', 'overlay', 'cell-givens']
const FOG_MASK = 'url(#fog-mask-fog)'
// The cells drawn around the grid when a picture's frame is found.
export const MARGIN_CELLS = 3

// Whether the board shows no more than the solver sees. A fog puzzle's board is that only once every part of the fog is on it, so anything
// missing means no picture; a puzzle with no fog always is.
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

// Where the drawing is, as far as it is not the white behind it: [left, top, right, bottom] of `frame`, widened to the drawn pixels.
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

// Decodes `text`, the board's SVG, drawn over `viewBox` ([x, y, width, height] in board units) at `width` by `height` px, and hands the image to
// `use`, which draws it before the image's address is released. Returns what `use` returns.
/**
 * @template T
 * @param {string} text
 * @param {{ viewBox: number[], width: number, height: number }} frame
 * @param {(image: HTMLImageElement) => T} use
 * @returns {Promise<T>}
 */
export async function withBoardImage (text, { viewBox, width, height }, use) {
  const root = new window.DOMParser().parseFromString(text, 'image/svg+xml').documentElement
  root.setAttribute('viewBox', viewBox.join(' '))
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  const url = window.URL.createObjectURL(new window.Blob([new window.XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' }))
  try {
    const image = Object.assign(new window.Image(), { src: url })
    await image.decode()
    return use(image)
  } finally {
    window.URL.revokeObjectURL(url)
  }
}
