// Undo marks: a change to a script's state sends one invisible pen stroke (a pen value SudokuPad stores and never draws, on one cell) in a group of its own, so SudokuPad undoes,
// redoes, saves and replays it. Nothing wraps Undo: the state shown is the starting state plus the changes of the marks still on the stack (docs/research/text-anywhere/undo-marker.md).
// A change is a list of splices, `{ at, removed, added }`.
import { PEN_CLAIMS } from '../../lib/pen-claims.js'
/** @import { Entry } from './types.js' */

export const UNDO_MARK = { pen: PEN_CLAIMS.textAnywhereUndoMark.values[0], row: PEN_CLAIMS.textAnywhereUndoMark.row, col: PEN_CLAIMS.textAnywhereUndoMark.col }

/**
 * @template T
 * @param {T} item
 * @returns {T}
 */
const plainItem = (item) => JSON.parse(JSON.stringify(item))
/**
 * @param {unknown} a
 * @param {unknown} b
 */
export const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// One splice per differing item when the lists are as long, else one splice between their common start and end.
/**
 * @param {Entry[]} before
 * @param {Entry[]} after
 * @returns {UndoChange}
 */
export function diffItems (before, after) {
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
/**
 * @param {Entry[]} items
 * @param {UndoChange[number]} splice
 */
const placeOf = (items, { at, removed }) => {
  if (removed.length === 0) return Math.min(at, items.length)
  /** @param {number} i */
  const here = (i) => i + removed.length <= items.length && removed.every((item, k) => sameItems(items[i + k], item))
  if (here(at)) return at
  for (let i = 0; i < items.length; i++) if (here(i)) return i
  return -1
}

// A splice whose items are gone is skipped, and every item it does not touch stays the same object.
/**
 * @param {Entry[]} items
 * @param {UndoChange} change
 */
export function applyChange (items, change) {
  const next = items.slice()
  for (const splice of change) {
    const place = placeOf(next, splice)
    if (place !== -1) next.splice(place, splice.removed.length, ...splice.added.map(plainItem))
  }
  return next
}

/**
 * @param {Entry[]} items
 * @param {UndoChange} change
 */
export const unapplyChange = (items, change) => applyChange(items, change.map(({ at, removed, added }) => ({ at, removed: added, added: removed })).reverse())

// An entry is a mark by its prefix and its place on the stack, never by comparing a whole stack: a reload writes `ds` as `ds:r1c1`.
/**
 * @param {unknown} entry
 * @param {string} pen
 */
export const isUndoMark = (entry, pen) => typeof entry === 'string' && entry.startsWith(`pe:${pen}`)

// What the pen tool sends for one stroke, in a group of its own, with the player's selection put back inside it (Auto Color Cells' `inOneUndoStep` pattern).
/**
 * @param {{ pen: string, cell: unknown, selected: unknown[] }} mark
 */
export const markEntries = ({ pen, cell, selected }) => [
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
export function sendUndoMark (app, { pen, row, col }) {
  const entries = markEntries({ pen, cell: app.grid.getCell(row, col), selected: [...app.puzzle.selectedCells] })
  const inside = app.puzzle.inGroup ? entries.slice(1, -1) : entries
  app.act(inside[0])
  try {
    for (const entry of inside.slice(1, -1)) app.act(entry)
  } finally {
    app.act(inside[inside.length - 1])
  }
}

// What the stack says to show. Keeps the marks as the positions of their entries, how many marks' changes are in what is shown, the length of the stack last read, and one
// change per mark on the stack or still in Redo, in mark order, so a Redo's change waits there. Per action it reads only the entries that action added and the top mark's, so
// an Undo or a selection costs a constant step. `rebuild` is the one full scan, for a stack loaded whole; once one is due, `step` reads nothing until it runs.
/**
 * @param {{ pen: string, start?: Entry[], changes?: UndoChange[] }} saved
 */
export function createMarkTimeline ({ pen, start = [], changes = [] }) {
  let startSet = start.slice()
  let markChanges = changes.slice()
  /** @type {number[]} */
  let positions = []
  let applied = 0
  let length = 0
  let items = start.slice()
  /** @type {UndoChange | null} */
  let expected = null
  let rebuildDue = false
  // From a Restart until the Undo after it: the starting set and the notes shown before it, which come back with SudokuPad's stack from before it.
  /** @type {{ start: Entry[], items: Entry[], applied: number } | null} */
  let beforeRestart = null
  // A new mark or an edit with no mark after Restart: the changes no longer describe the stack the Undo after Restart loads back.
  let changesStale = false

  const withApplied = () => {
    let shown = startSet
    for (let k = 0; k < applied; k++) shown = applyChange(shown, markChanges[k])
    return shown
  }

  // A change made after Restart ends what the Undo after it could bring back.
  const endRestart = () => {
    if (beforeRestart) changesStale = true
    beforeRestart = null
  }

  /** @param {unknown[]} stack */
  function rebuild (stack) {
    rebuildDue = false
    positions = []
    for (let i = 0; i < stack.length; i++) if (isUndoMark(stack[i], pen)) positions.push(i)
    length = stack.length
    // The old marks come back with none of the old changes' places: they describe nothing, so the starting set shows.
    if (changesStale) markChanges = positions.map(() => /** @type {UndoChange} */ ([]))
    changesStale = false
    applied = Math.min(positions.length, markChanges.length)
    // The Undo after Restart loads back the stack from before it, which is never empty, and the notes come back as they were shown, the starting set with them.
    const restored = stack.length > 0 ? beforeRestart : null
    if (restored) {
      beforeRestart = null
      startSet = restored.start
    }
    items = restored && restored.applied === applied ? restored.items : withApplied()
    return { save: restored !== null }
  }

  /** @param {unknown[]} stack */
  function step (stack) {
    const result = { changed: false, save: false, rebuild: rebuildDue }
    if (rebuildDue) return result
    const n = stack.length
    if (n < length) {
      while (positions.length > 0 && positions[positions.length - 1] >= n) positions.pop()
      while (applied > positions.length) {
        applied--
        items = unapplyChange(items, markChanges[applied])
        result.changed = true
      }
    } else {
      for (let i = length; i < n; i++) {
        if (!isUndoMark(stack[i], pen)) continue
        const k = positions.length
        positions.push(i)
        if (expected) {
          // A new mark ends what Redo held, so only the changes still reachable are kept.
          // Marks on the stack with no saved change (a record lost, or marks from before it) hold an empty one, so each mark keeps its own place in the list.
          markChanges = markChanges.slice(0, k)
          while (markChanges.length < k) markChanges.push([])
          markChanges.push(expected)
          expected = null
          endRestart()
          applied = k + 1
          result.save = true
        } else if (applied === k && markChanges[k]) {
          items = applyChange(items, markChanges[k])
          applied = k + 1
          result.changed = true
        }
      }
    }
    length = n
    const top = positions[positions.length - 1]
    if (top !== undefined && !isUndoMark(stack[top], pen)) {
      rebuildDue = true
      result.rebuild = true
    }
    return result
  }

  // A puzzle's saved starting set and changes, before `rebuild` reads its stack; with none, an empty stack with nothing shown.
  /** @param {{ start?: Entry[], changes?: UndoChange[] }} [saved] */
  function load ({ start: loaded = [], changes: kept = [] } = {}) {
    beforeRestart = null
    changesStale = false
    rebuildDue = false
    startSet = loaded.slice()
    markChanges = kept.slice()
    positions = []
    applied = 0
    length = 0
    items = loaded.slice()
    expected = null
  }

  /** @param {(shown: Entry[]) => boolean} test */
  const someState = (test) => {
    let shown = startSet
    for (let j = 0; ; j++) {
      if (test(shown)) return true
      if (j >= markChanges.length) return false
      shown = applyChange(shown, markChanges[j])
    }
  }

  return {
    shown: () => items,
    rebuild,
    step,
    load,
    // SudokuPad loaded a whole stack (`progressloaded`): it is read by the next `rebuild`.
    stackLoaded () { rebuildDue = true },
    rebuildDue: () => rebuildDue,
    // The change the next mark on the stack carries, and the notes it leaves: `notes` already hold it.
    /**
     * @param {Entry[]} notes
     * @param {UndoChange} change
     */
    expectMark (notes, change) {
      expected = change
      items = notes.slice()
    },
    // An edit with no mark: what is shown becomes `notes`, and the starting set is what they were before every mark applied.
    /** @param {Entry[]} notes */
    unmarkedEdit (notes) {
      endRestart()
      items = notes.slice()
      let before = items
      for (let k = applied - 1; k >= 0; k--) before = unapplyChange(before, markChanges[k])
      startSet = before
    },
    // Whether `notes` are the starting set with the first j changes applied, for some j. Notes something else saved (an older Text Anywhere, a planted value) are not.
    /** @param {Entry[]} notes */
    describes: (notes) => someState((shown) => sameItems(shown, notes)),
    // Whether `notes` are one of those states with one note added, removed or changed: the open note saved while it is typed in (`saveOpenNote`), which no mark describes yet.
    /** @param {Entry[]} notes */
    describesWithOneNoteEdit: (notes) => someState((shown) => oneNoteApart(shown, notes)),
    // The same, against the notes shown now, which `rebuild` has made the state the stack is at.
    /** @param {Entry[]} notes */
    shownWithOneNoteEdit: (notes) => oneNoteApart(items, notes),
    // Restart empties SudokuPad's stack and the starting set. The changes stay, and what was shown waits for the Undo after Restart, which loads the old stack back.
    // A second Restart with no mark or edit since the first keeps what the first set aside: SudokuPad still holds the board from before the first, and the starting set
    // now is the empty one the first left.
    restart () {
      const before = beforeRestart ?? { start: startSet, items, applied }
      load({ changes: markChanges })
      beforeRestart = before
    },
    snapshot: () => ({ start: startSet.map(plainItem), changes: markChanges })
  }
}

/**
 * @param {Entry[]} a
 * @param {Entry[]} b
 */
const oneNoteApart = (a, b) => {
  const change = diffItems(a, b)
  return change.length === 1 && change[0].removed.length <= 1 && change[0].added.length <= 1
}

/** @param {any} splice saved data, checked here */
const isSplice = (splice) => splice !== null && typeof splice === 'object' && Number.isInteger(splice.at) && splice.at >= 0 && Array.isArray(splice.removed) && Array.isArray(splice.added)

// The saved record of a puzzle's starting set and changes; saved data that is not that throws, so `loadEnveloped` sets it aside.
/**
 * @param {any} saved
 */
export function readChanges (saved) {
  if (saved === null || saved === undefined) return null
  if (typeof saved !== 'object' || !Array.isArray(saved.start) || !Array.isArray(saved.changes) || !saved.changes.every((/** @type {any} */ change) => Array.isArray(change) && change.every(isSplice))) {
    throw new Error(`the saved changes are not a starting set and a list of changes: ${JSON.stringify(saved).slice(0, 200)}`)
  }
  return saved
}
