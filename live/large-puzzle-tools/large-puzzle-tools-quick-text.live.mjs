/* global Framework, SVGGraphicsElement */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { addScripts, openWith, useBrowser } from '../session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'
import { settle } from '../settle.mjs'

const SCRIPT_FILE = 'large-puzzle-tools.user.js'
const browser = useBrowser()

// Made up: a 9x9, under the size that gets mark tiles, with a cage whose label is wider than SudokuPad lets it be.
const PUZZLE = puzzleData({
  id: 'quick-text',
  givens: [[0, 0, 5]],
  cages: [{ cells: [[2, 2], [2, 3]], value: 'a label far too long for its cage' }, { cells: [[5, 5], [5, 6]], value: '12' }],
  metadata: { title: 'quick text' }
})

async function open (on) {
  const opened = await openWith(browser(), [], {
    seed: (p) => p.addInitScript((off) => {
      if (window.location.hostname === 'sudokupad.app' && off) window.localStorage.setItem('svencodes_LargePuzzleTools_speedFixes', 'false')
    }, !on)
  })
  const { p } = opened
  await answerTagManager(p)
  const stockText = () => p.evaluate(() => Framework.app.svgRenderer.renderText.toString().includes('getBBox'))
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, PUZZLE)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await addScripts(p, [SCRIPT_FILE])
  assert.equal(await settle(stockText, false), false, 'the script wrapped the text drawing')
  return opened
}

// Marks every empty cell and draws the cages again, then reads the texts the board holds, how many marks were measured, and any text left with its own `getBBox`.
const draw = (p) => p.evaluate(() => {
  const { app } = Framework
  const { getBBox } = SVGGraphicsElement.prototype
  const measured = { marks: 0, labels: 0 }
  SVGGraphicsElement.prototype.getBBox = function () {
    if (this.tagName === 'text') measured[this.closest('#cell-pencilmarks, #cell-candidates, #cell-values') ? 'marks' : 'labels']++
    return getBBox.call(this)
  }
  try {
    app.select(app.puzzle.cells.filter((cell) => !cell.given))
    app.act({ type: 'pencilmarks', arg: '1' })
    app.act({ type: 'candidates', arg: '2' })
    for (const options of [
      { target: 'overlay', center: [4, 4], width: 1, height: 1, fontSize: 14, text: 'wider than this', maxWidth: 20 },
      { target: 'overlay', center: [6, 6], width: 1, height: 1, fontSize: 14, text: 'on a colour', backgroundColor: '#ff0' }
    ]) app.svgRenderer.renderText(options)
  } finally {
    SVGGraphicsElement.prototype.getBBox = getBBox
  }
  const texts = [...document.querySelectorAll('#svgrenderer text')]
  const drawn = [...document.querySelectorAll('#svgrenderer text, #svgrenderer #overlay rect, #svgrenderer #cages rect')].map((e) => e.outerHTML)
  return { drawn, measured, changed: texts.filter((e) => Object.hasOwn(e, 'getBBox')).length, marks: document.querySelectorAll('#cell-pencilmarks text, #cell-candidates text').length }
})

describe('Large Puzzle Tools: quick text', { concurrency: true }, () => {
  it('no mark is measured, the texts that need a size still are, and the board holds what SudokuPad draws', async () => {
    const [fast, stock] = await Promise.all([true, false].map(async (on) => {
      const { context, p, errors } = await open(on)
      try {
        const got = await draw(p)
        assert.deepEqual(errors, [])
        return got
      } finally { await context.close() }
    }))
    assert.equal(stock.marks, 160, 'a corner and a center mark in each empty cell')
    assert.ok(stock.measured.marks >= 160, `SudokuPad measures each mark (${stock.measured.marks})`)
    assert.equal(fast.measured.marks, 0, 'no mark is measured')
    assert.equal(fast.measured.labels, stock.measured.labels, 'the texts with a width or a background are measured as before')
    assert.equal(fast.changed, 0, 'every text has the browser\'s own getBBox again')
    assert.ok(stock.drawn.some((html) => html.includes('textLength')), 'a text was squeezed')
    assert.ok(stock.drawn.some((html) => html.includes('#ff0')), 'a background was drawn')
    assert.deepEqual(fast.drawn, stock.drawn)
  })
})
