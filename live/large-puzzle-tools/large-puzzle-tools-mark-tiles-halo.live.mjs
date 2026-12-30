/* global Framework, PuzzleTools */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { LARGE_PUZZLE_TOOLS_DIALOG, UI_TWEAKS_DIALOG } from '../scripts.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { lateHides } from '../page.mjs'
import { settle } from '../settle.mjs'
import { TILES, TILE_MARK, PUZZLES, open, play, tilesUp, pictures, SAME_PIXELS, UI_TWEAKS_HALO, HALO_STEPS } from './large-puzzle-tools-mark-tiles-helpers.mjs'

describe('the large board with UI Tweaks\' halo on', { concurrency: false }, () => {
  // The pictures differ in the smoothing of the marks' edges (the tiles' text is grey, the board's has colored fringes), so a pixel counts at 96 of 255 in brightness: a missing halo at
  // full strength is far past it. Other strengths are read off the tiles' halo opacity below.
  it('looks as it does with UI Tweaks alone, at halo size 10 and strength 100, with tiles and the halo in them', async () => {
    const results = await pictures('plain', HALO_STEPS, { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '10', UiTweaks_haloStrength: '100' }, step: 96, byLight: true })
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })

  // Mark weight is a text-shadow, and Firefox draws one round the halo's wide stroke too, a ring in the mark's color (#2364). At 96 the pale ring hardly counts, and the smoothing passes at 48.
  it('looks as it does with UI Tweaks alone, with Mark weight on too, on white and colored cells', async () => {
    const steps = [['marks on white and colored cells', async (p) => {
      await play(p, { seed: 7, steps: 700 })
      await p.evaluate(() => {
        const { app } = Framework
        for (const cell of app.puzzle.cells.filter((c) => c.col % 2 === 0)) app.select(cell)
        app.act({ type: 'colour', arg: '3' })
        app.deselect()
      })
    }]]
    const results = await pictures('plain', steps, { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markWeight: '75', UiTweaks_markHalo: '8', UiTweaks_haloStrength: '100' }, step: 48, byLight: true })
    for (const { label, count } of results) assert.ok(count <= SAME_PIXELS, `after ${label}: ${count} pixels differ`)
  })

  for (const strength of [20, 100]) {
    it(`gives the halo in the tiles the opacity of strength ${strength}, and of a strength saved later`, async () => {
      const { context, p } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '10', UiTweaks_haloStrength: String(strength) } })
      try {
        await tilesUp(p)
        await play(p, { seed: 7, steps: 100 })
        // What each group of marks shows: its own opacity in its layer's, so a strength counted in both is seen.
        const opacities = () => p.evaluate(() => {
          const layer = document.querySelector('#large-puzzle-tools-tiles [data-halo-layer]')
          const own = (element) => Number(window.getComputedStyle(element).opacity)
          return [...new Set([...layer.children].map((group) => own(layer) * own(group)))]
        })
        assert.deepEqual(await settle(opacities, [strength / 100]), [strength / 100])
        await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
        await p.locator(`${UI_TWEAKS_DIALOG} input[data-option="haloStrength"]`).fill('60')
        await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
        assert.deepEqual(await settle(opacities, [0.6]), [0.6], 'a strength saved with the tiles up')
      } finally {
        await context.close()
      }
    })
  }

  it('hides each tile\'s halo from accessibility tools from the moment it is added, and not the marks (#2296)', async () => {
    const { context, p } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4' } })
    try {
      await tilesUp(p)
      const late = await lateHides(p, TILES)
      assert.equal(await p.locator(`${TILES} [data-halo-layer]`).count(), 0, 'no tile is made yet')
      await play(p, { seed: 7, steps: 100 })
      const hidden = () => p.evaluate(([tiles, mark]) => ({
        halos: [...document.querySelectorAll(`${tiles} [data-halo-layer]`)].map((halo) => halo.getAttribute('aria-hidden')),
        marks: [...document.querySelectorAll(mark)].map((el) => el.closest('[aria-hidden="true"]') !== null)
      }), [TILES, TILE_MARK])
      assert.equal(await settle(async () => (await hidden()).marks.length > 10, true), true, 'the tiles hold marks')
      const { halos, marks } = await hidden()
      assert.deepEqual(halos, Array(4).fill('true'), 'one halo for each of the four tiles')
      assert.ok(!marks.includes(true), 'no mark is hidden')
      assert.equal(await late(), 0)
    } finally {
      await context.close()
    }
  })

  it('draws the halo of a mark in its tile and leaves none of it in the board', async () => {
    const { context, p } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4' } })
    try {
      await tilesUp(p)
      await play(p, { seed: 7, steps: 400 })
      const counts = () => p.evaluate((selector) => ({
        marks: document.querySelectorAll(selector).length,
        haloCopies: document.querySelectorAll('#large-puzzle-tools-tiles .large-puzzle-tools-mark-halo').length,
        inBoard: document.querySelectorAll('#ui-tweaks-halo-layer .cell-candidates text, #ui-tweaks-halo-layer .cell-pencilmarks text').length,
        layer: document.querySelectorAll('#ui-tweaks-halo-layer').length
      }), TILE_MARK)
      assert.equal(await settle(async () => { const c = await counts(); return c.marks > 50 && c.haloCopies === c.marks && c.inBoard === 0 }, true), true, JSON.stringify(await counts()))
      // Halo off: no halo copies in the tiles; on again: they are back.
      for (const { value, halo } of [{ value: '0', halo: false }, { value: '4', halo: true }]) {
        await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
        await p.locator(UI_TWEAKS_HALO).fill(value)
        await closeDialogWith(p, 'Save', UI_TWEAKS_DIALOG)
        assert.equal(await settle(async () => { const c = await counts(); return halo ? c.haloCopies === c.marks && c.marks > 50 : c.haloCopies === 0 && c.marks > 50 }, true), true, `halo ${value}: ${JSON.stringify(await counts())}`)
      }
      // Speed fixes off: SudokuPad's marks are back with the halo's own copies in the board, and the halo layer is where it was.
      await openScriptDialog(p, 'Large Puzzle Tools', LARGE_PUZZLE_TOOLS_DIALOG)
      await p.locator(`${LARGE_PUZZLE_TOOLS_DIALOG} input[data-option="speedFixes"]`).uncheck()
      await closeDialogWith(p, 'Save', LARGE_PUZZLE_TOOLS_DIALOG)
      assert.equal(await settle(() => p.locator(TILES).count(), 0), 0, 'the tiles are gone')
      assert.equal(await settle(async () => { const c = await counts(); return c.inBoard > 50 && c.haloCopies === 0 }, true), true, JSON.stringify(await counts()))
    } finally {
      await context.close()
    }
  })
})

describe('two pictures started at once with UI Tweaks\' halo on', { concurrency: false }, () => {
  it('each hold the halo of every mark once', async () => {
    const { context, p, errors } = await open(PUZZLES.plain(), { scripts: ['ui-tweaks.user.js'], saved: { UiTweaks_markHalo: '4' } })
    try {
      await tilesUp(p)
      await play(p, { seed: 7, steps: 60 })
      const copies = () => p.evaluate(() => document.querySelectorAll('#large-puzzle-tools-tiles .large-puzzle-tools-mark-halo').length)
      assert.equal(await settle(async () => (await copies()) === await p.locator(TILE_MARK).count(), true), true)
      const halos = await p.evaluate(async () => {
        const dims = { width: 200, height: 200 }
        const pictures = await Promise.all([PuzzleTools.puzzleToSvg(dims), PuzzleTools.puzzleToSvg(dims)])
        return pictures.map((text) => text.split('large-puzzle-tools-mark-halo').length - 1)
      })
      const marks = await p.locator(TILE_MARK).count()
      assert.ok(marks > 10)
      assert.deepEqual(halos, [marks, marks])
      assert.equal(await p.locator('#svgrenderer .large-puzzle-tools-mark-halo').count(), 0, 'the board keeps none of it')
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
