// Takes the pictures of UI Tweaks' Halo size (#1645) in docs/research/ui-tweaks/: marks-halo-<size>-page-<n>.png for each size on
// each of SudokuPad's three palette pages, all 27 cell colors (nine colors a page, one per row, four center marks of 6, 7, 8 and 9 digits and a corner mark of nine
// digits after them), laid out as docs/research/center-marks-on-colored-cells/center-marks-on-colored-cells.mjs does, and
// marks-halo-dark-page.png, the 6 px halo under Dark Page on the first page. Pictures are taken at the picture options (live/README.md § The picture options).
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-marks-screenshot.mjs
/* global Framework */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'

const HERE = new URL('./', import.meta.url).pathname
const SIZES = [2, 4, 6, 8, 10, 12]
const COUNTS = ['124689', '1246789', '12456789', '123456789']
const PAGES = [[...'123456789'], [...'bcdefghij'], [...'lmnopqrst']]
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')

async function take (browser, { size, keys, dark = false, path }) {
  const { context, p } = await openPage(browser, {
    seed: dark ? (page) => page.addInitScript(() => window.localStorage.setItem('svencodes_DarkPage_color', JSON.stringify('#121212'))) : undefined
  })
  await startPuzzle(p)
  // The recorded puzzle has givens in these cells, so the board is an empty one.
  const id = await puzzleIdFor(p, puzzleData({ id: 'ui-tweaks-marks' }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: TAHOMA })
  await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
  if (size) await p.evaluate((value) => Framework.setData('UiTweaks_markHalo', value), size)
  await p.addScriptTag({ content: read('ui-tweaks.user.js') })
  if (dark) await p.addScriptTag({ content: read('dark-page.user.js') })
  await p.evaluate(({ keys, counts }) => {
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
    const b = at(8, 3)
    return { x: a.left, y: a.top, width: b.right - a.left, height: b.bottom - a.top }
  })
  await readyForPicture(p)
  await p.screenshot({ path, clip, animations: 'disabled', caret: 'hide' })
  await closeRouted(context)
}

const browser = await chromium.launch()
for (const size of SIZES) {
  for (const [i, keys] of PAGES.entries()) await take(browser, { size, keys, path: `${HERE}marks-halo-${size}-page-${i + 1}.png` })
}
await take(browser, { size: 6, keys: PAGES[0], dark: true, path: `${HERE}marks-halo-dark-page.png` })
await browser.close()
