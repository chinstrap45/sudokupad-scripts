/* eslint-env browser */
import { guardBoard } from './board.js'
import { paintRow } from './row.js'
import { createKeeper } from './undo.js'

const TICK_MS = 100
const WAIT_TICKS = 300

/** What SudokuMaker's page must hold for the script, or what it has not yet: `waiting` while there is no puzzle to look at.
 * @param {any} api @returns {{ waiting: boolean, missing: string[] }} */
export function partsOf (api) {
  if (!api) return { waiting: true, missing: [] }
  const missing = ['getPuzzle', 'updatePuzzle', 'triggerAction'].filter((name) => typeof api[name] !== 'function').map((name) => `Api.${name}`)
  if (missing.length) return { waiting: false, missing }
  const puzzle = api.getPuzzle()
  if (!puzzle) return { waiting: true, missing: [] }
  if (!Array.isArray(puzzle.allConstraints)) missing.push('the puzzle\'s allConstraints')
  for (const name of ['getIdFromCoordsSafe', 'getCoordsFromId']) if (typeof puzzle.helpers?.cellIds?.[name] !== 'function') missing.push(`the puzzle's helpers.cellIds.${name}`)
  return { waiting: false, missing }
}

/** Keeps the linked constraints' groups in step with their lines and with undo, and paints the "Cells from" row. With a needed part of the page missing it does nothing to the page and logs one error. */
export function runPage () {
  let pointerDown = false
  /** @param {PointerEvent} event */
  const watch = (event) => { pointerDown = event.buttons !== 0 }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) addEventListener(type, /** @type {EventListener} */ (watch), true)
  let waited = 0
  const timer = setInterval(() => {
    const api = /** @type {any} */ (globalThis).Api
    const { waiting, missing } = partsOf(api)
    if (waiting && ++waited < WAIT_TICKS) return
    clearInterval(timer)
    if (waiting) missing.push('Api')
    if (missing.length) return console.error(`SudokuMaker Linked Cosmetics is off: the page lacks ${missing.join(', ')}.`)
    guardBoard(api)
    const keep = createKeeper()
    setInterval(() => {
      if (pointerDown) return paintRow(api)
      keep(api).then(() => paintRow(api))
    }, TICK_MS)
  }, TICK_MS)
}
