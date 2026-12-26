import { groupKeys, keyOfDigitMap } from './groups.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').PlanCell} PlanCell */
/** @typedef {any} Mode a session mode, kept as given and never read here: the tests give it plain labels, the session its `{ on }` object. */
/** @typedef {import('./types.js').CellProfile} CellProfile */
/** @typedef {import('./types.js').StepProfiles} StepProfiles */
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

// The mode and cell profile steps that left an undo step, each `at` the undo stack's length after it, so Undo and Redo can move them along.
export function createModeHistory () {
  /** @type {ModeStep[]} */
  const done = []
  /** @type {ModeStep[]} */
  let undone = []
  /** @type {{ done: ModeStep[], undone: ModeStep[] } | null} */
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
      if (done.length > 0 || undone.length > 0) beforeRestart = { done: [...done], undone }
      done.length = 0
      undone = []
    },
    restoreBeforeRestart () {
      if (!beforeRestart) return
      done.splice(0, done.length, ...beforeRestart.done)
      undone = beforeRestart.undone
      beforeRestart = null
    }
  }
}

// The replay entries that are not inside a `gs`..`ge` group: what SudokuPad puts back after a Restart besides its coloring, a Keep Time Restart's `wait` among them.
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
