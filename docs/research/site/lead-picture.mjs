// Shared by the scripts that take a homepage card's result picture (#1516): every one is 960 x 600, the 16:10 of the site's
// slide frame, so it fills the frame. Resized with Python's Pillow (python3 with Pillow). Not a script to run.
import { spawnSync } from 'node:child_process'
import { gridPoint } from '../../../live/board.mjs'

export const LEAD = [960, 600]
// The pixel density the crops are shot at, so each is shrunk to LEAD, never grown.
export const LEAD_SCALE = 3
// The crop of a card whose result is the grid itself: its top left eight columns by five rows, whole cells, as boardClip's arguments.
export const GRID_CROP = /** @type {const} */ ([[-0.05, -0.05], 8.1])
const RESIZE = `
import io, sys
from PIL import Image
Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB').resize((int(sys.argv[2]), int(sys.argv[3])), Image.Resampling.LANCZOS).save(sys.argv[1])
`

export function writeLead (png, out) {
  const resized = spawnSync('python3', ['-I', '-c', RESIZE, out, ...LEAD.map(String)], { input: png })
  if (resized.status !== 0) throw new Error(`resizing ${out} failed: ${resized.error ?? resized.stderr}`)
  console.log(`wrote ${out}`)
}

// The page rectangle `cols` cells wide whose top left is `at`, [row, column] in cells from the grid's top left, in LEAD's shape.
export async function boardClip (p, at, cols) {
  const rows = cols * LEAD[1] / LEAD[0]
  const [x, y] = await gridPoint(p, at)
  const [right, bottom] = await gridPoint(p, [at[0] + rows, at[1] + cols])
  return { x, y, width: right - x, height: bottom - y }
}
