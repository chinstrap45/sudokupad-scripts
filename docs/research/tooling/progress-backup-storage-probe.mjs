// Measures what one Tampermonkey script can keep with GM_setValue, for the note progress-backup-storage-limit.md. It takes the size of
// a saved progress from a synthetic full solve of the recorded puzzle, then installs a probe script into a real Tampermonkey that writes
// values of that size in batches, reloading between batches and reading every value back.
// Run from the repo root: node docs/research/tooling/progress-backup-storage-probe.mjs [puzzles per batch] [batches]
import { chromium } from 'playwright'
import { gridPoint } from '../../../live/board.mjs'
import { closeRouted } from '../../../live/cache.mjs'
import { gotoPuzzle, newPage, openPage, startPuzzle } from '../../../live/page.mjs'
import { installScript, launchTampermonkey, serveFiles } from '../../../live/tampermonkey/tampermonkey.mjs'

const BATCH = Number(process.argv[2] ?? 1000)
const BATCHES = Number(process.argv[3] ?? 10)

// Each cell picked, given four centre marks and then a digit, with every fifth cell's digit undone and typed again.
async function solveSize () {
  const browser = await chromium.launch()
  const { p } = await openPage(browser)
  await startPuzzle(p)
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const [x, y] = await gridPoint(p, [row + 0.5, col + 0.5])
      await p.mouse.click(x, y)
      for (const mark of '1357') await p.keyboard.press(`Control+${mark}`)
      await p.keyboard.press(String((col + row * 3) % 9 + 1))
      if ((row * 9 + col) % 5 === 0) {
        await p.keyboard.press('Control+z')
        await p.keyboard.press('5')
      }
    }
  }
  const size = await p.evaluate(() => {
    Framework.app.puzzle.saveProgress(true)
    return window.localStorage.getItem(`progress_${Framework.app.puzzle.puzzleId}`).length
  })
  await browser.close()
  return size
}

const probeScript = `// ==UserScript==
// @name         Storage probe
// @namespace    probe
// @version      1.0
// @match        https://sudokupad.app/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// ==/UserScript==
document.addEventListener('probe', (event) => {
  const { from, count, size } = JSON.parse(event.detail)
  const out = {}
  try {
    const started = performance.now()
    for (let i = from; i < from + count; i++) {
      // Text that differs in every value, so no layer can store it once.
      let text = 'p' + i + ':'
      while (text.length < size) text += Math.random().toString(36).slice(2)
      GM_setValue('progress_' + i, { v: 0, data: { text: text.slice(0, size), time: i } })
    }
    out.writeMs = Math.round(performance.now() - started)
  } catch (error) {
    out.error = String(error)
  }
  document.documentElement.dataset.probe = JSON.stringify(out)
})
document.addEventListener('probe-read', (event) => {
  const { size } = JSON.parse(event.detail)
  const started = performance.now()
  const keys = GM_listValues()
  let good = 0
  for (const key of keys) if (GM_getValue(key, null)?.data.text.length === size) good++
  document.documentElement.dataset.probe = JSON.stringify({ keys: keys.length, good, readMs: Math.round(performance.now() - started) })
})
document.documentElement.dataset.probeUp = 'yes'
`

const size = process.argv[4] ? Number(process.argv[4]) : await solveSize()
console.log(`one saved progress: ${size} characters`)

const tm = await launchTampermonkey()
const served = await serveFiles({ 'probe.user.js': probeScript })
try {
  await installScript(tm, served.url + 'probe.user.js')
  const open = async () => {
    const { p } = await newPage(tm.context)
    const started = Date.now()
    await gotoPuzzle(p)
    await p.waitForFunction(() => document.documentElement.dataset.probeUp === 'yes', null, { timeout: 120000 })
    return { p, loadMs: Date.now() - started }
  }
  const ask = async (p, name, detail) => {
    await p.evaluate(([n, d]) => { delete document.documentElement.dataset.probe; document.dispatchEvent(new CustomEvent(n, { detail: d })) }, [name, JSON.stringify(detail)])
    await p.waitForFunction(() => document.documentElement.dataset.probe, null, { timeout: 600000 })
    return JSON.parse(await p.evaluate(() => document.documentElement.dataset.probe))
  }
  for (let batch = 0; batch < BATCHES; batch++) {
    const writer = await open()
    const wrote = await ask(writer.p, 'probe', { from: batch * BATCH, count: BATCH, size })
    // Tampermonkey writes to disk after GM_setValue returns; the next page reads what it kept.
    await writer.p.waitForTimeout(3000)
    await writer.p.close()
    const total = (batch + 1) * BATCH
    const reader = await open().catch((error) => {
      if (error.name !== 'TimeoutError') throw error
      console.log(`${total} puzzles, ${Math.round(total * size / 1e5) / 10} MB: the script did not run on the next page`)
      return null
    })
    if (!reader) break
    const read = await ask(reader.p, 'probe-read', { size })
    await reader.p.close()
    console.log(JSON.stringify({ puzzles: total, megabytes: Math.round(total * size / 1e5) / 10, ...wrote, pageLoadMs: reader.loadMs, ...read }))
    if (wrote.error || read.good !== total) break
  }
} finally {
  await served.close()
  await closeRouted(tm.context).catch((error) => console.warn(error.message))
  await tm.close()
}
