import { groupKeys, keyOfDigitMap } from './groups.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').PlanCell} PlanCell */
/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').CellProfile} CellProfile */
/** @typedef {import('./types.js').StepProfiles} StepProfiles */
/** @typedef {string[] | null | typeof UNKNOWN_COLORS} SpanColors */
/** @typedef {{ from: number, colors: SpanColors }} ColorSpan */
/** @typedef {{ at: number, from: Mode, to: Mode, profiles: StepProfiles, pageOnly?: boolean }} ModeStep `pageOnly`: a step the player did not take, which moves the button on this page and saves nothing. */

// The coloring of a replaced profile that an Undo brought back, as the colors it put on each given: it took a group color off a given and left every
// clear given of one digit colored alike, as a profile does and a color given by hand does not. Empty for any other Undo.
/**
 * @param {PlanCell[]} before
 * @param {PlanCell[]} after
 * @param {Group[]} groups
 * @returns {Array<{ index: number, keys: string[] }>}
 */
export function restoredColoring (before, after, groups) {
  const keys = groupKeys(groups)
  const givens = after.flatMap((cell, index) => (cell.given === '' || cell.fogged ? [] : [{ index, digit: cell.given, was: before[index].colours, now: cell.colours }]))
  if (!givens.some(({ was, now }) => was.some((key) => keys.includes(key) && !now.includes(key)))) return []
  const looks = new Map()
  const alike = givens.every(({ digit, now }) => {
    const look = [...now].sort().join()
    if (!looks.has(digit)) looks.set(digit, look)
    return looks.get(digit) === look
  })
  if (!alike) return []
  return givens.flatMap(({ index, was, now }) => {
    const putOn = now.filter((key) => !was.includes(key))
    return putOn.length > 0 ? [{ index, keys: putOn }] : []
  })
}

// Whether the givens that take a group color all lack it in `after` and not in `before`: an Undo took their coloring back.
/**
 * @param {PlanCell[]} before
 * @param {PlanCell[]} after
 * @param {Group[]} groups
 */
export function strippedGivens (before, after, groups) {
  const keyOfDigit = keyOfDigitMap(groups)
  const wanted = after.flatMap((cell, index) => (cell.given !== '' && keyOfDigit[cell.given] !== undefined ? [{ index, key: keyOfDigit[cell.given] }] : []))
  /** @param {PlanCell[]} cells */
  const colored = (cells) => wanted.filter(({ index, key }) => cells[index].colours.includes(key)).length
  return colored(before) > 0 && colored(after) === 0
}

export const UNKNOWN_COLORS = 'unknown'

// Which group colors the board holds at each length of the undo stack, `from` that length up to the next span's: the keys coloring put on, null where coloring was off (a color there is the player's own),
// or unknown for steps from before the puzzle was opened.
export function createColorSpans () {
  /** @type {ColorSpan[]} */
  let spans = []
  /** @type {ColorSpan[] | null} */
  let beforeRestart = null
  /** @param {number} depth */
  const at = (depth) => spans.findLast((span) => span.from <= depth)?.colors ?? null
  return {
    at,
    all: () => spans,
    /** @param {ColorSpan[]} saved */
    load (saved) {
      spans = saved
      beforeRestart = null
    },
    /**
     * @param {number} from
     * @param {SpanColors} colors
     */
    set (from, colors) {
      spans = [...spans.filter((span) => span.from < from), { from, colors }, ...spans.filter((span) => span.from > from)]
    },
    // Names the colors of the board at `depth` alone: the steps above it, still there to redo, keep theirs.
    /**
     * @param {number} depth
     * @param {SpanColors} colors
     */
    setBelowRedo (depth, colors) {
      const above = { from: depth + 1, colors: at(depth + 1) }
      spans = [...spans.filter((span) => span.from < depth), { from: depth, colors }, above, ...spans.filter((span) => span.from > depth + 1)]
    },
    // A new move at `depth` ends the steps that could have been redone.
    /** @param {number} depth */
    forgetAbove (depth) { spans = spans.filter((span) => span.from <= depth) },
    /** @param {SpanColors} colors */
    open (colors) {
      spans = [{ from: 0, colors }]
      beforeRestart = null
    },
    // `sameBoard` as in the mode history's `restart`.
    /**
     * @param {boolean} sameBoard
     * @param {SpanColors} colors
     */
    restart (sameBoard, colors) {
      if (!sameBoard || beforeRestart === null) beforeRestart = spans
      spans = [{ from: 0, colors }]
    },
    restoreBeforeRestart () {
      if (beforeRestart === null) return
      spans = beforeRestart
      beforeRestart = null
    }
  }
}

