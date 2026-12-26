import { DEFAULT_COLOR } from './constants.js'
import { readLooks } from './saved-looks.js'

/**
 * The gesture in progress when it is of this kind, else null.
 * @template {import('./types.js').Gesture['kind']} K
 * @param {import('./types.js').State} state
 * @param {K} kind
 * @returns {Extract<import('./types.js').Gesture, { kind: K }> | null}
 */
export const gestureOf = (state, kind) => /** @type {any} */ (state.gesture?.kind === kind ? state.gesture : null)

/**
 * The press in progress (a drag, an erase or a resize), which another press must wait out; a held key is not one.
 * @param {import('./types.js').State} state
 */
export const pressOf = (state) => state.gesture?.kind === 'hold' ? null : state.gesture

/**
 * Makes `record` the gesture in progress. Nothing else sets it.
 * @template {import('./types.js').Gesture} G
 * @param {import('./types.js').State} state
 * @param {G} record
 * @returns {G}
 */
export function startGesture (state, record) {
  state.gesture = record
  return record
}

/**
 * Ends `record` when it is still the gesture in progress (a later one may have taken its place). Nothing else clears it.
 * @param {import('./types.js').State} state
 * @param {import('./types.js').Gesture | null} record
 */
export function dropGesture (state, record) {
  if (record && state.gesture === record) state.gesture = null
}

/** @returns {import('./types.js').State} */
export function createState () {
  return {
    // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
    look: readLooks(/** @type {Store} */ ({ getData: () => null, setData () {}, removeData () {} })),
    shadedFor: '',
    color: DEFAULT_COLOR,
    background: false,
    // Text Anywhere's color set, or null until its first colors are saved.
    colorSet: null,
    // Nothing was saved when the page loaded, so the first colors are the starting ones, not the pen colors this install has been showing.
    freshInstall: false,
    // The one gesture in progress, or null: a left press that drags or selects (`drag`), a right-drag that erases (`erase`), a drag of a resize handle (`resize`) or an arrow or size key held (`hold`).
    // Each kind's own data is its record's (types.js); `startGesture` and `dropGesture` are the only writers.
    gesture: null,
    // A press Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
    pressHeld: false,
    // The note open for typing: the index of the text it reopened (-1 for a new one), the note and its element.
    textBox: null,
    // True from a press that only finished a text box until its release, so the press does nothing else on the page.
    pressFinishedText: false,
    puzzleNotes: [],
    selected: [],
    // The selection a rectangle being dragged would leave at its release, outlined in place of the selection; null with no rectangle.
    previewed: null,
    // Hidden by the eye. Not saved, so a reload shows them, and not an undo step.
    notesHidden: false,
    // A note within the hit margin of the pointer but not under it shows its hover look from a class, since :hover needs the pointer on the element.
    // Whether the pointer is over a control is a costly question, so the move is kept and the question asked only where the answer is used.
    lastMove: null,
    // Set when an Undo or Redo of a mark, or a load of the stack, changed the notes the marks describe. A held Undo key or a replay acts many times a frame, so each act only
    // steps the timeline and a load only asks for a read: the stack is read, and the notes saved and drawn, once in the next frame.
    markShow: null,
    // What the last load read: the notes saved, and the record (starting set and changes) they came with, kept until a gesture or Restart.
    loadedMarks: null,
    // The tool a double click on a note switched from, which the box's closing goes back to; null when the solver is in the tool on their own.
    returnTool: null,
    edgeNote: null,
    holdShift: false
  }
}
