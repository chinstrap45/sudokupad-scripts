import { watchPageStyles } from '../../lib/page-style-watch.js'
import { PRIMARY_BUTTON, PRIMARY_HELD, SECONDARY_BUTTON, SECONDARY_HELD, hasChord, typedIntoField, writeStyle } from '../../lib/basics.js'
import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { SLIDER_STEP_KEYS } from '../../lib/panel.js'
import { installSliderGuards } from '../../lib/slider-row.js'
import { ACTIVE_CLASS, CHECK_CLASS, PANEL_STYLE_ID, SCRIPT_NAME, SLIDERS_CLASS, TOOL_NAME } from './constants.js'
import { LETTER_MODE_CLASS, toolNamesFor, wantsTextTool } from './features.js'
import { BACKGROUND_KEY, COLORS_KEY, COLOR_KEY } from './keys.js'
import { readBackground, readColor, savedColorNumber } from './note-look.js'
import { copyOldKeys, hasSavedData } from './old-keys.js'
import { boardMap, dialogIsOpen, eventPoint, notesLayer, overControl } from './page.js'
import { readLooks, readNoteColorSet } from './saved-looks.js'
import { PANEL_CSS } from './styles.js'
import { createNoteView } from './note-view.js'
import { TOOL_BUTTON_CONTENT, createToolButton } from './tool-button.js'
import { createLooks } from './looks.js'
import { createDialog } from './dialog.js'
import { createPanel } from './panel.js'
import { createBoard } from './board.js'
import { createNoteList } from './note-list.js'
import { createSaving } from './saving.js'
import { createTextBox } from './text-box.js'
import { createResize } from './resize.js'
import { createGestures } from './gestures.js'
import { ARROWS, DELETE_KEYS, createKeyHolds } from './key-holds.js'
import { createState } from './state.js'
/** @import { ElementEvent } from './types.js' */

// The keys that step a slider, by name: lib/panel.js's list as a lookup by any key.
/** @type {Record<string, number>} */
const STEP_KEYS = SLIDER_STEP_KEYS

/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ version: string, skips?: Record<string, () => void> }} script
 */
