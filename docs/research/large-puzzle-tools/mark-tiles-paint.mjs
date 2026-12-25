/* global Framework, requestAnimationFrame, performance */
// Paint time of a selection, a mark and an undo on a made-up 48x48 grid with about 1,800 cells marked, with Large Puzzle Tools' Speed fixes on (mark tiles) and off.
// Run from the repo root: `node docs/research/large-puzzle-tools/mark-tiles-paint.mjs`. Headless Chromium, software drawing: compare the two columns with each other, not with a limit.
// Paint is the summed duration of the trace's `Paint` events from the action to two frames later; wait is the time to those two frames.
import { chromium } from 'playwright'
import { addScripts, openWith } from '../../../live/session.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { startPuzzle } from '../../../live/page.mjs'

const SIDE = 48
const REPEATS = 15
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

async function measure (on) {
  const browser = await chromium.launch()
  const { context, p } = await openWith(browser, [], { seed: (page) => page.addInitScript((off) => { if (window.location.hostname === 'sudokupad.app' && off) window.localStorage.setItem('svencodes_LargePuzzleTools_speedFixes', 'false') }, !on) })
  try {
    await answerTagManager(p)
    const data = puzzleData({ id: 'mark-tiles-paint', rows: SIDE, cols: SIDE, boxRows: 6, boxCols: 8, givens: [[0, 0, 1]], metadata: { title: 'mark tiles paint' } })
    await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, data)}`, { waitUntil: 'load' })
    await startPuzzle(p)
    await addScripts(p, ['large-puzzle-tools.user.js'])
    await p.evaluate(() => {
      const { app } = Framework
      const empty = app.puzzle.cells.filter((c) => !c.given)
      for (let i = 0; i < 1800; i++) { app.deselect(); app.select(empty[(i * 13) % empty.length]); app.act({ type: i % 2 ? 'pencilmarks' : 'candidates', arg: String(1 + (i % 9)) }); if (i % 3 === 0) app.act({ type: 'pencilmarks', arg: String(1 + ((i + 4) % 9)) }) }
      app.deselect()
    })
    await p.waitForTimeout(1500)
    const cdp = await context.newCDPSession(p)
    const run = async (act) => {
      const paints = []
      const waits = []
      for (let i = 0; i < REPEATS; i++) {
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['devtools.timeline'] }, transferMode: 'ReturnAsStream' })
        const stream = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
        const wait = await p.evaluate(async ([action, n]) => {
          const t0 = performance.now()
          // eslint-disable-next-line no-new-func
          new Function('n', action)(n)
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
          return performance.now() - t0
        }, [act, i])
        await cdp.send('Tracing.end')
        const { stream: handle } = await stream
        let text = ''
        for (;;) { const { data, eof } = await cdp.send('IO.read', { handle }); text += data; if (eof) break }
        const events = JSON.parse(text).traceEvents ?? JSON.parse(text)
        paints.push(events.filter((e) => e.name === 'Paint' && e.ph === 'X').reduce((sum, e) => sum + e.dur / 1000, 0))
        waits.push(wait)
      }
      return { paint: Number(median(paints).toFixed(1)), wait: Number(median(waits).toFixed(1)) }
    }
    const pick = 'const { app } = Framework; const cells = app.puzzle.cells.filter((c) => !c.given); app.deselect(); app.select(cells[(n * 97 + 5) % cells.length]);'
    const out = {}
    out.selection = await run(pick)
    out.mark = await run(`${pick} app.act({ type: 'pencilmarks', arg: '9' })`)
    out.undo = await run('Framework.app.act({ type: \'undo\' })')
    out.tiles = await p.evaluate(() => document.querySelectorAll('#large-puzzle-tools-tiles > svg').length)
    return out
  } finally {
    await context.close()
    await browser.close()
  }
}

console.log(JSON.stringify({ on: await measure(true), off: await measure(false) }, null, 1))
