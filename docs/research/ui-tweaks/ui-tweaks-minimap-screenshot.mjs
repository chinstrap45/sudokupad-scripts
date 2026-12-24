// Takes the minimap pictures of the PR for #1711: a zoomed board with the map at the default corner in a wide and a narrow window, on a
// made-up 20 by 20 puzzle (the wide window fits the recorded 9 by 9, so it cannot zoom), and the UI Tweaks dialog with its Minimap section.
// Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-minimap-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, pictureOf, startPuzzle } from '../../../live/page.mjs'
import { answerTagManager, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { openScriptDialog } from '../../../live/settings.mjs'
import { UI_TWEAKS_DIALOG } from '../../../live/scripts.mjs'

const here = (name) => new URL(`./${name}`, import.meta.url).pathname
const script = readFileSync(new URL('../../../ui-tweaks.user.js', import.meta.url), 'utf8')
const GIVENS = Array.from({ length: 30 }, (_, i) => [(i * 7) % 20, (i * 11) % 20, (i % 9) + 1])
const PUZZLE = puzzleData({ id: 'ui-tweaks-minimap-picture', rows: 20, cols: 20, boxRows: 4, boxCols: 5, givens: GIVENS, metadata: { title: 'Minimap picture' } })

const browser = await chromium.launch()
for (const [name, viewport] of [['wide', { width: 1200, height: 900 }], ['narrow', { width: 700, height: 500 }]]) {
  const { context, p } = await openPage(browser, {
    contextOptions: { viewport },
    seed: (page) => page.addInitScript(() => {
      if (window.location.hostname !== 'sudokupad.app') return
      window.localStorage.setItem('svencodes_UiTweaks_minimap', 'true')
      window.localStorage.setItem('svencodes_UiTweaks_minimapAsked', 'true')
    })
  })
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, PUZZLE)}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addScriptTag({ content: script })
  await p.evaluate(() => Framework.setSetting('largepuzzle', true))
  await p.waitForFunction(() => Framework.features.largepuzzle.featureEnabled)
  const box = await p.locator('#board').boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  for (let i = 0; i < 8; i++) await p.mouse.wheel(0, -100)
  await p.locator('#ui-tweaks-minimap canvas').waitFor({ state: 'visible' })
  await p.waitForTimeout(600)
  await pictureOf(p, { path: here(`ui-tweaks-minimap-${name}.png`) })
  if (name === 'wide') {
    await openScriptDialog(p, 'UI Tweaks', UI_TWEAKS_DIALOG)
    await pictureOf(p, { path: here('ui-tweaks-minimap-dialog.png'), selector: '.dialog', keepDialog: true })
  }
  await context.close()
}
await browser.close()
