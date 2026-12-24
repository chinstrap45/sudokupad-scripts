import test from 'node:test'
import assert from 'node:assert/strict'
import { LEAD, writePicture } from '../docs/research/site/lead-picture.mjs'

// The header of a PNG that size, which is all the check reads.
const pngOf = (width, height) => {
  const png = Buffer.alloc(24)
  png.writeUInt32BE(width, 16)
  png.writeUInt32BE(height, 20)
  return png
}
const REFUSED = /would be stretched/

test('a site picture of another shape than its target is refused, naming both sizes, before anything is written', () => {
  assert.throws(() => writePicture(pngOf(2583, 1905), '/nowhere/x.png', LEAD), /x\.png: a 2583 x 1905 picture would be stretched to 960 x 600/)
  assert.throws(() => writePicture(pngOf(2880, 1800), '/nowhere/x.png', LEAD, [0, 0, 1000, 1000]), REFUSED)
})

test('a picture whose shape, after its crop, is the target\'s to a pixel is not refused', () => {
  // The write itself fails, on the empty picture or for want of Pillow: only the shape check is read here.
  for (const { png, crop } of [{ png: pngOf(2880, 1800) }, { png: pngOf(2881, 1798) }, { png: pngOf(3000, 3000), crop: [0, 0, 1600, 1000] }]) {
    assert.throws(() => writePicture(png, '/nowhere/x.png', LEAD, crop), (error) => !REFUSED.test(String(error)))
  }
})
