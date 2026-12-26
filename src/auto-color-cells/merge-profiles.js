import { sameGroups } from './groups.js'
import { MAX_PROFILES } from './profiles.js'

/** @typedef {import('./types.js').Profile} Profile */
/** @typedef {import('./types.js').ProfileState} ProfileState */

/**
 * @param {Profile} a
 * @param {Profile} b
 */
const sameProfile = (a, b) => a.name === b.name && sameGroups(a.groups, b.groups)

/**
 * For each profile of `base`, the index of the profile of `latest` that is the same one: found by name and groups, else by name alone (another tab edited its groups). Profiles have no id.
 * @param {Profile[]} base
 * @param {Profile[]} latest
 */
function matchInLatest (base, latest) {
  const found = /** @type {Array<number | null>} */ (new Array(base.length).fill(null))
  const taken = new Set()
  /** @param {(p: Profile, o: number) => boolean} fits */
  const pass = (fits) => base.forEach((profile, o) => {
    if (found[o] !== null) return
    const at = latest.findIndex((p, i) => !taken.has(i) && p.name === profile.name && fits(p, o))
    if (at >= 0) { found[o] = at; taken.add(at) }
  })
  pass((p, o) => sameGroups(p.groups, base[o].groups))
  pass(() => true)
  return found
}

/**
 * The profiles a Save writes (#2101): the profiles saved now (`latest`, as stored), with only this dialog's changes put on them. `base` is the state the dialog opened on,
 * `draft` the profiles it holds and `origins` each draft profile's place in `base` (null for one made here); `openedPick` is the saved pick when the dialog opened.
 * A profile this dialog added, changed, removed or moved is as the dialog has it; every other is as `latest` has it. A profile both tabs changed is the dialog's, so the later Save wins.
 * The pick is the dialog's, unless only another tab changed it. With nothing saved since the dialog opened, the draft is the result.
 * Where a profile cannot be told from another, the Save keeps both and loses nothing: profiles have no id, so one another tab renamed is found by name and then by name alone, and a profile renamed in both tabs stays under both names.
 * Three cases drop something: a profile made here that would be the 21st (`savedProfiles` refuses a longer list whole) is left out, a profile this dialog changed that another tab removed comes back as changed,
 * and a Save that would leave no profile at all (each tab deleted the other's) writes `latest`.
 * @param {ProfileState} base
 * @param {ProfileState} draft
 * @param {Array<number | null>} origins
 * @param {ProfileState} latest
 * @param {number} openedPick
 * @returns {ProfileState}
 */
export function mergeProfiles (base, draft, origins, latest, openedPick) {
  const found = matchInLatest(base.profiles, latest.profiles)
  const baseOf = new Map(found.flatMap((at, o) => (at === null ? [] : [[at, o]])))
  const pickChanged = origins[draft.active] !== base.active
  const otherPicked = baseOf.get(latest.active) !== openedPick
  if (JSON.stringify(base.profiles) === JSON.stringify(latest.profiles)) return !pickChanged && otherPicked ? { profiles: draft.profiles, active: latest.active } : draft
  const draftOf = new Map(origins.flatMap((o, d) => (o === null ? [] : [[o, d]])))
  /** @type {Array<{ profile: Profile, draftIndex: number | null, latestIndex: number | null }>} */
  const items = []
  latest.profiles.forEach((profile, at) => {
    const o = baseOf.get(at)
    if (o === undefined) { items.push({ profile, draftIndex: null, latestIndex: at }); return }
    const d = draftOf.get(o)
    if (d === undefined) return
    items.push({ profile: sameProfile(base.profiles[o], draft.profiles[d]) ? profile : draft.profiles[d], draftIndex: d, latestIndex: at })
  })
  // A move: the draft's profiles take the places they held, in the draft's order.
  const kept = /** @type {number[]} */ (origins.filter((o) => o !== null))
  if (kept.some((o, i) => i > 0 && o < kept[i - 1])) {
    const slots = items.flatMap((item, i) => (item.draftIndex === null ? [] : [i]))
    const ordered = slots.map((i) => items[i]).sort((a, b) => /** @type {number} */ (a.draftIndex) - /** @type {number} */ (b.draftIndex))
    slots.forEach((slot, i) => { items[slot] = ordered[i] })
  }
  // A profile made here, or changed here and gone from `latest`, goes in after the nearest profile before it in the draft that is in the result.
  draft.profiles.forEach((profile, d) => {
    if (items.some((item) => item.draftIndex === d) || items.length >= MAX_PROFILES) return
    const o = origins[d]
    if (o !== null && sameProfile(base.profiles[o], profile)) return
    const earlier = items.filter((item) => item.draftIndex !== null && item.draftIndex < d)
    const nearest = earlier.reduce((best, item) => (/** @type {number} */ (item.draftIndex) > /** @type {number} */ (best.draftIndex) ? item : best), earlier[0])
    items.splice(nearest ? items.indexOf(nearest) + 1 : 0, 0, { profile, draftIndex: d, latestIndex: null })
  })
  if (items.length === 0) return latest
  const wanted = !pickChanged && otherPicked ? items.findIndex((item) => item.latestIndex === latest.active) : items.findIndex((item) => item.draftIndex === draft.active)
  return { profiles: items.map((item) => item.profile), active: wanted >= 0 ? wanted : Math.min(latest.active, items.length - 1) }
}
