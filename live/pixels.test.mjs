import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { decode, pixelsDiffering } from './pixels.mjs'

// A PNG of RGB pixels written by hand, each row filtered with `filter` (0 to 4 as the spec numbers them) over the bytes of `rows`.
const png = (rows, filter = 0, channels = 3) => {
  const height = rows.length
  const width = rows[0].length / channels
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length)
    out.writeUInt32BE(body.length, 0)
    out.write(type, 4, 'latin1')
    body.copy(out, 8)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, channels === 3 ? 2 : 6, 0, 0, 0], 8)
  const lines = rows.map((row, y) => {
    const line = Buffer.alloc(row.length + 1)
    line[0] = filter
    row.forEach((v, x) => {
      const left = x >= channels ? row[x - channels] : 0
      const up = y > 0 ? rows[y - 1][x] : 0
      const upLeft = y > 0 && x >= channels ? rows[y - 1][x - channels] : 0
      const p = left + up - upLeft
      const paeth = Math.abs(p - left) <= Math.abs(p - up) && Math.abs(p - left) <= Math.abs(p - upLeft) ? left : Math.abs(p - up) <= Math.abs(p - upLeft) ? up : upLeft
      line[x + 1] = (v - [0, left, up, (left + up) >> 1, paeth][filter]) & 255
    })
    return line
  })
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(lines))), chunk('IEND', Buffer.alloc(0))])
}

const rows = [[10, 20, 30, 200, 100, 0], [11, 25, 33, 190, 120, 5]]

describe('decode', () => {
  for (const filter of [0, 1, 2, 3, 4]) {
    it(`reads rows filtered with type ${filter}`, () => {
      const { width, height, data } = decode(png(rows, filter))
      assert.deepEqual([width, height, [...data]], [2, 2, [10, 20, 30, 255, 200, 100, 0, 255, 11, 25, 33, 255, 190, 120, 5, 255]])
    })
  }

  // The left pixel (0) and the one above (200) lie on either side of the one above and to the left (100): Paeth takes the third, a different branch from each other case.
  it('reads a Paeth row whose nearest neighbour is the pixel above and to the left', () => {
    const edge = [[100, 100, 100, 200, 200, 200], [0, 0, 0, 90, 150, 30]]
    assert.deepEqual([...decode(png(edge, 4)).data], [100, 100, 100, 255, 200, 200, 200, 255, 0, 0, 0, 255, 90, 150, 30, 255])
  })

  it('keeps the alpha of an RGBA PNG, as Firefox and a canvas write them', () => {
    const rgba = [[10, 20, 30, 128, 200, 100, 0, 255], [11, 25, 33, 7, 190, 120, 5, 0]]
    for (const filter of [0, 1, 4]) assert.deepEqual([...decode(png(rgba, filter, 4)).data], rgba.flat())
  })

  it('refuses a PNG with no header, which would read as an empty picture', () => {
    const noHeader = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(12)])
    assert.throws(() => decode(noHeader))
  })

  it('refuses what is not a PNG', () => {
    assert.throws(() => decode(Buffer.from('nope, not a png')), /not a PNG/)
  })
})

describe('pixelsDiffering', () => {
  const other = (bump) => png([[10, 20, 30, 200 + bump, 100, 0], rows[1]])

  it('counts a pixel of the brightness a step apart only by light', () => {
    // (200,100,0) against (200,100,30): the blue channel moves 30, the brightness 3.3.
    const a = decode(png([[200, 100, 0]]))
    const b = decode(png([[200, 100, 30]]))
    assert.equal(pixelsDiffering(a, b, 10), 1)
    assert.equal(pixelsDiffering(a, b, 10, true), 0)
  })

  it('counts no pixel for a picture against itself', () => {
    assert.equal(pixelsDiffering(decode(png(rows)), decode(png(rows))), 0)
  })

  it('lets a step of 1 pass when allowed 1, and counts a step of 2', () => {
    assert.equal(pixelsDiffering(decode(png(rows)), decode(other(1)), 1), 0)
    assert.equal(pixelsDiffering(decode(png(rows)), decode(other(1))), 1)
    assert.equal(pixelsDiffering(decode(png(rows)), decode(other(2)), 1), 1)
  })

  it('counts a picture of another size as differing everywhere', () => {
    assert.equal(pixelsDiffering(decode(png(rows)), decode(png([rows[0]])), 1), Infinity)
  })
})