/** @type {Mode} */
const OFF = { on: false }
/** @param {ModeStep} step */
const movesProfile = ({ profiles: { from, to } }) => from.name !== to.name || from.groups !== undefined || to.groups !== undefined
/** @param {ModeStep[]} steps */
const withModeOff = (steps) => steps.filter(movesProfile).map((step) => ({ ...step, from: OFF, to: OFF }))

// The mode and cell profile steps that left an undo step, each `at` the undo stack's length after it, so Undo and Redo can move them along.
export function createModeHistory () {
  /** @type {ModeStep[]} */
  const done = []
  /** @type {ModeStep[]} */
  let undone = []
  /** @type {ModeStep[] | null} */
  let beforeRestart = null
  return {
    /**
     * @param {number} at
     * @param {Mode} from
     * @param {Mode} to
     * @param {StepProfiles} profiles
     */
    record (at, from, to, profiles) {
      done.push({ at, from, to, profiles })
      undone = []
    },
    // The mode and the cell profile before the earliest step an Undo down to `stackLength` took back.
    // `now` is the cell profile in force: a pick that left no undo step since the latest step taken back is the one a Redo of that step puts back.
    // A step's own profile, groups and all, stays when `now` bears its name, so a Redo of a Save still puts the saved groups back.
    /**
     * @param {number} stackLength
     * @param {CellProfile} [now]
     */
    undo (stackLength, now) {
      const first = done.findIndex((step) => step.at > stackLength)
      if (first < 0) return undefined
      const taken = done.splice(first).reverse()
      if (now && now.name !== taken[0].profiles.to.name) taken[0].profiles = { ...taken[0].profiles, to: now }
      undone.push(...taken)
      const earliest = taken[taken.length - 1]
      return { mode: earliest.from, profile: earliest.profiles.from, pageOnly: earliest.pageOnly === true }
    },
    /** @param {number} stackLength */
    redo (stackLength) {
      const put = []
      while (undone.length > 0 && undone[undone.length - 1].at <= stackLength) put.push(undone.pop())
      if (put.length === 0) return undefined
      done.push(...put)
      const latest = put[put.length - 1]
      return { mode: latest.to, profile: latest.profiles.to, pageOnly: latest.pageOnly === true }
    },
    forgetRedo () { undone = [] },
    // Turning coloring off is no step (Chris, 2026-12-27): no step from before it, taken back or put back, turns coloring on, and one that only did that is dropped.
    turnOff () {
      done.splice(0, done.length, ...withModeOff(done))
      undone = withModeOff(undone)
      if (beforeRestart) beforeRestart = withModeOff(beforeRestart)
    },
    forget () {
      done.length = 0
      undone = []
      beforeRestart = null
    },
    // A step this history never recorded (the load's or the opening's coloring, or one from before a reload) that an Undo took back: a Redo that brings the stack to `at` puts it back, and it and the Undo after it move this page only.
    /**
     * @param {number} at
     * @param {Mode} from
     * @param {Mode} to
     * @param {StepProfiles} profiles
     */
    tookBack (at, from, to, profiles) { undone.push({ at, from, to, profiles, pageOnly: true }) },
    // A Restart empties the undo stack, but SudokuPad's next Undo on the empty stack brings back the board from before it, stack included.
    // `sameBoard`: SudokuPad kept the board from before the earlier Restart, because nothing was entered since; when something was, the board it keeps is the later one's,
    // which holds none of the steps set aside before, and they are dropped.
    /** @param {boolean} sameBoard */
    restart (sameBoard) {
      if (!sameBoard) beforeRestart = null
      if (done.length > 0) beforeRestart = [...done]
      done.length = 0
      undone = []
    },
    // `length`: how many undo entries that board has. The moves undone since the Restart are on its redo stack, and only they: the Restart's own clears emptied the one from before it.
    /** @param {number} length */
    restoreBeforeRestart (length) {
      done.splice(0, done.length, ...(beforeRestart ?? []))
      undone = undone.map((step) => ({ ...step, at: step.at + length }))
      beforeRestart = null
    }
  }
}

// The replay entries that are not inside a `gs`..`ge` group: an unplayed puzzle's selections and the `wait` of a Restart with Keep Time, without the opening coloring.
/** @param {string[]} entries */
export function outsideGroups (entries) {
  let inside = false
  return entries.filter((entry) => {
    const act = entry.split('/')[0]
    if (act === 'gs') inside = true
    const keep = !inside && act !== 'ge'
    if (act === 'ge') inside = false
    return keep
  })
}
