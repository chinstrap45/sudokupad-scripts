/* global PuzzleTools */
// The minimap leaves out the empty rows and columns at the board's edges (#2279).
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, scriptSource, useBrowser } from '../session.mjs'
import { loadInPlace, openPuzzleStarted, PIXEL, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { turnOnLargePuzzle, wheel } from '../large-puzzle.mjs'
import { canvasPixels } from '../pixels.mjs'
import { openPenTool } from '../pen.mjs'
import { AUTO_COLOR_CELLS_BUTTON, shownColorsOf } from '../scripts.mjs'
import { readUntil, settle, SETTLE_MS } from '../settle.mjs'
import { MAP, MINIMAP, TOLERANCE_PX, assertBoxMatches, boxOnMap, gridRect, plant, roomArea } from './large-puzzle-tools-fixtures.mjs'

const MAP_PX = 200
const [ROWS, COLS] = [20, 12]
// The 3x3 boxes of a 9x9 whose first cell is `(top, left)`.
const boxesAt = (top, left) => Array.from({ length: 9 }, (_, box) => Array.from({ length: 9 }, (_, i) => [top + Math.floor(box / 3) * 3 + Math.floor(i / 3), left + box % 3 * 3 + i % 3]))
// One 9x9 at the top right: 11 empty rows below it and 3 empty columns at its left.
const LEFT = 3
const board = (id, extra = {}) => ({ ...puzzleData({ id: `minimap-crop-${id}`, rows: ROWS, cols: COLS, givens: [[4, 7, 5]] }), regions: boxesAt(0, LEFT), ...extra })
/** @typedef {import('./large-puzzle-tools-fixtures.mjs').Shown} Shown */
const NINE = { top: 0, left: LEFT, bottom: 9, right: COLS }
const WHOLE = { top: 0, left: 0, bottom: ROWS, right: COLS }

// A picture at an address, which a raster of the board may leave out.
const PICTURE = 'https://made-up.test/a.png'

const browser = useBrowser()

async function openMap (data, { scripts = [], saved = {} } = {}) {
  const opened = await openWith(browser(), [], { contextOptions: { viewport: { width: 700, height: 500 } }, seed: plant(saved) })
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

// A press at a share of the map brings that spot of `shown` to the middle of the room.
async function assertPress (p, shown, [shareX, shareY], why) {
  const map = await p.locator(MINIMAP).boundingBox()
  await p.mouse.click(map.x + shareX * map.width, map.y + shareY * map.height)
  const off = async () => {
    const [part, room] = [await gridRect(p, shown), await roomArea(p)]
    return [part.left + shareX * (part.right - part.left) - (room.left + room.right) / 2, part.top + shareY * (part.bottom - part.top) - (room.top + room.bottom) / 2]
  }
  // The press lands on a whole pixel of the map, which is a few of the board's.
  const step = await gridRect(p, shown).then((part) => (part.right - part.left) / map.width)
  assert.ok(await settle(async () => (await off()).every((px) => Math.abs(px) <= TOLERANCE_PX + step), true), `${why}: off by ${await off()}`)
}
async function closeMap (p) {
  // Over the board and clear of the map, wherever the presses before this left the view.
  await p.mouse.move(150, 150)
  assert.equal(await settle(async () => { await p.mouse.wheel(0, 100); return p.locator(MAP).isVisible() }, false), false, 'the map closes')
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
  const before = filled()
  for (let steps = 0; filled() === before; steps++) {
    if (steps > 20) throw new Error('no undo takes anything away')
    app.act({ type: 'undo' })
  }
})

describe('a board with empty rows below and empty columns at the left', { concurrency: false }, () => {
  let context, p, errors
  before(async () => { ;({ context, p, errors } = await openMap(board('main'))) })
  after(async () => { await context.close() })
  const GROWN = { ...NINE, bottom: 15 }

  it('the map shows the part with the boxes, and a press and the red box go by that part', async () => {
    await assertShows(p, NINE)
    await assertBoxMatches(p, 'the box', NINE)
    await assertPress(p, NINE, [0.4, 0.7], 'a press')
    await assertBoxMatches(p, 'the box after the press', NINE)
  })

  it('the box ends at the map\'s edge while the view reaches into the empty part, and is gone in a view of nothing else', async () => {
    const moveTo = (row) => p.evaluate((wanted) => {
      const lp = Framework.features.largepuzzle
      const cell = Framework.app.grid.getCell(wanted, 4).elem.getBoundingClientRect()
      lp.panPos = [lp.panPos[0], lp.panPos[1] + cell.top - document.querySelector('.topbar').getBoundingClientRect().bottom]
      lp.updateTransform()
    }, row)
    await moveTo(5)
    await assertBoxMatches(p, 'half in', NINE)
    const { top, height } = await boxOnMap(p)
    assert.ok(top > 100 && Math.abs(top + height - MAP_PX) <= TOLERANCE_PX, `from below the middle to the map's edge: ${height} from ${top}`)
    await moveTo(9)
    assert.ok(await settle(async () => (await boxOnMap(p)).top >= MAP_PX - TOLERANCE_PX, true), `nothing of the map: ${JSON.stringify(await boxOnMap(p))}`)
    await moveTo(0)
  })

  it('a digit in an empty row grows the map to it, where a press and the box follow, and the map shrinks when it is taken away', async () => {
    const before = await scans(p)
    await act(p, [14, 5], { type: 'value', arg: '3' })
    await assertShows(p, GROWN, 'with the digit')
    await mapDrawn(p)
    await assertBoxMatches(p, 'the box on the grown map', GROWN)
    await assertPress(p, GROWN, [0.5, 0.6], 'a press on the grown map')
    await undo(p)
    await assertShows(p, NINE, 'without it')
    await mapDrawn(p)
    await assertBoxMatches(p, 'the box on the shrunk map', NINE)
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
    await closeMap(p)
    await act(p, [14, 5], { type: 'value', arg: '3' })
    await wheel(p, -100)
    await assertShows(p, GROWN)
    await mapDrawn(p)
    await undo(p)
    await assertShows(p, NINE)
  })

  const addDrawing = () => p.evaluate(() => {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [name, value] of Object.entries({ id: 'late', x: 5 * 64, y: 11 * 64, width: 64, height: 64, fill: '#ff0000' })) rect.setAttribute(name, String(value))
    document.querySelector('#svgrenderer #overlay').append(rect)
  })
  const removeDrawing = () => p.evaluate(() => document.querySelector('#late').remove())
  const DRAWN = { ...NINE, bottom: 12 }

  it('a drawing added in an empty row grows the map, while it is up and while it is closed', async () => {
    await addDrawing()
    await assertShows(p, DRAWN)
    await removeDrawing()
    await assertShows(p, NINE)
    await closeMap(p)
    await addDrawing()
    await wheel(p, -100)
    await assertShows(p, DRAWN, 'opened again')
    await removeDrawing()
    await assertShows(p, NINE)
  })

  it('another puzzle loaded in place, the same but for a given in an empty row, has its own map', async () => {
    const other = board('main', { cells: puzzleData({ rows: ROWS, cols: COLS, givens: [[4, 7, 5], [14, 5, 2]] }).cells })
    await loadInPlace(p, undefined, { source: await puzzleIdFor(p, other) })
    await wheel(p, -100)
    await assertShows(p, GROWN)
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

  it('a background picture', async () => {
    const { context, p } = await openMap(board('a-background-picture', { metadata: { title: 'picture', bgimage: PICTURE } }))
    try {
      // The picture reaches 16 units past the grid. Firefox draws it on the map in some runs and not in others, which is a pixel of the map's width.
      const near = ([width, height]) => width - sizeOf(WHOLE)[0] <= 1 && width >= sizeOf(WHOLE)[0] && height === sizeOf(WHOLE)[1]
      assert.ok(await settle(async () => near(await mapSize(p)), true, SETTLE_MS, 2000), `the whole board: ${await mapSize(p)}`)
    } finally {
      await context.close()
    }
  })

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

  it('Pen Tool Extras\' preview of a line being drawn in an empty row does not grow the map', async () => {
    const { context, p } = await openMap(board('hint'), { scripts: ['pen-tool-extras.user.js'] })
    try {
      await assertShows(p, NINE)
      await p.evaluate(() => Framework.setSetting('toolpen', true))
      await p.locator('#control-pen').waitFor({ state: 'visible' })
      await openPenTool(p)
      await p.locator('.tool-pen button[data-key="1"]').click()
      // From row 12, column 8, which shows clear of the map, to the cell at its right.
      const before = await scans(p)
      const cell = await p.evaluate(() => { const { left, top, width, height } = Framework.app.grid.getCell(11, 7).elem.getBoundingClientRect(); return [left + width / 2, top + height / 2, width] })
      await p.mouse.move(cell[0], cell[1])
      await p.mouse.down()
      await p.mouse.move(cell[0] + cell[2], cell[1], { steps: 8 })
      const previewed = () => p.locator('#pen-tool-extras-hint > *').count()
      assert.ok(await settle(async () => (await previewed()) > 0, true), 'the preview shows')
      await p.evaluate(() => { const { app } = Framework; app.deselect(); app.select(app.grid.getCell(2, 1)); app.act({ type: 'colour', arg: '3' }) }) // its picture comes after the preview's
      await assertShows(p, { ...NINE, left: 1 })
      assert.ok(await previewed() > 0, 'the preview still shows')
      assert.equal(await scans(p), before)
      await p.mouse.up()
    } finally {
      await context.close()
    }
  })

  it('UI Tweaks\' halo of a digit there when the map opens neither holds its row once the digit is gone nor asks for a scan', async () => {
    const { context, p } = await openMap(board('halo'), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '6' } })
    try {
      await assertShows(p, NINE)
      await closeMap(p)
      await act(p, [14, 5], { type: 'candidates', arg: '3' })
      assert.ok(await settle(() => p.evaluate(async () => (await PuzzleTools.puzzleToSvg({})).includes('id="ui-tweaks-halo-layer"')), true), 'the halo is in the picture')
      await wheel(p, -100)
      await assertShows(p, { ...NINE, bottom: 15 })
      const before = await scans(p)
      await undo(p)
      await assertShows(p, NINE)
      assert.equal(await scans(p), before)
    } finally {
      await context.close()
    }
  })
})

