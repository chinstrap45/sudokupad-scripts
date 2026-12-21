// What one page load holds: the guard and its features, the saved data, the mode in force and the mode history.
import { saveEnveloped } from '../../lib/store.js'
import { ADDED_PRELOADS, PROFILES_KEY, activeGroups, stateFromStored, withAddedPreloads } from './profiles.js'
import { DEFAULT_MODE, MODE_KEY, savedMode } from './saved-settings.js'
import { createModeHistory } from './undo-history.js'

/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

/**
 * @param {Guard} guard
 * @param {{ version: string }} script GM_info is absent without Tampermonkey, so the entry file's VERSION is handed in.
 */
export function createSession (guard, { version }) {
  const { saved: storage, cells: coloring, opening, button: modeButton, editor, palette: paletteStep, loading } = guard.features
  // The saved data is read and written only here: with no getData or setData nothing is read, so the preloads and the starting mode show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(editor)
  /** @type {Array<() => void>} */
  const modeListeners = []
  // The colors a restored coloring has put on each given, by cell index. Turning coloring off or changing the cell profile takes them off that given
  // with the groups' own, and off no other cell.
  const restoredOn = new Map()

  const made = {
    guard,
    scriptVersion: version,
    storage,
    coloring,
    opening,
    modeButton,
    editor,
    paletteStep,
    loading,
    savedData,
    dialogs,
    mode: { ...DEFAULT_MODE },
    modeHistory: createModeHistory(),
    restoredOn,
    restoredAt: (index) => [...(restoredOn.get(index) ?? [])],
    /** @param {() => void} listener Called each time the mode is shown, after it is in force. */
    onModeShown: (listener) => { modeListeners.push(listener) },
    // Saved profiles with no usable saved mode read as on, so a save of the profiles first saves the mode in force where none is usable.
    saveState (state) {
      if (savedMode(savedData.getData(MODE_KEY)) === undefined) savedData.setData(MODE_KEY, made.mode)
      saveEnveloped(savedData, PROFILES_KEY, state)
    },
    loadState: () => stateFromStored(savedData),
    addPreloadsOnce () {
      for (const { key, names } of ADDED_PRELOADS) {
        if (savedData.getData(key) === true) continue
        const state = made.loadState()
        const added = withAddedPreloads(state, names)
        if (added.profiles.length !== state.profiles.length) {
          made.saveState(added)
          // A refused write leaves the profiles as they were, and a mark written then would never let the preloads be added again.
          if (made.loadState().profiles.length !== added.profiles.length) continue
        }
        savedData.setData(key, true)
      }
    },
    loadGroups: () => activeGroups(made.loadState()),
    showMode (next) {
      // The default mode is written, not removed as saveRow would: with the key gone, storedMode reads the mode word or auto mode's on/off saved before it.
      savedData.setData(MODE_KEY, next)
      made.showModeOnPage(next)
    },
    showModeOnPage (next) {
      made.mode = next
      // The button, and an open menu with the profile in force after an Undo or Redo that moved it, draw the mode again.
      modeListeners.forEach((listener) => listener())
    }
  }
  return made
}
