/* global Framework, PuzzleTools, requestAnimationFrame, Node, MutationObserver */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { loadInPlace, puzzleIdFor } from '../puzzles.mjs'
import { GM_PREFIX } from '../session.mjs'
import { LARGE_PUZZLE_TOOLS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { flushSave } from '../all-scripts.mjs'
import { screenshotOf, undoDepth } from '../board.mjs'
import { canvasPixels, imagePixels, pixelsDiffering } from '../pixels.mjs'
import { settle, stable } from '../settle.mjs'
import { TILES, TILE_MARK, MINIMAP, PUZZLES, open, play, givenMarks, tilesUp, tilesDraw, zoomLevel, pictures, LOAD_STEPS, SAME_PIXELS, PICTURE_STEP } from './large-puzzle-tools-mark-tiles-helpers.mjs'
import { turnOnLargePuzzle, wheel } from '../large-puzzle.mjs'

// The minimap's pixels once they have stopped changing.
const settledMap = (p) => stable(() => canvasPixels(p, MINIMAP), 10000, (a, b) => a.data.equals(b.data))

// UI Tweaks' larger marks and Dark Page's color, change what the page's rules give a mark.
describe('the large board with UI Tweaks\' larger marks and Dark Page', { concurrency: false }, () => {
  it('looks the same with Speed fixes on and off, the scripts installed at the page load', async () => {
    const saved = { UiTweaks_centerMarkSize: '145', UiTweaks_cornerMarkSize: '140', DarkPage_color: '#336699' }
    const results = await pictures('plain', LOAD_STEPS.slice(0, 5), { atLoad: true, scripts: ['ui-tweaks.user.js', 'dark-page.user.js'], saved, step: 48, byLight: true })
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })

  // Mark weight is text-shadow copies, which a tile's own layer smooths differently from the page's (#2338): the copy is checked by its style, not by pixels.
  it('copies a mark\'s weight, its text-shadow, into the tiles', async () => {
    const { context, p, errors } = await open(PUZZLES.plain(), { on: true, scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markWeight: '75' } })
    try {
      await p.evaluate(() => Framework.setSetting('largepuzzle', true))
      await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
      await tilesUp(p)
      await play(p, { seed: 7, steps: 200 })
      await tilesDraw(p, 'marks')
      const shadows = await p.evaluate((selector) => [...document.querySelectorAll(selector)].map((m) => window.getComputedStyle(m).textShadow), TILE_MARK)
      assert.ok(shadows.length > 0)
      assert.ok(shadows.every((shadow) => shadow.split(', rgb').length === 4 && shadow.includes('0.375px')), [...new Set(shadows)].join(' | '))
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })

  it('looks the same when a page style changes under the tiles', async () => {
    const results = await pictures('plain', [
      ['marks', (p) => play(p, { seed: 21, steps: 400 })],
      ['a larger mark size', (p) => p.evaluate(() => { const style = document.createElement('style'); style.id = 'probe-marks'; style.textContent = '.cell-candidate { font-size: 1.5rem !important; } .cell-pencilmark { font-size: 1.4rem !important; }'; document.head.append(style) })],
      ['that style gone', (p) => p.evaluate(() => document.getElementById('probe-marks').remove())],
      ['a setting that sizes marks', (p) => p.evaluate(() => Framework.setSetting('largedigits', true))]
    ])
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })
})

describe('the pictures of a large board with UI Tweaks\' halo on', { concurrency: false }, () => {
  it('hold the marks\' halo with the tiles as without them, in SudokuPad\'s Screenshot and in Puzzle History', async () => {
    const taken = {}
    for (const [name, on, halo] of /** @type {[string, boolean, string][]} */ ([['tiles', true, '5'], ['no tiles', false, '5'], ['no halo', false, '0']])) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on, scripts: ['ui-tweaks.user.js', 'puzzle-history.user.js'], saved: { UiTweaks_markHalo: halo, UiTweaks_haloStrength: '50' } })
      try {
        if (on) await tilesUp(p)
        // Marks over colored cells, where a halo shows.
        await p.evaluate(() => {
          const { app } = Framework
          for (const cell of app.puzzle.cells.filter((c) => c.row >= 6 && c.row < 18 && c.col >= 6 && c.col < 18 && !c.given)) {
            app.deselect(); app.select(cell)
            app.act({ type: 'colour', arg: '3' })
            for (const mark of ['2', '3', '6']) app.act({ type: cell.col % 2 ? 'pencilmarks' : 'candidates', arg: mark })
          }
          app.deselect()
        })
        const copies = () => p.evaluate(() => document.querySelectorAll('.large-puzzle-tools-mark-halo, #ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').length > 0)
        assert.equal(await settle(copies, halo !== '0'), halo !== '0')
        // Puzzle History draws as the page is left.
        await p.evaluate(() => {
          Framework.app.puzzle.saveProgress(true)
          for (const hidden of [true, false]) {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
            document.dispatchEvent(new Event('visibilitychange'))
          }
        })
        const saved = () => p.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? 'null')?.data.url, `${GM_PREFIX}picture_mark-tiles-plain`)
        assert.equal(await settle(async () => typeof await saved(), 'string'), 'string', 'Puzzle History drew its picture')
        // The dialog, not `PuzzleTools.puzzleToSvg`: SudokuPad's Screenshot holds that function from its load, so a wrap of it would not reach the dialog.
        const screenshot = await screenshotOf(p)
        taken[name] = { screenshot: await imagePixels(p, screenshot), history: await imagePixels(p, await saved()) }
        assert.equal(await p.locator('#svgrenderer .large-puzzle-tools-mark-halo').count(), 0, 'the board keeps none of it')
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    for (const picture of ['screenshot', 'history']) {
      assert.ok(pixelsDiffering(taken['no tiles'][picture], taken['no halo'][picture], PICTURE_STEP) > SAME_PIXELS, `${picture}: a halo shows in it`)
      assert.equal(pixelsDiffering(taken.tiles[picture], taken['no tiles'][picture], PICTURE_STEP), 0, `${picture}: pixels that differ from the picture without tiles`)
    }
  })
})

