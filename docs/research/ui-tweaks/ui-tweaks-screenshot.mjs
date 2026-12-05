// Takes docs/research/ui-tweaks/ui-tweaks.png, the homepage's picture of UI Tweaks (#1516): the same controls without the script and
// with it, side by side and labelled. With it: Digit pad size Largest and Wrap buttons, both from saved settings. Color by Digit
// caps the bottom row itself, so it is left out; three buttons stand in for the ones other scripts add. 1200x900 viewport, mascot
// hidden. Run from the repo root: node docs/research/ui-tweaks/ui-tweaks-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { openPage, startPuzzle } from '../../../live/page.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const read = (file) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8')
const out = new URL('./ui-tweaks.png', import.meta.url).pathname
const SAVED = { UiTweaks_wrapButtons: true, UiTweaks_digitPad: 150 }
const STAND_INS = ['more1', 'more2', 'more3']
// Room round the controls in each crop, in page pixels: small, so the credit line below stays out.
const MARGIN = 5

const browser = await chromium.launch()
// The controls, from the settings button's row to the lowest button, with the other scripts' buttons in, and UI Tweaks when `tweaked`.
async function controls (tweaked) {
  const { context, p } = await openPage(browser, { contextOptions: { deviceScaleFactor: LEAD_SCALE } })
  await startPuzzle(p)
  await p.evaluate((saved) => Object.entries(saved).forEach(([key, value]) => Framework.setData(key, value)), SAVED)
  await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
  for (const file of ['pen-tool-extras', 'text-anywhere', ...(tweaked ? ['ui-tweaks'] : [])]) await p.addScriptTag({ content: read(`${file}.user.js`) })
  await p.evaluate((names) => {
    Framework.setSetting('toolpen', true)
    for (const name of names) Framework.addControlButton({ parent: '.controls-aux', name, title: name, content: '<span style="font:bold 30px sans-serif;color:#6a1b9a">+</span>', onClick () {} })
    Framework.app.refreshControls()
  }, STAND_INS)
  await p.locator(`#control-${STAND_INS.at(-1)}`).waitFor({ state: 'visible' })
  if (tweaked) await p.locator('#ui-tweaks-style').waitFor({ state: 'attached' })
  await p.evaluate(() => Framework.app.resize())
  await p.mouse.move(0, 0)
  await p.waitForTimeout(500)
  const { wrapped, clip } = await p.evaluate(([last, margin]) => {
    const [top, undo, end] = ['#control-settings', '#control-undo', last].map((s) => document.querySelector(s).getBoundingClientRect())
    const buttons = [...document.querySelectorAll('.controls-buttons button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0)
    const edge = (side, pick) => pick(...buttons.map((r) => r[side]))
    return {
      wrapped: end.y > undo.y,
      clip: { x: edge('left', Math.min) - margin, y: top.y - 1, width: edge('right', Math.max) - edge('left', Math.min) + 2 * margin, height: edge('bottom', Math.max) - top.y + 1 + margin }
    }
  }, [`#control-${STAND_INS.at(-1)}`, MARGIN])
  if (wrapped !== tweaked) throw new Error(`the bottom row ${wrapped ? 'wrapped' : 'did not wrap'} ${tweaked ? 'with' : 'without'} UI Tweaks`)
  const shot = await p.screenshot({ clip })
  await context.close()
  return shot
}

const shots = [['SudokuPad', await controls(false)], ['With UI Tweaks', await controls(true)]]
// Side by side in a window of LEAD's shape, each as tall as the room under its label allows.
const compose = await (await browser.newContext({ viewport: { width: LEAD[0], height: LEAD[1] }, deviceScaleFactor: 1 })).newPage()
const figure = ([label, png]) => `<figure style="margin:0;display:flex;flex-direction:column;align-items:center;gap:10px;min-height:0"><figcaption style="font:bold 30px sans-serif">${label}</figcaption><img src="data:image/png;base64,${png.toString('base64')}" style="max-width:440px;max-height:530px;border:1px solid #ccc"></figure>`
await compose.setContent(`<body style="margin:0;background:#fff;display:flex;gap:32px;align-items:flex-start;padding-top:12px;box-sizing:border-box;justify-content:center;height:${LEAD[1]}px">${shots.map(figure).join('')}</body>`)
writeLead(await compose.screenshot(), out)
await browser.close()
