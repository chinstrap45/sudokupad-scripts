import { saveEnveloped } from '../../lib/store.js'
import { sameGroups } from './groups.js'
import { ADDED_PRELOADS, PROFILES_KEY, activeGroups, setActive, stateFromStored, withAddedPreloads } from './profiles.js'
import { DEFAULT_MODE, MODE_KEY, savedMode, storedMode } from './saved-settings.js'
import { createModeHistory } from './undo-history.js'

/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').ProfileState} ProfileState */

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
  // The profile this page colors with, kept apart from the saved pick: a pick made in another tab leaves it, and a board in another profile's colors, brought back by an Undo or opened with moves to redo, moves it without saving.
  /** @type {import('./types.js').Profile | null} */
  let pageProfile = null
  /** @param {ProfileState} state */
  const holdActive = (state) => { pageProfile = state.profiles[state.active] }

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
    // The mode the player set, by the button or by an Undo or Redo of a press: `mode` parts from it where an Undo past the opening coloring moves this page's button only.
    chosenMode: { ...DEFAULT_MODE },
    modeHistory: createModeHistory(),
    restoredOn,
    /** @param {number} index */
    restoredAt: (index) => [...(restoredOn.get(index) ?? [])],
    /** @param {() => void} listener Called each time the mode is shown, after it is in force. */
    onModeShown: (listener) => { modeListeners.push(listener) },
    // Saved profiles with no usable saved mode read as on, so saving the profiles first saves the mode in force.
    /** @param {ProfileState} state */
    saveState (state) {
      holdActive(state)
      if (savedMode(savedData.getData(MODE_KEY)) === undefined) savedData.setData(MODE_KEY, made.mode)
      saveEnveloped(savedData, PROFILES_KEY, state)
    },
    // The saved profiles, with the page's profile in force: found by name and groups, else by name alone (another tab edited its groups). One no longer saved (deleted, renamed) leaves the saved pick.
    loadState () {
      /** @type {ProfileState} */
      const state = stateFromStored(savedData)
      if (pageProfile === null) return state
      const { name, groups } = pageProfile
      const same = state.profiles.findIndex((p) => p.name === name && sameGroups(p.groups, groups))
      const index = same >= 0 ? same : state.profiles.findIndex((p) => p.name === name)
      return index < 0 ? state : setActive(state, index)
    },
    // The profile at `index` of the saved profiles (the saved pick when none is given) is this page's, and saved nowhere: the saved pick as a puzzle opens, or the one the board is colored with.
    /** @param {number} [index] */
    holdProfile (index) {
      const state = stateFromStored(savedData)
      holdActive(setActive(state, index ?? state.active))
    },
    // A puzzle opens with the saved pick and mode, whatever an Undo moved this page to in the puzzle before it, and with none of that one's steps.
    openPuzzle () {
      restoredOn.clear()
      made.modeHistory.forget()
      made.holdProfile()
      made.chosenMode = storedMode(savedData)
      made.showModeOnPage(made.chosenMode)
    },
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
      made.chosenMode = next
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
