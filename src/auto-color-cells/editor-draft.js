import { ACTIVATE_KEYS, ARROW_STEP } from '../../lib/arrow-menu.js'
import { wrapIndex } from '../../lib/basics.js'
import { paintDigit, sameGroups, setDigitGroup, strokeKey } from './groups.js'
import { initialPage, startingBrush } from './palette-layout.js'
import { copyProfile, deleteProfile, indexAfterDelete, indexAfterMove, moveProfile, preloadedState, renameProfile, setActive, setProfileGroups } from './profiles.js'

/** @typedef {import('./types.js').ProfileState} ProfileState */
/** @typedef {import('./types.js').LaidPage} LaidPage */
/** @typedef {import('./types.js').Draft} Draft */
/** @typedef {import('./types.js').Group} Group */

/**
 * @param {string} key
 * @param {number} index
 * @param {number} count
 */
export function rowAfterKey (key, index, count) {
  if (ACTIVATE_KEYS.includes(key)) return index
  if (ARROW_STEP[key]) return wrapIndex(index, ARROW_STEP[key], count)
  return null
}

/** @type {Record<string, number[]>} */
const GRID_STEP = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }
/**
 * @param {string} key
 * @param {number} index
 * @param {ArrayLike<unknown>} usable
 * @param {number} columns
 */
export function gridTarget (key, index, usable, columns) {
  const step = GRID_STEP[key]
  if (!step) return null
  const rows = Math.ceil(usable.length / columns)
  let column = index % columns + step[0]
  let row = Math.floor(index / columns) + step[1]
  while (column >= 0 && column < columns && row >= 0 && row < rows) {
    const next = row * columns + column
    if (usable[next]) return next
    column += step[0]
    row += step[1]
  }
  return null
}

/**
 * @param {number[]} mids
 * @param {number} from
 * @param {number} y
 */
export const dropIndex = (mids, from, y) => mids.filter((mid, i) => i !== from && mid < y).length
// How far row `i` moves aside while row `from` is dragged to `to`: rows between them shift one `step` toward the gap.
/**
 * @param {number} from
 * @param {number} to
 * @param {number} step
 * @param {number} i
 */
export const asideOf = (from, to, step, i) => (from < to && i > from && i <= to ? -step : from > to && i < from && i >= to ? step : 0)

/**
 * @param {Pick<Draft, 'pages' | 'paintKey' | 'origins'> & Partial<Draft>} draft
 * @param {ProfileState} state
 * @param {number} selected
 * @returns {Draft}
 */
function showingProfile (draft, state, selected) {
  const groups = state.profiles[selected].groups
  const brush = startingBrush(groups, draft.pages)
  return { ...draft, state, selected, keptName: state.profiles[selected].name, brush, page: initialPage(draft.pages, brush) }
}
// `origins` holds, for each profile of the draft, its place among the profiles the dialog opened on (null for one made here), so a Save can tell what this dialog changed (`mergeProfiles`).
// `keptName` is the selected profile's name when it was selected (an emptied name field keeps it); `paintKey` is undefined before a stroke's first digit, null for a stroke that clears.
/**
 * @param {ProfileState} state
 * @param {LaidPage[]} pages
 */
export const openingDraft = (state, pages) => showingProfile({ pages, paintKey: undefined, origins: openedOn(state) }, state, state.active)

// An edit that changes nothing may still return a new object, so edit()'s changed answer is exact only for the events whose callers read it.
/**
 * @param {ProfileState} state
 * @returns {Array<number | null>}
 */
export const openedOn = (state) => state.profiles.map((_, i) => i)
/**
 * @param {ProfileState} state
 * @returns {Array<number | null>}
 */
export const madeHere = (state) => /** @type {Array<null>} */ (new Array(state.profiles.length).fill(null))

// `moveProfile`'s order, applied to the origins.
/**
 * @param {Array<number | null>} origins
 * @param {number} from
 * @param {number} to
 */
function movedOrigins (origins, from, to) {
  const order = [...origins]
  order.splice(to, 0, ...order.splice(from, 1))
  return order
}

/**
 * @param {Draft} draft
 * @param {{ type: string, [field: string]: any }} event
 */
export function reduceDraft (draft, event) {
  const { state, selected, brush } = draft
  const groups = state.profiles[selected].groups
  /** @param {Group[]} next */
  const withGroups = (next) => (sameGroups(next, groups) ? draft : { ...draft, state: setProfileGroups(state, selected, next) })
  /**
   * @param {ProfileState} next
   * @param {number} nextSelected
   */
  const showing = (next, nextSelected, origins = draft.origins) => (next === state ? draft : showingProfile({ ...draft, origins }, next, nextSelected))
  switch (event.type) {
    case 'select': return showingProfile(draft, state, event.index)
    case 'rename': return { ...draft, state: renameProfile(state, selected, event.name.trim() === '' ? draft.keptName : event.name) }
    case 'brush': return { ...draft, brush: event.key }
    case 'page': return { ...draft, page: event.page }
    case 'clear': return withGroups([])
    case 'restore': {
      const preloaded = preloadedState()
      return JSON.stringify(state) === JSON.stringify(preloaded) ? draft : showingProfile({ ...draft, origins: madeHere(preloaded) }, preloaded, 0)
    }
    case 'press': return draft.paintKey === undefined ? draft : { ...draft, paintKey: undefined }
    case 'paint': {
      if (brush === null) return draft
      const paintKey = draft.paintKey === undefined ? strokeKey(groups, event.digit, brush) : draft.paintKey
      const painted = withGroups(setDigitGroup(groups, event.digit, paintKey))
      return paintKey === draft.paintKey ? painted : { ...painted, paintKey }
    }
    case 'key-paint': return brush === null ? draft : withGroups(paintDigit(groups, event.digit, brush))
    case 'choose':
      if (event.role === 'cell-profile') return { ...draft, state: setActive(state, Number(event.value)) }
      throw new Error(`reduceDraft: no pulldown ${event.role}`)
    case 'new-profile': {
      const next = copyProfile(state, selected)
      return showing(next, next.profiles.length - 1, [...draft.origins, null])
    }
    case 'delete': return showing(deleteProfile(state, event.index), indexAfterDelete(selected, event.index, state.profiles.length), draft.origins.filter((_, i) => i !== event.index))
    case 'move': return event.from === event.to ? draft : showing(moveProfile(state, event.from, event.to), indexAfterMove(selected, event.from, event.to), movedOrigins(draft.origins, event.from, event.to))
    case 'paste': return event.state ? showingProfile({ ...draft, origins: openedOn(event.state) }, event.state, event.state.active) : draft
  }
  throw new Error(`reduceDraft: no edit ${event.type}`)
}
