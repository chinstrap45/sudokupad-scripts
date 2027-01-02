// Takes the pictures site/sudokumaker-linked-cosmetics.html shows, from the recorded SudokuMaker (docs/agents/sudokumaker.md), with a made-up puzzle:
// a custom constraint whose groups come from three drawn lines, its card with the list of lines beside the lines on the board. Run from the repo root:
// node docs/research/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics-screenshot.mjs
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { closeSudokuMaker, madeUpPuzzle, openSudokuMaker } from '../../../live/sudokumaker-linked-cosmetics/sudokumaker-page.mjs'

const script = readFileSync(new URL('../../../sudokumaker-linked-cosmetics.user.js', import.meta.url), 'utf8')
const out = (name) => new URL(`./${name}`, import.meta.url).pathname
// SudokuPad's picture options (live/page.mjs) read SudokuPad's Framework, so this page gets the same calm by hand: nothing focused, the pointer in the corner.
const pictureOf = async (page, { path }) => {
  await page.evaluate(() => document.activeElement?.blur())
  // The made-up constraint has no real code, so the app's toast says its custom component failed to register; it is no part of what the script shows.
  await page.evaluate(() => {
    for (const n of document.querySelectorAll('body *')) if (n.children.length > 0 && /Registering custom components/.test(n.textContent) && !n.querySelector('.ConstraintEditorUI') && n.textContent.length < 300) { n.style.display = 'none'; break }
  })
  await page.mouse.move(0, 0)
  await page.screenshot({ path, animations: 'disabled', caret: 'hide' })
}
const P = (col, row) => ({ x: col + 0.5, y: row + 0.5 })

const doc = madeUpPuzzle()
const [, , drawn, custom] = doc.puzzle.constraints
drawn.lines = [[P(0, 0), P(1, 0), P(2, 0), P(3, 0)], [P(0, 2), P(1, 2), P(1, 3)], [P(3, 1), P(3, 2), P(2, 3)]]
custom.definition.input = [{ id: 'groups', label: 'Groups', params: { type: 'raw' } }]
custom.input = { groups: [] }

const browser = await chromium.launch()
const { context, page } = await openSudokuMaker(browser, doc)
try {
  await page.addScriptTag({ content: script })
  await page.locator('.ConstraintEditorUI .name').nth(3).click()
  await page.waitForSelector('.ConstraintEditorUI.selected .linked-cosmetics-row')
  await page.locator('.linked-cosmetics-row select').selectOption({ label: 'Cosmetic lines' })
  await page.waitForSelector('.linked-cosmetics-list .scroll .line:nth-child(3)')
  await pictureOf(page, { path: out('linked-cosmetics-list.png') })
  await page.locator('.linked-cosmetics-list .scroll .line').nth(1).click()
  await page.waitForSelector('.linked-cosmetics-list .line.picked')
  await page.waitForTimeout(500)
  await pictureOf(page, { path: out('linked-cosmetics-picked.png') })
} finally {
  await closeSudokuMaker(context)
  await browser.close()
}
