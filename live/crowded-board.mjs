// Attack 78's crowded board and the actions timed on it, shared by that attack (live/attacks-display.live.mjs) and the timing script (live/time.mjs, #1156),
// so the two measure the same board. Not a check itself, so `live/**/*.live.mjs` skips it.
import { cellCentre, mouseDrag, noteStart, plantNotes } from './board.mjs'

export const NOTE_COUNT = 200
// How long an action gets to show its result in any run: far past any budget, so a loaded box does not fail the check.
export const RESULT_WAIT_MS = 30000

// Plants the 200 notes, `n0` to `n199`; a reload shows them.
/** @type {(p: import('playwright').Page) => Promise<void>} */
export const plantCrowdedNotes = (p) => plantNotes(p, Array.from({ length: NOTE_COUNT }, (_, i) => ({ kind: 'text', color: 1 + (i % 9), size: 14, opacity: 100, text: `n${i}`, at: [10 + (i % 20) * 27, 10 + Math.floor(i / 20) * 54] })))

// With the pen tool current, a line along every row and every column, the first segment of each pen page's color.
/** @param {import('playwright').Page} p */
export async function fillWithPenLines (p) {
  for (let i = 0; i < 9; i++) {
    await mouseDrag(p, [[i + 0.5, 0.5], [i + 0.5, 8.5]])
    await mouseDrag(p, [[0.5, i + 0.5], [8.5, i + 0.5]])
  }
}

// A pen line along a diagonal no row or column line covers.
/** @type {(p: import('playwright').Page) => Promise<void>} */
export const drawDiagonalLine = (p) => mouseDrag(p, [[2.5, 2.5], [3.5, 3.5]])

// With Text Anywhere current, the drag that moves the note `text` by a cell. The note is found before the returned action runs, so a timing starts at its first mouse move.
/** @param {import('playwright').Page} p @param {string} text */
export async function noteMover (p, text) {
  const [, , size] = await cellCentre(p, 0, 0)
  const [x, y] = await noteStart(p, text)
  return async () => {
    await p.mouse.move(x + 6, y)
    await p.mouse.down()
    await p.mouse.move(x + 6 + size, y + size / 2, { steps: 8 })
    await p.mouse.up()
  }
}