describe('the large board with UI Tweaks\' halo and the minimap', { concurrency: false }, () => {
  it('shows the marks\' halo on the minimap as it does without the tiles, and an idle page draws no new pictures', async () => {
    const maps = {}
    for (const on of [true, false]) {
      const { context, p, errors } = await open(PUZZLES.plain(), { on, scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '10', UiTweaks_haloStrength: '100' } })
      try {
        await turnOnLargePuzzle(p)
        if (on) await tilesUp(p)
        await play(p, { seed: 9, steps: 300 })
        await wheel(p, -100)
        assert.ok(await settle(async () => (await zoomLevel(p)) > 1, true))
        await settle(() => p.locator(MINIMAP).isVisible(), true)
        maps[on ? 'on' : 'off'] = await settledMap(p)
        if (on) {
          // The picture the map draws holds the halo's copies of the marks: what the page serializes for it is read.
          await p.evaluate(() => {
            const holder = /** @type {any} */ (window)
            const stock = holder.XMLSerializer.prototype.serializeToString
            holder.__haloInPicture = 0
            holder.XMLSerializer.prototype.serializeToString = function (...args) {
              const text = stock.apply(this, args)
              if (text.includes('large-puzzle-tools-mark-halo')) holder.__haloInPicture++
              return text
            }
          })
          await play(p, { seed: 13, steps: 5 })
          assert.equal(await settle(() => p.evaluate(() => /** @type {any} */ (window).__haloInPicture > 0), true), true, "the map's picture holds the marks' halo")
          await settledMap(p)
          await p.evaluate(() => {
            const stock = PuzzleTools.puzzleToSvg
            window.__draws = 0
            PuzzleTools.puzzleToSvg = (...args) => { window.__draws++; return stock(...args) }
          })
          await p.waitForTimeout(1500) // nothing is to happen: the time is longer than the minimap waits before a redraw
          assert.equal(await p.evaluate(() => window.__draws), 0, 'an idle page draws no new pictures')
          assert.equal(await p.locator('#ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').count(), 0, 'no mark of the halo is in the board')
        }
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    }
    const count = pixelsDiffering(maps.on, maps.off, 96, true)
    assert.ok(count <= SAME_PIXELS, `${count} pixels of the minimap differ`)
  })
})

