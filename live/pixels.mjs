// Reads a screenshot back as pixels, in Node: the PNGs Playwright writes (8-bit RGB or RGBA, not interlaced). A picture that is not a PNG (`imagePixels`) and a live canvas (`canvasPixels`) are read in the page (#2119, #2180).
// No dependency: node:zlib does the inflating. A tool of the live tests, not a check itself, so `live/**/*.live.mjs` skips it.
import { inflateSync } from 'node:zlib'

const SIGNATURE = '89504e470d0a1a0a'

// `png` as { width, height, data: RGBA bytes }, an RGB picture given an opaque alpha.
/** @param {Buffer} png @returns {{ width: number, height: number, data: Buffer }} */
export function decode (png) {
  if (png.subarray(0, 8).toString('hex') !== SIGNATURE) throw new Error('not a PNG')
  let width = 0
  let height = 0
  let channels = 0
  /** @type {Buffer[]} */
  const idat = []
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
    } else if (type === 'IDAT') idat.push(body)
    at += 12 + size
  }
  if (width === 0) throw new Error('a PNG with no header')
  const raw = inflateSync(Buffer.concat(idat))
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
  const data = Buffer.alloc(width * height * 4, 255)
  for (let p = 0; p < width * height; p++) for (let c = 0; c < channels; c++) data[p * 4 + c] = pixels[p * channels + c]
  return { width, height, data }
}

// How many pixels of two decoded pictures differ by more than `step` (of 255) in any channel, or, with `byLight`, in brightness: Dark Page gives the board an opaque background,
// which lets the browser smooth the text beside the tiles with colored fringes (LCD text) and the tiles' text, over nothing opaque of their own, in grey. Only that smoothing differs.
// A picture of another size differs everywhere: Infinity.
/** @param {{ width: number, height: number, data: Buffer }} a @param {{ width: number, height: number, data: Buffer }} b @param {number} [step] @param {boolean} [byLight] */
export function pixelsDiffering (a, b, step = 0, byLight = false) {
  if (a.width !== b.width || a.height !== b.height) return Infinity
  const light = (/** @type {Buffer} */ d, /** @type {number} */ i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]
  let count = 0
  for (let i = 0; i < a.data.length; i += 4) {
    if (byLight ? Math.abs(light(a.data, i) - light(b.data, i)) > step : [0, 1, 2].some((c) => Math.abs(a.data[i + c] - b.data[i + c]) > step)) count++
  }
  return count
}

// Same shape as `decode`, for a picture that is not a PNG, as Puzzle History's are (WebP): the page draws the data URL and reads it back.
/** @param {import('playwright').Page} p @param {string} url */
export const imagePixels = async (p, url) => {
  const image = await p.evaluate(async (src) => {
    const bitmap = await window.createImageBitmap(await (await fetch(src)).blob())
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
    ctx.drawImage(bitmap, 0, 0)
    const { width, height, data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    let binary = ''
    for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000))
    return { width, height, data: window.btoa(binary) }
  }, url)
  return { ...image, data: Buffer.from(image.data, 'base64') }
}

// Same shape as `decode`, read from a live canvas.
/** @param {import('playwright').Page} p @param {string} selector */
export const canvasPixels = async (p, selector) => {
  const image = await p.locator(selector).evaluate((element) => {
    const canvas = /** @type {HTMLCanvasElement} */ (element)
    const { width, height, data } = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')).getImageData(0, 0, canvas.width, canvas.height)
    let binary = ''
    for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000))
    return { width, height, data: window.btoa(binary) }
  })
  return { ...image, data: Buffer.from(image.data, 'base64') }
}
