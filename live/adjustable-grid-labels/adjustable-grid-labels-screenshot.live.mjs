/* global Framework, PuzzleTools */
// SudokuPad's Screenshot dialog copies the whole board SVG (`PuzzleTools.puzzleToSvg`, docs/research/sudokupad-screenshot-tool.md).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { screenshotOf } from '../board.mjs'
import { loadInPlace } from '../puzzles.mjs'
import { imagePixels } from '../pixels.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, FILE, FRAME_ID, GROUP_ID, LABELS, NUMBERS_ID, plantSaved } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()

// The document of an iframe that holds only the picture: a `<style>` in an inline SVG applies to the whole document, so the page's rule would hide the copy, not its own.
/** @param {import('playwright').Page} p @param {string} svg */
const pictureDocument = (p, svg) => p.evaluateHandle(async (markup) => {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = `<!DOCTYPE html><html><body>${markup}</body></html>` })
  return frame.contentDocument
}, svg)

const displays = async (p) => {
  const picture = await pictureDocument(p, await p.evaluate(() => PuzzleTools.puzzleToSvg({ width: 400, height: 400 })))
  return picture.evaluate((copy, ids) => {
    const read = (root) => Object.fromEntries(ids.map((id) => { const el = root.querySelector(`#${id}`); return [id, el ? window.getComputedStyle(el).display : 'absent'] }))
    return { copyHasId: copy.querySelector('svg').id, page: read(document), copy: read(copy) }
  }, [GROUP_ID, NUMBERS_ID, FRAME_ID])
}

/** @param {import('playwright').Page} p @param {string} src the dialog's picture, an SVG data URL */
const pictureRoot = async (p, src) => {
  const picture = await pictureDocument(p, await p.evaluate(async (url) => (await fetch(url)).text(), src))
  return picture.evaluate((copy) => {
    const root = copy.querySelector('svg')
    return { classes: [...root.classList], grid: window.getComputedStyle(root.querySelector('.cell-grid')).display }
  })
}

// How far the drawing stands from each side of the picture, in pixels: a pixel of the drawing is one far from the corner's brightness.
/** @param {{ width: number, height: number, data: Buffer }} picture */
function strips ({ width, height, data }) {
  const light = (/** @type {number} */ x, /** @type {number} */ y) => { const at = 4 * (y * width + x); return data[at] + data[at + 1] + data[at + 2] }
  const corner = light(0, 0)
  let [left, top, right, bottom] = [width, height, width, height]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (Math.abs(light(x, y) - corner) < 150) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.min(right, width - 1 - x)
      bottom = Math.min(bottom, height - 1 - y)
    }
  }
  return { left, top, right, bottom }
}

// The board's bounds as the page's renderer answers them, and as SudokuPad's own method, which the script replaces on the renderer alone, does.
const contentBounds = (/** @type {import('playwright').Page} */ p) => p.evaluate(() => {
  const { svgRenderer } = Framework.app
  return { answered: svgRenderer.getContentBounds(), sudokuPads: svgRenderer.constructor.prototype.getContentBounds.call(svgRenderer) }
})

// Every text node right under the board, so a line break left behind counts wherever it is.
/** @param {import('playwright').Page} p */
const frameAndBreaks = (p) => p.evaluate((id) => ({
  frames: document.querySelectorAll(`#${id}`).length,
  breaks: [...Framework.app.svgRenderer.getElem().childNodes].filter((node) => node.nodeType === window.Node.TEXT_NODE).length
}), FRAME_ID)

const DARK = [FILE, 'dark-page.user.js']
const plantFrame = (choice) => async (p) => { if (choice) await plantSaved(p, { frame: choice }) }

