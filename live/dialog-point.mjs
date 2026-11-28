// Not a check itself, so `live/**/*.live.mjs` skips it.
import { cellCentre } from './board.mjs'

// The viewport's top left, which no dialog reaches: a press there is on the dialog's overlay.
export const OFF_DIALOG = [2, 2]

// The page point of the first of `cells` (row, col) the open dialog does not cover: the dialog is centred over the board and can be tall enough to cover a corner.
export async function cellOutsideDialog (p, cells) {
  const box = await p.locator('.dialog').boundingBox()
  for (const [row, col] of cells) {
    const [x, y] = await cellCentre(p, row, col)
    if (x < box.x || x > box.x + box.width || y < box.y || y > box.y + box.height) return [x, y]
  }
  throw new Error('the dialog covers every one of the cells')
}
