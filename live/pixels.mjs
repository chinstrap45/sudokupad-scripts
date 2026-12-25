// Not a check itself, so `live/**/*.live.mjs` skips it.

// `png` as { width, height, data: RGBA bytes }, decoded in page `p`. The bytes leave the page as base64: a plain array is slow to serialize.
/** @param {import('playwright').Page} p @param {Buffer} png */
export const decode = async (p, png) => {
  const image = await p.evaluate(async (base64) => {
    const bitmap = await window.createImageBitmap(await (await fetch('data:image/png;base64,' + base64)).blob())
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    const image = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    let binary = ''
    for (let i = 0; i < image.data.length; i += 0x8000) binary += String.fromCharCode(...image.data.subarray(i, i + 0x8000))
    return { width: image.width, height: image.height, data: window.btoa(binary) }
  }, png.toString('base64'))
  return { ...image, data: Buffer.from(image.data, 'base64') }
}
