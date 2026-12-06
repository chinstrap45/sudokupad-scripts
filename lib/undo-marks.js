/* eslint-disable no-unused-vars */
// Undo marks: a script's own state on SudokuPad's undo stack. A change to the state sends one undo mark, an invisible pen stroke (a pen value SudokuPad stores and
// never draws, on one cell) in a group of its own, so SudokuPad stores, undoes, redoes, saves and replays it like any pen stroke. Nothing wraps Undo: after each action
// the state shown is the starting state with the changes of the marks still on the stack applied in order (docs/research/text-anywhere/undo-marker.md).
// A change is a list of splices, `{ at, removed, added }`, over a list of items (Text Anywhere's notes); `pen`, `row` and `col` are the caller's, so a second script takes its own pen value.

const plainItem = (item) => JSON.parse(JSON.stringify(item))
const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The change from `before` to `after`: one splice per item that differs when the lists are as long, else one splice between their common start and end.
/**
 * @param {any[]} before
 * @param {any[]} after
 * @returns {UndoChange}
 */
function diffItems (before, after) {
  if (before.length === after.length) {
    return before.flatMap((item, at) => sameItems(item, after[at]) ? [] : [{ at, removed: [plainItem(item)], added: [plainItem(after[at])] }])
  }
  let head = 0
  while (head < before.length && head < after.length && sameItems(before[head], after[head])) head++
  let tail = 0
  while (tail < before.length - head && tail < after.length - head && sameItems(before[before.length - 1 - tail], after[after.length - 1 - tail])) tail++
  return [{ at: head, removed: before.slice(head, before.length - tail).map(plainItem), added: after.slice(head, after.length - tail).map(plainItem) }]
}

// Where `removed` sits in `items`: at `at` when it is there, else the first place it is found; -1 when it is gone.
const placeOf = (items, { at, removed }) => {
  if (removed.length === 0) return Math.min(at, items.length)
  const here = (i) => i + removed.length <= items.length && removed.every((item, k) => sameItems(items[i + k], item))
  if (here(at)) return at
  for (let i = 0; i < items.length; i++) if (here(i)) return i
  return -1
}

// The list with each splice of `change` applied in order; a splice whose items are gone is skipped, and every item it does not touch stays the same object.
/**
 * @param {any[]} items
 * @param {UndoChange} change
 */
function applyChange (items, change) {
  const next = items.slice()
  for (const splice of change) {
    const place = placeOf(next, splice)
    if (place !== -1) next.splice(place, splice.removed.length, ...splice.added.map(plainItem))
  }
  return next
}

// The inverse: the splices back to front, each with what it removed and what it added swapped.
/**
 * @param {any[]} items
 * @param {UndoChange} change
 */
const unapplyChange = (items, change) => applyChange(items, change.map(({ at, removed, added }) => ({ at, removed: added, added: removed })).reverse())

// An entry is a mark by its prefix and its place on the stack, never by comparing a whole stack: a reload writes `ds` as `ds:r1c1`.
/**
 * @param {unknown} entry
 * @param {string} pen
 */
const isUndoMark = (entry, pen) => typeof entry === 'string' && entry.startsWith(`pe:${pen}`)

// What the pen tool sends for one stroke, in a group of its own, with the player's selection put back inside it (Color by Digit's `inOneUndoStep` pattern).
/**
 * @param {{ pen: string, cell: unknown, selected: unknown[] }} mark
 */
const markEntries = ({ pen, cell, selected }) => [
  { type: 'groupstart' },
  { type: 'deselect' },
  { type: 'select', arg: [cell] },
  { type: 'pen', arg: `${pen}1` },
  { type: 'deselect' },
  ...(selected.length > 0 ? [{ type: 'select', arg: selected }] : []),
  { type: 'groupend' }
]

// Always through `app.act`, never `Puzzle.exec` or `Cell.propSet`. Already inside a group, the mark joins it.
/**
 * @param {SudokuPadApp} app
 * @param {{ pen: string, row: number, col: number }} where
 */
function sendUndoMark (app, { pen, row, col }) {
  const entries = markEntries({ pen, cell: app.grid.getCell(row, col), selected: [...app.puzzle.selectedCells] })
  const inside = app.puzzle.inGroup ? entries.slice(1, -1) : entries
  app.act(inside[0])
  try {
    for (const entry of inside.slice(1, -1)) app.act(entry)
  } finally {
    app.act(inside[inside.length - 1])
  }
}

// What the stack says to show. Keeps the stack's marks as the positions of their entries, the count of marks whose change is in what is shown, the length of the stack last
// read and one change for each mark ever sent, in the order of the marks, so a Redo's change waits there. Per action it reads only the entries that action added and the top mark's:
// an Undo or a selection costs a constant step, and one change is applied for each mark an Undo or Redo crosses. `rebuild` is the one full scan, for a load.
/**
 * @param {{ pen: string, start?: any[], changes?: UndoChange[] }} saved
 */
