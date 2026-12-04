/* global PuzzleTools */
// Live check that Adjustable Grid Labels stays out of SudokuPad's screenshot (#1338): the Screenshot dialog copies the whole board SVG (`PuzzleTools.puzzleToSvg`),
// so the labels, and under Dark Page the frame, are hidden in that copy by a rule scoped to an SVG that is not `#svgrenderer`, while the page keeps drawing them
// (docs/research/sudokupad-screenshot-tool.md).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { FILE, FRAME_ID, GROUP_ID, LABELS } from './adjustable-grid-labels-fixtures.mjs'

const browser = useBrowser()

// The computed `display` of each id in the page, and in the copy `puzzleToSvg` makes, read in an iframe of its own: a `<style>` in an inline SVG applies to the whole
// document, so the copy among the page's own rules would be hidden by the page's style and not its own. A missing element reads `absent`.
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
}, [[GROUP_ID, FRAME_ID]])

describe('Adjustable Grid Labels in SudokuPad\'s screenshot', { concurrency: false }, () => {
  for (const [name, files, frame] of /** @type {[name: string, files: string[], frame: boolean][]} */ ([['a normal page', [FILE], false], ['Dark Page', [FILE, 'dark-page.user.js'], true]])) {
    it(`on ${name} the copy hides the labels${frame ? ' and the frame' : ''} and the page keeps them`, async () => {
      const { context, p, errors } = await openWith(browser(), files)
      try {
        await p.locator(LABELS).first().waitFor({ state: 'attached' })
        const read = await displays(p)
        assert.equal(read.copyHasId, '', 'the copy\'s root has no id')
        assert.equal(read.copy[GROUP_ID], 'none')
        assert.notEqual(read.page[GROUP_ID], 'none')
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
  }
})
