// Takes docs/research/ui-tweaks/marks-sample-vs-board.png (#1653): the sample board in UI Tweaks' Board text section above the real board's first row
// set up the same way (a given, an entered digit, a 9-digit center mark, corner marks with a 4-digit center mark, a cage total, in colors 4, 8, 9, r and 3),
// at Halo size 6 px, Halo strength 85%, Digit size 110% and both mark sizes 120%, with SudokuPad's Large digits and Compact marks on (#1670). Taken at the picture options (live/README.md § The picture options).
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-sample-screenshot.mjs
/* global Framework */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'

const out = new URL('./marks-sample-vs-board.png', import.meta.url).pathname
const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')
const BOARD = puzzleData({ id: 'ui-tweaks-sample', givens: [[0, 0, 5]], metadata: { title: 'sample' }, cages: [{ cells: [[0, 4]], value: '15' }] })

const browser = await chromium.launch()
const { context, p } = await openPage(browser)
await startPuzzle(p)
await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, BOARD)}`, { waitUntil: 'load' })
await startPuzzle(p)
await p.addStyleTag({ content: TAHOMA })
await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
await p.evaluate(() => {
  for (const [key, value] of [['markHalo', 6], ['haloStrength', 85], ['digitSize', 110], ['centerMarkSize', 120], ['cornerMarkSize', 120]]) Framework.setData(`UiTweaks_${key}`, value)
})
await p.evaluate(() => ['largedigits', 'compactmarks'].forEach((name) => Framework.setSetting(name, true)))
await p.addScriptTag({ content: read('ui-tweaks.user.js') })
await p.evaluate(() => {
  const a = Framework.app
  const at = (col) => { a.deselect(); a.select(a.grid.getCell(0, col)) }
  ;['4', '8', '9', 'r', '3'].forEach((key, i) => { at(i); a.act({ type: 'colour', arg: key }) })
  at(1); a.act({ type: 'value', arg: '7' })
  at(2); for (const d of '123456789') a.act({ type: 'candidates', arg: d })
  at(3); for (const d of '4567') a.act({ type: 'candidates', arg: d })
  for (const d of '123') a.act({ type: 'pencilmarks', arg: d })
  a.deselect()
})
const clip = await p.evaluate(() => {
  const r = [0, 4].map((col) => Framework.app.grid.getCell(0, col).elem.getBoundingClientRect())
  return { x: r[0].left, y: r[0].top, width: r[1].right - r[0].left, height: r[0].height }
})
await readyForPicture(p)
const board = await p.screenshot({ clip, animations: 'disabled', caret: 'hide' })
await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
const sample = await p.locator(`${UI_TWEAKS_DIALOG} #ui-tweaks-sample`).screenshot()

// The two beside each other, the sample at the board's width.
const compose = await (await browser.newContext({ viewport: { width: 700, height: 200 }, deviceScaleFactor: 1 })).newPage()
const img = (buffer, label) => `<figure style="margin:0 0 12px"><figcaption style="font:14px sans-serif;margin-bottom:4px">${label}</figcaption><img src="data:image/png;base64,${buffer.toString('base64')}" style="width:${clip.width}px;display:block"></figure>`
await compose.setContent(`<body style="margin:12px;background:#fff">${img(sample, 'Sample board in the dialog')}${img(board, 'Real board, same settings')}</body>`)
await compose.screenshot({ path: out, fullPage: true })
await closeRouted(context)
await browser.close()
