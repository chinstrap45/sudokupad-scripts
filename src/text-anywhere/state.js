import { DEFAULT_COLOR } from './constants.js'
import { dialogDefaults } from './saved-looks.js'

/** @typedef {import('./types.js').State} State */

/**
 * The gesture in progress when it is of this kind, else null.
 * @template {import('./types.js').Gesture['kind']} K
 * @param {State} state
 * @param {K} kind
 * @returns {Extract<import('./types.js').Gesture, { kind: K }> | null}
 */
export const gestureOf = (state, kind) => /** @type {any} */ (state.gesture?.kind === kind ? state.gesture : null)

/**
 * The press in progress (a drag, an erase or a resize), which another press must wait out; a held key is not one.
 * @param {State} state
 */
export const pressOf = (state) => state.gesture?.kind === 'hold' ? null : state.gesture

/**
 * Makes `record` the gesture in progress. Nothing else sets it.
 * @template {import('./types.js').Gesture} G
 * @param {State} state
 * @param {G} record
 * @returns {G}
 */
export function startGesture (state, record) {
  state.gesture = record
  return record
}

/**
 * Ends `record` when it is still the gesture in progress (a later one may have taken its place). Nothing else clears it.
 * @param {State} state
 * @param {import('./types.js').Gesture | null} record
 */
export function dropGesture (state, record) {
  if (record && state.gesture === record) state.gesture = null
}

// The state's type is what this returns, so a field that starts empty carries its type in a tag before it.
export function createState () {
  return {
    // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
    look: dialogDefaults(),
    shadedFor: '',
    color: DEFAULT_COLOR,
    background: false,
    // Text Anywhere's color set, or null until its first colors are saved.
    /** @type {ColorSet | null} */ colorSet: null,
    // Nothing was saved when the page loaded, so the first colors are the starting ones, not the pen colors this install has been showing.
    freshInstall: false,
    // The one gesture in progress, or null: a left press that drags or selects (`drag`), a right-drag that erases (`erase`), a drag of a resize handle (`resize`) or an arrow or size key held (`hold`).
    // Each kind's own data is its record's (types.js); `startGesture` and `dropGesture` are the only writers.
    /** @type {import('./types.js').Gesture | null} */ gesture: null,
    // A press Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
    pressHeld: false,
    // The note open for typing: the index of the text it reopened (-1 for a new one), the note and its element.
    /** @type {import('./types.js').OpenText | null} */ textBox: null,
    // True from `pagehide` until `pageshow`, which fires when the browser brings the same page back from its back/forward cache.
    pageHidden: false,
    // True from a press that only finished a text box until its release, so the press does nothing else on the page.
    pressFinishedText: false,
    /** @type {TextNote[]} */ puzzleNotes: [],
    /** @type {number[]} */ selected: [],
    // The selection a rectangle being dragged would leave at its release, outlined in place of the selection; null with no rectangle.
    /** @type {number[] | null} */ previewed: null,
    // Hidden by the eye. Not saved, so a reload shows them, and not an undo step.
    notesHidden: false,
    // A note within the hit margin of the pointer but not under it shows its hover look from a class, since :hover needs the pointer on the element.
    // Whether the pointer is over a control is a costly question, so the move is kept and the question asked only where the answer is used.
    /** @type {MouseEvent | null} */ lastMove: null,
    // Set when an Undo or Redo of a mark, or a load of the stack, changed the notes the marks describe. A held Undo key or a replay acts many times a frame, so each act only
    // steps the timeline and a load only asks for a read: the stack is read, and the notes saved and drawn, once in the next frame.
    /** @type {{ rebuilt: boolean } | null} */ markShow: null,
    // What the last load read: the notes saved, and the record (starting set and changes) they came with, kept until a gesture or Restart.
    /** @type {{ saved: TextNote[], record: import('./types.js').MarkRecord } | null} */ loadedMarks: null,
    // The tool a double click on a note switched from, which the box's closing goes back to; null when the solver is in the tool on their own.
    /** @type {string | null} */ returnTool: null,
    /** @type {HTMLElement | null} */ edgeNote: null,
    holdShift: false
  }
}
