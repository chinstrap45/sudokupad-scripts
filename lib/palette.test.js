'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { loadLib } = require('../test/load-lib.js')

// A palette module loaded against a fake SudokuPad whose color tool is `colour`, and a console that keeps its warnings.
function paletteOn (colour) {
  const warnings = []
  const fakeConsole = { warn: (...args) => warnings.push(args.join(' ')) }
  const lib = loadLib(['palette'], ['palettePages', 'readyColorTool', 'readPalettePages'], { Framework: { app: { tools: { colour } } }, console: fakeConsole })
  return { ...lib, warnings }
}
const BAD_PAGES = { message: 'SudokuPad\'s color palette has no pages of color keys' }

test('palettePages reads no pages with no palette, the pages of a good one, and throws one message for a palette of an unknown shape', () => {
  assert.deepEqual(paletteOn({}).palettePages(), [])
  assert.deepEqual(paletteOn({ palette: { pages: [['a'], ['b']] } }).palettePages(), [['a'], ['b']])
  for (const pages of [undefined, 'oops', [['a'], 'oops']]) assert.throws(() => paletteOn({ palette: { pages } }).palettePages(), BAD_PAGES, JSON.stringify(pages))
})

test('readyColorTool waits on a palette with a page and fails on a bad one with the same message as palettePages', () => {
  assert.equal(paletteOn({}).readyColorTool(), null)
  assert.equal(paletteOn({ palette: { pages: [] } }).readyColorTool(), null)
  const tool = { palette: { pages: [['a']] } }
  assert.equal(paletteOn(tool).readyColorTool(), tool)
  assert.throws(() => paletteOn({ palette: { pages: [['a'], 'oops'] } }).readyColorTool(), BAD_PAGES)
})

test('readPalettePages reports a bad palette once under the script\'s id, as no pages and a note, and says nothing of a good one', () => {
  const bad = paletteOn({ palette: { pages: [['a'], 'oops'] } })
  assert.deepEqual(bad.readPalettePages('some-script'), { pages: [], note: 'SudokuPad\'s color palette has no pages of color keys' })
  assert.deepEqual(bad.warnings, ['some-script: SudokuPad\'s color palette has no pages of color keys'])
  const good = paletteOn({ palette: { pages: [['a']] } })
  assert.deepEqual(good.readPalettePages('some-script'), { pages: [['a']], note: '' })
  assert.deepEqual(good.warnings, [])
})

test('paletteNoteHtml says what a bad palette costs, under one data-role, and is empty for a good palette', () => {
  const { paletteNoteHtml } = loadLib(['palette'], ['paletteNoteHtml'], { Framework: {} })
  assert.equal(paletteNoteHtml('Bad palette', 'the presets are left out'), '<div data-role="palette-note">Bad palette, so the presets are left out.</div>')
  assert.equal(paletteNoteHtml('Bad palette', 'nothing paints', 'x-note'), '<div class="x-note" data-role="palette-note">Bad palette, so nothing paints.</div>')
  assert.equal(paletteNoteHtml('', 'nothing paints', 'x-note'), '')
})
