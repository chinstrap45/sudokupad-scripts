// The minimap leaves out the empty rows and columns at the board's edges (#2279).
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { openPuzzleStarted, PIXEL, puzzleData } from '../puzzles.mjs'
import { turnOnLargePuzzle, wheel } from '../large-puzzle.mjs'
import { canvasPixels } from '../pixels.mjs'
import { readUntil, settle, SETTLE_MS } from '../settle.mjs'
import { MAP, MINIMAP, plant } from './large-puzzle-tools-fixtures.mjs'

const BOX = `${MAP} .large-puzzle-tools-minimap-box`
const MAP_PX = 200
const TOLERANCE_PX = 2
const [ROWS, COLS] = [20, 12]
// The 3x3 boxes of a 9x9 whose first cell is `(top, left)`.
const boxesAt = (top, left) => Array.from({ length: 9 }, (_, box) => Array.from({ length: 9 }, (_, i) => [top + Math.floor(box / 3) * 3 + Math.floor(i / 3), left + box % 3 * 3 + i % 3]))
// One 9x9 at the top right: 11 empty rows below it and 3 empty columns at its left.
const LEFT = 3
const board = (id, extra = {}) => ({ ...puzzleData({ id: `minimap-crop-${id}`, rows: ROWS, cols: COLS, givens: [[4, 7, 5]] }), regions: boxesAt(0, LEFT), ...extra })
/** The cells a map shows: the first row and column, and the ones past the last. @typedef {{ top: number, left: number, bottom: number, right: number }} Shown */
const NINE = { top: 0, left: LEFT, bottom: 9, right: COLS }
const WHOLE = { top: 0, left: 0, bottom: ROWS, right: COLS }

// A picture at an address, which no raster of the board loads.
const PICTURE = 'https://made-up.test/a.png'

const browser = useBrowser()

async function openMap (data, scripts = []) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport: { width: 700, height: 500 } }, seed: plant({}) })
  const { p } = opened
  await p.route(PICTURE, (route) => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PIXEL }))
  await openPuzzleStarted(p, data)
  // Every read of drawn pixels by the script is a scan of the board.
  await p.evaluate(() => {
    const holder = /** @type {any} */ (window)
    holder.__scans = 0
    const stock = window.CanvasRenderingContext2D.prototype.getImageData
    window.CanvasRenderingContext2D.prototype.getImageData = function (...args) { holder.__scans++; return stock.apply(this, args) }
  })
  for (const file of [...scripts, 'large-puzzle-tools.user.js']) await p.addScriptTag({ content: scriptSource(file) })
  await turnOnLargePuzzle(p)
  await wheel(p, -100)
  await mapDrawn(p)
  return opened
}
const mapDrawn = (p) => readUntil(() => canvasPixels(p, MINIMAP), ({ data }) => data[3] === 255)
const scans = (p) => p.evaluate(() => /** @type {any} */ (window).__scans)
const mapSize = (p) => p.locator(MINIMAP).evaluate((canvas) => { const { width, height } = /** @type {HTMLCanvasElement} */ (canvas); return [width, height] })
/** @param {Shown} shown */
const sizeOf = ({ top, left, bottom, right }) => {
  const [rows, cols] = [bottom - top, right - left]
  return [cols, rows].map((cells) => Math.floor(MAP_PX * cells / Math.max(rows, cols)))
}
const assertShows = async (p, shown, why) => assert.deepEqual(await settle(() => mapSize(p), sizeOf(shown), SETTLE_MS, 2000), sizeOf(shown), why)

