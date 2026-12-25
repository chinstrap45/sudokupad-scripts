import { colorSetCss, storedColorSet } from '../../lib/color-set.js'
import { refreshPickers } from '../../lib/hold-to-edit.js'
import { readCellColor, readPenColor } from '../../lib/palette.js'
import { writeStyle } from '../../lib/basics.js'
import { CLASS_PREFIX, COLORS_STYLE_ID, OPACITY_LABEL, OPACITY_RANGE, OPACITY_SLIDER, SIZE_LABEL, SIZE_SLIDER, WIDTH_RANGE, colorVar } from './constants.js'
import { BACKGROUND_KEY, COLORS_KEY, COLOR_KEY } from './keys.js'
import { lookTarget, panelLooks } from './note-changes.js'
import { newNoteWidth, nextNoteStep, nextNoteWidth, nextWidthRange, readOpacity, readWidth, sizeStep, steppedNote, textSizeFor, widthRange } from './note-look.js'
import { boardSize } from './page.js'
/** @import { TextNote, NoteChange, SliderLook } from './types.js' */
import { LOOKS, dialogPalette, lookRow, penColorSet, readNoteColorSet, saveLook, startColorSet } from './saved-looks.js'

// `range` and `read` are the saved look's, which the settings dialog's row uses; `read` puts a value off the slider's steps on the default, where the row's reader would refuse it: a slider always sets a look.
// The panel's size slider is in the grid's own units (#2049, `panelRange` below), so `fromPanel` reads it where `read` would refuse a width the 9x9's steps lack.
/** @type {Record<string, SliderLook>} */
export const SLIDER_LOOKS = {
  [SIZE_SLIDER]: { name: 'width', shown: 'sizeShown', label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, fromPanel: (value) => sizeStep(value, 0, boardSize()), change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
  [OPACITY_SLIDER]: { name: 'opacity', shown: 'opacityShown', label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, change: (value) => (note) => ({ ...note, opacity: value }) }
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
  function saveColors (next) {
    state.colorSet = next
    savedData.setData(COLORS_KEY, storedColorSet(state.colorSet))
    showColors()
    refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n])
  }
  function showBoxes () {
    boardNotes.run(() => { if (Framework.app.puzzle.currentPuzzle) parts.noteList.redraw() })
  }
  /**
   * @param {string} name
   * @param {unknown} value
   */
  function setLook (name, value) {
    const row = lookRow(name)
    Object.assign(state.look, { [name]: value })
    saveLook(savedData, row, value)
    if (row.redraws) showBoxes()
    if (row.shows) parts.panel.showSliderRows()
  }
  /** @param {Parameters<typeof startColorSet>[0]} [pages] */
  const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor)
  /** @param {Parameters<typeof startColorSet>[0]} [pages] */
  const firstColors = (pages) => state.freshInstall ? startingColors(pages) : penColorSet(readPenColor)
  // A look saved on a fresh install would make it read as an older one at the next load, so its colors are saved with it.
  const keepStartingColors = () => { if (!state.colorSet && state.freshInstall) saveColors(startingColors()) }
  // A pasted value is saved and shown at once, whether or not Text Anywhere is current.
  /** @param {Record<string, any>} values */
  function applyPasted (values) {
    if (COLORS_KEY in values) saveColors(readNoteColorSet(values[COLORS_KEY]))
    else if (LOOKS.some(({ key }) => key in values)) keepStartingColors()
    for (const { name, key } of LOOKS) if (key in values) setLook(name, values[key])
    parts.panel.showPanelValues()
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
  // A width the panel shows is on this grid; the next note's is saved in 9x9 units, which a tiny size on a small grid does not go below.
  /**
   * @param {string} name
   * @param {number} value
   */
  const setNextLook = (name, value) => setLook(name, name === 'width' ? readWidth(nextNoteWidth(value, boardSize())) : value)
  /** @param {HTMLInputElement} input */
  function slideLook (input) {
    const { name, read, fromPanel = read, change } = SLIDER_LOOKS[input.id]
    const value = fromPanel(Number(input.value))
    applyLook(change(value), () => setNextLook(name, value), true)
  }
  // With a note to size the Size slider runs over the grid's range, else over the widths a new note can take (nextWidthRange).
  /** @param {string} id */
  const panelRange = (id) => id === SIZE_SLIDER ? (targetNotes() ? widthRange(boardSize()) : nextWidthRange(boardSize())) : OPACITY_RANGE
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
    applyLook(stepped, () => setNextLook('width', next), true)
    parts.panel.showPanelValues()
  }

  return { showBoxes, showColors, startingColors, applyPasted, setLook, keepStartingColors, saveColors, firstColors, backgroundShown, slideLook, pressBackground, panelValues, panelRange, stepSize, pickColor }
}
