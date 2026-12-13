// Takes the pictures of UI Tweaks' Halo size and Halo strength (#1645, #1651) in docs/research/ui-tweaks/: marks-halo-<size>-page-<n>.png for each size (at 70%) on
// each of SudokuPad's three palette pages, all 27 cell colors (nine colors a page, one per row, four center marks of 6, 7, 8 and 9 digits and a corner mark of nine
// digits after them), laid out as docs/research/center-marks-on-colored-cells/center-marks-on-colored-cells.mjs does, and
// marks-halo-strength-<percent>-page-1.png, each strength at 4 px on the first page, marks-halo-board-<size>.png and marks-halo-board-strength-<percent>.png, the same
// sizes and strengths on a puzzle with cages, an overlay and an underlay carrying text, and marks-halo-dark-page.png, the 6 px halo under Dark Page on the first page. Pictures are taken at the picture options (live/README.md § The picture options).
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-marks-screenshot.mjs
/* global Framework */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'

const HERE = new URL('./', import.meta.url).pathname
const SIZES = [2, 4, 6, 8]
const STRENGTHS = [50, 70, 85, 100]
const COUNTS = ['124689', '1246789', '12456789', '123456789']
const PAGES = [[...'123456789'], [...'bcdefghij'], [...'lmnopqrst']]
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')

// Cages with totals, a given, an overlay and an underlay with text, and colored cells holding entered digits and marks.
const BOARD = puzzleData({
  id: 'ui-tweaks-board-text',
  givens: [[0, 0, 5], [4, 4, 3], [8, 8, 9]],
  metadata: { title: 'board text' },
  cages: [{ cells: [[0, 1], [0, 2]], value: '12' }, { cells: [[1, 0], [1, 1], [2, 1]], value: '15' }, { cells: [[3, 3], [3, 4]], value: '9' }, { cells: [[5, 5], [5, 6], [6, 6]], value: '21' }],
  overlays: [{ center: [2, 5], width: 0.8, height: 0.8, rounded: true, backgroundColor: '#ffffff', borderColor: '#000000', borderThickness: 1, text: '7', fontSize: 16, color: '#000000' }],
  underlays: [{ center: [6, 2], width: 0.8, height: 0.8, backgroundColor: '#cccccc', borderColor: '#cccccc', borderThickness: 1, text: '9', fontSize: 16, color: '#000000' }]
})
const BOARD_COLORS = [[0, 1, 'b'], [1, 1, 'd'], [3, 3, 'f'], [3, 4, 'h'], [4, 5, 'm'], [5, 6, 'p'], [6, 2, '2'], [2, 5, '5'], [6, 6, '7']]

async function take (browser, { size, strength, keys, dark = false, board = false, path }) {
  const { context, p } = await openPage(browser, {
    seed: dark ? (page) => page.addInitScript(() => window.localStorage.setItem('svencodes_DarkPage_color', JSON.stringify('#121212'))) : undefined
  })
  await startPuzzle(p)
  // The recorded puzzle has givens in these cells, so the board is an empty one.
  const id = await puzzleIdFor(p, board ? BOARD : puzzleData({ id: 'ui-tweaks-marks' }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: TAHOMA })
  await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
  if (size) await p.evaluate((value) => Framework.setData('UiTweaks_markHalo', value), size)
  if (strength) await p.evaluate((value) => Framework.setData('UiTweaks_haloStrength', value), strength)
  await p.addScriptTag({ content: read('ui-tweaks.user.js') })
  if (dark) await p.addScriptTag({ content: read('dark-page.user.js') })
  if (board) {
    await p.evaluate((colors) => {
      const a = Framework.app
      for (const [r, c, key] of colors) {
        a.deselect()
        a.select(a.grid.getCell(r, c))
        a.act({ type: 'colour', arg: key })
      }
      for (const [r, c, digits] of [[0, 1, '15'], [1, 1, '3'], [3, 3, '246'], [4, 5, '48'], [6, 2, '9']]) {
        a.deselect()
        a.select(a.grid.getCell(r, c))
        for (const digit of digits) a.act({ type: 'candidates', arg: digit })
        a.act({ type: 'pencilmarks', arg: '1' })
        a.act({ type: 'pencilmarks', arg: '7' })
      }
      for (const [r, c, digit] of [[3, 4, '8'], [5, 6, '2'], [2, 5, '6']]) {
        a.deselect()
        a.select(a.grid.getCell(r, c))
        a.act({ type: 'value', arg: digit })
      }
      a.deselect()
    }, BOARD_COLORS)
  } else await p.evaluate(({ keys, counts }) => {
    const a = Framework.app
    if (!Framework.getSetting('multicolour')) throw new Error('the multicolour setting is off')
    keys.forEach((key, r) => {
      counts.forEach((digits, c) => {
        a.deselect()
        a.select(a.grid.getCell(r, c))
        a.act({ type: 'colour', arg: key })
        for (const digit of digits) a.act({ type: 'candidates', arg: digit })
        for (const digit of '123456789'.slice(0, c + 6)) a.act({ type: 'pencilmarks', arg: digit })
      })
    })
    a.deselect()
  }, { keys, counts: COUNTS })
  const clip = await p.evaluate(() => {
    const at = (row, col) => Framework.app.grid.getCell(row, col).elem.getBoundingClientRect()
    const a = at(0, 0)
    const b = board ? at(8, 8) : at(8, 3)
    return { x: a.left, y: a.top, width: b.right - a.left, height: b.bottom - a.top }
  })
  await readyForPicture(p)
  await p.screenshot({ path, clip, animations: 'disabled', caret: 'hide' })
  await closeRouted(context)
}

const browser = await chromium.launch()
for (const size of SIZES) {
  for (const [i, keys] of PAGES.entries()) await take(browser, { size, keys, path: `${HERE}marks-halo-${size}-page-${i + 1}.png` })
  await take(browser, { size, board: true, path: `${HERE}marks-halo-board-${size}.png` })
}
for (const strength of STRENGTHS) {
  await take(browser, { size: 4, strength, keys: PAGES[0], path: `${HERE}marks-halo-strength-${strength}-page-1.png` })
  await take(browser, { size: 4, strength, board: true, path: `${HERE}marks-halo-board-strength-${strength}.png` })
}
await take(browser, { size: 6, keys: PAGES[0], dark: true, path: `${HERE}marks-halo-dark-page.png` })
await browser.close()
