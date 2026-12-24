// `writePicture` crops and resizes a screenshot. `writeLead` is for a script's result at full frame (#1516): every one is 960 x 600, the 16:10 of the site's
// slide frame, so it fills the frame. Resized with Python's Pillow (python3 with Pillow). Not a script to run.
import { spawnSync } from 'node:child_process'

export const LEAD = [960, 600]
// The pixel density the crops are shot at, so each is shrunk to LEAD, never grown.
export const LEAD_SCALE = 3
const RESIZE = `
import io, sys
from PIL import Image
size, crop = [tuple(map(int, a.split(','))) if a else None for a in sys.argv[2:]]
Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB').crop(crop).resize(size, Image.Resampling.LANCZOS).save(sys.argv[1])
`

// `crop` is [left, top, right, bottom] in the screenshot's pixels; none is the whole of it.
export function writePicture (png, out, size, crop = []) {
  const resized = spawnSync('python3', ['-I', '-c', RESIZE, out, size.join(), crop.join()], { input: png })
  if (resized.status !== 0) throw new Error(`resizing ${out} failed: ${resized.error ?? resized.stderr}`)
  console.log(`wrote ${out}`)
}

export const writeLead = (png, out) => writePicture(png, out, LEAD)
