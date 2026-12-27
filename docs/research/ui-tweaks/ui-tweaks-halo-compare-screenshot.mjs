// Takes marks-halo-compare.png, the first slide of UI Tweaks' slideshow: one box of nine cell colors holding digits and pencil marks, without the halo and with it
// at 4 px, side by side. Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-halo-compare-screenshot.mjs
/* global Framework */
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { closeRouted } from '../../../live/cache.mjs'
import { openPage, readyForPicture, startPuzzle } from '../../../live/page.mjs'
import { puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'

const HERE = new URL('./', import.meta.url).pathname
// SudokuPad's board font is Tahoma, which headless Chromium on Linux does not have; Windows' own files are read from WSL.
const TAHOMA = [['tahoma.ttf', 400], ['tahomabd.ttf', 700]].map(([file, weight]) =>
  `@font-face { font-family: Tahoma; font-weight: ${weight}; src: url(data:font/ttf;base64,${readFileSync(`/mnt/c/Windows/Fonts/${file}`, 'base64')}); }`).join('')
// Each cell of the box: its color key, then a digit, or its center and corner marks.
const CELLS = [
  { color: '3', center: '247' }, { color: 'b', digit: '5' }, { color: '5', corner: '16' },
  { color: 'd', digit: '8' }, { color: '7', center: '24', corner: '1' }, { color: 'h', center: '679' },
  { color: 'm', corner: '17' }, { color: '2', center: '29' }, { color: '9', digit: '3' }
]
const ZOOM = 2

async function box (browser, halo) {
  const { context, p } = await openPage(browser)
  await startPuzzle(p)
  const id = await puzzleIdFor(p, puzzleData({ id: 'ui-tweaks-halo-compare' }))
  await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: TAHOMA })
  await p.evaluate(() => Promise.all(['400', '700'].map((weight) => document.fonts.load(`${weight} 12px Tahoma`))))
  if (halo) {
    await p.evaluate(() => Framework.setData('UiTweaks_markHalo', 4))
    await p.addScriptTag({ content: readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8') })
  }
  await p.evaluate((cells) => {
    const a = Framework.app
    cells.forEach(({ color, digit, center = '', corner = '' }, i) => {
      a.deselect()
      a.select(a.grid.getCell(3 + Math.floor(i / 3), 3 + i % 3))
      a.act({ type: 'colour', arg: color })
      if (digit) a.act({ type: 'value', arg: digit })
      for (const mark of center) a.act({ type: 'candidates', arg: mark })
      for (const mark of corner) a.act({ type: 'pencilmarks', arg: mark })
    })
    a.deselect()
  }, CELLS)
  await readyForPicture(p)
  // The board is SVG, so the page's own zoom draws the box larger and still sharp.
  const cdp = await context.newCDPSession(p)
  const clip = await p.evaluate(() => {
    const at = (row, col) => Framework.app.grid.getCell(row, col).elem.getBoundingClientRect()
    const a = at(3, 3)
    const b = at(5, 5)
    return { x: a.left - 2, y: a.top - 2, width: b.right - a.left + 4, height: b.bottom - a.top + 4 }
  })
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: ZOOM } })
  await closeRouted(context)
  return data
}

const browser = await chromium.launch()
const [without, withHalo] = await Promise.all([box(browser, false), box(browser, true)])
const page = await browser.newPage({ viewport: { width: 960, height: 510 } })
await page.setContent(`<style>
  body { margin: 0; width: 960px; background: #fff; display: flex; gap: 32px; justify-content: center; font: 600 24px "Segoe UI", system-ui, sans-serif; color: #444; }
  figure { margin: 0; padding: 16px 0 20px; text-align: center; } img { display: block; width: 428px; margin-top: 12px; }
</style><figure>Without<img src="data:image/png;base64,${without}"></figure><figure>With the halo<img src="data:image/png;base64,${withHalo}"></figure>`)
await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())))
await page.locator('body').screenshot({ path: `${HERE}marks-halo-compare.png` })
await browser.close()