// Where `shown` lies on the screen, and the window below the top bar with the part of it left of the controls.
const places = (p, shown) => p.evaluate(({ top, left, bottom, right }) => {
  const cell = (row, col) => Framework.app.grid.getCell(row, col).elem.getBoundingClientRect()
  const [first, last] = [cell(top, left), cell(bottom - 1, right - 1)]
  const bar = document.querySelector('.topbar').getBoundingClientRect().bottom
  return {
    part: { left: first.left, top: first.top, right: last.right, bottom: last.bottom },
    area: { left: 0, top: bar, right: window.innerWidth, bottom: window.innerHeight },
    room: { left: 0, top: bar, right: Math.min(window.innerWidth, document.querySelector('#controls').getBoundingClientRect().left), bottom: window.innerHeight }
  }
}, shown)
const near = (a, b) => a.every((value, i) => Math.abs(value - b[i]) <= TOLERANCE_PX)
const boxOnMap = (p) => p.locator(BOX).evaluate((element) => [element.offsetLeft, element.offsetTop, element.offsetLeft + element.offsetWidth, element.offsetTop + element.offsetHeight])

async function assertBox (p, shown, why) {
  const want = async () => {
    const { part, area } = await places(p, shown)
    const [width, height] = await mapSize(p)
    const on = (value, low, high, length) => Math.min(1, Math.max(0, (value - low) / (high - low))) * length
    return [on(area.left, part.left, part.right, width), on(area.top, part.top, part.bottom, height), on(area.right, part.left, part.right, width), on(area.bottom, part.top, part.bottom, height)]
  }
  assert.ok(await settle(async () => near(await boxOnMap(p), await want()), true), `${why}: want ${await want()}, got ${await boxOnMap(p)}`)
}
// A press at a share of the map brings that spot of `shown` to the middle of the room.
async function assertPress (p, shown, [shareX, shareY], why) {
  const map = await p.locator(MINIMAP).boundingBox()
  await p.mouse.click(map.x + shareX * map.width, map.y + shareY * map.height)
  const off = async () => {
    const { part, room } = await places(p, shown)
    return [part.left + shareX * (part.right - part.left) - (room.left + room.right) / 2, part.top + shareY * (part.bottom - part.top) - (room.top + room.bottom) / 2]
  }
  // The press lands on a whole pixel of the map, which is a few of the board's.
  const step = await places(p, shown).then(({ part }) => (part.right - part.left) / map.width)
  assert.ok(await settle(async () => (await off()).every((px) => Math.abs(px) <= TOLERANCE_PX + step), true), `${why}: off by ${await off()}`)
}
const act = (p, [row, col], ...actions) => p.evaluate(([r, c, list]) => {
  const { app } = Framework
  app.deselect()
  app.select(app.grid.getCell(r, c))
  for (const action of list) app.act(action)
  app.deselect()
}, /** @type {[number, number, any[]]} */ ([row, col, actions]))
const undo = (p) => p.evaluate(() => {
  const { app } = Framework
  const filled = () => app.puzzle.cells.reduce((count, cell) => count + ['normal', 'centre', 'corner', 'colour', 'pen'].filter((prop) => cell.hasProp(prop)).length, 0)
  for (const before = filled(); filled() === before;) app.act({ type: 'undo' })
})

