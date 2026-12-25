/**
 * A text note, pinned to the board (`at`) or fixed on the screen (`fixed`).
 * @typedef {{ kind?: string, text: string, color: number, size: number, opacity?: number, bg?: boolean, box?: number[], at?: number[], fixed?: number[], [key: symbol]: any }} TextNote
 */
/** One entry of a saved or shown note list: a note, or an entry of an earlier version that is kept and saved back as it is, so its shape is anything. @typedef {any} Entry */
/** @typedef {{ left: number, right: number, top: number, bottom: number }} Rect */
/** @typedef {(point: number[]) => number[]} PointMap */
/** @typedef {(note: TextNote) => TextNote} NoteChange */
/** A mouse event on the page's elements, which is where a press the tool hears is aimed. @typedef {MouseEvent & { target: Element }} ElementEvent */
/** @typedef {{ name: 'width' | 'opacity', shown: 'sizeShown' | 'opacityShown', label: string, range: SliderRange, read: (saved: any) => number, panelRange: () => SliderRange, fromPanel: (value: number) => number, change: (value: number) => NoteChange }} SliderLook */
/** @typedef {{ box: Rect, toBoard: PointMap, toScreen: PointMap, scale: number, matrix: number[], lit: Rect }} BoardMap */
/**
 * One piece of a note's text (pieceKinds): a fenced code block (`lines`), a list line (`runs`, its line `index`), a header or subtext line, or plain runs.
 * @typedef {{ kind: string, block: boolean, empty: boolean, lines?: string[], runs?: Run[], index?: number }} Piece
 */
/** @typedef {{ width: number, opacity: number, sizeShown: boolean, opacityShown: boolean, outline: string, boxColor: string, frame: boolean, noteFont: string }} NoteLooks */
/**
 * A left press in progress (state.drag). `start`: the index of the note it began on, or -1. `move`: the notes it moves, each with its index and the note as it was at the press.
 * `shown`: the offset the last frame drew the move at; `origin`: where the pressed note's element was at the first move.
 * @typedef {{ start: number, move: { index: number, note: TextNote }[] | null, points: number[][], pending: number[][], samples: number[][], settle: ReturnType<typeof setTimeout> | null, shift: boolean, detail: number, rectangle: HTMLElement | null, cancelled?: boolean, shown?: number[], origin?: number[] }} Drag
 */
/** @typedef {{ last: number[], pending: number[][], touched: Set<TextNote> }} Erase */
/** @typedef {{ index: number, note: TextNote, corner: number[], anchor: number[], offset: number[], autoSize: number[], to: number[] | null, cancelled?: boolean }} Resizing */
/**
 * The note open for typing (state.textBox). `box`, `shift`: where it lies on the screen and how far it is moved in from the window's edge; `caret`: the selection kept while a panel control has the focus;
 * `swapCaret`: where a typed symbol's swap left the caret; `saved`: the open note was saved as typed.
 * @typedef {{ index: number, note: TextNote, element: HTMLElement, before: TextNote[], box?: Rect, shift?: number[], caret?: Range | null, swapCaret?: { node: Node | null, offset: number } | null, saved?: boolean }} OpenText
 */
/** @typedef {{ start: TextNote[], changes: UndoChange[] }} MarkRecord */
/**
 * @typedef {{
 *   look: NoteLooks, shadedFor: string, color: number, background: boolean, colorSet: ColorSet | null, freshInstall: boolean,
 *   drag: Drag | null, pressHeld: boolean, erasing: Erase | null, textBox: OpenText | null, resizing: Resizing | null, pressFinishedText: boolean,
 *   puzzleNotes: TextNote[], selected: number[], previewed: number[] | null, notesHidden: boolean, hoverPoint: number[] | null,
 *   markShow: { rebuilt: boolean } | null, loadedMarks: { saved: TextNote[], record: MarkRecord } | null,
 *   returnTool: string | null, edgeNote: HTMLElement | null, holdShift: boolean
 * }} State
 */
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
 * @typedef {{ version: string, guard: ReturnType<typeof import('../../lib/sudokupad.js').createGuard>, storage: Feature, boardNotes: Feature, textTool: Feature, settingsUi: Feature, presets: Feature, undoMarks: Feature, savedData: Store, dialogs: DialogFramework, state: State, parts: Parts }} Deps
 */

export {}