export function runPage (guard, { version, skips = {} }) {
  const { saved: storage, notes: boardNotes, tool: textTool, settings: settingsUi, presets, undoMarks } = guard.features
  // The only reader and writer of saved data: with no getData, setData or removeData the defaults show and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(settingsUi)

  const state = createState()
  // Each module reaches another through `parts`, read when it runs, so the order they are made in does not matter.
  const parts = /** @type {import('./types.js').Parts} */ ({})
  const deps = { version, guard, storage, boardNotes, textTool, settingsUi, presets, undoMarks, savedData, dialogs, state, parts }
  parts.noteView = createNoteView(deps)
  parts.toolButton = createToolButton(deps)
  parts.looks = createLooks(deps)
  parts.dialog = createDialog(deps)
  parts.panel = createPanel(deps)
  parts.board = createBoard(deps)
  parts.noteList = createNoteList(deps)
  parts.saving = createSaving(deps)
  parts.textBox = createTextBox(deps)
  parts.resize = createResize(deps)
  parts.gestures = createGestures(deps)
  parts.keyHolds = createKeyHolds(deps)

  // A note change sends its undo mark only when the press ends (ADR 0010), so an Undo mid-gesture would take off the step before it. The press stays held after Ctrl
  // has switched SudokuPad to Centre, so the tool is read as stopCellCopy reads it. Pen Tool Extras has no twin: its strokes are SudokuPad's own undo steps (docs/agents/keys.md).
  /** @param {KeyboardEvent} event */
  function stopUndoInGesture (event) {
    if (state.pressHeld && (isCommandKey(event, 'KeyZ') || isCommandKey(event, 'KeyY')) && underTextAnywhere()) event.stopImmediatePropagation()
  }
  /** @param {KeyboardEvent} event */
  function switchOnT (event) {
    const seen = {
      tool: Framework.app.tool,
      letterMode: document.querySelector('.controls-main')?.classList.contains(LETTER_MODE_CLASS) === true,
      dialogOpen: dialogIsOpen(),
      inField: typedIntoField(event)
    }
    if (!wantsTextTool(event, seen)) return
    event.preventDefault()
    Framework.app.changeTool(TOOL_NAME)
  }
  // SudokuPad's cell copy (feature-cellpaste.js) throws on Ctrl+C or Cmd+C for a tool not in its SmartSelectToolOrder, as Text Anywhere is not. It reads the tool the key was
  // pressed under (prevTool while Ctrl has switched to Centre). The key's default is left alone, so a copy in an open note is still the browser's.
  const underTextAnywhere = () => (Framework.app.prevTool || Framework.app.tool) === TOOL_NAME
  /**
   * @param {KeyboardEvent} event
   * @param {string} code
   */
  const isCommandKey = (event, code) => (event.ctrlKey || event.metaKey) && event.code === code
  /** @param {KeyboardEvent} event */
  function stopCellCopy (event) {
    if (isCommandKey(event, 'KeyC') && underTextAnywhere()) event.stopImmediatePropagation()
  }
  // SudokuPad gives a tool every button's mousedown. The browser opens its menu on the press on Linux and on the release on Windows, so it is suppressed off the controls
  // while Text Anywhere is current. On Windows a right-drag that ends over a control still opens the menu there.
  /** @param {MouseEvent} event */
  function suppressMenu (event) {
    if (Framework.app.tool === TOOL_NAME && !overControl(event)) event.preventDefault()
  }
  const toolHandlers = {
    name: TOOL_NAME,
    isTool: true,
    // True from a press that starts a drag, so SudokuPad starts no drag of its own and selects no cell; a press that only finished a text box does nothing else.
    /** @param {ElementEvent} event */
    handleInputdown (event) {
      if (event.type !== 'mousedown' || state.drag || state.erasing || state.resizing || overControl(event)) return false
      if (state.pressFinishedText) return true
      const map = boardMap()
      if (!map) return false
      const point = eventPoint(event)
      if (event.button === SECONDARY_BUTTON) {
        if (state.notesHidden) return true
        // An erase works on the notes as they are, so no arrow or size hold goes on under it.
        parts.keyHolds.endHolds()
        const at = map.toBoard(point)
        state.erasing = { last: at, pending: [], touched: new Set() }
        state.pressHeld = true
        parts.gestures.touchAlong(at, at, map)
        return true
      }
      if (event.button !== PRIMARY_BUTTON) return false
      const element = state.edgeNote ?? parts.board.pressedNote(event)
      state.edgeNote = null
      const box = /** @type {HTMLElement | null} */ (event.target.closest(`.${CHECK_CLASS}`))
      if (element && box) {
        parts.noteList.tickCheck(element, box)
        return true
      }
      const start = parts.board.indexOfNote(element)
      const shift = event.shiftKey
      if (start !== -1 && !shift && !state.selected.includes(start)) parts.noteList.select([start])
      if (start !== -1 && !shift) parts.keyHolds.endNudge()
      const move = start === -1 || shift ? null : state.selected.map((index) => ({ index, note: state.puzzleNotes[index] }))
      state.drag = { start, move, points: [point], pending: [], samples: [[...point, window.performance.now()]], settle: null, shift, detail: event.detail, rectangle: null }
      state.pressHeld = true
      return true
    },
    // A release the page never saw (off the window, or under another tool) leaves the button up on the next move.
    /** @param {MouseEvent} event */
    handleInputMove (event) {
      if (event.type === 'mousemove' && (state.erasing || state.drag) && !(event.buttons & (state.erasing ? SECONDARY_HELD : PRIMARY_HELD))) {
        parts.gestures.endGesture()
        return false
      }
      if (state.erasing) {
        state.erasing.pending.push(eventPoint(event))
        parts.board.inFrame('erase', parts.gestures.touchMoves)
        return true
      }
      if (!state.drag) return false
      if (event.type === 'mousemove') state.holdShift = event.shiftKey
      if (state.drag.cancelled) return true
      // The browser goes on sending a held drag's moves past the window's edge, so the frame checks each one.
      state.drag.pending.push(eventPoint(event))
      parts.gestures.recordSample(state.drag, eventPoint(event))
      parts.board.inFrame('drag', parts.gestures.dragMoves)
      return true
    },
    /** @param {MouseEvent} event */
    handleInputup (event) {
      // The other button's release does not end this press (a middle click still ends a move: live/attacks-input.live.mjs, attack 69).
      if (event.type === 'mouseup' && (state.erasing ? event.button === PRIMARY_BUTTON : state.drag && event.button === SECONDARY_BUTTON)) return true
      parts.board.flushFrame()
      if (state.erasing) {
        state.erasing.pending.push(eventPoint(event))
        parts.gestures.touchMoves()
        parts.gestures.endErase()
        return true
      }
      if (!state.drag) return false
      // A click acts only on the release of Text Anywhere's own press, never on a release or click alone.
      parts.gestures.endDrag(parts.gestures.clickNote)
      return true
    },
    handleToolEnter () {
      if (!state.colorSet) parts.looks.saveColors(parts.looks.firstColors())
      notesLayer().classList.add(ACTIVE_CLASS)
      parts.panel.showPanel()
    },
    handleToolExit () {
      state.returnTool = null
      notesLayer().classList.remove(ACTIVE_CLASS)
      state.hoverPoint = null
      parts.board.showHover()
      parts.keyHolds.showChrome()
      parts.gestures.endGesture(Framework.app.prevTool === TOOL_NAME)
      if (state.textBox) parts.textBox.finishText()
      state.selected = []
      parts.board.renderNotes()
      parts.panel.hidePanel()
      parts.panel.unmarkColor()
    },
    // A digit key or keypad button sends the button's data-value: here it picks a color, and true keeps it from entering anything in a cell.
    /** @param {string} value */
    handleToolButton (value) {
      const picked = savedColorNumber(value)
      // A held erase, move or resize keeps the notes as they were at the press, and a color pick would be put back by its end.
      if (picked !== undefined && !state.erasing && !state.drag && !state.resizing) parts.looks.pickColor(picked)
      return true
    },
    // SudokuPad calls every tool's handleKeydown first, and true ends the keydown there: Shift would otherwise switch to Corner while held (its tempKey), and a Shift-drag would never reach Text Anywhere.
    /** @param {KeyboardEvent} event */
    handleKeydown (event) {
      if (Framework.app.tool !== TOOL_NAME) return false
      state.holdShift = event.shiftKey
      if (event.key === 'Shift') {
        if (state.drag?.move) parts.board.inFrame('drag', parts.gestures.dragMoves)
        return true
      }
      if (event.key === 'Escape' && state.erasing) {
        state.erasing = null
        return true
      }
      // A key that changes notes would replace the ones the erase touched, so it waits for the release.
      if (state.erasing && (ARROWS[event.key] || STEP_KEYS[event.key] || DELETE_KEYS[event.key])) return true
      if (event.key === 'Escape' && state.drag && !state.drag.cancelled) {
        parts.gestures.cancelDrag()
        return true
      }
      if (event.key === 'Escape' && state.resizing && !state.resizing.cancelled) {
        parts.resize.cancelResize()
        return true
      }
      if (event.key === 'Enter' && !hasChord(event) && !event.shiftKey && state.selected.length === 1 && !state.textBox && !state.drag && !state.resizing && !state.erasing) {
        event.preventDefault()
        parts.textBox.openText(state.selected[0])
        return true
      }
      // With the Size slider hidden a step would have nothing to show on, as Pen Tool Extras' + and - with its Thickness slider hidden.
      const sizeDirection = hasChord(event) || !state.look.sizeShown ? undefined : STEP_KEYS[event.key]
      if (sizeDirection && !state.textBox) {
        // A gesture holds its notes as they were at the press, and its release would put the old size back.
        if (!state.drag && !state.resizing) parts.keyHolds.pressSizeKey(event.code, sizeDirection)
        return true
      }
      // A nudge would move or save a note the gesture holds as it was at the press.
      if ((state.drag?.move || state.resizing) && ARROWS[event.key]) return true
      if (state.selected.length === 0) return false
      if (event.key === 'Escape') parts.noteList.select([])
      else if (ARROWS[event.key]) parts.keyHolds.pressArrow(event.key, event.shiftKey)
      else if (DELETE_KEYS[event.key]) parts.noteList.deleteSelected()
      else return false
      return true
    },
    // SudokuPad calls every tool's handleKeyup too. An arrow, Delete or Backspace released with Shift held would switch to Corner (its tempKey), which leaves this tool and ends
    // the selection. A Delete or Backspace leaves nothing selected, so its release is claimed with or without a selection.
    /** @param {KeyboardEvent} event */
    handleKeyup (event) {
      state.holdShift = event.shiftKey
      if (event.key === 'Shift' && state.drag?.move) parts.board.inFrame('drag', parts.gestures.dragMoves)
      if (Framework.app.tool !== TOOL_NAME) return false
      if (DELETE_KEYS[event.key]) return true
      return state.selected.length > 0 && Boolean(ARROWS[event.key])
    }
  }
  // A throw from one turns the Text Anywhere tool off, and the event goes on to SudokuPad's own tools.
  const tool = Object.fromEntries(Object.entries(toolHandlers).map(([name, handler]) => [name, typeof handler === 'function' ? (/** @type {any[]} */ ...args) => textTool.run(() => handler(...args), () => false) : handler]))
  // The index signature is what `textTool.wrap` asks of its owner (types/lib.d.ts's Feature), which SudokuPadApp, an interface, does not have.
  /** @param {SudokuPadApp & Record<string, any>} app */
  const startOnApp = (app) => {
    if (!storage.off) copyOldKeys(savedData)
    state.freshInstall = !hasSavedData(savedData)
    state.color = readColor(savedData.getData(COLOR_KEY))
    Object.assign(state.look, readLooks(savedData))
    state.background = readBackground(savedData.getData(BACKGROUND_KEY))
    state.colorSet = readNoteColorSet(savedData.getData(COLORS_KEY))
    parts.looks.showColors()
    // The features are independent: one that fails to install costs the others nothing.
    textTool.run(() => {
      writeStyle(PANEL_STYLE_ID, PANEL_CSS)
      textTool.wrap(app, 'getToolNames', function (stock) { return toolNamesFor(stock(), this.currentEvent) })
      Framework.addTool({
        button: { name: TOOL_NAME, title: SCRIPT_NAME, content: TOOL_BUTTON_CONTENT },
        tool
      })
      window.addEventListener('contextmenu', textTool.bind(suppressMenu))
      parts.panel.installColorPickers()
      window.addEventListener('blur', textTool.bind(() => parts.gestures.endGesture()))
      installSliderGuards(`.${SLIDERS_CLASS}`)
      window.addEventListener('pointerdown', textTool.bind(parts.textBox.finishTextOnPress), { capture: true })
      window.addEventListener('mousedown', textTool.bind(parts.textBox.openNoteOnDoubleClick), { capture: true })
      window.addEventListener('mousedown', textTool.bind(parts.textBox.keepNoteFocus), { capture: true })
      // After the slider guards' own release handler, which takes the focus off the slider.
      window.addEventListener('pointerup', textTool.bind(parts.textBox.returnFocusToNote), { capture: true })
      window.addEventListener('pointerup', textTool.bind(parts.textBox.forgetPress), { capture: true })
      for (const type of PRESS_END_EVENTS) window.addEventListener(type, textTool.bind(() => { state.pressHeld = false }), { capture: true })
      window.addEventListener('wheel', textTool.bind(parts.board.scrollNote), { capture: true, passive: false })
      window.addEventListener('mousemove', textTool.bind(parts.resize.resizeMove), { capture: true })
      window.addEventListener('mousemove', textTool.bind((event) => {
        parts.keyHolds.showChrome()
        state.hoverPoint = overControl(event) ? null : eventPoint(event)
        parts.textBox.showEdgeCursor(parts.board.isHandle(event.target) ? null : state.hoverPoint)
        parts.board.inFrame('hover', parts.board.showHover)
      }), { capture: true })
      window.addEventListener('mouseout', textTool.bind((event) => {
        if (event.relatedTarget) return
        state.hoverPoint = null
        parts.board.inFrame('hover', parts.board.showHover)
      }), { capture: true })
      // A right release is not the end of a resize (a middle one ends it, as it ends a move).
      window.addEventListener('mouseup', textTool.bind((event) => { if (event.button !== SECONDARY_BUTTON) parts.resize.endResize(event) }), { capture: true })
      for (const type of ['keydown', 'keypress', 'keyup']) window.addEventListener(type, textTool.bind(parts.textBox.keepBoxKeys), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopCellCopy), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopUndoInGesture), { capture: true })
      window.addEventListener('keydown', textTool.bind(switchOnT), { capture: true })
      window.addEventListener('keyup', textTool.bind(parts.keyHolds.releaseKey), { capture: true })
      window.addEventListener('pagehide', textTool.bind(parts.textBox.saveOpenNote))
      document.addEventListener('visibilitychange', textTool.bind(() => {
        if (document.visibilityState !== 'hidden') return
        parts.keyHolds.stopHold()
        parts.keyHolds.stopSizeHold()
        parts.saving.releaseHeld()
        parts.textBox.saveOpenNote()
      }))
    })
    // A tool off at the probe never ran its feature, so its skip undid nothing and no button is on the page.
    if (textTool.off) parts.toolButton.grayToolButton()
    addSettingsEntry(dialogs, settingsUi, { name: 'textanywhere', content: SCRIPT_NAME, open: parts.dialog.openDialog })
    undoMarks.run(() => {
      app.puzzle.on('act', undoMarks.bind(parts.saving.stepMarks))
      app.puzzle.on('progressloaded', undoMarks.bind(parts.saving.marksLoaded))
    })
    boardNotes.run(() => {
      watchPageStyles(() => parts.board.inFrame('shade', () => { parts.noteView.forgetPenColors(); if (parts.noteView.shadeKey() !== state.shadedFor) parts.looks.showBoxes() }, boardNotes))
      app.puzzle.on('loaded', boardNotes.bind(parts.noteList.showSavedNotes))
      app.on('restarted', boardNotes.bind(parts.noteList.restartNotes))
      app.puzzle.on('progresssaved', boardNotes.bind(parts.saving.saveWithProgress))
      if (app.puzzle.currentPuzzle) parts.noteList.showSavedNotes()
    })
  }
  skips.grayToolButton = parts.toolButton.grayToolButton
  skips.hidePanel = parts.panel.hidePanel
  guard.start(startOnApp)
}
