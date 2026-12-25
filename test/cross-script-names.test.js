'use strict'
require('./fake-page-storage.js')
const test = require('node:test')
const assert = require('node:assert/strict')
const { scriptFiles, scriptSource } = require('../script-registry.js')
const darkPage = require('../src/dark-page/dark-page.js')
const autoColorCells = require('../src/auto-color-cells/auto-color-cells.js')
const penToolExtras = require('../src/pen-tool-extras/pen-tool-extras.js')
const textAnywhere = require('../src/text-anywhere/text-anywhere.js')
const autoRulesResizer = require('../src/auto-rules-resizer/auto-rules-resizer.js')
const adjustableGridLabels = require('../src/adjustable-grid-labels/adjustable-grid-labels.js')
const { DARK_PAGE_COLOR_VAR } = require('../lib/page-style-watch.js')
const { pastedSettings } = require('../lib/settings-dialog.js')

// Each side names the class, id or variable itself; a rename on either side alone turns one of these red.

test('a pasted copy of any script\'s settings is named for that script by the shared dialog', () => {
  const readers = { Other_key: (data) => data }
  for (const file of scriptFiles()) {
    const script = require(`../${file}`)
    const name = /^\/\/ @name +(.+)$/m.exec(scriptSource(file))[1].replace('SudokuPad ', '').trim()
    for (const key of Object.keys(script.READERS)) {
      assert.equal(pastedSettings(JSON.stringify({ [key]: 1 }), readers).from, name, `${file}: ${key}`)
    }
  }
})

const darkCss = darkPage.buildCss(darkPage.DEFAULT_COLOR)

test('Dark Page darkens Auto Color Cells\' Off chips by the ids and roles Auto Color Cells draws them with', () => {
  const html = autoColorCells.iconHtml('off', [{ digit: '1', cellKey: '1' }], () => '#f00')
  assert.ok(html.includes('data-role="switch" data-on="false"'), html)
  // The state sits on the icon, an ancestor of the chips, so Dark Page's rule needs no `:has()`.
  assert.ok(html.startsWith('<div class="icon" data-on="false"'), html)
  assert.ok(html.includes('data-role="chips"'), html)
  assert.ok(html.includes('fill="none"'), html)
  const offChips = `#${darkPage.CHIP_BUTTON_ID} .icon[data-on="false"] [data-role="chips"]`
  assert.ok(darkCss.includes(`${offChips} rect:not([fill="none"])`), 'no Off chips cell-fill rule excluding the fill="none" outline in Dark Page\'s CSS')
  assert.ok(darkCss.includes(`${offChips} text`), 'no Off chips digit-fill rule in Dark Page\'s CSS')
  assert.equal(autoColorCells.BUTTON, `#${darkPage.CHIP_BUTTON_ID}`)
})

test('Dark Page styles the Pen Tool Extras tray by the class Pen Tool Extras gives it', () => {
  assert.equal(darkPage.PEN_TOOL_EXTRAS_TRAY_CLASS, penToolExtras.TRAY_CLASS)
  assert.ok(darkCss.includes(`.${penToolExtras.TRAY_CLASS}`), `no .${penToolExtras.TRAY_CLASS} rule in Dark Page's CSS`)
})

test('Dark Page styles the Text Anywhere tray by the class Text Anywhere gives it', () => {
  assert.equal(darkPage.TEXT_ANYWHERE_TRAY_CLASS, textAnywhere.TRAY_CLASS)
  assert.ok(darkCss.includes(`.${textAnywhere.TRAY_CLASS}`), `no .${textAnywhere.TRAY_CLASS} rule in Dark Page's CSS`)
})

test('Dark Page styles the Auto Rules Resizer font bar by the id Auto Rules Resizer gives it', () => {
  assert.equal(darkPage.RULES_FONT_BAR_ID, autoRulesResizer.FONT_BAR_ID)
  assert.ok(darkCss.includes(`#${autoRulesResizer.FONT_BAR_ID} `), `no #${autoRulesResizer.FONT_BAR_ID} rule in Dark Page's CSS`)
})

test('Text Anywhere backs a note off the board with the page color variable Dark Page sets', () => {
  assert.ok(darkCss.includes(`${DARK_PAGE_COLOR_VAR}: `), `Dark Page's CSS sets no ${DARK_PAGE_COLOR_VAR}`)
  const board = { left: 100, right: 500, top: 100, bottom: 500 }
  assert.ok(textAnywhere.noteBackdrop([99, 300], board).startsWith(`var(${DARK_PAGE_COLOR_VAR}, `), 'an off-board note\'s backdrop reads Dark Page\'s variable')
})

test('Adjustable Grid Labels reads Dark Page\'s page color variable by the name Dark Page sets', () => {
  assert.ok(darkCss.includes(`${DARK_PAGE_COLOR_VAR}: `), `Dark Page's CSS sets no ${DARK_PAGE_COLOR_VAR}`)
  assert.ok(adjustableGridLabels.buildCss(adjustableGridLabels.DEFAULT_SETTINGS, true).includes(`var(${DARK_PAGE_COLOR_VAR})`))
})

test('Adjustable Grid Labels\' frame paints Dark Page\'s board box in its page color by a rule more specific than Dark Page\'s own, and leaves its hole the box\'s light color', () => {
  const lightBox = 'var(--body-bg)'
  assert.ok(darkCss.includes(`${darkPage.PAGE} #${darkPage.BOARD_ID} { background-color: ${lightBox} !important }`), 'Dark Page no longer paints the box with --body-bg')
  const css = adjustableGridLabels.buildCss(adjustableGridLabels.DEFAULT_SETTINGS, true)
  assert.ok(css.includes(`#${adjustableGridLabels.FRAME_ID} { fill: ${lightBox};`), 'the hole is not the box\'s own light color')
  const rule = css.split('\n').find((line) => line.includes(`background-color: var(${DARK_PAGE_COLOR_VAR})`))
  assert.match(rule, new RegExp(`^html body #${darkPage.BOARD_ID}\\.${adjustableGridLabels.FRAMED_CLASS}:not\\(#${adjustableGridLabels.GROUP_ID}\\) \\{`), 'the box rule is more specific than Dark Page\'s (two ids, a class and two types against two ids and one type)')
})

test('Dark Page keeps its button borders off the Text Anywhere tool by the tool name Text Anywhere registers', () => {
  assert.ok(darkCss.includes(`:not(.tool-${textAnywhere.TOOL_NAME})`), `no :not(.tool-${textAnywhere.TOOL_NAME}) in Dark Page's CSS`)
})

test('Adjustable Grid Labels\' icon numbers on a dark page are Dark Page\'s button face', () => {
  const face = darkCss.split('\n').find((line) => line.includes('.controls-aux button:not(.selected)')).match(/background-color: (#[0-9a-f]{6})/)[1]
  assert.equal(face, adjustableGridLabels.ICON_INK_ON_DARK)
})
