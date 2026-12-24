// Shared by the scripts that take a picture of a script's result at full frame (#1516): every one is 960 x 600, the 16:10 of the site's
// slide frame, so it fills the frame. Resized with Python's Pillow (python3 with Pillow). Not a script to run.
import { spawnSync } from 'node:child_process'

export const LEAD = [960, 600]
// The pixel density the crops are shot at, so each is shrunk to LEAD, never grown.
export const LEAD_SCALE = 3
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
