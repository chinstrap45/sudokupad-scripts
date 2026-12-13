// Times each Board text choice of UI Tweaks on Sudokuvania 2: Lineage of Logic (#1652): the time from pressing Save on a choice, all
// the others off, until the page has painted (a screenshot of a corner returns), less the same Save with every choice off.
// One page load from sudokupad.app, at device scale 2, in headless Chromium (software raster). Prints a JSON table.
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-marks-timing.mjs [rounds]
import { chromium } from 'playwright'
import { openWith } from '../../../live/session.mjs'
import { closeRouted } from '../../../live/cache.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'

const URL_ = 'https://sudokupad.app/sudokuvania/lineage-of-logic'
const ROUNDS = Number(process.argv[2] ?? 5)
const CHOICES = [
  ...[2, 4, 6, 8].flatMap((size) => [70, 100].map((strength) => ({ option: 'markHalo', value: size, label: `Halo size ${size} px at ${strength}%`, strength }))),
  ...[110, 120, 130].map((value) => ({ option: 'centerMarkSize', value, label: `Center mark size ${value}%` })),
  ...[110, 120, 130].map((value) => ({ option: 'cornerMarkSize', value, label: `Corner mark size ${value}%` }))
]
const OFF = { markHalo: 0, centerMarkSize: 100, cornerMarkSize: 100, haloStrength: 70 }
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

const browser = await chromium.launch()
const { context, p } = await openWith(browser, ['ui-tweaks.user.js'], { url: URL_, contextOptions: { deviceScaleFactor: 2 } })
await p.waitForTimeout(3000)
console.error(await p.title(), await p.evaluate(() => ({ cells: document.querySelectorAll('#svgrenderer #cell-givens text').length, size: document.querySelector('#svgrenderer').getBoundingClientRect().width, texts: document.querySelectorAll('#svgrenderer text').length })))

// Sets every select to `values`, presses Save inside the page and returns the ms until the page has painted.
async function save (values) {
  await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
  for (const [option, value] of Object.entries(values)) await p.locator(`${UI_TWEAKS_DIALOG} select[data-option="${option}"]`).selectOption(String(value))
  // A screenshot of a corner of the page waits for a frame to be rastered, so the time includes the paint the change made.
  const start = await p.evaluate(() => {
    const button = [...document.querySelectorAll('.dialog button')].find((b) => /^\s*Save\s*$/.test(b.textContent))
    const at = Date.now()
    button.click()
    return at
  })
  await p.screenshot({ clip: { x: 0, y: 0, width: 4, height: 4 }, animations: 'allow' })
  const ms = Date.now() - start
  await p.locator(UI_TWEAKS_DIALOG).waitFor({ state: 'detached' })
  await p.waitForTimeout(500)
  return ms
}

const rows = []
const base = []
for (let i = 0; i < ROUNDS; i++) base.push(await save(OFF))
const baseline = median(base)
for (const choice of CHOICES) {
  const runs = []
  for (let i = 0; i < ROUNDS; i++) {
    await save(OFF)
    runs.push(await save({ ...OFF, [choice.option]: choice.value, haloStrength: choice.strength ?? 70 }))
  }
  rows.push({ label: choice.label, option: choice.option, value: choice.value, strength: choice.strength, ms: Math.round(median(runs) - baseline) })
}
console.log(JSON.stringify({ baselineMs: Math.round(baseline), rounds: ROUNDS, rows }, null, 2))
await closeRouted(context)
await browser.close()
