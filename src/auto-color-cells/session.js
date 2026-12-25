import { saveEnveloped } from '../../lib/store.js'
import { ADDED_PRELOADS, PROFILES_KEY, activeGroups, stateFromStored, withAddedPreloads } from './profiles.js'
import { DEFAULT_MODE, MODE_KEY, savedMode } from './saved-settings.js'
import { createModeHistory } from './undo-history.js'

/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').ProfileState} ProfileState */
/** @typedef {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} Guard */

/**
 * @param {Guard} guard
 * @param {{ version: string }} script GM_info is absent without Tampermonkey, so the entry file's VERSION is handed in.
 */
export function createSession (guard, { version }) {
  const { saved: storage, cells: coloring, opening, button: modeButton, editor, palette: paletteStep, loading } = guard.features
  // The only place saved data is read and written: with no getData or setData the preloads and the starting mode show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(editor)
  /** @type {Array<() => void>} */
  const modeListeners = []
  // The colors a restored coloring put on each given, by cell index: turning coloring off or changing the cell profile takes them off that given only.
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
    /** @param {number} index */
    restoredAt: (index) => [...(restoredOn.get(index) ?? [])],
    /** @param {() => void} listener Called each time the mode is shown, after it is in force. */
    onModeShown: (listener) => { modeListeners.push(listener) },
    // Saved profiles with no usable saved mode read as on, so saving the profiles first saves the mode in force.
    /** @param {ProfileState} state */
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
    /** @param {Mode} next */
    showMode (next) {
      // The default mode is written, not removed as saveRow would: with the key gone, storedMode reads the mode word or auto mode's on/off saved before it.
      savedData.setData(MODE_KEY, next)
      made.showModeOnPage(next)
    },
    /** @param {Mode} next */
    showModeOnPage (next) {
      made.mode = next
      modeListeners.forEach((listener) => listener())
    }
  }
  return made
}
