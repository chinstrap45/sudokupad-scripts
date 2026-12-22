// TEMPORARY probe for #1837: removed before the PR.
/* global Framework, PageTransitionEvent */
import { describe, it } from 'node:test'
import { clickCell } from './board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, startPuzzle } from './page.mjs'
import { CLASSIC_SOLUTION, puzzleData, puzzleIdFor, answerTagManager } from './puzzles.mjs'
import { installAtIdle, useBrowser } from './session.mjs'
import { closeDialogWith } from './settings.mjs'
import { settle } from './settle.mjs'
const browser = useBrowser()
const GIVENS = [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]])
const prog = (p, key) => p.evaluate((k) => { const v = window.localStorage.getItem(k); return v === null ? null : v.length }, key)
const digit = (p) => p.evaluate(() => Framework.app.puzzle.cells.find((c) => c.row === 1 && c.col === 2).propGet('normal'))
describe('probe 1837', () => {
  it('reload keeps a typed digit', async () => {
    const rows = []
    for (let i = 0; i < 15; i++) {
      const context = await browser().newContext(PICTURE_CONTEXT)
      try {
        const { p } = await newPage(context)
        await answerTagManager(p)
        await installAtIdle(p, ['puzzle-history.user.js', 'text-anywhere.user.js'])
        await gotoPuzzle(p)
        const id = await puzzleIdFor(p, puzzleData({ id: 'history-first' }))
        await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
        await startPuzzle(p)
        await clickCell(p, 1, 2)
        await p.keyboard.press('5')
        const before = await prog(p, 'progress_history-first')
        await p.reload({ waitUntil: 'load' })
        const after = await prog(p, 'progress_history-first')
        await startPuzzle(p)
        const d = await settle(() => digit(p), '5', 4000)
        const later = await prog(p, 'progress_history-first')
        rows.push({ i, before, after, d: d ?? null, later })
      } finally { await context.close() }
    }
    console.log('PROBE-A', JSON.stringify(rows))
  })
  it('a second page sees the solved dialog', async () => {
    const rows = []
    for (let i = 0; i < 10; i++) {
      const context = await browser().newContext(PICTURE_CONTEXT)
      try {
        const { p } = await newPage(context)
        await answerTagManager(p)
        await installAtIdle(p, ['puzzle-history.user.js'])
        await gotoPuzzle(p)
        const id = await puzzleIdFor(p, puzzleData({ id: 'history-solve', givens: GIVENS, metadata: { title: 'Nearly solved', author: 'Sol', solution: CLASSIC_SOLUTION } }))
        await p.goto(`https://sudokupad.app/${id}`, { waitUntil: 'load' })
        await startPuzzle(p)
        await clickCell(p, 0, 2)
        await p.keyboard.press(CLASSIC_SOLUTION[2])
        await p.locator('.dialog', { hasText: 'You solved the puzzle!' }).waitFor()
        await closeDialogWith(p, 'OK', '.dialog')
        await p.evaluate(() => { Framework.app.puzzle.saveProgress(true); window.dispatchEvent(new PageTransitionEvent('pagehide')) })
        const saved = await prog(p, 'progress_history-solve')
        const { p: late } = await newPage(p.context())
        await answerTagManager(late)
        await late.goto(p.url(), { waitUntil: 'load' })
        const t0 = Date.now()
        let shown = true
        try { await late.locator('.dialog', { hasText: 'already solved this puzzle' }).waitFor({ timeout: 10000 }) } catch { shown = false }
        const text = shown ? '' : (await late.evaluate(() => document.body.innerText.slice(0, 200)))
        rows.push({ i, saved, lateSees: await prog(late, 'progress_history-solve'), shown, ms: Date.now() - t0, text })
      } finally { await context.close() }
    }
    console.log('PROBE-B', JSON.stringify(rows))
  })
})
