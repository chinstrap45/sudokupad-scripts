import { parseColor, toHex, savedHex } from './color-math.js'
import { isPlainObject } from './basics.js'
import { SUDOKUPAD_PEN_COLORS, PEN_COLOR_NUMBERS, paletteColors } from './pen-presets.js'
import { copiedTable } from './settings-table.js'
// A color set is `{ colors, preset, missing, fromPreset }`: `missing` is the pens a page preset left with SudokuPad's own, `fromPreset` the preset the dialog's note names them for.
// A hand edit keeps `fromPreset`, and `missing` less the edited pen, so the note still names the page. Every change makes a whole new record. A preset id not in a script's `presets` is Custom.
export const CUSTOM = 'custom'

// A color picker takes only #rrggbb, so every color is kept as one. A transparent color has none to keep.
/** @param {unknown} text */
export const hexColor = (text) => {
  const rgb = parseColor(text)
  return rgb ? toHex(rgb) : undefined
}

// null when no key 1 to 9 holds a #rrggbb color: nothing is saved, so the install save (Text Anywhere's first use's save) is still owed and may replace
// what is there. A bad entry beside a usable one shows SudokuPad's own color.
/**
 * @param {any} data
 * @param {readonly string[]} presets
 * @returns {ColorSet | null}
 */
export function savedColorSet (data, presets) {
  if (!isPlainObject(data) || !PEN_COLOR_NUMBERS.some((n) => savedHex(data[n]))) return null
  const colors = Object.fromEntries(PEN_COLOR_NUMBERS.map((n) => [n, savedHex(data[n]) ?? SUDOKUPAD_PEN_COLORS[n]]))
  return { colors, preset: presets.includes(data.preset) ? data.preset : CUSTOM, missing: [], fromPreset: null }
}

// The colors stay under keys 1 to 9, where older versions read them, with the preset's id beside them.
/** @param {Pick<ColorSet, 'colors' | 'preset'>} set */
export const storedColorSet = ({ colors, preset }) => preset === CUSTOM ? { ...colors } : { ...colors, preset }

// What a save of `set` writes when only `pens` were picked: their colors over the ones `saved` now, so a color another tab saved since is kept. A set that names a preset is given every pen.
/**
 * @param {ColorSet} set
 * @param {Iterable<string | number>} pens
 * @param {ColorSet | null} saved
 */
export const storedColorPicks = (set, pens, saved) => storedColorSet({
  colors: { ...(saved ?? set).colors, ...Object.fromEntries([...pens].map((n) => [n, set.colors[Number(n)]])) },
  preset: set.preset
})

// The set is what gets saved, so an invalid pen or value throws rather than saving a wrong entry.
/**
 * @param {ColorSet} set
 * @param {string | number} pen
 * @param {string} value
 * @returns {ColorSet}
 */
export function editedColorSet (set, pen, value) {
  if (!PEN_COLOR_NUMBERS.map(String).includes(String(pen))) throw new RangeError(`color-set: ${pen} is not a color number`)
  const hex = hexColor(value)
  if (!hex) throw new RangeError(`color-set: ${value} is not a color`)
  return { colors: { ...set.colors, [pen]: hex }, preset: CUSTOM, missing: set.missing.filter((n) => String(n) !== String(pen)), fromPreset: set.fromPreset }
}

// A pasted table passes when it holds a usable color and every color it holds is one: the saved reader would show SudokuPad's own for a bad entry.
/**
 * @param {any} data
 * @param {readonly string[]} presets
 */
export function pastedColorSet (data, presets) {
  const set = savedColorSet(data, presets)
  return set && PEN_COLOR_NUMBERS.every((n) => !(n in data) || savedHex(data[n])) ? storedColorSet(set) : undefined
}

/**
 * @param {any} data
 * @param {readonly string[]} presets
 */
export function copiedColorSet (data, presets) {
  const set = savedColorSet(data, presets)
  return set ? storedColorSet(set) : undefined
}

/**
 * @param {string} preset
 * @param {unknown[][]} pages
 * @param {(key: any) => string} readCell
 * @returns {ColorSet}
 */
export function presetColorSet (preset, pages, readCell) {
  const { colors, missing } = paletteColors(preset, pages, readCell)
  return { colors: { ...colors }, preset, missing, fromPreset: preset }
}

// Copy's text: every row of the settings table at the value in force, defaults included, so a paste can put one back to its default; the colors only once they are saved.
/**
 * @param {SettingsRow[]} rows
 * @param {Store} store
 * @param {string} colorsKey
 * @param {readonly string[]} presets
 */
export function copiedSettingsWithColors (rows, store, colorsKey, presets) {
  const copied = copiedTable(rows, store)
  const colors = copiedColorSet(store.getData(colorsKey), presets)
  if (colors) copied[colorsKey] = colors
  return JSON.stringify(copied)
}

// `:root:root` outranks a plain `:root` rule whichever stylesheet loads last.
/**
 * @param {PenColors} colors
 * @param {(pen: number) => string} varOf
 */
export const colorSetCss = (colors, varOf) => [':root:root {', ...PEN_COLOR_NUMBERS.map((n) => `  ${varOf(n)}: ${colors[n]};`), '}'].join('\n')
