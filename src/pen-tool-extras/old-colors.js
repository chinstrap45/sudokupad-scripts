// SudokuPad draws an Undo by playing the undo stack again, from its last saved state or the start, and a stroke with no color action (`pc`) before it takes the color of the stroke just undone. The pen pages' `actSend`
// makes every new stroke record its color (#2028); here the first stroke of a solve started without that gets the color it has now, and those after it follow (#2345).
/** @typedef {{ cells: SudokuCell[], undoStack: string[], redoStack: string[], replayStack: string[], stateStack: { actions: number }[], undoSelection?: number }} Solve SudokuPad's puzzle, as far as its stacks go. */
import { undoStackOf } from '../../lib/replay-entries.js'

/** @param {string} entry */
const isColor = (entry) => entry.startsWith('pc')

// The value of a pen stroke stored without a color of its own (an arrow line's and Text Anywhere's undo mark's hold one), else null. Value 0 clears a cell's strokes.
/** @param {string} entry */
const plainValue = (entry) => /^pe:([^0/])(?:\/|$)/u.exec(entry)?.[1] ?? null

/**
 * Where a stack's first pen stroke with no recorded color is, or -1 when a color action comes before every stroke.
 * @param {string[]} stack
 */
export function uncoloredStroke (stack) {
  const first = stack.findIndex((entry) => isColor(entry) || plainValue(entry) !== null)
  return first === -1 || isColor(stack[first]) ? -1 : first
}

// The strokes before the first color action all have one color, since each Undo draws them again in one, so any of them still on the board and not drawn over since tells it.
/**
 * @param {string[]} stack
 * @param {SudokuCell[]} cells
 */
function uncoloredOnBoard (stack, cells) {
  /** @type {Set<string>} */
  const selected = new Set()
  /** @type {Map<string, { rc: string, value: string, plain: boolean }>} */
  const last = new Map()
  let colored = false
  for (const entry of stack) {
    const named = entry.match(/r\d+c\d+/g) ?? []
    if (/^(sl|hl)/.test(entry)) named.forEach((rc) => selected.add(rc))
    else if (entry.startsWith('ds')) (named.length > 0 ? named : [...selected]).forEach((rc) => selected.delete(rc))
    else if (isColor(entry)) colored = true
    else if (entry.startsWith('pe:')) selected.forEach((rc) => last.set(rc + entry[3], { rc, value: entry[3], plain: !colored && plainValue(entry) !== null }))
  }
  const pens = new Map(cells.map((cell) => [cell.toRC(), cell.pen]))
  for (const { rc, value, plain } of last.values()) {
    const held = plain && pens.get(rc)?.find((/** @type {string} */ pen) => pen[0] === value)
    if (held) return held[1]
  }
  return null
}

/** @param {string} entry */
const withoutTime = (entry) => entry.replace(/\/.*$/, '')

/**
 * Puts the color action a solve's first stroke lacks before it, on SudokuPad's stacks and in the replay it saves: a saved state on the stack alone would be gone at the next reload, which plays the replay from its start.
 * @param {Solve} puzzle
 * @param {unknown} stateColor The color SudokuPad draws a stroke with no color action in now, or undefined with its pen tool off: it then draws every stroke in color 1, which is no color to record.
 */
export function recordOldColor (puzzle, stateColor) {
  if (stateColor === undefined) return
  // SudokuPad sets `undoSelection` at the first action, so it is no need the startup check can ask for.
  const { cells, undoStack, redoStack, replayStack, stateStack, undoSelection = 0 } = puzzle
  // Selections made after an Undo lie on the undo stack only until the next Undo or Redo.
  const done = undoStack.slice(0, undoStack.length - undoSelection)
  const played = [...done, ...redoStack.slice().reverse()]
  const at = uncoloredStroke(played)
  if (at === -1) return
  // With no color action on the undo stack, its strokes and a Redo's have the tool's color.
  const color = uncoloredOnBoard(done, cells) ?? (done.some(isColor) ? null : stateColor)
  if (color === null) return
  // Each replay entry carries its place, so the stroke is found among the ones drawn again after an Undo. A replay that does not come to these stacks is left alone.
  const places = undoStackOf([...replayStack.map((entry, i) => `${withoutTime(entry)}/${i}`), ...redoStack.map(() => 'rd')])
  if (places.map(withoutTime).join() !== played.map(withoutTime).join()) return
  const action = `pc:${color}`
  replayStack.splice(Number(places[at].split('/')[1]), 0, `${action}/0`)
  if (at >= done.length) {
    redoStack.splice(played.length - at, 0, action)
    return
  }
  undoStack.splice(at, 0, action)
  // A saved state counts the actions before it.
  stateStack.forEach((state) => { if (state.actions > at) state.actions++ })
}
