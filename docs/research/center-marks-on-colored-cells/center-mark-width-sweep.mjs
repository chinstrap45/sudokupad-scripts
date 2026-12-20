// Sweep (#1826): the widest 6 to 10 digit center mark against its cell in Chromium, with UI Tweaks' own rules at every step
// above 100%. The result is in README.md beside it, § The Chromium sweep. Prints Markdown; changes no file.
// Run: node docs/research/center-marks-on-colored-cells/center-mark-width-sweep.mjs
/* global Framework */
import { existsSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { centerMarkCss } from '../../../src/ui-tweaks/board-css.js'
import { MARK_SIZES } from '../../../src/ui-tweaks/options.js'
import { openWith } from '../../../live/session.mjs'

const STEPS = MARK_SIZES.filter((step) => step > 100)
const WINDOWS = [[400, 400], [500, 800], [600, 600], [800, 600], [1000, 700], [1024, 768], [1200, 900], [1280, 720], [1366, 768], [1600, 900], [1920, 1080], [2560, 1440], [3840, 2160]]
// Headless Chromium on Linux rounds each digit's width to a whole pixel; a real Chrome on Windows does not, and the switch turns it off.
const ROUNDING = [['rounded', []], ['not rounded', ['--font-render-hinting=none']]]
// Device scale factors forced on the browser (Playwright's own `deviceScaleFactor` does not change how text is set), 0.5 to 3 in steps of 0.05.
const FACTORS = Array.from({ length: 51 }, (_, i) => Number((0.5 + i * 0.05).toFixed(2)))
// SudokuPad's font list is Tahoma, Roboto, Arial: headless Chromium on Linux draws Roboto, and Windows draws Tahoma, whose own file is read from WSL.
const TAHOMA = '/mnt/c/Windows/Fonts/tahoma.ttf'
const FONTS = existsSync(TAHOMA) ? ['Roboto', 'Tahoma'] : ['Roboto']

// Marks of 6 to 9 digits in four empty cells, and of 10 as a copy of the 9-digit mark's element (a 9x9 holds no tenth digit).
const putMarks = (p) => p.evaluate(() => {
  const a = Framework.app
  const empty = []
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!a.grid.getCell(r, c).given) empty.push(a.grid.getCell(r, c))
  for (let count = 6; count <= 9; count++) {
    a.deselect()
    a.select(empty[count - 6])
    for (const arg of '123456789'.slice(0, count)) a.act({ type: 'candidates', arg })
  }
  a.deselect()
  const nine = document.querySelector('#cell-candidates text[data-count="9"]')
  const ten = /** @type {Element} */ (nine.cloneNode(true))
  ten.setAttribute('data-count', '10')
  ten.textContent = '0123456789'
  nine.parentNode.appendChild(ten)
})

// The widest mark over `rules` (a `[step, css]` each), with and without Large digits, and the cell, in the page's CSS px.
const measure = (p, rules) => p.evaluate((rules) => {
  const style = document.head.appendChild(document.createElement('style'))
  const widest = { ratio: 0 }
  const cell = Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().width
  for (const large of [false, true]) {
    Framework.setSetting('largedigits', large)
    for (const [step, css] of rules) {
      style.textContent = css
      const marks = [...document.querySelectorAll('#cell-candidates text')]
      if (marks.length !== 5) throw new Error(`${marks.length} center marks on the board, not 5`)
      for (const t of marks) {
        const width = t.getComputedTextLength() * t.getScreenCTM().a
        if (width / cell > widest.ratio) Object.assign(widest, { ratio: width / cell, width, cell, step, large, count: Number(t.getAttribute('data-count')) })
      }
    }
  }
  style.remove()
  return widest
}, rules)

// Runs `look` on a page with the five marks, in a browser launched with `args`.
async function withMarks ({ args, font, contextOptions }, look) {
  const browser = await chromium.launch({ args })
  try {
    const { p, errors } = await openWith(browser, [], { contextOptions })
    if (font === 'Tahoma') {
      await p.addStyleTag({ content: `@font-face { font-family: Tahoma; src: url(data:font/ttf;base64,${readFileSync(TAHOMA, 'base64')}); }` })
      await p.evaluate(() => document.fonts.load('12px Tahoma'))
    }
    await putMarks(p)
    const found = await look(p)
    if (errors.length) throw new Error(errors.join('\n'))
    return found
  } finally {
    await browser.close()
  }
}

const rules = STEPS.map((step) => [step, centerMarkCss(step)])
const text = ({ width, cell, step, count, large }) => `${width.toFixed(2)} in ${cell.toFixed(2)} (${count} digits at ${step}%${large ? ', Large digits' : ''})`

const columns = []
for (const [rounding, args] of ROUNDING) {
  for (const font of FONTS) {
    const found = await withMarks({ args, font }, async (p) => {
      const sizes = []
      for (const [width, height] of WINDOWS) {
        await p.setViewportSize({ width, height })
        await p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))))
        sizes.push(await measure(p, rules))
      }
      return sizes
    })
    columns.push({ name: `${font}, ${rounding}`, found })
  }
}
console.log(`| Window | ${columns.map((c) => c.name).join(' | ')} |\n|${'---|'.repeat(columns.length + 1)}`)
for (const [i, [width, height]] of WINDOWS.entries()) console.log(`| ${width}x${height} | ${columns.map((c) => text(c.found[i])).join(' | ')} |`)

console.log('\nForced device scale factors, widths rounded (width / cell):\n\n| Factor | SudokuPad\'s own sizes | UI Tweaks\' steps |\n|---|---|---|')
for (const factor of FACTORS) {
  // No viewport of Playwright's, whose emulation would undo the forced factor.
  const [stock, stepped] = await withMarks({ args: [`--force-device-scale-factor=${factor}`], font: 'Roboto', contextOptions: { viewport: null, deviceScaleFactor: undefined } },
    async (p) => [await measure(p, [[100, '']]), await measure(p, rules)])
  console.log(`| ${factor} | ${stock.ratio.toFixed(3)} | ${stepped.ratio.toFixed(3)} |`)
}
