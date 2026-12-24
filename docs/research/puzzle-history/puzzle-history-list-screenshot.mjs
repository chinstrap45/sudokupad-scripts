// Takes docs/research/puzzle-history/puzzle-history-list.png, the site's picture of Puzzle History: its list of puzzles, with each
// board's picture, state, difficulty stars and when it was last played (#1891). The puzzles are made up here, with invented titles and setters
// that are no real person's, and played on the recorded SudokuPad so the script records them as it does for a player. Mascot hidden.
// Run from the repo root: node docs/research/puzzle-history/puzzle-history-list-screenshot.mjs
import { chromium } from 'playwright'
import { clickCell } from '../../../live/board.mjs'
import { gotoPuzzle, newPage, PICTURE_CONTEXT, startPuzzle } from '../../../live/page.mjs'
import { CLASSIC_GIVENS, CLASSIC_SOLUTION, answerTagManager, puzzleData, puzzleIdFor } from '../../../live/puzzles.mjs'
import { PUZZLE_HISTORY_DIALOG } from '../../../live/scripts.mjs'
import { GM_PREFIX, installAtIdle } from '../../../live/session.mjs'
import { closeDialogWith, openScriptDialog } from '../../../live/settings.mjs'
import { LEAD, LEAD_SCALE, writeLead } from '../site/lead-picture.mjs'

const out = new URL('./puzzle-history-list.png', import.meta.url).pathname
const DAY_MS = 24 * 60 * 60 * 1000
// Newest first. `given` is how many of the classic puzzle's givens it keeps, so the boards differ; `level` and `estimated` are its Logic Masters stars.
const PUZZLES = [
  { name: 'quiet', title: 'Quiet Corners', setter: 'Sample Setter', given: 30, days: 0, level: 3, estimated: false },
  { name: 'garden', title: 'Thermo Garden', setter: 'Test Author', given: 22, days: 2, level: 4, estimated: true },
  { name: 'nearly', title: 'Little Lanterns', setter: 'Sample Setter', given: 80, days: 5, level: 2, estimated: false, solve: true },
  { name: 'ridge', title: 'The Long Ridge', setter: 'Invented Name', given: 26, days: 9, level: 5, estimated: false }
]

// Wide, because the dialog sits over the board at the left and the picture is centered on it.
const browser = await chromium.launch()
const context = await browser.newContext({ ...PICTURE_CONTEXT, viewport: { width: 2100, height: 900 }, deviceScaleFactor: LEAD_SCALE, locale: 'en-US' })
const { p, errors } = await newPage(context)
await answerTagManager(p)
await installAtIdle(p, ['puzzle-history.user.js'])
await gotoPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })

// A `given` count of givens, kept in grid order, and for a puzzle to solve, all but the first one's cell.
const givensOf = ({ given, solve }) => solve
  ? [...CLASSIC_SOLUTION].flatMap((digit, i) => i === 2 ? [] : [[Math.floor(i / 9), i % 9, Number(digit)]])
  : CLASSIC_GIVENS.slice(0, given)

const ids = {}
for (const puzzle of PUZZLES.toReversed()) {
  const metadata = { title: puzzle.title, author: puzzle.setter, ...(puzzle.solve && { solution: CLASSIC_SOLUTION }) }
  ids[puzzle.name] = await puzzleIdFor(p, puzzleData({ id: `history-${puzzle.name}`, givens: givensOf(puzzle), metadata }))
  await p.goto(`https://sudokupad.app/${ids[puzzle.name]}`, { waitUntil: 'load' })
  await startPuzzle(p)
  await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
  await clickCell(p, 1, 2)
  await p.keyboard.press('5')
  if (puzzle.solve) {
    await clickCell(p, 0, 2)
    await p.keyboard.press(CLASSIC_SOLUTION[2])
    await p.locator('.dialog', { hasText: 'You solved the puzzle!' }).waitFor()
    await p.locator('.dialog button', { hasText: 'OK' }).click()
  }
  await p.evaluate(() => {
    Framework.app.puzzle.saveProgress(true)
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
  })
  // The board's picture is drawn when the list opens.
  await openScriptDialog(p, 'Puzzle History', PUZZLE_HISTORY_DIALOG)
  await p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-picture img`).first().waitFor()
  await closeDialogWith(p, 'Close', PUZZLE_HISTORY_DIALOG)
}

// Backdate each save and its copy, and give the puzzle the stars its Logic Masters page would. Done last: leaving a puzzle saves it again.
for (const puzzle of PUZZLES) {
  await p.evaluate(([prefix, id, ms, difficulty]) => {
    const time = Date.now() - ms
    const progress = JSON.stringify({ ...JSON.parse(window.localStorage.getItem(`progress_${id}`)), time })
    window.localStorage.setItem(`progress_${id}`, progress)
    const key = `${prefix}progress_${id}`
    const held = JSON.parse(window.localStorage.getItem(key))
    held.data = { text: progress, time }
    window.localStorage.setItem(key, JSON.stringify(held))
    window.localStorage.setItem(`${prefix}difficulty_${id}`, JSON.stringify({ v: 0, data: difficulty }))
  }, [GM_PREFIX, `history-${puzzle.name}`, puzzle.days * DAY_MS, { level: puzzle.level, estimated: puzzle.estimated }])
}

await p.goto(`https://sudokupad.app/${ids.quiet}`, { waitUntil: 'load' })
await startPuzzle(p)
await p.addStyleTag({ content: '#svenpeek { display: none !important }' })
await openScriptDialog(p, 'Puzzle History', PUZZLE_HISTORY_DIALOG)
await p.locator(`${PUZZLE_HISTORY_DIALOG} li a`).first().waitFor()
await p.locator(`${PUZZLE_HISTORY_DIALOG} .puzzle-history-picture img`).last().waitFor()
await p.mouse.move(0, 0)
// The dialog, with the page around it, in the frame's 16:10, centered on the dialog.
const box = await p.locator('.dialog').boundingBox()
const height = Math.max(box.height + 40, (box.width + 40) * LEAD[1] / LEAD[0])
const width = height * LEAD[0] / LEAD[1]
const clip = { x: box.x + box.width / 2 - width / 2, y: box.y + box.height / 2 - height / 2, width, height }
writeLead(await p.screenshot({ clip }), out)
if (errors.length) console.log(errors)
await browser.close()
