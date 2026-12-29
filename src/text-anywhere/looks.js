import { colorSetCss, storedColorPicks } from '../../lib/color-set.js'
import { refreshPickers } from '../../lib/hold-to-edit.js'
import { readCellColor, readPenColor } from '../../lib/palette.js'
import { writeStyle } from '../../lib/basics.js'
import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { COLORS_STYLE_ID, OPACITY_LABEL, OPACITY_RANGE, OPACITY_SLIDER, SIZE_LABEL, SIZE_SLIDER, WIDTH_RANGE } from './constants.js'
import { COLORS_KEY } from '../../lib/note-keys.js'
import { BACKGROUND_KEY, COLOR_KEY } from './keys.js'
import { lookTarget, panelLooks } from './note-changes.js'
import { newNoteWidth, nextNoteStep, nextNoteWidth, nextWidthRange, readOpacity, readWidth, sizeStep, steppedNote, textSizeFor, widthRange } from './note-look.js'
import { boardSize } from './page.js'
/** @import { NoteChange, SliderLook } from './types.js' */
import { LOOKS, dialogPalette, lookRow, penColorSet, readNoteColorSet, saveLook, startColorSet } from './saved-looks.js'
import { CLASS_PREFIX, colorVar } from '../../lib/note-render.js'

// `range` and `read` are the saved look's, which the settings dialog's row uses; `read` puts a value off the slider's steps on the default, where the row's reader would refuse it: a slider always sets a look.
// The panel's size slider is in the grid's own units, so `fromPanel` reads it where `read` would refuse a width the 9x9's steps lack, and `panelRange` is the range it runs over: with a note to size the grid's, else the widths a new note can take.
// `next` puts a value the panel shows into the saved look the next note takes (a width on this grid, saved in 9x9 units, which a tiny size on a small grid does not go below).
/** @type {Record<string, SliderLook>} */
export const SLIDER_LOOKS = {
  [SIZE_SLIDER]: { name: 'width', shown: 'sizeShown', label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, fromPanel: (value) => sizeStep(value, 0, boardSize()), next: (value) => readWidth(nextNoteWidth(value, boardSize())), panelRange: (hasTarget) => hasTarget ? widthRange(boardSize()) : nextWidthRange(boardSize()), change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
  [OPACITY_SLIDER]: { name: 'opacity', shown: 'opacityShown', label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, panelRange: () => OPACITY_RANGE, change: (value) => (note) => ({ ...note, opacity: value }) }
}

/** @param {import('./types.js').Deps} deps */
export function createLooks ({ boardNotes, presets, savedData, state, parts }) {
  /** @param {NoteChange} change */
  function changeOpen (change) {
    parts.noteList.writeNote(state.textBox.index, change(state.textBox.note))
    parts.panel.showPanelValues()
  }
  /** @param {number} next */
  function setColor (next) {
    state.color = next
    savedData.setData(COLOR_KEY, state.color)
  }
  // An explicit change reaches the notes `lookTarget` names and is also the next note's setting (`setNext`); selecting or opening a note sets nothing.
  /**
   * @param {NoteChange} change
   * @param {() => void} setNext
   * @param {boolean} [continuing]
   */
  function applyLook (change, setNext, continuing) {
    setNext()
    const target = lookTarget(state.textBox, state.selected)
    if (target === 'open') changeOpen(change)
    else if (target === 'selected') parts.noteList.changeSelected(change, continuing)
    else parts.panel.showPanelValues()
  }
  function targetNotes () {
    const target = lookTarget(state.textBox, state.selected)
    return target === 'open' ? [state.textBox.note] : target === 'selected' ? parts.noteList.selectedNotes() : null
  }
  /** @param {number} next */
  const pickColor = (next) => applyLook((note) => ({ ...note, color: next }), () => setColor(next))
  function showColors () {
    writeStyle(COLORS_STYLE_ID, state.colorSet ? colorSetCss(state.colorSet.colors, colorVar) : '')
  }
  /** @param {ColorSet} next */
  function adoptColors (next) {
    state.colorSet = next
    showColors()
    refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n])
  }
  /**
   * @param {ColorSet} next
   * @param {Iterable<string | number>} [picked] the color numbers picked, every one for a preset
   */
  function saveColors (next, picked = PEN_COLOR_NUMBERS) {
    savedData.setData(COLORS_KEY, storedColorPicks(next, picked, readNoteColorSet(savedData.getData(COLORS_KEY))))
    adoptColors(next)
  }
  function showBoxes () {
    boardNotes.run(() => { if (Framework.app.puzzle.currentPuzzle) parts.noteList.redraw() })
  }
  /**
   * @param {SettingsRow} row
   * @param {unknown} value
   */
  function writeLook (row, value) {
    Object.assign(state.look, { [row.name]: value })
    saveLook(savedData, row, value)
  }
  // The notes and the slider rows are drawn once for all the looks written, not once for each.
  /** @param {(SettingsRow & { redraws?: boolean, shows?: boolean })[]} rows */
  function showLooks (rows) {
    // The slider rows first: the notes' redraw shows the panel's values, which look for each slider a look has just shown.
    if (rows.some((row) => row.shows)) parts.panel.showSliderRows()
    if (rows.some((row) => row.redraws)) showBoxes()
  }
  /**
   * @param {string} name
   * @param {unknown} value
   */
  function setLook (name, value) {
    const row = lookRow(name)
    writeLook(row, value)
    showLooks([row])
  }
  /** @param {Parameters<typeof startColorSet>[0]} [pages] */
  const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor)
  /** @param {Parameters<typeof startColorSet>[0]} [pages] */
  const firstColors = (pages) => state.freshInstall ? startingColors(pages) : penColorSet(readPenColor)
  // The first use's save, for a tab opened before any color was saved. Another tab may have saved some since, which are taken as they are.
  function saveFirstColors () {
    if (state.colorSet) return
    const saved = readNoteColorSet(savedData.getData(COLORS_KEY))
    if (saved) adoptColors(saved)
    else saveColors(firstColors())
  }
  // The browser can lose the site's data under an open tab, and the notes saved again without their colors would show in the pen colors at the next load.
  function saveLostColors () {
    if (state.colorSet && !readNoteColorSet(savedData.getData(COLORS_KEY))) saveColors(state.colorSet)
  }
  // A look saved on a fresh install would make it read as an older one at the next load, so its colors are saved with it.
  const keepStartingColors = () => { if (state.freshInstall) saveFirstColors() }
  // A Save and a Paste write through here, so they cannot drift apart: the colors (when changed), each look of `rows` with its value in `looks` by name, then one draw.
  /**
   * @param {ColorSet | null} colors
   * @param {SettingsRow[]} rows
   * @param {Record<string, any>} looks
   * @param {Iterable<string | number>} [picked] the color numbers picked
   */
  function saveChoices (colors, rows, looks, picked) {
    if (colors) saveColors(colors, picked)
    else if (rows.length) keepStartingColors()
    for (const row of rows) writeLook(row, looks[row.name])
    showLooks(rows)
    parts.panel.showPanelValues()
  }
  // A pasted value is saved and shown at once, whether or not Text Anywhere is current.
  /** @param {Record<string, any>} values */
  function applyPasted (values) {
    const rows = LOOKS.filter(({ key }) => key in values)
    saveChoices(COLORS_KEY in values ? readNoteColorSet(values[COLORS_KEY]) : null, rows, Object.fromEntries(rows.map(({ name, key }) => [name, values[key]])))
  }
  const backgroundShown = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes).bg : state.background
  }
  /** @param {boolean} on */
  function setBackground (on) {
    state.background = on
    savedData.setData(BACKGROUND_KEY, on)
  }
  function pressBackground () {
    const on = backgroundShown() !== true
    applyLook(({ bg, ...rest }) => on ? { ...rest, bg: true } : rest, () => setBackground(on))
  }
  const panelValues = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes) : { color: state.color, width: newNoteWidth(state.look.width, boardSize()), opacity: state.look.opacity }
  }
  /**
   * @param {SliderLook} row
   * @param {number} value
   */
  const setNextLook = ({ name, next = (v) => v }, value) => setLook(name, next(value))
  /** @param {HTMLInputElement} input */
  function slideLook (input) {
    const row = SLIDER_LOOKS[input.id]
    const value = (row.fromPanel ?? row.read)(Number(input.value))
    applyLook(row.change(value), () => setNextLook(row, value), true)
  }
  /** @param {string} id */
  const panelRange = (id) => SLIDER_LOOKS[id].panelRange(Boolean(targetNotes()))
  /**
   * @param {number} direction
   * @param {number} [steps]
   */
  function stepSize (direction, steps = 1) {
    // One change, one save and one redraw for all the steps. The next note takes the first note's new size, as the panel shows it.
    let next = panelValues().width
    for (let i = 0; i < steps; i++) next = targetNotes() ? sizeStep(next, direction, boardSize()) : nextNoteStep(next, direction, boardSize())
    /** @type {NoteChange} */
    const stepped = (note) => {
      for (let i = 0; i < steps; i++) note = steppedNote(note, direction, boardSize())
      return note
    }
    applyLook(stepped, () => setNextLook(SLIDER_LOOKS[SIZE_SLIDER], next), true)
    parts.panel.showPanelValues()
  }

  return { showBoxes, showColors, startingColors, applyPasted, saveChoices, keepStartingColors, saveColors, saveFirstColors, saveLostColors, firstColors, backgroundShown, slideLook, pressBackground, panelValues, panelRange, stepSize, pickColor }
}
