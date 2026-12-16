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
 * An object literal's type from a .js file takes any member name; a mapped copy takes only its own.
 * @template T
 * @typedef {{ [K in keyof T]: T[K] }} Closed
 */
/**
 * What each factory returns, by the name the others reach it by.
 * @typedef {{
 *   noteView: Closed<ReturnType<typeof import('./note-view.js').createNoteView>>,
 *   toolButton: Closed<ReturnType<typeof import('./tool-button.js').createToolButton>>,
 *   looks: Closed<ReturnType<typeof import('./looks.js').createLooks>>,
 *   dialog: Closed<ReturnType<typeof import('./dialog.js').createDialog>>,
 *   panel: Closed<ReturnType<typeof import('./panel.js').createPanel>>,
 *   board: Closed<ReturnType<typeof import('./board.js').createBoard>>,
 *   noteList: Closed<ReturnType<typeof import('./note-list.js').createNoteList>>,
 *   saving: Closed<ReturnType<typeof import('./saving.js').createSaving>>,
 *   textBox: Closed<ReturnType<typeof import('./text-box.js').createTextBox>>,
 *   resize: Closed<ReturnType<typeof import('./resize.js').createResize>>,
 *   gestures: Closed<ReturnType<typeof import('./gestures.js').createGestures>>,
 *   keyHolds: Closed<ReturnType<typeof import('./key-holds.js').createKeyHolds>>
 * }} Parts
 */
/**
 * What runScript hands every factory.
 * @typedef {{ version: string, guard: any, storage: any, boardNotes: any, textTool: any, settingsUi: any, presets: any, undoMarks: any, savedData: any, dialogs: any, state: Closed<ReturnType<typeof import('./state.js').createState>>, parts: Parts }} Deps
 */

export {}
