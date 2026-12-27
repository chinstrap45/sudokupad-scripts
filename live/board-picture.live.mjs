// `withBoardImage` of lib/board-picture.js in a real browser: what an SVG's text holds comes through its address whole (#2258).
import { it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { newPage } from './page.mjs'
import { canvasPixels } from './pixels.mjs'
import { useBrowser } from './session.mjs'

const browser = useBrowser()
const EMPTY_PAGE = 'https://sudokupad.app/board-picture-empty'
const SOURCE = readFileSync(new URL('../lib/board-picture.js', import.meta.url), 'utf8')

it('a picture has the gradient, the odd characters and the inlined image of its SVG, as one made from a blob has', async () => {
  const context = await browser().newContext()
  try {
    const { p, errors } = await newPage(context)
    await p.route(EMPTY_PAGE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><meta charset="utf-8">' }))
    await p.goto(EMPTY_PAGE)
    await p.evaluate(async (source) => {
      const { withBoardImage } = await import(`data:text/javascript,${encodeURIComponent(source)}`)
      const red = Object.assign(document.createElement('canvas'), { width: 4, height: 4 })
      const ink = red.getContext('2d')
      ink.fillStyle = '#f00'
      ink.fillRect(0, 0, 4, 4)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" width="300" height="100">
        <defs><linearGradient id="a#%25"><stop stop-color="#00f"/></linearGradient><linearGradient id="b"><stop stop-color="#00f"/></linearGradient></defs>
        <style>text { font: 20px "Arial", 'sans-serif' } /* 100% &amp; #é */</style>
        <rect width="100" height="100" fill="url(#b)"/>
        <image x="100" width="100" height="100" href="${red.toDataURL()}"/>
        <text x="202" y="30">#1 50%</text><text x="202" y="60">"é' &amp; &lt;</text><text x="202" y="90">\u6f22\u5b57 \u2264 \u{1f600}</text></svg>`
      const draw = (image, id) => {
        const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 100, id })
        canvas.getContext('2d').drawImage(image, 0, 0)
        document.body.append(canvas)
      }
      await withBoardImage(svg, { viewBox: [0, 0, 300, 100], width: 300, height: 100 }, (image) => draw(image, 'ours'))
      const blob = Object.assign(new window.Image(), { src: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) })
      await new Promise((resolve, reject) => Object.assign(blob, { onload: resolve, onerror: reject }))
      draw(blob, 'blob')
    }, SOURCE)
    const [ours, blob] = [await canvasPixels(p, '#ours'), await canvasPixels(p, '#blob')]
    const at = (x, y) => [...ours.data.subarray((y * 300 + x) * 4, (y * 300 + x) * 4 + 4)]
    assert.deepEqual([at(50, 50), at(150, 50)], [[0, 0, 255, 255], [255, 0, 0, 255]], 'the gradient named by # and the inlined image')
    for (const top of [10, 40, 70]) {
      let inked = 0
      for (let y = top; y < top + 25; y++) for (let x = 200; x < 300; x++) if (at(x, y)[3] > 0) inked++
      assert.ok(inked > 50, `the line of text at ${top}`)
    }
    assert.ok(ours.data.equals(blob.data), 'the same pixels as from a blob')
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
})
