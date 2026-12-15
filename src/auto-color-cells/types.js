// The shapes the modules share.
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
 * @typedef {{ pages: LaidPage[], paintKey: string | null | undefined, state: ProfileState, selected: number, keptName: string, brush: string | null, page: number }} Draft
 */

export {}
