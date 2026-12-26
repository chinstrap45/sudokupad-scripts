// What the Large Puzzle Tools live files share (#2063): the saved settings planted before the page loads, the open-a-puzzle sequence, and the seeded numbers a page script plays with.
// Not a check itself, so `live/**/*.live.mjs` skips it.
import { answerTagManager, puzzleIdFor } from '../puzzles.mjs'
import { startPuzzle } from '../page.mjs'

const PICK = 5

/**
 * Plants saved settings in the page's local storage before it loads, for `openWith`'s `seed`.
 * @param {Record<string, string>} saved
 */
export const plant = (saved) => (p) => p.addInitScript((entries) => {
  if (window.location.hostname !== 'sudokupad.app') return
  for (const [key, value] of Object.entries(entries)) window.localStorage.setItem('svencodes_' + key, value)
}, saved)

/**
 * Opens a made-up puzzle and starts it: the tag manager answered, the page loaded, Start Puzzle pressed.
 * @param {import('playwright').Page} p
 * @param {any} data the puzzle's data
 */
export async function openPuzzleStarted (p, data) {
  await answerTagManager(p)
  await p.goto(`https://sudokupad.app/${await puzzleIdFor(p, data)}`, { waitUntil: 'load' })
  await startPuzzle(p)
}

/**
 * The raw numbers of a seeded generator (a linear congruential one), enough for `steps` steps of a page script that draws at most `PICK` a step. The page script cannot import this, so it
 * takes the numbers as an argument and reads them in order: `random(n)` is `numbers[at++] % n`.
 * @param {number} seed
 * @param {number} steps
 */
export const seededNumbers = (seed, steps) => {
  let state = seed
  return Array.from({ length: steps * PICK }, () => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) })
}
