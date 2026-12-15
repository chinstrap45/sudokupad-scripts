import { CUSTOM, copiedSettingsWithColors, hexColor, pastedColorSet, presetColorSet, savedColorSet } from '../../lib/color-set.js'
import { readPalettePages } from '../../lib/palette.js'
import { PAGE_PRESETS, PALETTE_PRESET_LABELS, SUDOKUPAD_PEN_COLORS, SUDOKUPAD_PRESET, paletteOptions } from '../../lib/pen-presets.js'
import { pasteReaders, readTable, sameValue, saveRow, savedBoolean, tableDefaults } from '../../lib/settings-table.js'
import { savedSliderValue } from '../../lib/slider-keys.js'
import { COLOR_NUMBERS, DEFAULT_OPACITY, DEFAULT_WIDTH, OPACITY_RANGE, PEN_PRESET, SCRIPT_ID, START_PRESET, WIDTH_RANGE, readOutline } from './constants.js'
import { BOX_KEY, COLORS_KEY, FONT_KEY, FRAME_KEY, OPACITY_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, SIZE_SHOWN_KEY, WIDTH_KEY, oldKey } from './keys.js'
import { readBoxColor, readFont, readFrame } from './note-look.js'

export const PRESET_LABELS = {
  [CUSTOM]: 'Custom',
  [PEN_PRESET]: 'Pen colors',
  ...PALETTE_PRESET_LABELS
}

const NOTE_PRESETS = [PEN_PRESET, ...PAGE_PRESETS, SUDOKUPAD_PRESET]

/** @param {(pen: number) => string} readPenColor */
export const copiedPenColors = (readPenColor) => Object.fromEntries(COLOR_NUMBERS.map((n) => [n, hexColor(readPenColor(n)) ?? SUDOKUPAD_PEN_COLORS[n]]))

// The dialog names a set's missing pens until the page reloads: a saved set has none.
/** @param {(pen: number) => string} readPen */
export const penColorSet = (readPen) => ({ colors: copiedPenColors(readPen), preset: PEN_PRESET, missing: [], fromPreset: null })
// null when nothing usable is saved, which means the first use's save is still owed.
/** @param {any} saved */
export const readNoteColorSet = (saved) => savedColorSet(saved, NOTE_PRESETS)

// A palette of a shape the script does not know is the dialog's own note, and does not turn the presets off.
/** @param {boolean} presetsOff */
export const dialogPalette = (presetsOff) => presetsOff ? { pages: [], note: '' } : readPalettePages(SCRIPT_ID)
/** @param {number} pageCount */
export const presetOptions = (pageCount) => [PEN_PRESET, ...paletteOptions(pageCount)]

/**
 * @param {string} preset
 * @param {unknown[][]} pages
 * @param {(key: any) => string} readCell
 * @param {(pen: number) => string} readPen
 */
export const noteColorSet = (preset, pages, readCell, readPen) => preset === PEN_PRESET ? { ...penColorSet(readPen), fromPreset: PEN_PRESET } : presetColorSet(preset, pages, readCell)

// The same nine colors whatever the pen colors are. With no palette page to darken, the pen colors, which Text Anywhere shows with none saved; Pen Tool
// Extras' Restore defaults gives SudokuPad's own there instead, since its set is the pen colors themselves.
/**
 * @param {unknown[][]} pages
 * @param {(key: any) => string} readCell
 * @param {(pen: number) => string} readPen
 */
export const startColorSet = (pages, readCell, readPen) => noteColorSet(pages.length ? START_PRESET : PEN_PRESET, pages, readCell, readPen)

// Each look setting is one row: its stored `key`, `read` (the one reader, saved or pasted; undefined refuses the value, and the row's fallback stands for a saved one).
// A reader that never refuses reads a bad paste as a value on purpose.
// `redraws` marks the looks whose change draws the notes again; `shows` the slider boxes, which change which slider rows the panel has; the others are the sliders' values.
// An invalid pasted outline reads as Thick, box color as Page and frame as off, so none is counted as skipped; a font is read the same way.
const lookRowOf = (name, key, read, extra) => ({ name, key, read, fallback: read(undefined), ...extra })
export const LOOKS = [
  lookRowOf('width', WIDTH_KEY, (data) => savedSliderValue(WIDTH_RANGE, data), { fallback: DEFAULT_WIDTH }),
  lookRowOf('opacity', OPACITY_KEY, (data) => savedSliderValue(OPACITY_RANGE, data), { fallback: DEFAULT_OPACITY }),
  lookRowOf('sizeShown', SIZE_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
  lookRowOf('opacityShown', OPACITY_SHOWN_KEY, savedBoolean, { fallback: true, shows: true }),
  lookRowOf('outline', OUTLINE_KEY, readOutline, { redraws: true }),
  lookRowOf('boxColor', BOX_KEY, readBoxColor, { redraws: true }),
  lookRowOf('frame', FRAME_KEY, readFrame, { redraws: true }),
  lookRowOf('noteFont', FONT_KEY, readFont, { redraws: true })
]
export const lookRow = (name) => LOOKS.find((row) => row.name === name)
// A look at its fallback removes its key, except while its pre-0.45 twin holds a value: copyOldKeys would copy that back at the next start, so the fallback is saved instead.
/**
 * @param {Store} store
 * @param {SettingsRow} row
 * @param {unknown} value
 */
export function saveLook (store, row, value) {
  if (sameValue(value, row.fallback) && store.getData(oldKey(row.key)) !== null) store.setData(row.key, value)
  else saveRow(store, row, value)
}
/**
 * @param {Store} store
 * @param {SettingsRow[]} [looks]
 */
export const readLooks = (store, looks = LOOKS) => readTable(looks, store)
export const dialogDefaults = () => tableDefaults(LOOKS)

// Copy and Paste leave out the notes, the color picked and the background button.
export const READERS = { [COLORS_KEY]: (data) => pastedColorSet(data, NOTE_PRESETS), ...pasteReaders(LOOKS) }

/**
 * @param {Store} store
 * @param {SettingsRow[]} [looks]
 */
export const copiedSettings = (store, looks = LOOKS) => copiedSettingsWithColors(looks, store, COLORS_KEY, NOTE_PRESETS)

/**
 * @param {number[]} point
 * @param {string} text
 * @param {number} color
 * @param {number} size
 * @param {boolean} [background]
 * @param {number} [opacity]
 */