describe('the tiles', { concurrency: false }, () => {
  it('copy only the marks a change touched, and a 9x9 gets none', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await play(p, { seed: 3, steps: 400 })
      const total = await p.locator(TILE_MARK).count()
      assert.ok(total > 100, `marks are copied: ${total}`)
      // What SudokuPad's marks say (class, count, text), the copies not yet seen, and the marks whose say changed between two reads.
      const says = () => p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].map((m) => `${m.getAttribute('x')},${m.getAttribute('y')}|${m.getAttribute('class')}|${m.getAttribute('data-count')}|${m.innerHTML}`))
      const tag = () => p.evaluate((selector) => document.querySelectorAll(selector).forEach((m) => m.setAttribute('data-seen', '')), TILE_MARK)
      const fresh = () => p.evaluate((selector) => document.querySelectorAll(selector + ':not([data-seen])').length, TILE_MARK)
      const touched = async (act) => {
        await tag()
        const before = new Set(await says())
        await p.evaluate(act)
        await settle(() => p.evaluate((selector) => document.querySelectorAll(selector + ':not([data-seen])').length > 0, TILE_MARK), true, 2000)
        await p.waitForTimeout(200) // the copies one action makes come in a batch, so the count is read once the batch is over
        const changed = (await says()).filter((say) => !before.has(say)).length
        return { changed, copied: await fresh() }
      }
      const selected = await touched(() => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells[300]) })
      assert.deepEqual(selected, { changed: 0, copied: 0 }, 'a selection copies nothing')
      for (const [name, act] of [['a mark', () => Framework.app.act({ type: 'pencilmarks', arg: '8' })], ['a center mark', () => Framework.app.act({ type: 'candidates', arg: '6' })], ['an undo', () => Framework.app.act({ type: 'undo' })], ['a digit', () => Framework.app.act({ type: 'value', arg: '4' })]]) {
        const { changed, copied } = await touched(act)
        assert.ok(copied <= changed + 1, `${name} copies the marks it changed (${changed}), no others: ${copied}`)
        assert.ok(copied < total / 4, `${name} copies a few of the ${total} marks: ${copied}`)
      }
      // A picture takes the board's view box off and puts it back, which places the tiles again.
      const written = await p.evaluate(async (selector) => {
        const records = []
        const watch = new window.MutationObserver((list) => records.push(...list))
        for (const tile of document.querySelectorAll(selector)) watch.observe(tile, { attributes: true, attributeFilter: ['viewBox'] })
        await PuzzleTools.puzzleToSvg({ width: 200, height: 200 })
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return records.length
      }, `${TILES} > svg`)
      assert.equal(written, 0, 'a picture writes no view box of a tile, which would paint every tile again')
    } finally {
      await context.close()
    }
    const small = await open(PUZZLES.small())
    try {
      await play(small.p, { seed: 3, steps: 60 })
      assert.equal(await small.p.locator(TILES).count(), 0, 'a 9x9 has no tiles')
      assert.equal(await small.p.locator('#svgrenderer [data-large-puzzle-tools-tiled]').count(), 0, 'and no mark of SudokuPad is switched off')
    } finally {
      await small.context.close()
    }
  })

  it('follow a puzzle of another size loaded in the page, and go for a 9x9', async () => {
    // The first puzzle is loaded again under its id, so SudokuPad brings its saved progress back. SudokuPad saves a second after the last move, which only a slow page reaches before
    // the next load: saved at once here, so both pages get the same marks back (#2298).
    const load = (name) => async (p) => { await flushSave(p); await loadInPlace(p, `mark-tiles-${name}`, { source: await puzzleIdFor(p, PUZZLES[name]()) }) }
    const results = await pictures('plain', [
      ['marks', (p) => play(p, { seed: 7, steps: 300 })],
      ['another size', async (p) => { await load('other')(p); await play(p, { seed: 5, steps: 300 }) }],
      ['the first size', async (p) => { await load('plain')(p); assert.ok(await undoDepth(p) > 0, 'the first puzzle has its saved progress back'); await play(p, { seed: 3, steps: 300 }) }]
    ])
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await load('small')(p)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      await play(p, { seed: 3, steps: 60 })
      assert.equal(await p.locator('#svgrenderer [data-large-puzzle-tools-tiled]').count(), 0, 'and no mark of SudokuPad is switched off')
    } finally {
      await context.close()
    }
  })

  it('go when Speed fixes goes off, and bring SudokuPad\'s own marks back', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await play(p, { seed: 5, steps: 200 })
      const shown = () => p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks text, #cell-candidates text')].filter((t) => t.getClientRects().length > 0).length)
      assert.equal(await shown(), 0, "SudokuPad's marks are off while the tiles draw them")
      await openScriptDialog(p, 'Large Puzzle Tools', LARGE_PUZZLE_TOOLS_DIALOG)
      await p.locator(`${LARGE_PUZZLE_TOOLS_DIALOG} input[data-option="speedFixes"]`).uncheck()
      await closeDialogWith(p, 'Save', LARGE_PUZZLE_TOOLS_DIALOG)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      assert.ok(await shown() > 0, "SudokuPad's marks are back")
    } finally {
      await context.close()
    }
  })

  it('bring SudokuPad\'s own marks back when copying fails', async () => {
    const { context, p } = await open(PUZZLES.plain(), { expectedSkips: [/mark tiles skipped/] })
    try {
      await tilesUp(p)
      await play(p, { seed: 5, steps: 120 })
      await p.evaluate(() => { Node.prototype.cloneNode = () => { throw new Error('probe: no copy') } })
      await p.evaluate(() => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells[100]); app.act({ type: 'pencilmarks', arg: '7' }) })
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      const shown = await p.evaluate(() => [...document.querySelectorAll('#cell-pencilmarks > *, #cell-candidates > *')].filter((t) => t.getClientRects().length === 0).length)
      assert.equal(shown, 0, "every mark of SudokuPad's is drawn again")
    } finally {
      await context.close()
    }
  })
})

