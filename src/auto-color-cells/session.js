// What one page load holds: the guard and its features, the saved data, the mode in force and the mode history.
import { saveEnveloped } from '../../lib/store.js'
import { ADDED_PRELOADS, PROFILES_KEY, activeGroups, stateFromStored, withAddedPreloads } from './profiles.js'
import { DEFAULT_MODE, MODE_KEY, savedMode } from './saved-settings.js'
import { createModeHistory } from './undo-history.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */
/** @typedef {Guard['features'][string]} GuardFeature */
/** @typedef {import('./types.js').Mode} Mode */

// The entry file hands over its guard once, at load, before anything here is read.
/** @type {Guard} */
export let guard
/** @type {GuardFeature} */
export let storage
/** @type {GuardFeature} */
export let coloring
/** @type {GuardFeature} */
export let opening
/** @type {GuardFeature} */
export let modeButton
/** @type {GuardFeature} */
export let editor
/** @type {GuardFeature} */
export let paletteStep
/** @type {GuardFeature} */
export let loading
// The saved data is read and written only here: with no getData or setData nothing is read, so the preloads and the starting mode show, and nothing is kept.
/** @type {any} */
export let savedData
/** @type {any} */
export let dialogs
// GM_info is absent without Tampermonkey, so the entry file's VERSION is handed over with the guard.
export let scriptVersion = ''

/**
 * @param {Guard} made
 * @param {string} version
 */
export function useGuard (made, version) {
  guard = made
  scriptVersion = version
  ;({ saved: storage, cells: coloring, opening, button: modeButton, editor, palette: paletteStep, loading } = guard.features)
  savedData = guard.storeFor(storage)
  dialogs = guard.dialogsFor(editor)
}

/** @type {Array<() => void>} */
const modeListeners = []
/** @param {() => void} listener Called each time the mode is shown, after it is in force. */
export const onModeShown = (listener) => { modeListeners.push(listener) }

// Saved profiles with no usable saved mode read as on, so a save of the profiles first saves the mode in force where none is usable.
export function saveState (state) {
  if (savedMode(savedData.getData(MODE_KEY)) === undefined) savedData.setData(MODE_KEY, mode)
  saveEnveloped(savedData, PROFILES_KEY, state)
}
export const loadState = () => stateFromStored(savedData)

export function addPreloadsOnce () {
  for (const { key, names } of ADDED_PRELOADS) {
    if (savedData.getData(key) === true) continue
    const state = loadState()
    const added = withAddedPreloads(state, names)
    if (added.profiles.length !== state.profiles.length) saveState(added)
    savedData.setData(key, true)
  }
}
export const loadGroups = () => activeGroups(loadState())

export let mode = { ...DEFAULT_MODE }

// The colors a restored coloring has put on each given, by cell index. Turning coloring off or changing the cell profile takes them off that given
// with the groups' own, and off no other cell.
export const restoredOn = new Map()
export const restoredAt = (index) => [...(restoredOn.get(index) ?? [])]

export function showMode (next) {
  // The default mode is written, not removed as saveRow would: with the key gone, storedMode reads the mode word or auto mode's on/off saved before it.
  savedData.setData(MODE_KEY, next)
  showModeOnPage(next)
}

export function showModeOnPage (next) {
  mode = next
  // The button, and an open menu with the profile in force after an Undo or Redo that moved it, draw the mode again.
  modeListeners.forEach((listener) => listener())
}

export const modeHistory = createModeHistory()

// The mode read from what is saved, in force before anything is drawn.
/** @param {Mode} next */
export function startMode (next) {
  mode = next
}
