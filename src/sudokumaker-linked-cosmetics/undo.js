import { KEY, pendingWrites, syncGroups } from './link.js'

/** @param {import('./link.js').Puzzle} puzzle */
const stateOf = (puzzle) => JSON.stringify(puzzle.allConstraints.map((element) => [element.id, element.enabled, element.config]))

/** @param {{ triggerAction: (name: string) => void }} api @param {'undo' | 'redo'} name */
async function act (api, name) {
  api.triggerAction(name)
  await new Promise((resolve) => setTimeout(resolve, 0))
}

/**
 * Keeps the groups in step with the lines, and Ctrl+Z and redo with both. The app has no undo events and no way to join two steps, so the script's write is an
 * undo step of its own on top of the setter's. The script remembers the puzzle before and after each write: "before" coming back right after "after" is the
 * setter's undo of the script's step, so it undoes the setter's step too; "before" coming back from anywhere else may be a redo of the setter's step, so it redoes
 * its own; it writes only when neither explains the change. The returned function is one tick.
 * @returns {(api: import("./link.js").SudokuMakerApi & { triggerAction: (name: string) => void }) => Promise<void>}
 */
export function createKeeper () {
  /** @type {Map<string, string>} the state before a write, to the state after it */
  const writes = new Map()
  /** @type {string | undefined} */
  let last
  let running = false
  return async (api) => {
    if (running || api.busy) return
    running = true
    try {
      const puzzle = api.getPuzzle()
      // No link, nothing to keep: the puzzle is never read whole, and undo is the app's own.
      if (!puzzle || !puzzle.allConstraints.some((element) => element.config.style?.[KEY])) {
        last = undefined
        return
      }
      const now = stateOf(puzzle)
      if (now === last) return
      if (pendingWrites(puzzle).length > 0) {
        const after = writes.get(now)
        if (after !== undefined && after === last) await act(api, 'undo')
        else {
          if (after !== undefined) await act(api, 'redo')
          if (pendingWrites(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle())).length > 0) {
            const before = stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle()))
            syncGroups(api)
            writes.set(before, stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle())))
          }
        }
      }
      last = stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle()))
    } finally {
      running = false
    }
  }
}
