/* global PuzzleTools */
// Live check that Adjustable Grid Labels stays out of SudokuPad's screenshot (#1338): the Screenshot dialog copies the whole board SVG (`PuzzleTools.puzzleToSvg`),
// so the labels, and under Dark Page the frame, are hidden in that copy by a rule scoped to an SVG that is not `#svgrenderer`, while the page keeps drawing them
// (docs/research/sudokupad-screenshot-tool.md).
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from '../session.mjs'
import { GROUP_ID, LABELS } from './adjustable-grid-labels-fixtures.mjs'

const FILE = 'adjustable-grid-labels.user.js'
const FRAME_ID = `${GROUP_ID}-frame`
const browser = useBrowser()

// The computed `display` of each id in the page, and in the copy `puzzleToSvg` makes, put in the page as a detached-from-the-board inline SVG so that
// its own `<style>` applies the way it does in the rendered screenshot. A missing element reads `absent`.
const displays = (p) => p.evaluate(async ([ids]) => {
  const read = (root, id) => { const el = root.querySelector(`#${id}`); return el ? window.getComputedStyle(el).display : 'absent' }
  const svg = await PuzzleTools.puzzleToSvg({ width: 400, height: 400 })
  const holder = document.createElement('div')
  holder.innerHTML = svg
  document.body.append(holder)
  const copyRoot = holder.querySelector('svg')
  const result = { copyHasId: copyRoot.id, page: {}, copy: {} }
  for (const id of ids) { result.page[id] = read(document, id); result.copy[id] = read(copyRoot, id) }
  holder.remove()
  return result
}, [[GROUP_ID, FRAME_ID]])

describe('Adjustable Grid Labels in SudokuPad\'s screenshot', { concurrency: false }, () => {
  for (const [name, files, frame] of [['a normal page', [FILE], false], ['Dark Page', [FILE, 'dark-page.user.js'], true]]) {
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
