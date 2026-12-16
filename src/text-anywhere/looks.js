import { colorSetCss, storedColorSet } from '../../lib/color-set.js'
import { refreshPickers } from '../../lib/hold-to-edit.js'
import { readCellColor, readPenColor } from '../../lib/palette.js'
import { writeStyle } from '../../lib/write-style.js'
import { CLASS_PREFIX, COLORS_STYLE_ID, OPACITY_LABEL, OPACITY_RANGE, OPACITY_SLIDER, SIZE_LABEL, SIZE_SLIDER, WIDTH_RANGE, colorVar } from './constants.js'
import { BACKGROUND_KEY, COLORS_KEY, COLOR_KEY } from './keys.js'
import { lookTarget, panelLooks } from './note-changes.js'
import { nextNoteWidth, readOpacity, readWidth, sizeStep, steppedNote, textSizeFor } from './note-look.js'
import { boardSize } from './page.js'
import { LOOKS, dialogPalette, lookRow, penColorSet, readLooks, readNoteColorSet, saveLook, startColorSet } from './saved-looks.js'

// The color and look choices: what a choice changes, and what is saved of it.
export function createLooks ({ boardNotes, presets, savedData, state, parts }) {
  // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
  const look = readLooks(/** @type {any} */ ({ getData: () => null }))
  function changeOpen (change) {
    parts.noteList.writeNote(state.textBox.index, change(state.textBox.note))
    parts.panel.showPanelValues()
  }
  function setColor (next) {
    state.color = next
    savedData.setData(COLOR_KEY, state.color)
  }
  // An explicit change reaches the notes `lookTarget` names and is also the next note's setting (`setNext`); selecting or opening a note sets nothing.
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
  const pickColor = (next) => applyLook((note) => ({ ...note, color: next }), () => setColor(next))
  function showColors () {
    writeStyle(COLORS_STYLE_ID, state.colorSet ? colorSetCss(state.colorSet.colors, colorVar) : '')
  }
  function saveColors (next) {
    state.colorSet = next
    savedData.setData(COLORS_KEY, storedColorSet(state.colorSet))
    showColors()
    refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n])
  }
  function showBoxes () {
    boardNotes.run(() => { if (Framework.app.puzzle.currentPuzzle) parts.noteList.redraw() })
  }
  function setLook (name, value) {
    const row = lookRow(name)
    look[name] = value
    saveLook(savedData, row, value)
    if (row.redraws) showBoxes()
    if (row.shows) parts.panel.showSliderRows()
  }
  const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor)
  const firstColors = (pages) => state.freshInstall ? startingColors(pages) : penColorSet(readPenColor)
  // A look saved on a fresh install would make it read as an older one at the next load, so its colors are saved with it.
  const keepStartingColors = () => { if (!state.colorSet && state.freshInstall) saveColors(startingColors()) }
  // A pasted value is saved and shown at once, whether or not Text Anywhere is current.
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
    return notes ? panelLooks(notes) : { color: state.color, width: look.width, opacity: look.opacity }
  }
  // `read` puts a value off the slider's steps on the default, where the row's reader would refuse it: a slider always sets a look.
  const SLIDER_LOOKS = {
    [SIZE_SLIDER]: { name: 'width', shown: 'sizeShown', label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
    [OPACITY_SLIDER]: { name: 'opacity', shown: 'opacityShown', label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, change: (value) => (note) => ({ ...note, opacity: value }) }
  }
  // A width the panel shows for a note is that note's, scaled to this grid; the next note's is saved in 9x9 units.
  const setNextLook = (name, value) => setLook(name, name === 'width' && targetNotes() ? readWidth(nextNoteWidth(value, boardSize())) : value)
  function slideLook (input) {
    const { name, read, change } = SLIDER_LOOKS[input.id]
    const value = read(Number(input.value))
    applyLook(change(value), () => setNextLook(name, value), true)
  }
  function stepSize (direction, steps = 1) {
    for (let i = 0; i < steps; i++) {
      // The next note takes the first note's new size, as the panel shows it.
      const next = sizeStep(panelValues().width, direction)
      applyLook((note) => steppedNote(note, direction), () => setNextLook('width', readWidth(next)), true)
    }
    parts.panel.showPanelValues()
  }

  return { look, showBoxes, showColors, SLIDER_LOOKS, startingColors, applyPasted, setLook, keepStartingColors, saveColors, firstColors, backgroundShown, slideLook, pressBackground, panelValues, stepSize, pickColor }
}