// Marks entered one cell at a time: [cell index among the empty cells, digits as a center mark]. The cells near the given 1 of the corner make a conflict.
const sizeMarks = (p, entries) => p.evaluate((entries) => {
  const { app } = Framework
  const empty = app.puzzle.cells.filter((c) => !c.given)
  for (const [at, digits] of entries) {
    app.deselect(); app.select(empty[at])
    for (const digit of digits) app.act({ type: 'candidates', arg: digit })
  }
  app.deselect()
}, entries)

// Each part of each copy in the tiles, with the size SudokuPad's own mark of the same group and place gives the same part: the board's marks are off, but their computed size is not.
const sizesInTiles = (p) => p.evaluate(() => {
  const out = []
  for (const copy of document.querySelectorAll('#large-puzzle-tools-tiles [data-group] > *')) {
    const id = /** @type {Element} */ (copy.parentNode).getAttribute('data-group')
    const own = [...document.querySelectorAll(`#svgrenderer #${id} > *`)].find((m) => m.getAttribute('x') === copy.getAttribute('x') && m.getAttribute('y') === copy.getAttribute('y'))
    const parts = (mark) => [mark, ...mark.querySelectorAll('*')]
    parts(copy).forEach((part, i) => out.push({ id, text: copy.textContent, i, tile: part.style.fontSize, board: window.getComputedStyle(parts(own)[i]).fontSize }))
  }
  return out
})

