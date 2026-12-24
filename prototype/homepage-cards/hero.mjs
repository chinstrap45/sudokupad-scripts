// PROTOTYPE for #1930, throwaway. Takes hero-off.png and hero-on.png: one made-up board as SudokuPad draws it, then with five scripts on.
// Run from the worktree root: node prototype/homepage-cards/hero.mjs
/* global Framework, ToolPen */
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { gridPoint, mouseDrag } from '../../live/board.mjs'
import { openPenTool, PAGE_BUTTON } from '../../live/pen.mjs'
import { openExample } from '../../docs/research/auto-color-cells/auto-color-cells-example.mjs'
import { slideTo } from '../../live/slider.mjs'

const out = (n) => new URL(n, import.meta.url).pathname
const GIVENS = '501804706' + '004103008' + '900506300' + '400302107' + '007409600' + '103705004' + '005901002' + '800207400' + '302608509'
const browser = await chromium.launch()
const p = await openExample(browser, { givens: GIVENS })
const add = async (name, ready) => { await p.addScriptTag({ content: readFileSync(new URL(`../../${name}.user.js`, import.meta.url), 'utf8') }); await p.locator(ready).first().waitFor({ state: 'attached' }) }
const coloring = async () => { await p.click('#control-colorbydigit'); await p.mouse.move(2, 2); await p.waitForTimeout(400) }
await coloring()
const hide = await p.addStyleTag({ content: '#control-colorbydigit { display: none !important }' })
await p.screenshot({ path: out('hero-off.png') })
await hide.evaluate((el) => el.remove())
await coloring()
await p.evaluate(() => Framework.setSetting('toolpen', true))
await add('adjustable-grid-labels', '#adjustable-grid-labels text')
await add('dark-page', '#dark-page-style')
await add('pen-tool-extras', 'style#pen-tool-extras-style')
await p.locator('#control-pen').waitFor({ state: 'visible' })
await openPenTool(p)
await p.locator(PAGE_BUTTON).waitFor({ state: 'visible' })
await p.evaluate(() => { ToolPen.tool.lineMode = 'both' })
const line = async (key, pts) => { await p.locator(`.tool-pen button[data-key="${key}"]`).click(); await mouseDrag(p, pts); await p.mouse.move(2, 2) }
await line(9, [[2.5, 1.5], [7.5, 1.5], [7.5, 2.5]])
await p.click(PAGE_BUTTON)
await line(7, [[0.5, 7.5], [2.5, 7.5], [2.5, 8.5]])
await add('text-anywhere', '#control-textanywhere')
for (let i = 0; i < 20 && (await p.evaluate(() => Framework.app.tool)) !== 'textanywhere'; i++) { await p.click('#control-textanywhere'); await p.waitForTimeout(300) }
await p.click('.controls-input button[data-key="7"]')
await slideTo(p, '#text-anywhere-size', 9)
await p.mouse.click(...await gridPoint(p, [4.5, 7.15]))
await p.keyboard.type('**A+B=11**')
await p.keyboard.press('Escape'); await p.keyboard.press('Escape')
await p.click('#control-normal')
await p.evaluate(() => Framework.app.deselect())
await p.mouse.move(2, 2)
await p.waitForTimeout(600)
await p.screenshot({ path: out('hero-on.png') })
await browser.close()
// Both cut to the board and the buttons, and shrunk to page size.
const { status } = spawnSync('python3', ['-I', '-c', `
import sys
from PIL import Image
for f in sys.argv[1:]:
    Image.open(f).convert('RGB').crop((24, 230, 2184, 1640)).resize((1440, 940), Image.Resampling.LANCZOS).save(f)
`, out('hero-off.png'), out('hero-on.png')])
if (status !== 0) throw new Error('cropping failed')
