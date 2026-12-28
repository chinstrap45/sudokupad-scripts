import { saveEnveloped } from '../../lib/store.js'
import { sameGroups } from './groups.js'
import { ADDED_PRELOADS, PROFILES_KEY, activeGroups, setActive, stateFromStored, withAddedPreloads } from './profiles.js'
import { DEFAULT_MODE, LAYER_SINCE_KEY, MODE_KEY, hasRunBefore, savedMode, storedMode } from './saved-settings.js'

/** @typedef {import('./types.js').Mode} Mode */
/** @typedef {import('./types.js').ProfileState} ProfileState */

/**
 * @param {Guard} guard
 * @param {{ version: string }} script GM_info is absent without Tampermonkey, so the entry file's VERSION is handed in.
 */
export function createSession (guard, { version }) {
  const { saved: storage, cells: coloring, oldColors, button: modeButton, editor, palette: paletteStep, loading } = guard.features
  // The only place saved data is read and written: with no getData or setData the preloads and the starting mode show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(editor)
  /** @type {Array<() => void>} */
  const modeListeners = []
  // The profile this page colors with, kept apart from the saved pick: a pick made in another tab leaves it.
  /** @type {import('./types.js').Profile | null} */
  let pageProfile = null
  /** @param {ProfileState} state */
  const holdActive = (state) => { pageProfile = state.profiles[state.active] }

  const made = {
    guard,
    scriptVersion: version,
    storage,
    coloring,
    oldColors,
    modeButton,
    editor,
    paletteStep,
    loading,
    savedData,
    dialogs,
    mode: { ...DEFAULT_MODE },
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
    holdProfile () { holdActive(stateFromStored(savedData)) },
    // A puzzle opens with the saved pick and mode, which another tab may have changed since the puzzle before it.
    openPuzzle () {
      made.holdProfile()
      made.showModeOnPage(storedMode(savedData))
    },
    // An install no earlier version ran on has no colors of the script's in any progress, so it records the start of time. Called before anything else is saved.
    recordLayerOnce () {
      if (savedData.getData(LAYER_SINCE_KEY) == null) savedData.setData(LAYER_SINCE_KEY, hasRunBefore(savedData) ? Date.now() : 0)
    },
    // When the first version with the layer first ran here, or null when that is not saved.
    layerSince () {
      const since = savedData.getData(LAYER_SINCE_KEY)
      return Number.isFinite(since) ? since : null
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