function createMarkTimeline ({ pen, start = [], changes = [] }) {
  let startSet = start.slice()
  let known = changes.slice()
  let positions = []
  let applied = 0
  let length = 0
  let items = start.slice()
  let pending = null
  // After a Restart the old changes wait for the Undo that loads the old stack back. A new mark or an edit with no mark first makes them foreign to it.
  let restarted = false
  let foreign = false

  const withApplied = () => {
    let shown = startSet
    for (let k = 0; k < applied; k++) shown = applyChange(shown, known[k])
    return shown
  }

  function rebuild (stack) {
    positions = []
    for (let i = 0; i < stack.length; i++) if (isUndoMark(stack[i], pen)) positions.push(i)
    length = stack.length
    // The old marks come back with none of the old changes' places: they describe nothing, so the starting set shows.
    if (foreign) known = positions.map(() => [])
    foreign = false
    // A stack with marks is the old one loaded back (or a reload): the Restart's wait is over.
    if (positions.length > 0) restarted = false
    applied = Math.min(positions.length, known.length)
    items = withApplied()
    return { changed: true, save: false, rebuilt: true }
  }

  function step (stack) {
    const n = stack.length
    const result = { changed: false, save: false, rebuilt: false }
    if (n < length) {
      while (positions.length > 0 && positions[positions.length - 1] >= n) positions.pop()
      while (applied > positions.length) {
        applied--
        items = unapplyChange(items, known[applied])
        result.changed = true
      }
    } else {
      for (let i = length; i < n; i++) {
        if (!isUndoMark(stack[i], pen)) continue
        const k = positions.length
        positions.push(i)
        if (pending) {
          // A new mark ends what Redo held, so only the changes still reachable are kept.
          // Marks on the stack with no saved change (a record lost, or marks from before it) hold an empty one, so each mark keeps its own place in the list.
          known = known.slice(0, k)
          while (known.length < k) known.push([])
          known.push(pending)
          pending = null
          foreign = restarted
          applied = k + 1
          result.save = true
        } else if (applied === k && known[k]) {
          items = applyChange(items, known[k])
          applied = k + 1
          result.changed = true
        }
      }
    }
    length = n
    const top = positions[positions.length - 1]
    if (top !== undefined && !isUndoMark(stack[top], pen)) return rebuild(stack)
    return result
  }

  return {
    shown: () => items,
    rebuild,
    step,
    // The change the next mark on the stack carries, and the notes it leaves: `notes` already hold it.
    record (notes, change) {
      pending = change
      items = notes.slice()
    },
    // An edit with no mark: what is shown becomes `notes`, and the starting set is what they were before every mark applied.
    retarget (notes) {
      foreign = restarted
      items = notes.slice()
      let before = items
      for (let k = applied - 1; k >= 0; k--) before = unapplyChange(before, known[k])
      startSet = before
    },
    // Whether `notes` are what the starting set shows with the first j changes applied, for some j: the saved notes the record describes. Notes something else saved
    // (an older Text Anywhere, a planted value) are not, and the record is then no account of them.
    accounts (notes) {
      const want = JSON.stringify(notes)
      let shown = startSet
      for (let j = 0; ; j++) {
        if (JSON.stringify(shown) === want) return true
        if (j >= known.length) return false
        shown = applyChange(shown, known[j])
      }
    },
    // A puzzle's saved starting set and changes, before `rebuild` reads its stack; with none, an empty stack with nothing shown, which is Restart.
    load ({ start: loaded = [], changes: kept = [], restarting = false } = {}) {
      restarted = restarting
      foreign = false
      startSet = loaded.slice()
      known = kept.slice()
      positions = []
      applied = 0
      length = 0
      items = loaded.slice()
      pending = null
    },
    snapshot: () => ({ start: startSet.map(plainItem), changes: known })
  }
}

// `wrap` is the caller's guard for the listeners. `onResult` runs after each step or rebuild with its result.
/**
 * @param {SudokuPadApp} app
 * @param {(handler: (...args: any[]) => void) => (...args: any[]) => unknown} wrap
 * @param {ReturnType<typeof createMarkTimeline>} timeline
 * @param {(result: { changed: boolean, save: boolean, rebuilt: boolean }) => void} onResult
 */
function watchUndoMarks (app, wrap, timeline, onResult) {
  app.puzzle.on('act', wrap(() => onResult(timeline.step(app.puzzle.undoStack))))
  app.puzzle.on('progressloaded', wrap(() => onResult(timeline.rebuild(app.puzzle.undoStack))))
}

const isSplice = (splice) => splice !== null && typeof splice === 'object' && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added)

// The saved record of a puzzle's starting set and changes; saved data that is not that throws, so `loadEnveloped` sets it aside.
/**
 * @param {any} saved
 */
function readChanges (saved) {
  if (saved === null || saved === undefined) return null
  if (typeof saved !== 'object' || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((change) => Array.isArray(change) && change.every(isSplice))) {
    throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`)
  }
  return saved
}