describe('the fog', { concurrency: false }, () => {
  // Lit everywhere but two cells (the fog's soft edge reaches into the next row and column): one in an empty column, one in an empty row, each lifted by a digit beside it.
  const HIDDEN = [[4, 0], [12, 5]]
  const lit = Array.from({ length: ROWS * COLS }, (_, i) => [Math.floor(i / COLS), i % COLS]).filter(([row, col]) => !HIDDEN.some(([r, c]) => r === row && c === col))

  it('holds the rows and columns it covers until it lifts there, also when as much comes back elsewhere at once', async () => {
    const { context, p } = await openMap(board('fog-lifts', { foglight: lit }))
    try {
      await assertShows(p, { top: 0, left: 0, bottom: 14, right: COLS }, 'both in the fog')
      await act(p, [4, 1], { type: 'value', arg: '3' })
      await assertShows(p, { top: 0, left: 1, bottom: 14, right: COLS }, 'the column is clear')
      // One redraw for both: the first cell goes back into the fog as the second comes out.
      await p.evaluate(() => {
        const { app } = Framework
        for (let steps = 0; app.grid.getCell(4, 1).hasProp('normal') && steps < 20; steps++) app.act({ type: 'undo' })
        app.deselect()
        app.select(app.grid.getCell(11, 5))
        app.act({ type: 'value', arg: '3' })
        app.deselect()
      })
      await assertShows(p, { top: 0, left: 0, bottom: 12, right: COLS }, 'the row is clear, the column not')
    } finally {
      await context.close()
    }
  })

  it('a picture for its color is no picture on the board', async () => {
    const { context, p } = await openMap(board('fog-color', { foglight: lit.concat(HIDDEN).filter(([row, col]) => row !== 4 || col !== 7), fogcolor: `url("data:image/png;base64,${PIXEL.toString('base64')}")` }))
    try {
      assert.equal(await p.locator('#svgrenderer defs image').count(), 1, 'the fog has its picture')
      await assertShows(p, NINE)
    } finally {
      await context.close()
    }
  })

  // Its colors are drawn in the layer of the player's, whose changes ask for no scan (#2283).
  it('Auto Color Cells\' colors show on the map, with no scan as they come and go, and hold no empty row', async () => {
    const { context, p } = await openMap(board('auto-colors'), { scripts: ['auto-color-cells.user.js'] })
    try {
      await assertShows(p, NINE)
      const before = await scans(p)
      const drawn = async () => { const { data } = await canvasPixels(p, MINIMAP); return data.join() }
      const bare = await drawn()
      await p.click(AUTO_COLOR_CELLS_BUTTON)
      assert.equal((await shownColorsOf(p)).filter((colours) => colours.length > 0).length, 1, 'the one given is colored')
      const colored = await readUntil(drawn, (now) => now !== bare)
      assert.notEqual(colored, bare)
      await assertShows(p, NINE)
      await act(p, [14, 5], { type: 'value', arg: '7' })
      await assertShows(p, { ...NINE, bottom: 15 })
      await undo(p)
      await assertShows(p, NINE)
      assert.equal(await settle(drawn, colored), colored)
      await p.click(AUTO_COLOR_CELLS_BUTTON)
      assert.equal(await settle(drawn, bare), bare)
      assert.equal(await scans(p), before)
    } finally {
      await context.close()
    }
  })
})
