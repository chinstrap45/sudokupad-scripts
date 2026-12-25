/**
 * @typedef {{ key: string, digits: string[] }} Group
 * @typedef {{ on: boolean }} Mode
 * @typedef {{ name: string, groups: Group[] }} Profile
 * @typedef {{ profiles: Profile[], active: number }} ProfileState
 * @typedef {{ fogged?: boolean, given: string, value: string, colours: string[], centre: Array<string | number> }} PlanCell
 * @typedef {{ action: string, key: string, indices: number[] }} ColorOp
 * @typedef {{ digit: string, cellKey?: string }} Chip
 * @typedef {{ key: string, value: string }} Slot
 * @typedef {{ page: number, current: boolean, slots: Array<Slot | null> }} LaidPage
 * @typedef {{ name: string, groups?: Group[] }} CellProfile The profile a step names, by name; `groups` only where the step changed them.
 * @typedef {{ from: CellProfile, to: CellProfile }} StepProfiles
 * @typedef {ReturnType<typeof import('./session.js').createSession>} Session
 * @typedef {SudokuPadApp & Record<string, any>} App SudokuPad's app: the index signature lets a guard's `wrap` take it as the owner of a method, which SudokuPadApp alone, an interface, does not.
 * @typedef {any} SudokuCell One of SudokuPad's own cell objects, whose members are SudokuPad's.
 * @typedef {{ pages: LaidPage[], paintKey: string | null | undefined, state: ProfileState, selected: number, keptName: string, brush: string | null, page: number }} Draft
 */

export {}
