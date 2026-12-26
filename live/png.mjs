// Decodes the PNGs Playwright writes (8-bit RGB or RGBA, not interlaced) and compares two of them with a per-channel allowance (#2119).
// A tool of the live tests, not a check itself, so `live/**/*.live.mjs` skips it. No dependency: node:zlib does the inflating.
import { inflateSync } from 'node:zlib'

const SIGNATURE = '89504e470d0a1a0a'

/** @param {Buffer} png @returns {{ width: number, height: number, channels: number, pixels: Uint8Array }} */
export function decodePng (png) {
  if (png.subarray(0, 8).toString('hex') !== SIGNATURE) throw new Error('not a PNG')
  let width = 0
  let height = 0
  let channels = 0
  /** @type {Buffer[]} */
  const data = []
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at)
    const type = png.toString('latin1', at + 4, at + 8)
    const body = png.subarray(at + 8, at + 8 + size)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      const [depth, color, , , interlace] = body.subarray(8, 13)
      if (depth !== 8 || (color !== 2 && color !== 6) || interlace !== 0) throw new Error(`a PNG this decoder cannot read: depth ${depth}, color type ${color}, interlace ${interlace}`)
      channels = color === 2 ? 3 : 4
    } else if (type === 'IDAT') data.push(body)
    at += 12 + size
  }
  const raw = inflateSync(Buffer.concat(data))
  const row = width * channels
  const pixels = new Uint8Array(row * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)]
    for (let x = 0; x < row; x++) {
      const byte = raw[y * (row + 1) + 1 + x]
      const left = x >= channels ? pixels[y * row + x - channels] : 0
      const up = y > 0 ? pixels[(y - 1) * row + x] : 0
      const upLeft = y > 0 && x >= channels ? pixels[(y - 1) * row + x - channels] : 0
      let add
      if (filter === 0) add = 0
      else if (filter === 1) add = left
      else if (filter === 2) add = up
      else if (filter === 3) add = (left + up) >> 1
      else if (filter === 4) {
        const p = left + up - upLeft
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)]
        add = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
      } else throw new Error(`unknown PNG filter ${filter}`)
      pixels[y * row + x] = (byte + add) & 255
    }
  }
  return { width, height, channels, pixels }
}

// How many pixels differ by more than `allowed` steps (of 255) in any channel; a picture of another size differs in every pixel.
/** @param {Buffer} a @param {Buffer} b @param {number} [allowed] */
export function pixelsDiffering (a, b, allowed = 0) {
  const [one, two] = [decodePng(a), decodePng(b)]
  if (one.width !== two.width || one.height !== two.height) return Math.max(one.width * one.height, two.width * two.height)
  let count = 0
  for (let p = 0; p < one.width * one.height; p++) {
    for (let c = 0; c < 3; c++) {
      if (Math.abs(one.pixels[p * one.channels + c] - two.pixels[p * two.channels + c]) > allowed) { count++; break }
    }
  }
  return count
}
