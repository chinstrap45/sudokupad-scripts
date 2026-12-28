import { HALO_GROUPS, HALO_MIXED_GROUPS } from './board-css.js'

// What a batch of changes to the page asks of the digit halo, apart from the drawing: plain records in, a plan out, so a unit test can call every rule.
// The page's reading is halo.js's `factsOf`, which turns one MutationRecord into the facts below.

/**
 * What one record said, read off the page.
 * @typedef {object} Facts
 * @property {boolean} inLayer the record is in the halo's own layer
 * @property {boolean} layerNodeGone a node of the layer was taken out that was there before this batch: SudokuPad put a picture in the place of a copy
 * @property {boolean} ignored it names nothing a text can read: no element, this script's own style, the press claim
 * @property {boolean} noChange nodes were added or removed, and all were this script's own styles or a picture's passing style
 * @property {string | null} groupId the halo group the record is in
 * @property {Element | null} inText the text it is in
 * @property {boolean} childList whether it added or removed nodes, and not an attribute or a character
 * @property {{ isShape: boolean, texts: Element[] }[]} nodes for a change of a group's children, each node added or removed
 * @property {boolean} boardArrival a board, or a node that holds a halo group, came or went
 * @property {boolean} restyling a style sheet or a class of <html>, <body> or the board changed, which can restyle every text
 */

/**
 * @typedef {{ kind: 'board' } | { kind: 'style' } | { kind: 'whole', ids: string[] } | { kind: 'text', id: string, text: Element } | { kind: 'group', id: string }} Change
 */

// What a redraw looks at: a group id to the texts that may have changed, or null to copy the whole group again.
/** @typedef {Map<string, Set<Element> | null>} HaloPlan */

/** @returns {HaloPlan} */
export const wholeBoard = () => new Map(HALO_GROUPS.map(/** @returns {[string, null]} */ (id) => [id, null]))

/**
 * Whether a change of an element's class attribute, from `before` to `now`, added and took off only classes that start with `prefix`.
 * @param {string | null} before
 * @param {string | null} now
 * @param {string} prefix
 */
export function onlyPrefixedClasses (before, now, prefix) {
  const [was, is] = [before, now].map((value) => new Set((value ?? '').split(/\s+/).filter(Boolean)))
  return [...was, ...is].filter((name) => was.has(name) !== is.has(name)).every((name) => name.startsWith(prefix))
}

/** @type {(ids: string[]) => Change} */
const wholeChange = (ids) => ({ kind: 'whole', ids })
/** @type {(id: string, text: Element) => Change} */
const textChange = (id, text) => ({ kind: 'text', id, text })

/**
 * What one record asks for. A change in the layer is none, unless a node that was there is gone. A shape of one mixed group can cover or uncover a text of another, so a change to a
 * shape or to the group itself asks after every mixed group.
 * @param {Facts} facts
 * @returns {Change[]}
 */
export function changesOf (facts) {
  if (facts.inLayer) return facts.layerNodeGone ? [{ kind: 'board' }] : []
  if (facts.ignored || facts.noChange) return []
  if (facts.groupId !== null) {
    const id = facts.groupId
    const mixed = HALO_MIXED_GROUPS.includes(id)
    const ids = mixed ? HALO_MIXED_GROUPS : [id]
    if (facts.inText) return [{ kind: 'text', id, text: facts.inText }]
    if (!facts.childList) return [{ kind: 'whole', ids }]
    return [
      ...facts.nodes.flatMap(({ isShape, texts }) => mixed && isShape ? [wholeChange(ids)] : texts.map((text) => textChange(id, text))),
      { kind: 'group', id }
    ]
  }
  if (facts.boardArrival) return [{ kind: 'board' }]
  return facts.restyling ? [{ kind: 'style' }] : []
}

/**
 * The plan a run of changes asks for: the texts each group must look at again, a group's whole when one says so, every group when the board is new or a style sheet restyled the texts.
 * @param {Iterable<Change>} changes read one at a time: a new board ends the reading
 * @param {() => boolean} lookChanged whether the page looks other than when the copies were made, asked once and only when a style change came and no board
 * @returns {HaloPlan}
 */
export function planOf (changes, lookChanged) {
  /** @type {HaloPlan} */
  const plan = new Map()
  let styled = false
  for (const change of changes) {
    if (change.kind === 'board') return wholeBoard()
    if (change.kind === 'style') styled = true
    else if (change.kind === 'whole') change.ids.forEach((id) => plan.set(id, null))
    else if (plan.get(change.id) !== null) {
      if (!plan.has(change.id)) plan.set(change.id, new Set())
      if (change.kind === 'text') /** @type {Set<Element>} */ (plan.get(change.id)).add(change.text)
    }
  }
  return styled && lookChanged() ? wholeBoard() : plan
}
