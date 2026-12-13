// Takes the pictures of UI Tweaks' Center mark size and Corner mark size (#1646) in docs/research/ui-tweaks/: marks-size-<percent>.png for
// each step, one cell with a 9-digit center mark and 8 corner marks, both at that step, so any overlap shows. Taken at the picture options
// (live/README.md § The picture options).
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-mark-sizes-screenshot.mjs
/* global Framework */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'

const HERE = new URL('./', import.meta.url).pathname
const SIZES = [100, 110, 120, 130, 140, 150]
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')

async function take (browser, size) {
  const { context, p } = await openPage(browser)
  await startPuzzle(p)
  // The recorded puzzle has givens in some cells, so the board is an empty one.
  const id = await puzzleIdFor(p, puzzleData({ id: 'ui-tweaks-mark-sizes' }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: TAHOMA })
  await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
  await p.evaluate((value) => { Framework.setData('UiTweaks_centerMarkSize', value); Framework.setData('UiTweaks_cornerMarkSize', value) }, size)
  await p.addScriptTag({ content: read('ui-tweaks.user.js') })
  await p.evaluate(() => {
    const a = Framework.app
    a.select(a.grid.getCell(0, 0))
    for (const digit of '123456789') a.act({ type: 'candidates', arg: digit })
    for (const digit of '12345678') a.act({ type: 'pencilmarks', arg: digit })
    a.deselect()
  })
  const clip = await p.evaluate(() => {
    const r = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect()
    return { x: r.left - 6, y: r.top - 6, width: r.width + 12, height: r.height + 12 }
  })
  await readyForPicture(p)
  await p.screenshot({ path: `${HERE}marks-size-${size}.png`, clip, animations: 'disabled', caret: 'hide' })
  await closeRouted(context)
}

const browser = await chromium.launch()
for (const size of SIZES) await take(browser, size)
await browser.close()
