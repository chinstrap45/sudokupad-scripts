/* global FeaturePuzzlePack, Framework, loadFPuzzle */
import { puzzleData, puzzleIdFor } from './puzzles.mjs'
import { settle } from './settle.mjs'

// A made-up puzzle pack and its list. SudokuPad opens a pack's next puzzle in the same page, and draws the list's pictures by loading every puzzle there and
// the current one again (feature-puzzlepack.js). Not a check, so `live/**/*.live.mjs` skips it.

/** @typedef {import('playwright').Page} Page */
/** @typedef {{ id: string, metadata: { title: string }, [field: string]: unknown }} PackPuzzle what `puzzleData` takes */

// The pack's link, which `p` needs a SudokuPad page open to make.
/** @param {Page} p @param {PackPuzzle[]} packed */
export async function packLinkFor (p, packed) {
  const puzzles = []
  for (const puzzle of packed) puzzles.push({ puzzle: await puzzleIdFor(p, puzzleData(puzzle)), title: puzzle.metadata.title })
  const pack = await p.evaluate((json) => 'pack' + loadFPuzzle.compressPuzzle(json), JSON.stringify({ title: 'Live pack', puzzles }))
  return `https://sudokupad.app/${pack}`
}

/** @param {Page} p @param {string} link */
export async function routePack (p, link) {
  await p.route(/cdnjs\.cloudflare\.com.*showdown/, (route) => route.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.showdown={Converter:function(){this.makeHtml=(t)=>t}}' }))
  // A script in SudokuPad's page asks the server for the pack's link when it runs before the pack feature is up.
  await p.route(/\/api\/puzzle\/pack/, (route) => route.fulfill({ contentType: 'text/plain', body: link.split('/').at(-1) }))
}

const openPuzzleOf = (/** @type {Page} */ p) => p.evaluate(() => Framework.app.puzzle.puzzleId)
export const puzzleOpened = async (/** @type {Page} */ p, /** @type {string} */ id) => {
  const opened = await settle(() => openPuzzleOf(p), id)
  if (opened !== id) throw new Error(`the pack has ${opened} open, not ${id}`)
}

// The list loads the puzzle in play again only after its last picture, so by then that puzzle's id is back.
/** @param {Page} p @param {string} current */
export async function listDrawn (p, current) {
  await p.locator('.packpuzzle img').first().waitFor({ state: 'visible' })
  await p.waitForFunction((id) => {
    const pictures = [...document.querySelectorAll('.packpuzzle img')].map((/** @type {HTMLImageElement} */ img) => img.src)
    return pictures[0] !== pictures[1] && !pictures.includes(FeaturePuzzlePack.LoadingThumb) && Framework.app.puzzle.puzzleId === id
  }, current)
}
/** @param {Page} p */
export async function closeList (p) {
  await p.locator('.dialog-options button', { hasText: 'Close' }).click()
  await p.locator('.dialog').first().waitFor({ state: 'hidden' })
}
// A picture of the list opens its puzzle.
/** @param {Page} p @param {number} index @param {string} id */
export async function pickFromList (p, index, id) {
  await p.locator(`#puzzle${index} img`).click()
  await p.locator('.dialog').first().waitFor({ state: 'hidden' })
  await puzzleOpened(p, id)
}
// With the list closed: the link its picture has.
/** @param {Page} p @param {number} index @param {string} id */
export async function followPackLink (p, index, id) {
  await p.evaluate((i) => { window.location.hash = `#puzzle${i}` }, index)
  await puzzleOpened(p, id)
}
