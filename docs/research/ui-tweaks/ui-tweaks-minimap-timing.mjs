// Times one redraw of UI Tweaks' minimap (#1711) on a made-up board of the size given (default 60 by 60): the time from an entry to the picture drawn,
// the parts of it (SudokuPad's own SVG, the board's bounds, drawing the image) and the longest task the page was blocked for (the Long Tasks API reports a task past 50 ms).
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-minimap-timing.mjs [size]
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { enter } from '../../../live/board.mjs'

const size = Number(process.argv[2] ?? 60)
const script = readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8')
const givens = Array.from({ length: size * 6 }, (_, i) => [(i * 7) % size, (i * 11 + Math.floor(i / size)) % size, (i % 9) + 1])
const data = puzzleData({ id: `ui-tweaks-minimap-timing-${size}`, rows: size, cols: size, boxRows: 3, boxCols: 3, givens })

const browser = await chromium.launch()
const { context, p } = await openPage(browser, {
  contextOptions: { viewport: { width: 1200, height: 900 } },
  seed: (page) => page.addInitScript(() => {
    if (window.location.hostname !== 'sudokupad.app') return
    window.localStorage.setItem('svencodes_UiTweaks_minimap', 'true')
    window.localStorage.setItem('svencodes_UiTweaks_minimapAsked', 'true')
  })
})
await answerTagManager(p)
await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, data)}`, { waitUntil: 'load' })
await startPuzzle(p)
await p.addScriptTag({ content: script })
await p.evaluate(() => Framework.setSetting('largepuzzle', true))
await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
const box = await p.locator('#board').boundingBox()
await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
for (let i = 0; i < 12; i++) await p.mouse.wheel(0, -100)
await p.locator('#ui-tweaks-minimap canvas').waitFor({ state: 'visible' })
await p.waitForTimeout(3000)

await p.evaluate(() => {
  const marks = window.__timing = { svg: 0, bounds: 0, draw: 0, start: 0, end: 0, longest: 0, draws: 0 }
  const timed = (owner, name, key) => {
    const stock = owner[name]
    owner[name] = function (...args) {
      const t0 = performance.now()
      const result = stock.apply(this, args)
      if (result && typeof result.then === 'function') return result.then((value) => { marks[key] += performance.now() - t0; return value })
      marks[key] += performance.now() - t0
      return result
    }
  }
  timed(PuzzleTools, 'puzzleToSvg', 'svg')
  timed(SVGGraphicsElement.prototype, 'getBBox', 'bounds')
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    const t0 = performance.now()
    drawImage.apply(this, args)
    if (this.canvas.closest?.('#ui-tweaks-minimap')) { marks.draw += performance.now() - t0; marks.end = performance.now(); marks.draws++ }
  }
  new PerformanceObserver((list) => { for (const entry of list.getEntries()) marks.longest = Math.max(marks.longest, entry.duration) }).observe({ entryTypes: ['longtask'] })
  const start = Framework.app.puzzle.on ? null : null
  void start
})
const results = []
for (let i = 0; i < 5; i++) {
  await p.evaluate(() => { Object.assign(window.__timing, { svg: 0, bounds: 0, draw: 0, end: 0, longest: 0, draws: 0 }) })
  const t0 = await p.evaluate(() => performance.now())
  await enter(p, 1 + i, 2 + i, String(i + 1))
  await p.waitForFunction(() => window.__timing.draws > 0, null, { timeout: 30000 })
  results.push({ ...await p.evaluate((from) => ({ ...window.__timing, total: window.__timing.end - from }), t0) })
  await p.waitForTimeout(500)
}
const round = (n) => Math.round(n)
console.log(`${size} by ${size}: ${size * size} cells`)
for (const r of results) console.log(`entry to picture ${round(r.total)} ms (includes the entry itself and Playwright's round trip), SudokuPad's SVG ${round(r.svg)} ms, bounds ${round(r.bounds)} ms, drawImage ${round(r.draw)} ms, longest task over 50 ms ${round(r.longest)} ms`)
await context.close()
await browser.close()
