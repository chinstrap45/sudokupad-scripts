// `writePicture` crops and resizes a screenshot. `writeLead` is for a script's result at full frame (#1516): every one is 960 x 600, the 16:10 of the site's
// slide frame, so it fills the frame. Resized with Python's Pillow (python3 with Pillow). Not a script to run.
import { spawnSync } from 'node:child_process'

export const LEAD = [960, 600]
// The pixel density the crops are shot at, so each is shrunk, never grown (to LEAD, or to the crop's own size in CSS pixels).
export const LEAD_SCALE = 3
const RESIZE = `
import io, sys
from PIL import Image
size, crop = [tuple(map(int, a.split(','))) if a else None for a in sys.argv[2:]]
page = Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB')
left, top, right, bottom = crop or (0, 0, *page.size)
cut = Image.new('RGB', (right - left, bottom - top), page.getpixel((2, 2)))
cut.paste(page, (-left, -top))
cut.resize(size, Image.Resampling.LANCZOS).save(sys.argv[1])
`

// `crop` is [left, top, right, bottom] in the screenshot's pixels; none is the whole of it, and one past its edge is filled with the page's color. A picture of another shape than `size` would come out
// stretched, so it is refused: Playwright cuts a clip that runs past the viewport to the viewport, with no error. A px of the result is rounding.
export function writePicture (png, out, size, crop = []) {
  // A PNG's width and height are the first two numbers of its header.
  const [left, top, right, bottom] = crop.length ? crop : [0, 0, png.readUInt32BE(16), png.readUInt32BE(20)]
  const [width, height] = [right - left, bottom - top]
  if (Math.abs(height * size[0] / width - size[1]) > 1) throw new Error(`${out}: a ${width} x ${height} picture would be stretched to ${size.join(' x ')}`)
  const resized = spawnSync('python3', ['-I', '-c', RESIZE, out, size.join(), crop.join()], { input: png })
  if (resized.status !== 0) throw new Error(`resizing ${out} failed: ${resized.error ?? resized.stderr}`)
  console.log(`wrote ${out}`)
}

export const writeLead = (png, out) => writePicture(png, out, LEAD)
