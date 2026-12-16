/**
 * A text note, pinned to the board (`at`) or fixed on the screen (`fixed`).
 * @typedef {{ kind?: string, text: string, color: number, size: number, opacity?: number, bg?: boolean, box?: number[], at?: number[], fixed?: number[], [key: symbol]: any }} TextNote
 */
/** @typedef {{ left: number, right: number, top: number, bottom: number }} Rect */
/** @typedef {(point: number[]) => number[]} PointMap */
/**
 * One run of a parsed line (parseLine, parseBlock).
 * @typedef {{ text: string, bold?: boolean, italic?: boolean, strike?: boolean, underline?: boolean, code?: boolean, bullet?: boolean, level?: number, numbered?: boolean, checked?: boolean, header?: number, subtext?: boolean, fence?: boolean }} Run
 */
/**
 * What each factory returns, by the name the others reach it by.
 * @typedef {{
 *   noteView: ReturnType<typeof import('./note-view.js').createNoteView>,
 *   toolButton: ReturnType<typeof import('./tool-button.js').createToolButton>,
 *   looks: ReturnType<typeof import('./looks.js').createLooks>,
 *   dialog: ReturnType<typeof import('./dialog.js').createDialog>,
 *   panel: ReturnType<typeof import('./panel.js').createPanel>,
 *   board: ReturnType<typeof import('./board.js').createBoard>,
 *   noteList: ReturnType<typeof import('./note-list.js').createNoteList>,
 *   saving: ReturnType<typeof import('./saving.js').createSaving>,
 *   textBox: ReturnType<typeof import('./text-box.js').createTextBox>,
 *   resize: ReturnType<typeof import('./resize.js').createResize>,
 *   gestures: ReturnType<typeof import('./gestures.js').createGestures>,
 *   keyHolds: ReturnType<typeof import('./key-holds.js').createKeyHolds>
 * }} Parts
 */
/**
 * What runScript hands every factory.
 * @typedef {{ version: string, guard: any, storage: any, boardNotes: any, textTool: any, settingsUi: any, presets: any, undoMarks: any, savedData: any, dialogs: any, state: ReturnType<typeof import('./state.js').createState>, parts: Parts }} Deps
 */

export {}
