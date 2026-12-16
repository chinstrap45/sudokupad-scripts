// Digit groups: which digits share a color key, how a stroke of the editor's brush changes them, and the chips that show them. Pure.

/** @typedef {import('./types.js').Group} Group */
/** @typedef {import('./types.js').Chip} Chip */

export const NUMPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

export const cloneGroups = (groups) => groups.map((g) => ({ key: g.key, digits: [...g.digits] }))

export function sharedKey (marks, keyOfDigit) {
  const keys = new Set(marks.map((m) => keyOfDigit[String(m)]))
  return keys.size === 1 ? [...keys][0] : undefined
}

export const keyOfDigitMap = (groups) => {
  const keyOfDigit = Object.create(null)
  groups.forEach((g) => g.digits.filter((d) => DIGITS.includes(d)).forEach((d) => { keyOfDigit[d] = g.key }))
  return keyOfDigit
}

/** @param {Group[]} groups */
export const groupKeys = (groups) => [...new Set(groups.map((g) => g.key))]

// Groups order 0 after 9, but a group's own digits list 0 first, as the preloads save them.
const digitRank = (digit) => (digit === '0' ? 10 : Number(digit))
const lowestRank = (group) => Math.min(...group.digits.map(digitRank))

/** @param {Group[]} groups */
export function canonicalGroups (groups) {
  const digitsOfKey = new Map()
  groups.forEach((g) => digitsOfKey.set(g.key, [...(digitsOfKey.get(g.key) || []), ...g.digits]))
  return [...digitsOfKey]
    .map(([key, digits]) => ({ key, digits: [...new Set(digits)].sort() }))
    .filter((g) => g.digits.length > 0)
    .sort((a, b) => lowestRank(a) - lowestRank(b))
}

/**
 * @param {Group[]} groups
 * @param {string} digit
 * @param {string | null} key
 */
export function setDigitGroup (groups, digit, key) {
  const rest = groups.map((g) => ({ key: g.key, digits: g.digits.filter((d) => d !== digit) }))
  if (key === null) return canonicalGroups(rest)
  return canonicalGroups(rest.some((g) => g.key === key) ? rest.map((g) => (g.key === key ? { key, digits: [...g.digits, digit] } : g)) : [...rest, { key, digits: [digit] }])
}

/**
 * @param {Group[]} groups
 * @param {string} digit
 * @param {string} brush
 */
export const strokeKey = (groups, digit, brush) => (keyOfDigitMap(groups)[digit] === brush ? null : brush)

/**
 * @param {Group[]} groups
 * @param {string} digit
 * @param {string} brush
 */
export const paintDigit = (groups, digit, brush) => setDigitGroup(groups, digit, strokeKey(groups, digit, brush))

/** @param {any} data */
export function normalizeGroups (data) {
  if (!Array.isArray(data)) return null
  const out = []
  const seen = new Set()
  for (const g of data) {
    if (!g || typeof g.key !== 'string' || !Array.isArray(g.digits)) return null
    const digits = [...new Set(g.digits.filter((d) => DIGITS.includes(d) && !seen.has(d)))].sort()
    digits.forEach((d) => seen.add(d))
    out.push({ key: g.key, digits })
  }
  return canonicalGroups(out)
}

export const sameGroups = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The chips stop at three groups, the most any preload but Each digit has.
export const CHIP_MAX_GROUPS = 3

function shownDigit (digits) {
  const sorted = [...digits].sort()
  const nonZero = sorted.filter((d) => d !== '0')
  if (nonZero.length === 0) return sorted[0] || ''
  if (nonZero.every((d) => d < '5')) return nonZero[0]
  if (nonZero.every((d) => d > '5')) return nonZero[nonZero.length - 1]
  return nonZero[Math.ceil(nonZero.length / 2) - 1]
}

// The chips a profile draws: one digit for each of its first groups, with that group's key.
/**
 * @param {Group[]} groups
 * @returns {Chip[]}
 */
export const cellChips = (groups) => groups.slice(0, CHIP_MAX_GROUPS).map((g) => ({ digit: shownDigit(g.digits), cellKey: g.key }))