describe('a board with empty rows below and empty columns at the left', { concurrency: false }, () => {
  let context, p, errors
  before(async () => { ;({ context, p, errors } = await openMap(board('main'))) })
  after(async () => { await context.close() })
  const GROWN = { ...NINE, bottom: 15 }

  it('the map shows the part with the boxes, and a press and the red box go by that part', async () => {
    await assertShows(p, NINE)
    await assertBox(p, NINE, 'the box')
    await assertPress(p, NINE, [0.4, 0.7], 'a press')
    await assertBox(p, NINE, 'the box after the press')
  })

  it('the box ends at the map\'s edge while the view reaches into the empty part, and is gone in a view of nothing else', async () => {
    const moveTo = (row) => p.evaluate((wanted) => {
      const lp = Framework.features.largepuzzle
      const cell = Framework.app.grid.getCell(wanted, 4).elem.getBoundingClientRect()
      lp.panPos = [lp.panPos[0], lp.panPos[1] + cell.top - document.querySelector('.topbar').getBoundingClientRect().bottom]
      lp.updateTransform()
    }, row)
    await moveTo(5)
    await assertBox(p, NINE, 'half in')
    const [, top, , bottom] = await boxOnMap(p)
    assert.ok(top > 100 && Math.abs(bottom - MAP_PX) <= TOLERANCE_PX, `from below the middle to the map's edge: ${top} to ${bottom}`)
    await moveTo(9)
    assert.ok(await settle(async () => (await boxOnMap(p))[1] >= MAP_PX - TOLERANCE_PX, true), `nothing of the map: ${await boxOnMap(p)}`)
    await moveTo(0)
  })

  it('a digit in an empty row grows the map to it, where a press and the box follow, and the map shrinks when it is taken away', async () => {
    const before = await scans(p)
    await act(p, [14, 5], { type: 'value', arg: '3' })
    await assertShows(p, GROWN, 'with the digit')
    await mapDrawn(p)
    await assertBox(p, GROWN, 'the box on the grown map')
    await assertPress(p, GROWN, [0.5, 0.6], 'a press on the grown map')
    await undo(p)
    await assertShows(p, NINE, 'without it')
    await mapDrawn(p)
    await assertBox(p, NINE, 'the box on the shrunk map')
    await assertPress(p, NINE, [0.6, 0.5], 'a press on the shrunk map')
    assert.equal(await scans(p), before, 'no new scan of the board')
  })

  for (const [name, cell, action, shown] of /** @type {[string, [number, number], any, Shown][]} */ ([
    ['a center mark', [14, 5], { type: 'candidates', arg: '3' }, GROWN],
    ['a corner mark', [14, 5], { type: 'pencilmarks', arg: '3' }, GROWN],
    ['a color in an empty column', [2, 1], { type: 'colour', arg: '3' }, { ...NINE, left: 1 }],
    ['a pen circle', [14, 5], { type: 'pen', arg: '51' }, GROWN],
    ['a pen line at an empty cell\'s own edge', [14, 5], { type: 'pen', arg: '81' }, GROWN],
    ['a pen line from the last filled row into the empty one below', [8, 5], { type: 'pen', arg: '21' }, { ...NINE, bottom: 10 }]
  ])) {
    it(`${name} grows the map and its undo shrinks it, with no new scan`, async () => {
      const before = await scans(p)
      await act(p, cell, action)
      await assertShows(p, shown)
      await undo(p)
      await assertShows(p, NINE)
      assert.equal(await scans(p), before)
    })
  }

  it('a pen stroke that draws nothing, as Text Anywhere\'s undo mark on r1c1, leaves the map as it is', async () => {
    await act(p, [0, 0], { type: 'pen', arg: 'ß1' })
    await act(p, [14, 5], { type: 'value', arg: '3' })
    await assertShows(p, GROWN, 'the picture after both')
    await undo(p)
    await undo(p)
    await assertShows(p, NINE)
  })

  it('a map that opens with a digit in an empty row shows it, and shrinks when it is taken away', async () => {
    // Over the board and clear of the map, wherever the presses before this left the view.
    await p.mouse.move(150, 150)
    assert.equal(await settle(async () => { await p.mouse.wheel(0, 100); return p.locator(MAP).isVisible() }, false), false)
    await act(p, [14, 5], { type: 'value', arg: '3' })
    await wheel(p, -100)
    await assertShows(p, GROWN)
    await mapDrawn(p)
    await undo(p)
    await assertShows(p, NINE)
  })

  it('a drawing added in an empty row while the map is up grows it', async () => {
    await p.evaluate(() => {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
      for (const [name, value] of Object.entries({ id: 'late', x: 5 * 64, y: 11 * 64, width: 64, height: 64, fill: '#ff0000' })) rect.setAttribute(name, String(value))
      document.querySelector('#svgrenderer #overlay').append(rect)
    })
    await assertShows(p, { ...NINE, bottom: 12 })
    await p.evaluate(() => document.querySelector('#late').remove())
    await assertShows(p, NINE)
    assert.deepEqual(errors, [])
  })
})

