import { loadEnveloped } from '../../lib/store.js'
import { cloneGroups, normalizeGroups, sameGroups } from './groups.js'

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').ProfileState} ProfileState */
/** @typedef {import('./types.js').CellProfile} CellProfile */

// The groups saved before profiles existed. Read when no profiles are saved; never written or removed.
export const LEGACY_GROUPS_KEY = 'ColorByDigit_groups'
// { profiles: [{ name, groups }], active: index }. Profiles saved while the script also colored digits may hold `digitActive` and `useDigitColors`: ignored, never rewritten.
export const PROFILES_KEY = 'ColorByDigit_profiles'
export const MAX_PROFILES = 20
export const MAX_NAME_LENGTH = 24
const CUSTOM_NAME = 'Custom'
// Each key is set once its preloads have been offered to an install that already had profiles, so deleting one keeps it deleted.
export const ADDED_PRELOADS = [
  { key: 'ColorByDigit_addedPreloads', names: ['Entropic', 'Modular'] },
  { key: 'ColorByDigit_addedEachDigit', names: ['Each digit'] }
]

/** @type {Record<string, Group[]>} */
export const PRELOADS = {
  'Low/5/High': [
    { key: '6', digits: ['0', '1', '2', '3', '4'] },
    { key: '5', digits: ['5'] },
    { key: 'q', digits: ['6', '7', '8', '9'] }
  ],
  'Odd/Even': [
    { key: '1', digits: ['1', '3', '5', '7', '9'] },
    { key: '2', digits: ['0', '2', '4', '6', '8'] }
  ],
  Entropic: [
    { key: '7', digits: ['0', '1', '2', '3'] },
    { key: '4', digits: ['4', '5', '6'] },
    { key: '9', digits: ['7', '8', '9'] }
  ],
  Modular: [
    { key: '6', digits: ['1', '4', '7'] },
    { key: '5', digits: ['2', '5', '8'] },
    { key: '8', digits: ['0', '3', '6', '9'] }
  ],
  // Nine distinct colors, none black or gray: 5 to 9 on their own keys of SudokuPad's first palette page, and 1 to 4 (whose
  // first-page keys are gray, black and a green near 8's yellow) on purple, pink and brown from page 2 and green from page 3.
  'Each digit': [['1', 'j'], ['2', 'e'], ['3', 'h'], ['4', 'm'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9']].map(([d, key]) => ({ key, digits: [d] }))
}

/** @param {unknown} name */
const cleanName = (name) => String(name).trim().slice(0, MAX_NAME_LENGTH)

/** @param {any} data */
function normalizeProfile (data) {
  if (!data || typeof data.name !== 'string' || data.name.trim() === '') return null
  const groups = normalizeGroups(data.groups)
  return groups && { name: cleanName(data.name), groups }
}

// The one reader of the profiles, saved or pasted: a state that would lose a profile, or holds more than MAX_PROFILES, is refused whole,
// so nothing saved over it drops a profile unseen. An active pick that is no profile falls back.
/** @param {any} data */
export function savedProfiles (data) {
  if (!data || !Array.isArray(data.profiles) || data.profiles.length === 0 || data.profiles.length > MAX_PROFILES) return undefined
  const profiles = data.profiles.map(normalizeProfile)
  if (profiles.includes(null)) return undefined
  /** @param {number} index */
  const isIndex = (index) => Number.isInteger(index) && index >= 0 && index < profiles.length
  return makeState(profiles, isIndex(data.active) ? data.active : 0)
}

/** @param {Profile} profile */
const cloneProfile = (profile) => ({ name: profile.name, groups: cloneGroups(profile.groups) })

/**
 * @param {Profile[]} profiles
 * @param {number} active
 * @returns {ProfileState}
 */
const makeState = (profiles, active) => ({ profiles, active })

// Low/5/High as it shipped before its colors changed, so a pre-profile install saved with it still reads as that preload.
const LEGACY_LOW_5_HIGH = [
  { key: '1', digits: ['0', '1', '2', '3', '4'] },
  { key: '5', digits: ['5'] },
  { key: '9', digits: ['6', '7', '8', '9'] }
]

/**
 * @param {ProfileState} state
 * @param {{ profiles?: Profile[], active?: number }} changes
 */
function editState (state, changes) {
  const next = { active: state.active, ...changes }
  return makeState(next.profiles ?? state.profiles.map(cloneProfile), next.active)
}

const preloadProfiles = () => Object.keys(PRELOADS).map((name) => ({ name, groups: cloneGroups(PRELOADS[name]) }))
export const preloadedState = () => makeState(preloadProfiles(), 0)

/** @param {Store} store */
export const stateFromStored = (store) => loadEnveloped(store, { key: PROFILES_KEY, read: savedProfiles }).value ?? stateFromLegacy(store.getData(LEGACY_GROUPS_KEY))

/** @param {any} legacyGroups */
function stateFromLegacy (legacyGroups) {
  const preloads = preloadProfiles()
  const legacy = normalizeGroups(legacyGroups)
  if (!legacy) return preloadedState()
  const equal = sameGroups(LEGACY_LOW_5_HIGH, legacy) ? 0 : preloads.findIndex((profile) => sameGroups(profile.groups, legacy))
  if (equal >= 0) return { profiles: preloads, active: equal }
  return { profiles: [{ name: CUSTOM_NAME, groups: legacy }, ...preloads], active: 0 }
}

/**
 * @param {ProfileState} state
 * @param {string[]} names
 */
export function withAddedPreloads (state, names) {
  const profiles = state.profiles.map(cloneProfile)
  for (const name of names) {
    const groups = PRELOADS[name]
    if (profiles.length < MAX_PROFILES && !profiles.some((p) => sameGroups(p.groups, groups))) profiles.push({ name, groups: cloneGroups(groups) })
  }
  return editState(state, { profiles })
}

/** @param {ProfileState} state */
export const activeGroups = (state) => state.profiles[state.active].groups

const NEW_PROFILE_SUFFIX = ' copy'

/**
 * @param {ProfileState} state
 * @param {number} index
 */
export function copyProfile (state, index) {
  const source = state.profiles[index]
  if (!source || state.profiles.length >= MAX_PROFILES) return state
  const copy = { name: cleanName(source.name + NEW_PROFILE_SUFFIX), groups: cloneGroups(source.groups) }
  return editState(state, { profiles: [...state.profiles.map(cloneProfile), copy] })
}

/**
 * @param {ProfileState} state
 * @param {number} index
 * @param {string} name
 */
export function renameProfile (state, index, name) {
  const trimmed = cleanName(name)
  if (!state.profiles[index] || trimmed === '') return state
  return editState(state, { profiles: state.profiles.map((p, i) => (i === index ? { name: trimmed, groups: cloneGroups(p.groups) } : cloneProfile(p))) })
}

/**
 * @param {number} index
 * @param {number} deleted
 * @param {number} count
 */
export const indexAfterDelete = (index, deleted, count) => (deleted < index ? index - 1 : Math.min(index, count - 2))

/**
 * @param {number} index
 * @param {number} from
 * @param {number} to
 */
export function indexAfterMove (index, from, to) {
  if (index === from) return to
  if (from < index && index <= to) return index - 1
  if (to <= index && index < from) return index + 1
  return index
}

/**
 * @param {ProfileState} state
 * @param {number} index
 */
export function deleteProfile (state, index) {
  if (state.profiles.length <= 1 || !state.profiles[index]) return state
  const profiles = state.profiles.filter((_, i) => i !== index).map(cloneProfile)
  return editState(state, { profiles, active: indexAfterDelete(state.active, index, state.profiles.length) })
}

/**
 * @template T
 * @param {T[]} list
 * @param {number} from
 * @param {number} to
 * @returns {T[]}
 */
export function movedItem (list, from, to) {
  const order = [...list]
  order.splice(to, 0, ...order.splice(from, 1))
  return order
}

/**
 * @param {ProfileState} state
 * @param {number} from
 * @param {number} to
 */
export function moveProfile (state, from, to) {
  if (from === to) return state
  const order = movedItem(state.profiles.map((_, i) => i), from, to)
  return editState(state, { profiles: order.map((i) => cloneProfile(state.profiles[i])), active: order.indexOf(state.active) })
}

/**
 * @param {ProfileState} state
 * @param {number} index
 */
export function setActive (state, index) {
  return state.profiles[index] ? editState(state, { active: index }) : state
}

/**
 * @param {ProfileState} state
 * @param {number} index
 * @param {Group[]} groups
 */
export function setProfileGroups (state, index, groups) {
  return editState(state, { profiles: state.profiles.map((p, i) => (i === index ? { name: p.name, groups: cloneGroups(groups) } : cloneProfile(p))) })
}

// Profiles have no id, so a step finds its profile by name; `groups` is given only where the step changed them.
/**
 * @param {ProfileState} state
 * @param {boolean} [withGroups]
 * @returns {CellProfile}
 */
export const cellProfile = (state, withGroups) => ({ name: state.profiles[state.active].name, ...(withGroups && { groups: activeGroups(state) }) })

// Makes the profile a step names active, with the step's groups when it holds them. A name no profile bears leaves the state alone: a Save may have deleted or renamed it.
/**
 * @param {ProfileState} state
 * @param {{ name: string, groups?: Group[] }} step
 */
export function withCellProfile (state, { name, groups }) {
  const named = state.profiles.map((p, i) => i).filter((i) => state.profiles[i].name === name)
  if (named.length === 0) return state
  const index = (groups && named.find((i) => sameGroups(state.profiles[i].groups, groups))) ?? named[0]
  const active = setActive(state, index)
  return groups ? setProfileGroups(active, index, groups) : active
}
