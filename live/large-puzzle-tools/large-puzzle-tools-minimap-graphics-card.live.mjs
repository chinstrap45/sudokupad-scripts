// The minimap's lines where Chrome draws with the graphics card (#2272), which a headless Chromium does only when told to. There a line much thinner than a pixel is
// lost or drawn far too dark, by where it falls between the few points the card reads of each pixel. Every other live file runs without the card, where no line shows it.
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { chromiumOnly, IS_FIREFOX, addScripts, openWith, useBrowser } from '../session.mjs'
import { openPuzzleStarted, puzzleData } from '../puzzles.mjs'
import { turnOnLargePuzzle, wheel } from '../large-puzzle.mjs'
import { canvasPixels } from '../pixels.mjs'
import { readUntil } from '../settle.mjs'
import { MINIMAP, plant } from './large-puzzle-tools-fixtures.mjs'

// SwiftShader stands in for a card, so a machine with none runs this too.
const GRAPHICS_CARD = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-accelerated-2d-canvas']
const [ROWS, COLS, BOX] = [61, 81, 3]
const BOARD = puzzleData({ id: 'minimap-graphics-card', rows: ROWS, cols: COLS, boxRows: BOX, boxCols: BOX })
// The lines of the first check: as far apart and as thin as BOARD's cell lines are on a map of 200 px.
const THIN_LINES = 40
const THIN_LINE_GAP_PX = 200 / COLS
const THIN_LINE_PX = THIN_LINE_GAP_PX / 64

const browser = useBrowser(IS_FIREFOX ? undefined : { args: GRAPHICS_CARD })

// How dark each of the upright lines is `gap` px apart, over the two pixels it can touch, on the pixel row `y`: 0 is no line.
/** @param {{ width: number, data: Uint8Array | Buffer }} picture @param {{ lines: number, gap: number, y: number }} where */
const inkOfLines = ({ width, data }, { lines, gap, y }) => Array.from({ length: lines }, (_, i) => {
  const left = Math.floor((i + 1) * gap - 0.5)
  return [left, left + 1].reduce((ink, x) => ink + 255 - data[(y * width + x) * 4], 0)
})

/** @param {number} mapSize */
async function mapLines (mapSize) {
  const { context, p, errors } = await openWith(browser(), [], { seed: plant({ LargePuzzleTools_minimapSize: String(mapSize) }) })
  try {
    await openPuzzleStarted(p, BOARD)
    await addScripts(p, ['large-puzzle-tools.user.js'])
    await turnOnLargePuzzle(p)
    await wheel(p, -100)
    const picture = await readUntil(() => canvasPixels(p, MINIMAP), ({ data }) => data[3] === 255)
    assert.equal(picture.width, mapSize)
    const gap = mapSize / COLS
    // Halfway down the second row of cells, where no level line is.
    const inks = inkOfLines(picture, { lines: COLS - 1, gap, y: Math.floor(1.5 * gap) })
    assert.deepEqual(errors, [])
    return { box: inks.filter((_, i) => (i + 1) % BOX === 0), cell: inks.filter((_, i) => (i + 1) % BOX !== 0) }
  } finally {
    await context.close()
  }
}

/** @param {number[]} inks @param {string} lines */
function assertEven (inks, lines) {
  const [least, most] = [Math.min(...inks), Math.max(...inks)]
  assert.ok(least > 0, `${lines}: every one is drawn, got ${inks}`)
  assert.ok(most <= 1.5 * least, `${lines}: none is much darker than another, got ${inks}`)
}

describe('the map where Chrome draws with the graphics card', { concurrency: false, ...chromiumOnly('the graphics card is switched on by Chromium\'s own flags') }, () => {
  it('this browser draws thin lines unevenly on an ordinary canvas, so the checks below can fail', async () => {
    const context = await browser().newContext()
    try {
      const p = await context.newPage()
      await p.evaluate(async ([lines, gap, thickness]) => {
        const path = Array.from({ length: lines }, (_, i) => `M${(i + 1) * gap} 0V20`).join('')
        const width = Math.ceil((lines + 1) * gap)
        const image = Object.assign(new window.Image(), { src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20"><path d="${path}" stroke="#000" stroke-width="${thickness}"/></svg>`)}` })
        await new Promise((resolve, reject) => Object.assign(image, { onload: resolve, onerror: reject }))
        const canvas = Object.assign(document.createElement('canvas'), { width, height: 20 })
        const ink = canvas.getContext('2d')
        ink.fillStyle = '#fff'
        ink.fillRect(0, 0, width, 20)
        ink.drawImage(image, 0, 0)
        document.body.append(canvas)
      }, [THIN_LINES, THIN_LINE_GAP_PX, THIN_LINE_PX])
      const inks = inkOfLines(await canvasPixels(p, 'canvas'), { lines: THIN_LINES, gap: THIN_LINE_GAP_PX, y: 10 })
      assert.ok(Math.max(...inks) > 5 * Math.min(...inks), `the lines are uneven, got ${inks}`)
    } finally {
      await context.close()
    }
  })

  it('on a map too small for the cell lines every box line is there, all as dark, and nothing is between them', async () => {
    const { box, cell } = await mapLines(200)
    assertEven(box, 'the box lines')
    assert.deepEqual(cell, cell.map(() => 0), 'the cell lines are left out')
  })

  it('on a map that has room for them the cell lines are there too, all as dark', async () => {
    const { box, cell } = await mapLines(400)
    assertEven(box, 'the box lines')
    assertEven(cell, 'the cell lines')
    assert.ok(Math.max(...cell) < Math.min(...box), 'a cell line is lighter than a box line')
  })
})