describe('what holds a row or column', { concurrency: false }, () => {
  const dot = (row, col) => ({ center: [row, col], width: 0.4, height: 0.4, rounded: true, backgroundColor: '#ff0000' })
  for (const [name, extra, shown] of /** @type {[string, any, Shown][]} */ ([
    ['a cage', { cages: [{ cells: [[12, 4], [12, 5]], value: '9' }] }, { ...NINE, bottom: 13 }],
    ['a line and a clue in empty columns', { lines: [{ wayPoints: [[10.5, 5.5], [13.5, 5.5]], color: '#00aa00', thickness: 6 }], overlays: [{ center: [3.5, 1.5], width: 1, height: 1, text: 'K', fontSize: 30, color: '#000000' }] }, { ...NINE, left: 1, bottom: 14 }],
    ['a second 9x9 past empty rows, which stay', { regions: [...boxesAt(0, LEFT), ...boxesAt(11, LEFT)] }, { ...NINE, bottom: 20 }],
    ['a dot on the line between a filled row and an empty one', { overlays: [dot(9, 6)] }, { ...NINE, bottom: 10 }],
    ['a background picture', { metadata: { title: 'picture', bgimage: PICTURE } }, WHOLE],
    ['nothing on the whole board', { regions: [], cells: puzzleData({ rows: ROWS, cols: COLS }).cells }, WHOLE],
    ['the fog over the empty part', { foglight: [[4, 7]] }, WHOLE]
  ])) {
    it(name, async () => {
      const { context, p } = await openMap(board(name.replace(/\W+/g, '-'), extra))
      try {
        await assertShows(p, shown)
      } finally {
        await context.close()
      }
    })
  }

  it('a drawing past the grid keeps the empty rows before it, and its own row or column', async () => {
    // Two cells below the grid, and one cell right of it beside an empty row.
    const { context, p } = await openMap(board('past', { overlays: [{ ...dot(21.5, 6.5), width: 1, height: 1 }] }))
    try {
      const [width, height] = await settle(() => mapSize(p), [81, 200])
      // 9 columns by 20 rows and the 2 cells below them.
      assert.ok(Math.abs(width / height - 9 / 22) < 0.02, `${width} by ${height}`)
    } finally {
      await context.close()
    }
    const beside = await openMap(board('beside', { overlays: [{ ...dot(15.5, 12.5), width: 1, height: 1 }] }))
    try {
      const [width, height] = await settle(() => mapSize(beside.p), [125, 200])
      assert.ok(Math.abs(width / height - 10 / 16) < 0.02, `${width} by ${height}`)
    } finally {
      await beside.context.close()
    }
  })

  it('boxes over every cell show the whole grid, with no scan of the board', async () => {
    const { context, p } = await openMap(puzzleData({ id: 'minimap-crop-ordinary', rows: 18, cols: 12, givens: [[0, 0, 1]] }))
    try {
      await assertShows(p, { top: 0, left: 0, bottom: 18, right: 12 })
      assert.equal(await scans(p), 0)
    } finally {
      await context.close()
    }
  })

  it('Pen Tool Extras\' line preview over an empty row does not grow the map', async () => {
    const { context, p } = await openMap(board('hint'), ['pen-tool-extras.user.js'])
    try {
      await assertShows(p, NINE)
      const before = await scans(p)
      await p.evaluate(() => {
        const layer = document.querySelector('#pen-tool-extras-hint') ?? Object.assign(document.createElementNS('http://www.w3.org/2000/svg', 'g'), { id: 'pen-tool-extras-hint' })
        if (!layer.isConnected) document.querySelector('#svgrenderer #cell-pen').after(layer)
        layer.innerHTML = '<path d="M300 800H500" stroke="#f00" stroke-width="6"/>'
      })
      await act(p, [2, 1], { type: 'colour', arg: '3' }) // its picture comes after the preview's
      await assertShows(p, { ...NINE, left: 1 })
      assert.equal(await scans(p), before)
    } finally {
      await context.close()
    }
  })
})
