import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { tableDefaults, readTable, saveTable, saveChangedTable, copiedTable, pasteReaders } from '../../lib/settings-table.js'
import { RULES_MIN } from './fit-math.js'
import { ID } from './ids.js'

/**
 * @param {{ floor: number }} limit
 * @param {number} px
 */
const isLimit = ({ floor }, px) => Number.isInteger(px) && px >= floor

// A blank box is no limit; anything else that is not a whole number of px at or above the floor throws, so Save says so and stays open.
/**
 * @param {string} text
 * @param {{ label: string, floor: number }} limit
 */
function limitFromBox (text, limit) {
  if (text.trim() === '') return null
  const px = Number(text)
  if (!isLimit(limit, px)) throw new Error(`${limit.label} must be a whole number of pixels, ${limit.floor} or more`)
  return px
}

// A whole number of pixels, or null for none. One below its floor, saved before the floor was raised, reads as the floor.
/**
 * @param {number} floor
 * @returns {Reader}
 */
const savedLimit = (floor) => (data) => (data === null ? null : Number.isInteger(data) ? Math.max(data, floor) : undefined)

// The reader of a pasted limit is strict, as the dialog is: one below its floor is refused (undefined), not raised to it.
/**
 * @param {{ floor: number }} limit
 * @returns {Reader}
 */
const pastedLimit = (limit) => (data) => (data === null || isLimit(limit, data) ? data : undefined)

// `floor` is the pane's drag floor: a lower limit would leave a pane the rules cannot be read in. No limit is no key, so a fresh install saves nothing.
const LIMITS = [
  { name: 'maxWidth', key: 'AutoRulesResizer_maxWidth', floor: RULES_MIN.width, label: 'Max auto width', hint: `The widest the automatic fit makes the rules, ${RULES_MIN.width} px or more.`, inputId: `${ID}-max-width` },
  { name: 'maxHeight', key: 'AutoRulesResizer_maxHeight', floor: RULES_MIN.height, label: 'Max auto height', hint: `The tallest the automatic fit makes the rules, ${RULES_MIN.height} px or more.`, inputId: `${ID}-max-height` }
].map((limit) => ({ ...limit, fallback: /** @type {number | null} */ (null), read: savedLimit(limit.floor), envelope: { load: loadEnveloped, save: saveEnveloped } }))

/** @typedef {(typeof LIMITS)[number]} Limit */

const noLimits = () => tableDefaults(LIMITS)

/** @param {Store} store */
const readLimits = (store) => readTable(LIMITS, store)

/**
 * @param {Store} store
 * @param {Record<string, unknown>} limits
 */
const saveLimits = (store, limits) => saveTable(store, LIMITS, limits)

// Only the limits changed in this tab, and `forced` (a paste's, Restore defaults'), so one another tab saved since is left as it is.
/**
 * @param {Store} store
 * @param {Record<string, unknown>} limits
 * @param {Record<string, unknown>} current the limits this tab holds
 * @param {Set<string>} [forced]
 */
const saveChangedLimits = (store, limits, current, forced) => saveChangedTable(store, LIMITS, limits, current, forced)

const READERS = pasteReaders(LIMITS.map((limit) => ({ ...limit, read: pastedLimit(limit) })))

// null is no limit, so a paste can clear one.
/** @param {Store} store */
const copiedSettings = (store) => JSON.stringify(copiedTable(LIMITS, store))

export { LIMITS, limitFromBox, noLimits, readLimits, saveLimits, saveChangedLimits, READERS, copiedSettings }
