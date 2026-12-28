/**
 * @typedef {{ key: string, digits: string[] }} Group
 * @typedef {{ on: boolean }} Mode
 * @typedef {{ name: string, groups: Group[] }} Profile
 * @typedef {{ profiles: Profile[], active: number }} ProfileState
 * @typedef {{ digit: string, colours: string[], centre: Array<string | number> }} PlanCell `digit` is a given or an entered digit, '' for none.
 * @typedef {{ digit: string, cellKey?: string }} Chip
 * @typedef {{ key: string, value: string }} Slot
 * @typedef {{ page: number, current: boolean, slots: Array<Slot | null> }} LaidPage
 * @typedef {ReturnType<typeof import('./session.js').createSession>} Session
 * @typedef {SudokuPadApp} App SudokuPad's app.
 * @typedef {{ pages: LaidPage[], paintKey: string | null | undefined, state: ProfileState, selected: number, keptName: string, brush: string | null, page: number, origins: Array<number | null> }} Draft
 */

export {}
