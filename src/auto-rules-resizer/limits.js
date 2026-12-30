import { loadEnveloped, saveEnveloped } from '../../lib/store.js'
import { settingsOf } from '../../lib/settings-table.js'
import { MAX_WIDTH_SHARE, RULES_MIN } from './fit-math.js'
import { ID } from './ids.js'

/** @typedef {import('./fit-math.js').SizeLimits} SizeLimits */

/**
 * @param {{ floor: number }} limit
 * @param {number} px
 */
const isLimit = ({ floor }, px) => Number.isInteger(px) && px >= floor

// A blank box is null, the script's own maximum; anything else that is not a whole number of px at or above the floor throws, so Save says so and stays open.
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

// A whole number of pixels, or null for a blank box. One below its floor, saved before the floor was raised, reads as the floor.
/**
 * @param {number} floor
 * @returns {Reader}
 */
const savedLimit = (floor) => (data) => (data === null ? null : Number.isInteger(data) ? Math.max(data, floor) : undefined)

// One below its floor is refused (undefined), not raised to it.
/**
 * @param {{ floor: number }} limit
 * @returns {Reader}
 */
const pastedLimit = (limit) => (data) => (data === null || isLimit(limit, data) ? data : undefined)

// `floor` is the pane's drag floor: a lower limit would leave a pane the rules cannot be read in. An empty box is no key, so a fresh install saves nothing.
const LIMITS = [
  { name: 'maxWidth', key: 'AutoRulesResizer_maxWidth', floor: RULES_MIN.width, label: 'Max auto width', hint: `The widest the automatic fit makes the rules, ${RULES_MIN.width} px or more. Empty: ${Math.round(MAX_WIDTH_SHARE * 100)}% of the window.`, whenEmpty: 'auto', inputId: `${ID}-max-width` },
  { name: 'maxHeight', key: 'AutoRulesResizer_maxHeight', floor: RULES_MIN.height, label: 'Max auto height', hint: `The tallest the automatic fit makes the rules, ${RULES_MIN.height} px or more. Empty: no limit.`, whenEmpty: 'no limit', inputId: `${ID}-max-height` }
].map((limit) => ({ ...limit, fallback: /** @type {number | null} */ (null), read: savedLimit(limit.floor), envelope: { load: loadEnveloped, save: saveEnveloped } }))

/** @typedef {(typeof LIMITS)[number]} Limit */

// The reader of a pasted limit is strict (`pastedLimit`), as the dialog is. null is a blank box, so a paste can clear a limit.
const table = settingsOf(LIMITS, LIMITS.map((limit) => ({ ...limit, read: pastedLimit(limit) })))
const emptyLimits = () => /** @type {SizeLimits} */ ({ ...table.defaults })
/** @param {Parameters<typeof table.read>} args */
const readLimits = (...args) => /** @type {SizeLimits} */ (table.read(...args))
const { saveChanged: saveChangedLimits, readers: READERS, copied: copiedSettings } = table

export { LIMITS, limitFromBox, emptyLimits, readLimits, saveChangedLimits, READERS, copiedSettings }
