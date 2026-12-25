import { DEFAULT_COLOR } from './constants.js'
import { readLooks } from './saved-looks.js'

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
    // A left press in progress. `start`: the index of the note it began on, or -1. `points`: its points on the screen; `pending`: those since the last frame. `samples`: the pointer's
    // `[x, y, time]` over the last SPEED_WINDOW_MS; `settle`: the timer that redraws the move once that window passes with the pointer still. `move`: the notes it moves (each with its
    // index and the note as it was at the press), or null. `shift`, `detail`: the press's Shift key and click count. `rectangle`: the selection rectangle's element once a press on no note has dragged.
    drag: null,
    // A press Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
    pressHeld: false,
    // A right-drag in progress: the last point it reached, the points since the last frame, and the notes it has touched, which go on its release. The right button's `buttons` bit holds it.
    erasing: null,
    // The note open for typing: the index of the text it reopened (-1 for a new one), the note and its element.
    textBox: null,
    // A drag of a resize handle: the note's index in `puzzleNotes`, the note as it was at the press, the corner dragged, the opposite corner on
    // the screen, the dragged corner's offset from the pointer at the press, and the point the last move reached, or null.
    resizing: null,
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
