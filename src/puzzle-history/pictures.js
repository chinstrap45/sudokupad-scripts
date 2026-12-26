/* global PuzzleTools, SvgRenderer */
// Drawn from SudokuPad's own `puzzleToSvg` and kept only as a raster, since the SVG's text can hold clues the fog hides. It makes no request.
import { backupOf, budget, picturedIds, pictureOf, removePicture, savePicture } from './backups.js'
import { canvasOf, fogReady, scanBoard } from '../../lib/board-picture.js'
import { WARN_BYTES } from './budget.js'
import { hashOf, progressKey } from './copies.js'
import { isOlder } from './puzzle-list.js'

// The picture's side, and the pixels of one cell while the picture's frame is found.
const SIZE_PX = 96
const CELL_PX = 32
// A drawing slower than this keeps the minute timer from drawing again (#2116): on a large board one costs a long stretch of the page's time.
export const SLOW_DRAW_MS = 100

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
/** @param {string} text */
async function rasterOf (text) {
  const { rows, cols } = Framework.app.puzzle
  return scanBoard(text, { rows, cols, cell: SvgRenderer.CellSize, cellPx: CELL_PX }, ({ canvas: full, bounds: [left, top, right, bottom] }) => {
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
// drawn again.
/** @param {string} text */
function markOf (text) {
  let replay
  try {
    replay = String(JSON.parse(text)?.replay)
  } catch (error) {
    console.warn('puzzle-history: a saved progress is not JSON:', error)
    replay = text
  }
  return `2:${replay.length}.${hashOf(replay)}`
}

/** @param {{ feature: Guard['features'][string], held: Set<string>, clock?: () => number, raster?: (text: string) => Promise<string> }} context `clock` and `raster` are for a test. */
export function createPictures ({ feature, held, clock = () => performance.now(), raster = rasterOf }) {
  let drawing = Promise.resolve()
  // How long the last drawing took, from the board's SVG to the saved picture.
  let lastMs = 0
  const draw = async () => {
    const id = openId()
    const key = progressKey(id)
    const copy = backupOf(key)
    // A held copy is being offered for restore, over an empty board.
    if (!copy || held.has(key) || budget.total() > WARN_BYTES || !canDraw()) return
    const of = markOf(copy.text)
    if (pictureOf(id)?.of === of) return
    const started = clock()
    const text = await PuzzleTools.puzzleToSvg({ width: SIZE_PX, height: SIZE_PX, background: '#fff', showselection: false })
    // Checked again with nothing run since the board was serialized: the puzzle or its fog can have changed while its styles were read.
    if (id !== openId() || !canDraw()) return
    savePicture(id, { url: await raster(text), of })
    lastMs = clock() - started
  }
  // A decode the page's leaving aborts fails as an EncodingError while the page is hidden. That is no change of SudokuPad's: the next draw tries again.
  /** @param {Error} error */
  const skipped = (error) => {
    if (error?.name === 'EncodingError' && document.hidden) return
    feature.skip(error)
  }
  return {
    // One draw at a time; a failed one turns the pictures off. The minute timer (`timer`) draws none after a slow drawing; the board is
    // drawn when the puzzle opens, when the tab is hidden and when the list opens.
    draw ({ timer = false } = {}) {
      if (timer && lastMs > SLOW_DRAW_MS) return drawing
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
