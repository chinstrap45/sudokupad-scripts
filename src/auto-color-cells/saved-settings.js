import { isPlainObject } from '../../lib/basics.js'
import { copiedTable, pasteReaders, savedBoolean } from '../../lib/settings-table.js'
import { slotName } from '../../lib/store.js'
import { ADDED_PRELOADS, LEGACY_GROUPS_KEY, PROFILES_KEY, savedProfiles, stateFromStored } from './profiles.js'

/** @typedef {import('./types.js').Mode} Mode */

// The mode, `{ on }`, under the key the ticks had.
export const MODE_KEY = 'ColorByDigit_ticks'
// The mode word saved before the ticks, and auto mode's on/off before that: read only to pick the starting mode when none is saved.
const MODE_WORD_KEY = 'ColorByDigit_mode'
const AUTO_KEY = 'ColorByDigit_auto'
// When the first version that colors in a layer of its own first ran, in ms since 1970: every progress saved before that can hold the colors of an earlier one (`old-colors.js`).
export const LAYER_SINCE_KEY = 'ColorByDigit_layerSince'
export const DEFAULT_MODE = { on: false }
// The old modes: Cell and Both colored the cells, so they read as on; Digit and Off did not.
/** @type {Record<string, Mode>} */
const MODE_FROM_WORD = { cell: { on: true }, both: { on: true }, digit: { on: false }, off: { on: false } }
/** @type {Record<string, string>} */
export const MODE_NAMES = { on: 'On', off: 'Off' }

/** @param {Mode} current */
export const modeWord = (current) => (current.on ? 'on' : 'off')
/** @param {Mode} current */
export const pressedMode = (current) => ({ on: !current.on })
// The old ticks, `{ on, cell, digit }` with a box ticked: on only while it colored cells.
/** @param {any} data */
const isOldTicks = (data) => [data.on, data.cell, data.digit].every((b) => typeof b === 'boolean') && (data.cell || data.digit)
/** @param {any} data */
export const savedMode = (data) => {
  if (!isPlainObject(data) || typeof data.on !== 'boolean') return undefined
  if (!Object.hasOwn(data, 'cell') && !Object.hasOwn(data, 'digit')) return { on: data.on }
  return isOldTicks(data) ? { on: data.on && data.cell } : undefined
}
// Whether `data` is saved in the mode's own shape, so the load need not save it again.
/** @param {any} data */
const isOnOffMode = (data) => isPlainObject(data) && typeof data.on === 'boolean' && Object.keys(data).length === 1
/** @param {unknown} auto */
const modeFromAuto = (auto) => (typeof auto === 'boolean' ? (auto ? 'cell' : 'off') : undefined)
// The old mode word, else auto mode's on/off. With neither, an install with saved profiles or groups stays on, and one without takes the default.
// Digit colors saved off (`useDigitColors: false`) unticked Digit, which leaves the same on or off, so they are not read.
/**
 * @param {any} saved
 * @param {any} savedWord
 * @param {any} savedAuto
 * @param {{ hasProfilesOrGroups?: boolean }} [options]
 */
export function startingMode (saved, savedWord, savedAuto, { hasProfilesOrGroups = false } = {}) {
  const found = savedMode(saved)
  if (found) return found
  const word = (typeof savedWord === 'string' && Object.hasOwn(MODE_FROM_WORD, savedWord) ? savedWord : modeFromAuto(savedAuto)) ?? (hasProfilesOrGroups ? 'cell' : undefined)
  return { ...(word === undefined ? DEFAULT_MODE : MODE_FROM_WORD[word]) }
}

// Slots fill in order, so the first empty one ends the list.
/**
 * @param {Pick<Store, 'getData'>} store
 * @param {string} key
 */
export function unreadableSlots (store, key) {
  const slots = []
  while (store.getData(slotName(key, slots.length + 1)) !== null) slots.push(slotName(key, slots.length + 1))
  return slots
}

const MODE_ROW = { name: 'mode', key: MODE_KEY, fallback: DEFAULT_MODE, read: savedMode }
export const PRELOAD_ROWS = ADDED_PRELOADS.map(({ key }) => ({ name: key, key, fallback: false, read: savedBoolean }))
export const SETTING_ROWS = [MODE_ROW, ...PRELOAD_ROWS]
// The profiles are no row: their fallback comes from the groups saved before them, and they use the store's envelope and their own read.
// A paste reads no mode, since only the button turns coloring on or off; a copy still writes it, for the versions that read it.
export const READERS = { [PROFILES_KEY]: savedProfiles, ...pasteReaders(PRELOAD_ROWS) }
// True when a saved mode is in an old shape, to be saved once in its own.
/** @param {Pick<Store, 'getData'>} store */
export function savesOldMode (store) {
  const saved = store.getData(MODE_KEY)
  if (savedMode(saved) !== undefined) return !isOnOffMode(saved)
  return store.getData(MODE_WORD_KEY) != null || store.getData(AUTO_KEY) != null
}
/** @param {Pick<Store, 'getData'>} store */
const hasSavedProfilesOrGroups = (store) => store.getData(PROFILES_KEY) != null || store.getData(LEGACY_GROUPS_KEY) != null
// Every version saves an added-preload mark as it first starts, or is older than the marks and saved the rest.
/** @param {Pick<Store, 'getData'>} store */
export const hasRunBefore = (store) => hasSavedProfilesOrGroups(store) || [MODE_KEY, MODE_WORD_KEY, AUTO_KEY, ...PRELOAD_ROWS.map(({ key }) => key)].some((key) => store.getData(key) != null)
/** @param {Pick<Store, 'getData'>} store */
export const storedMode = (store) => startingMode(store.getData(MODE_KEY), store.getData(MODE_WORD_KEY), store.getData(AUTO_KEY), { hasProfilesOrGroups: hasSavedProfilesOrGroups(store) })
/** @param {Store} store */
const withLegacyMode = (store) => /** @type {Store} */ ({ getData: (key) => (key === MODE_KEY ? storedMode(store) : store.getData(key)) })
// An added-preload mark is copied only when set: an unset one pasted as false would remove the target's mark, and addPreloadsOnce would add back preloads the user deleted.
/** @param {Store} store */
export const copiedSettings = (store) => {
  const copied = copiedTable(SETTING_ROWS, withLegacyMode(store))
  for (const { key } of PRELOAD_ROWS) if (copied[key] !== true) delete copied[key]
  return JSON.stringify({ [PROFILES_KEY]: stateFromStored(store), ...copied })
}