describe('Adjustable Grid Labels in SudokuPad\'s screenshot', { concurrency: false }, () => {
  for (const [name, files, frame, choice] of /** @type {[name: string, files: string[], frame: boolean, choice?: string][]} */ ([['a normal page', [FILE], false], ['Dark Page', DARK, true], ['Dark Page with a Light frame', DARK, true, 'light']])) {
    it(`on ${name} the copy hides the labels${frame ? ' and the frame' : ''} and the page keeps them`, async () => {
      const { context, p, errors } = await openWith(browser(), files, { seed: plantFrame(choice) })
      try {
        await p.locator(LABELS).first().waitFor({ state: 'attached' })
        const read = await displays(p)
        assert.equal(read.copyHasId, '', 'the copy\'s root has no id')
        for (const id of [GROUP_ID, NUMBERS_ID]) {
          assert.equal(read.copy[id], 'none')
          assert.equal(read.page[id], 'inline')
        }
        if (frame) {
          assert.equal(read.copy[FRAME_ID], 'none')
          assert.notEqual(read.page[FRAME_ID], 'none')
          assert.notEqual(read.page[FRAME_ID], 'absent')
        }
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })

    // Loaded as a picture, which takes no broken markup where the iframe above does.
    it(`on ${name} the Screenshot dialog shows its picture (#2129)`, async () => {
      const { context, p, errors } = await openWith(browser(), files, { seed: plantFrame(choice) })
      try {
        await p.locator(LABELS).first().waitFor({ state: 'attached' })
        assert.match(await screenshotOf(p), /^data:image\//)
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }

  for (const [name, files, saved] of /** @type {[name: string, files: string[], saved: Record<string, unknown>][]} */ ([
    ['a normal page', [FILE], {}],
    ['a normal page with labels on 4 sides', [FILE], { sides: 4 }],
    ['Dark Page', DARK, {}],
    ['Dark Page with a Light frame', DARK, { frame: 'light' }]
  ])) {
    it(`on ${name} Trim Whitespace leaves no strip where the labels stand, and the page keeps them (#2314)`, async () => {
      const { context, p, errors } = await openWith(browser(), files, { seed: (page) => plantSaved(page, saved) })
      try {
        await p.locator(LABELS).first().waitFor({ state: 'attached' })
        const onPage = await contentBounds(p)
        // A label is about half a cell deep, 32 of the board's units.
        assert.ok(onPage.answered.left < -16 && onPage.answered.top < -16, `outside a copy the labels count: ${JSON.stringify(onPage)}`)
        assert.deepEqual(onPage.answered, onPage.sudokuPads, 'outside a copy the bounds are SudokuPad\'s own')
        const labels = await p.locator(LABELS).count()
        await p.evaluate(() => Framework.setData('screenshot', { type: 'PNG', trim: true }))
        const found = strips(await imagePixels(p, await screenshotOf(p)))
        for (const [side, strip] of Object.entries(found)) assert.ok(strip <= 3, `a strip of ${strip}px at the ${side}: ${JSON.stringify(found)}`)
        assert.deepEqual(await contentBounds(p), onPage, 'the page\'s bounds after the copy')
        assert.equal(await p.locator(LABELS).count(), labels)
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }

  // SudokuPad gives the picture the page's setting classes by editing the first line of the copied board, where the frame's own attributes must not be.
  for (const setting of ['nogrid', 'dashedgrid', 'hidecolours']) {
    it(`on Dark Page the Screenshot dialog's picture follows SudokuPad's ${setting} setting (#2303)`, async () => {
      const { context, p, errors } = await openWith(browser(), DARK)
      try {
        await p.locator(`#${FRAME_ID}`).waitFor({ state: 'attached' })
        // The dialog's PNG has no markup to read; its SVG is the same copy.
        await p.evaluate((name) => { Framework.setData('screenshot', { type: 'SVG' }); Framework.setSetting(name, true) }, setting)
        await p.locator(`body.setting-${setting}`).waitFor({ state: 'attached' })
        const read = await pictureRoot(p, await screenshotOf(p))
        assert.ok(read.classes.includes(`setting-${setting}`), `the root's classes: ${read.classes.join(' ')}`)
        if (setting === 'nogrid') assert.equal(read.grid, 'none')
        else assert.notEqual(read.grid, 'none')
        assert.deepEqual(errors, [])
      } finally {
        await context.close()
      }
    })
  }

  it('redraws and puzzle loads keep one frame and one line break before it, and both go with the labels', async () => {
    const { context, p, errors } = await openWith(browser(), DARK)
    try {
      await p.locator(`#${FRAME_ID}`).waitFor({ state: 'attached' })
      const first = await frameAndBreaks(p)
      for (let i = 0; i < 3; i++) {
        const redrawn = await p.evaluate((id) => {
          const before = document.getElementById(id)
          Framework.app.puzzle.trigger('progressloaded')
          return document.getElementById(id) !== before
        }, FRAME_ID)
        assert.equal(redrawn, true, 'the frame is drawn again')
      }
      assert.deepEqual(await frameAndBreaks(p), first, 'after the redraws')
      const source = new URL(p.url()).pathname.slice(1)
      for (let i = 0; i < 2; i++) {
        await loadInPlace(p, undefined, { source })
        await p.locator(`#${FRAME_ID}`).waitFor({ state: 'attached' })
      }
      assert.deepEqual(await settle(() => frameAndBreaks(p), first), first, 'after two loads in the tab')
      await p.locator(BUTTON).click()
      assert.equal(await settle(() => p.locator(`#${FRAME_ID}`).count(), 0), 0, 'the frame goes with the labels')
      const without = await frameAndBreaks(p)
      assert.deepEqual(first, { frames: 1, breaks: without.breaks + 1 })
      assert.deepEqual(errors, [])
    } finally {
      await context.close()
    }
  })
})
