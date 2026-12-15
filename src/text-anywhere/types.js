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

export {}