describe('the marks in the tiles of a large board', { concurrency: false }, () => {
  // The same marks, in both orders of entry: a size is read once per kind, from the first mark of the kind, so the order is what a wrong kind shows in.
  const LONG = '123456789'
  const sizesDiffering = async (p) => (await sizesInTiles(p)).filter((s) => s.tile !== s.board)
  for (const [name, entries] of /** @type {[string, [number, string][]][]} */ ([
    ['a one-digit mark first', [[3, '1'], [10, LONG], [60, '12'], [90, '12']]],
    ['a nine-digit mark first', [[10, LONG], [3, '1'], [60, '12'], [90, '12']]]
  ])) {
    it(`give each digit its size on SudokuPad's board, with ${name}, a conflict and given marks`, async () => {
      const { context, p } = await open(PUZZLES.plain())
      try {
        await tilesUp(p)
        await sizeMarks(p, entries)
        const before = (await sizesInTiles(p)).length
        assert.ok(await p.evaluate(() => document.querySelector('#svgrenderer #cell-candidates tspan.conflict') !== null), 'a digit in conflict is among them')
        await givenMarks(p)
        assert.equal(await settle(async () => (await sizesInTiles(p)).length > before, true), true, 'the given marks are among them')
        assert.equal(await settle(async () => (await sizesDiffering(p)).length, 0), 0, JSON.stringify((await sizesDiffering(p)).slice(0, 5)))
      } finally {
        await context.close()
      }
    })
  }

  // The setting is a class on the body. A style or script put in the head has the tiles read every style again whatever changed (`readyForPicture` puts one there, and SudokuPad a late script),
  // so no picture is taken and the sizes are read in the turn after the script's own: its timer is set before the second one here.
  it('follow a SudokuPad setting that sizes marks at once', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      await sizeMarks(p, [[3, '1'], [60, '12']])
      await settle(() => p.locator(TILE_MARK).count(), 2)
      const sizes = await p.evaluate(async (selector) => {
        const size = () => /** @type {SVGElement} */ (document.querySelector(selector)).style.fontSize
        const before = size()
        Framework.setSetting('largedigits', true)
        for (let i = 0; i < 2; i++) await new Promise((resolve) => setTimeout(resolve, 0))
        return { before, after: size() }
      }, TILE_MARK)
      assert.notEqual(sizes.after, sizes.before, 'the setting sizes the marks in the tiles')
      assert.deepEqual(await sizesDiffering(p), [])
    } finally {
      await context.close()
    }
  })

  it('read a style once per kind, not once per mark', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await tilesUp(p)
      const reads = () => p.evaluate(() => /** @type {any} */ (window).__styleReads ?? 0)
      await p.evaluate(() => {
        const w = /** @type {any} */ (window)
        const stock = w.getComputedStyle
        w.__styleReads = 0
        w.getComputedStyle = (...args) => { w.__styleReads++; return stock.apply(window, args) }
      })
      await sizeMarks(p, [[3, '78']])
      await settle(() => p.locator(TILE_MARK).count(), 1)
      const one = await stable(reads)
      const MORE_MARKS = 40
      await sizeMarks(p, Array.from({ length: MORE_MARKS }, (_, i) => [100 + i, '78']))
      // A page style that changes has each kind read once more, at a time of its own, so the test makes one change and allows for that check (#2165).
      await p.evaluate(() => { document.head.append(Object.assign(document.createElement('style'), { textContent: '.nothing-here { color: red }' })) })
      await settle(() => p.locator(TILE_MARK).count(), MORE_MARKS + 1)
      const more = await stable(reads) - one
      assert.ok(more < MORE_MARKS, `forty more marks of the kind are not read one by one: ${more} reads`)
    } finally {
      await context.close()
    }
  })

  // The copies made: each mark's copy added to a tile.
  const countCopies = (p) => p.evaluate(() => {
    const w = /** @type {any} */ (window)
    w.__copies = 0
    new MutationObserver((records) => { for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1 && /** @type {Element} */ (n).classList.contains('large-puzzle-tools-mark')) w.__copies++ }).observe(/** @type {Element} */ (document.getElementById('large-puzzle-tools-tiles')), { subtree: true, childList: true })
  })
  const copies = (p) => p.evaluate(() => /** @type {any} */ (window).__copies)
  // A style change on the page: the page's own observer reads the body's class, which is what the pointer crossing the rules changes.
  const crossRules = (p) => p.evaluate(() => document.body.classList.toggle('probe-crossing'))
  // The digit of cell `at` as its value, which takes the cell's marks away.
  const digitIn = (p, at) => p.evaluate((at) => { const { app } = Framework; app.deselect(); app.select(app.puzzle.cells.filter((c) => !c.given)[at]); app.act({ type: 'value', arg: '5' }); app.deselect() }, at)
  // Nothing is expected, so the wait is the time a copy would take to show (pageStyleChanged runs on a timer of 0 ms).
  const QUIET_MS = 400
  const noCopiesAfterCrossing = async (p, label) => {
    const before = await stable(() => copies(p))
    await crossRules(p)
    await p.waitForTimeout(QUIET_MS)
    assert.equal(await copies(p) - before, 0, label)
  }
  const ENTRIES = [[3, '1'], [10, '12'], [60, '12'], [90, '12']]
  const withMarks = async (p, entries) => {
    await tilesUp(p)
    await sizeMarks(p, entries)
    await settle(() => p.locator(TILE_MARK).count(), entries.length)
    await countCopies(p)
  }

  it('make no copy at a style change after a digit used up the last mark of a kind', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await withMarks(p, ENTRIES)
      await noCopiesAfterCrossing(p, 'every sample on the board: nothing copied')
      await digitIn(p, 3)
      await settle(() => p.locator(TILE_MARK).count(), 3)
      await noCopiesAfterCrossing(p, 'the sample is gone and no style changed: no copy')
      await noCopiesAfterCrossing(p, 'and again')
    } finally {
      await context.close()
    }
  })

  it('make no copy at a style change after a mark grew into another kind', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      await withMarks(p, ENTRIES)
      // SudokuPad keeps the element of a mark whose digits change, so the sample of the one-digit kind is now a longer mark.
      await sizeMarks(p, [[3, '23456']])
      await noCopiesAfterCrossing(p, 'a sample of another kind stands for no kind: no copy')
      await noCopiesAfterCrossing(p, 'and again')
    } finally {
      await context.close()
    }
  })

  it('still check a kind with another mark on the board when its sample is gone, and redraw every tile for a real style change', async () => {
    const { context, p } = await open(PUZZLES.plain())
    try {
      // The first mark of each kind is the sample: cell 3's.
      await withMarks(p, [[3, '78'], [10, '78'], [60, '78']])
      await digitIn(p, 3)
      await settle(() => p.locator(TILE_MARK).count(), 2)
      await noCopiesAfterCrossing(p, 'the sample is gone and no style changed: no copy')
      const before = await copies(p)
      await p.evaluate(() => { const style = document.createElement('style'); style.id = 'probe-size'; style.textContent = '.cell-candidate { font-size: 1.5rem !important; }'; document.head.append(style) })
      assert.equal(await settle(async () => await copies(p) - before, 2), 2, 'a real style change copies each of the two marks again')
      const sizes = await p.evaluate(() => ({ root: Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize), tile: /** @type {SVGElement} */ (document.querySelector('#large-puzzle-tools-tiles .large-puzzle-tools-mark')).style.fontSize }))
      assert.equal(sizes.tile, `${sizes.root * 1.5}px`)
    } finally {
      await context.close()
    }
  })
})
