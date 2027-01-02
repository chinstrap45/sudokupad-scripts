import { KEY, pendingWrites, syncGroups } from './link.js'

/** @param {import('./link.js').Puzzle} puzzle */
const stateOf = (puzzle) => JSON.stringify(puzzle.allConstraints.map((element) => [element.id, element.enabled, element.config]))

/**
 * Presses undo or redo, gives the app a turn, and returns the state the press itself landed on, read before that turn.
 * @param {import('./link.js').SudokuMakerApi & { triggerAction: (name: string) => void }} api @param {'undo' | 'redo'} name
 */
async function act (api, name) {
  api.triggerAction(name)
  const landed = stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle()))
  await new Promise((resolve) => setTimeout(resolve, 0))
  return landed
}

/**
 * Keeps the groups in step with the lines, and Ctrl+Z and redo with both. The app has no undo events and no way to join two steps, so the script's write is an
 * undo step of its own on top of the setter's. The script remembers the puzzle before and after each write: "before" coming back right after "after" is the
 * setter's undo of the script's step, so it undoes the setter's step too; "before" coming back from anywhere else may be a redo of the setter's step, so it redoes
 * its own; it writes only when neither explains the change. It acts on a state only once two ticks in a row have seen it, so a burst of quick presses is one jump. The returned function is one tick.
 * @returns {(api: import("./link.js").SudokuMakerApi & { triggerAction: (name: string) => void }) => Promise<void>}
 */
export function createKeeper () {
  /** @type {Map<string, string>} the state before a write, to the state after it */
  const writes = new Map()
  /** @type {string | undefined} the state the script last settled on */
  let last
  /** @type {string | undefined} the state the last tick saw */
  let seen
  let running = false
  return async (api) => {
    if (running || api.busy) return
    running = true
    try {
      const puzzle = api.getPuzzle()
      // No link, nothing to keep: the puzzle is never read whole, and undo is the app's own.
      if (!puzzle || !puzzle.allConstraints.some((element) => element.config.style?.[KEY])) {
        last = undefined
        seen = undefined
        return
      }
      const now = stateOf(puzzle)
      // A burst of presses is one jump from the last state: the script acts once the puzzle has held still for a tick, never between two presses.
      if (now !== seen) {
        seen = now
        return
      }
      if (now === last) return
      if (pendingWrites(puzzle).length > 0) {
        const after = writes.get(now)
        if (after !== undefined && after === last) await act(api, 'undo')
        else {
          if (after !== undefined) {
            const landed = await act(api, 'redo')
            // A press that came in while the redo was settling moved the puzzle on, even back to where this tick found it: a write now would drop the setter's redo
            // steps, so the next ticks look again (#2387).
            if (stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle())) !== landed) {
              last = undefined
              seen = undefined
              return
            }
          }
          if (pendingWrites(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle())).length > 0) {
            const before = stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle()))
            syncGroups(api)
            writes.set(before, stateOf(/** @type {import('./link.js').Puzzle} */ (api.getPuzzle())))
          }
        }
      }
      const end = /** @type {import('./link.js').Puzzle} */ (api.getPuzzle())
      seen = stateOf(end)
      // An undo that landed on a state still waiting for its write, because a press came in first, is looked at again; at a state the undo did not move, it stops.
      last = seen !== now && pendingWrites(end).length > 0 ? undefined : seen
    } finally {
      running = false
    }
  }
}
