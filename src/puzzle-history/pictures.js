/* global PuzzleTools, SvgRenderer */
// The picture of the open puzzle's board, for its row in the list: drawn from SudokuPad's own `puzzleToSvg` and kept only as a raster,
// since the SVG's text can hold clues the fog hides. It makes no request.
import { backupOf, budget, picturedIds, pictureOf, removePicture, savePicture } from './backups.js'
import { MARGIN_CELLS, canvasOf, drawnBounds, fogReady, withBoardImage } from '../../lib/board-picture.js'
import { WARN_BYTES } from './budget.js'
import { progressKey } from './copies.js'
import { isOlder } from './puzzle-list.js'

// The picture's side, and the pixels of one cell while the picture's frame is found.
const SIZE_PX = 96
const CELL_PX = 32

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

const openId = () => String(Framework.app.puzzle.puzzleId)

// Whether the board shows the saved progress and no more than the solver sees.
function canDraw () {
  const { puzzle } = Framework.app
  // SudokuPad saves progress only past one replay step: before that the board may not have it yet.
  if (puzzle.replayPlaying || puzzle.replayStack.length <= 1) return false
  return fogReady()
}

// The raster of `text`, the board's SVG. The frame is the grid with whatever is drawn around it, taken off the pixels: SudokuPad's own
// content bounds count what the fog hides, so two puzzles that differ only there would get two sizes.
async function rasterOf (text) {
  const { rows, cols } = Framework.app.puzzle
  const cell = SvgRenderer.CellSize
  const margin = MARGIN_CELLS * cell
  const scale = CELL_PX / cell
  const width = (cols * cell + 2 * margin) * scale
  const height = (rows * cell + 2 * margin) * scale
  const viewBox = [-margin, -margin, cols * cell + 2 * margin, rows * cell + 2 * margin]
  return withBoardImage(text, { viewBox, width, height }, (image) => {
    const full = canvasOf(width, height)
    const context = full.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0, width, height)
    const grid = margin * scale
    const [left, top, right, bottom] = drawnBounds(context.getImageData(0, 0, width, height), [grid, grid, width - grid, height - grid])
    const out = canvasOf(SIZE_PX, SIZE_PX)
    const small = out.getContext('2d')
    small.fillStyle = '#fff'
    small.fillRect(0, 0, SIZE_PX, SIZE_PX)
    small.imageSmoothingQuality = 'high'
    const fit = SIZE_PX / Math.max(right - left, bottom - top)
    const [w, h] = [(right - left) * fit, (bottom - top) * fit]
    small.drawImage(full, left, top, right - left, bottom - top, (SIZE_PX - w) / 2, (SIZE_PX - h) / 2, w, h)
    // A browser that cannot write WebP writes PNG.
    return out.toDataURL('image/webp', 0.8)
  })
}

// A short mark of a saved progress's replay, so a save that moved only its time draws nothing. The `2:` makes a picture saved under an older mark
// drawn again (#1911).
function markOf (text) {
  let replay
  try {
    replay = String(JSON.parse(text)?.replay)
  } catch (error) {
    console.warn('puzzle-history: a saved progress is not JSON:', error)
    replay = text
  }
  let hash = 0
  for (let i = 0; i < replay.length; i++) hash = (Math.imul(hash, 31) + replay.charCodeAt(i)) | 0
  return `2:${replay.length}.${hash}`
}

/** @param {{ feature: Guard['features'][string], held: Set<string> }} context */
export function createPictures ({ feature, held }) {
  let drawing = Promise.resolve()
  const draw = async () => {
    const id = openId()
    const key = progressKey(id)
    const copy = backupOf(key)
    // A held copy is being offered for restore, over an empty board.
    if (!copy || held.has(key) || budget.total() > WARN_BYTES || !canDraw()) return
    const of = markOf(copy.text)
    if (pictureOf(id)?.of === of) return
    const text = await PuzzleTools.puzzleToSvg({ width: SIZE_PX, height: SIZE_PX, background: '#fff', showselection: false })
    // Checked again with nothing run since the board was serialized: the puzzle or its fog can have changed while its styles were read.
    if (id !== openId() || !canDraw()) return
    savePicture(id, { url: await rasterOf(text), of })
  }
  // A decode the page's leaving aborts fails as an EncodingError while the page is hidden. That is no change of SudokuPad's: the next draw tries again.
  const skipped = (error) => {
    if (error?.name === 'EncodingError' && document.hidden) return
    feature.skip(error)
  }
  return {
    // Draws the open puzzle's picture if its progress has changed. One draw at a time; a failed one turns the pictures off.
    draw () {
      if (!feature.off) drawing = drawing.then(draw).catch(skipped)
      return drawing
    },
    // A puzzle in Older keeps no picture. The open one is being played, or has just been opened to draw it.
    dropOld () {
      const now = Date.now()
      for (const id of picturedIds()) {
        const copy = backupOf(progressKey(id))
        if (id !== openId() && (!copy || isOlder(copy.time, now))) removePicture(id)
      }
    }
  }
}
