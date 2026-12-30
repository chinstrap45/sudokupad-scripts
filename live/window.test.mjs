import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { findMarker, pixelsLeft, readXwd, windowSkip } from './window.mjs'

// A screen as Xvfb keeps it, written by hand: a header with a name behind it, a color table, then rows of blue, green, red and one byte unused, each row with room to spare.
const xwd = (rows, { depth = 24, byteOrder = 0, bitsPerPixel = 32, colors = 2, spare = 4 } = {}) => {
  const name = Buffer.from('Xvfb screen\0')
  const [width, height] = [rows[0].length, rows.length]
  const lineBytes = width * 4 + spare
  const header = Buffer.alloc(100)
  const fields = [100 + name.length, 7, 2, depth, width, height, 0, byteOrder, 32, 0, 32, bitsPerPixel, lineBytes, 4, 0xff0000, 0xff00, 0xff, 8, 256, colors]
  fields.forEach((value, i) => header.writeUInt32BE(value, i * 4))
  const pixels = Buffer.alloc(lineBytes * height, 0x55)
  rows.forEach((row, y) => row.forEach((color, x) => pixels.writeUInt32LE(color, y * lineBytes + x * 4)))
  return Buffer.concat([header, name, Buffer.alloc(colors * 12, 0x77), pixels])
}
const filled = (width, height, color) => Array.from({ length: height }, () => Array(width).fill(color))

describe('readXwd', () => {
  const screen = xwd([[0x010203, 0x0a0b0c, 0xff0000], [0x00ff00, 0x0000ff, 0x102030]])

  it('reads the whole screen as RGBA', () => {
    const { width, height, data } = readXwd(screen)
    assert.deepEqual([width, height, [...data]], [3, 2, [1, 2, 3, 255, 10, 11, 12, 255, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 16, 32, 48, 255]])
  })

  it('reads a part of it', () => {
    const { width, height, data } = readXwd(screen, { x: 1, y: 1, width: 2, height: 1 })
    assert.deepEqual([width, height, [...data]], [2, 1, [0, 0, 255, 255, 16, 32, 48, 255]])
  })

  it('refuses a part that is not on the screen, and a screen of another make', () => {
    assert.throws(() => readXwd(screen, { x: 2, y: 0, width: 2, height: 1 }), /2x1 at 2,0 is not on the 3x2 screen/)
    assert.throws(() => readXwd(screen, { x: 0, y: 1, width: 1, height: 2 }), /is not on the 3x2 screen/)
    assert.throws(() => readXwd(screen, { x: -1, y: 0, width: 1, height: 1 }), /is not on the 3x2 screen/)
    assert.throws(() => readXwd(screen, { x: 0, y: -1, width: 1, height: 1 }), /is not on the 3x2 screen/)
    assert.throws(() => readXwd(xwd([[0]], { depth: 16 })), /depth 16/)
    assert.throws(() => readXwd(xwd([[0]], { byteOrder: 1 })), /byte order 1/)
    assert.throws(() => readXwd(xwd([[0]], { bitsPerPixel: 24 })), /24 bits a pixel/)
  })
})

describe('findMarker', () => {
  const MARK = 0xff00ff
  it('finds the square, and neither a smaller one nor another color', () => {
    const rows = filled(20, 14, 0xffffff)
    for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) rows[y][x] = MARK
    assert.equal(findMarker(readXwd(xwd(rows)), MARK), null, 'seven wide')
    for (let y = 0; y < 3; y++) for (let x = 10; x < 20; x++) rows[y][x] = MARK
    assert.equal(findMarker(readXwd(xwd(rows)), MARK), null, 'three high')
    for (let y = 5; y < 13; y++) for (let x = 11; x < 19; x++) rows[y][x] = MARK
    assert.deepEqual(findMarker(readXwd(xwd(rows)), MARK), { x: 11, y: 5 })
    assert.equal(findMarker(readXwd(xwd(rows)), 0x00ffff), null)
  })
})

describe('pixelsLeft', () => {
  const picture = (change) => { const rows = filled(20, 20, 0xffffff); change?.(rows); return readXwd(xwd(rows)) }
  const line = (pixels, color) => picture((rows) => { for (let i = 0; i < pixels; i++) rows[i % 20][Math.floor(i / 20)] = color })

  it('is 0 for the same picture', () => assert.equal(pixelsLeft(picture(), picture()), 0))
  it('counts a line that stayed', () => assert.equal(pixelsLeft(line(30, 0x0000ff), picture()), 30))
  it('takes a line only the painted page shows as a difference too', () => assert.equal(pixelsLeft(picture(), line(30, 0x0000ff)), 30))
  it('is 0 for ten pixels, and for a shade no one sees', () => {
    assert.equal(pixelsLeft(line(10, 0x0000ff), picture()), 0)
    assert.equal(pixelsLeft(line(11, 0x0000ff), picture()), 11)
    assert.equal(pixelsLeft(line(30, 0xf3f3f3), picture()), 0)
    assert.equal(pixelsLeft(line(30, 0xf2f3f3), picture()), 30)
  })
})

describe('windowSkip', () => {
  it('runs with a virtual screen, and without one skips by name', () => {
    assert.equal(windowSkip({}, () => true), false)
    assert.match(String(windowSkip({}, () => false)), /^no virtual screen: Xvfb is not installed$/)
  })
  it('never skips under the watch, and always does in a pull request\'s run', () => {
    assert.equal(windowSkip({ LIVE_WINDOW: '1' }, () => false), false)
    assert.match(String(windowSkip({ LIVE_WINDOW: '0' }, () => true)), /LIVE_WINDOW=0/)
  })
})
