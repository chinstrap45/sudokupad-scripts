/* global Framework, PuzzleTools */
// SudokuPad's Screenshot dialog copies the whole board SVG (`PuzzleTools.puzzleToSvg`, docs/research/sudokupad-screenshot-tool.md).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { screenshotOf } from '../board.mjs'
import { settle } from '../settle.mjs'
import { BUTTON, FILE, FRAME_ID, GROUP_ID, LABELS, NUMBERS_ID, plantSaved } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()

// Read in an iframe of its own: a `<style>` in an inline SVG applies to the whole document, so the page's rule would hide the copy, not its own.
const displays = (p) => p.evaluate(async ([ids]) => {
  const read = (root, id) => { const el = root.querySelector(`#${id}`); return el ? window.getComputedStyle(el).display : 'absent' }
  const svg = await PuzzleTools.puzzleToSvg({ width: 400, height: 400 })
  const frame = document.createElement('iframe')
  document.body.append(frame)
  await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = `<!DOCTYPE html><html><body>${svg}</body></html>` })
  const copyRoot = frame.contentDocument.querySelector('svg')
  const result = { copyHasId: copyRoot.id, page: {}, copy: {} }
  for (const id of ids) { result.page[id] = read(document, id); result.copy[id] = read(frame.contentDocument, id) }
  frame.remove()
  return result
}, [[GROUP_ID, NUMBERS_ID, FRAME_ID]])

// The picture's own markup, read in an iframe for the same reason.
/** @param {import('playwright').Page} p @param {string} src */
const pictureRoot = (p, src) => p.evaluate(async (url) => {
  const markup = await (await fetch(url)).text()
  const frame = document.createElement('iframe')
  document.body.append(frame)
  await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = `<!DOCTYPE html><html><body>${markup}</body></html>` })
  const root = frame.contentDocument.querySelector('svg')
  const read = { classes: [...root.classList], grid: window.getComputedStyle(root.querySelector('.cell-grid')).display }
  frame.remove()
  return read
}, src)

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

  it('redraws keep one frame and one line break before it, and both go with the labels', async () => {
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
