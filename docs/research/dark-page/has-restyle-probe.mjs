// Loads the puzzle with `dark-page.user.js` at document start and the CPU throttled, and counts the loads with a frame where the
// board is up and the page is not the saved color (load-flash.md, #1660). Run from the repo root:
//   node docs/research/dark-page/has-restyle-probe.mjs [loads, default 30] [throttle rate, default 20]
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { openWith, scriptSource } from '../../../live/session.mjs'
const script = scriptSource('dark-page.user.js')
const { BOARD_ID, STYLE_ID, LOCAL_DATA_KEY, PAGE } = createRequire(import.meta.url)('../../../dark-page.user.js')
const browser = await chromium.launch()
const N = Number(process.argv[2] ?? 30); const rate = Number(process.argv[3] ?? 20)
let bad = 0
for (let i = 0; i < N; i++) {
  const { context, p } = await openWith(browser, [], {
    seed: async (page) => {
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      await page.addInitScript(([key, boardId, styleId, PAGE]) => {
        window.localStorage.setItem(key, '#336699')
        const frames = (window.__frames = [])
        const tick = () => {
          if (document.getElementById(boardId)) {
            const s = document.getElementById(styleId)
            const read = () => getComputedStyle(document.body).backgroundColor
            const bg = read(); let extra = {}
            if (bg !== 'rgb(51, 102, 153)') {
              extra.again = read(); extra.var = getComputedStyle(document.body).getPropertyValue('--dark-page-color'); extra.rule0 = s?.sheet?.cssRules[0].cssText.slice(0, 80)
              extra.matches = document.body.matches(PAGE); extra.afterMatches = read()
              document.body.setAttribute('data-probe', ''); extra.afterAttr = read()
              s.textContent = s.textContent; extra.afterRestyle = read()
              extra.board = document.getElementById(boardId).isConnected; extra.boardParent = document.getElementById(boardId).parentNode.className
            }
            frames.push({ t: performance.now() | 0, bg, ...extra, style: !!s, parent: s?.parentNode?.nodeName, sheet: !!s?.sheet, rules: s?.sheet?.cssRules.length, has: !!document.body.matches(PAGE), ready: document.readyState, sheets: [...document.styleSheets].map((x) => (x.href || 'inline').split('/').pop().split('?')[0]).join() })
          }
          if (frames.length < 600) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }, [LOCAL_DATA_KEY, BOARD_ID, STYLE_ID, PAGE])
      await page.addInitScript({ content: script })
    }
  })
  await p.locator(`#${STYLE_ID}`).waitFor({ state: 'attached' })
  const f = await p.evaluate(() => window.__frames)
  const w = f.filter((x) => x.bg !== 'rgb(51, 102, 153)')
  if (w.length) { bad++; console.log(i, JSON.stringify(w[0])) }
  await context.close()
}
console.log('bad', bad, 'of', N)
await browser.close()
