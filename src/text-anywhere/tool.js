import { PRIMARY_BUTTON, PRIMARY_HELD, SECONDARY_BUTTON, SECONDARY_HELD, hasChord } from '../../lib/basics.js'
import { SLIDER_STEP_KEYS } from '../../lib/panel.js'
import { ACTIVE_CLASS, TOOL_NAME, TRAY_CLASS } from './constants.js'
import { ARROWS, DELETE_KEYS } from './key-holds.js'
import { boardMap, eventPoint, notesLayer, overControl } from './page.js'
import { dropGesture, gestureOf, pressOf } from './state.js'
import { CHECK_CLASS, savedColorNumber } from '../../lib/note-render.js'
/** @import { ElementEvent } from './types.js' */

// The handlers SudokuPad calls on the Text Anywhere tool. A press, a move and a release are handed to `parts.gestures`, which owns each gesture from its start to its end.
/** @param {import('./types.js').Deps} deps */
export function createTool ({ state, parts }) {
  return {
    name: TOOL_NAME,
    isTool: true,
    // True from a press that starts a drag, so SudokuPad starts no drag of its own and selects no cell; a press that only finished a text box does nothing else.
    /** @param {ElementEvent} event */
    handleInputdown (event) {
      if (event.type !== 'mousedown') return false
      // Another button pressed during a press: false would let SudokuPad start a drag of its own, which `handleInputup` never lets it end.
      if (pressOf(state)) return true
      // False leaves a press to SudokuPad, which selects the cell under it, so a press on the tray is taken here.
      if (overControl(event)) return event.target.closest(`.${TRAY_CLASS}`) !== null
      if (state.pressFinishedText) return true
      const map = boardMap()
      if (!map) return false
      if (event.button === SECONDARY_BUTTON) {
        if (!state.notesHidden) parts.gestures.startErase(eventPoint(event), map)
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
      parts.gestures.startDrag(event, parts.board.indexOfNote(element))
      return true
    },
    // A release the page never saw (off the window, or under another tool) leaves the button up on the next move.
    /** @param {MouseEvent} event */
    handleInputMove (event) {
      const erase = gestureOf(state, 'erase')
      const drag = gestureOf(state, 'drag')
      if (event.type === 'mousemove' && (erase || drag) && !(event.buttons & (erase ? SECONDARY_HELD : PRIMARY_HELD))) {
        parts.gestures.endGesture()
        return false
      }
      if (erase) parts.gestures.moveErase(event)
      else if (drag) parts.gestures.moveDrag(event)
      return Boolean(erase || drag)
    },
    /** @param {MouseEvent} event */
    handleInputup (event) {
      // The other button's release does not end this press (a middle click still ends a move: live/attacks-input.live.mjs, attack 69).
      const erase = gestureOf(state, 'erase')
      if (event.type === 'mouseup' && (erase ? event.button === PRIMARY_BUTTON : gestureOf(state, 'drag') && event.button === SECONDARY_BUTTON)) return true
      parts.board.flushFrame()
      if (erase) parts.gestures.finishErase(event)
      else if (gestureOf(state, 'drag')) parts.gestures.finishDrag()
      else return false
      return true
    },
    handleToolEnter () {
      parts.looks.saveFirstColors()
      notesLayer().classList.add(ACTIVE_CLASS)
      parts.panel.showPanel()
    },
    handleToolExit () {
      state.returnTool = null
      notesLayer().classList.remove(ACTIVE_CLASS)
      state.lastMove = null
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
      if (picked !== undefined && !pressOf(state)) parts.looks.pickColor(picked)
      return true
    },
    // SudokuPad calls every tool's handleKeydown first, and true ends the keydown there: Shift would otherwise switch to Corner while held (its tempKey), and a Shift-drag would never reach Text Anywhere.
    /** @param {KeyboardEvent} event */
    handleKeydown (event) {
      if (Framework.app.tool !== TOOL_NAME) return false
      state.holdShift = event.shiftKey
      if (event.key === 'Shift') {
        if (gestureOf(state, 'drag')?.move) parts.board.inFrame('drag', parts.gestures.dragMoves)
        return true
      }
      const press = pressOf(state)
      if (event.key === 'Escape' && press?.kind === 'erase') {
        dropGesture(state, press)
        return true
      }
      // A key that changes notes would replace the ones the erase touched, so it waits for the release.
      if (press?.kind === 'erase' && (ARROWS[event.key] || SLIDER_STEP_KEYS[event.key] || DELETE_KEYS[event.key])) return true
      if (event.key === 'Escape' && press?.kind === 'drag' && !press.cancelled) {
        parts.gestures.cancelDrag()
        return true
      }
      if (event.key === 'Escape' && press?.kind === 'resize' && !press.cancelled) {
        parts.resize.cancelResize()
        return true
      }
      if (event.key === 'Enter' && !hasChord(event) && !event.shiftKey && state.selected.length === 1 && !state.textBox && !press) {
        event.preventDefault()
        parts.textBox.openText(state.selected[0])
        return true
      }
      // With the Size slider hidden a step would have nothing to show on, as Pen Tool Extras' + and - with its Thickness slider hidden.
      const sizeDirection = hasChord(event) || !state.look.sizeShown ? undefined : SLIDER_STEP_KEYS[event.key]
      if (sizeDirection && !state.textBox) {
        // A gesture holds its notes as they were at the press, and its release would put the old size back.
        if (!press) parts.keyHolds.pressSizeKey(event.code, sizeDirection)
        return true
      }
      // A nudge would move or save a note the gesture holds as it was at the press, and a press and a held key are never both the gesture in progress.
      // A rectangle drag with nothing selected has no nudge to start, so the arrow goes on to the cell cursor as before.
      if (press && ARROWS[event.key] && (state.selected.length > 0 || press.kind !== 'drag' || press.move)) return true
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
      if (event.key === 'Shift' && gestureOf(state, 'drag')?.move) parts.board.inFrame('drag', parts.gestures.dragMoves)
      if (Framework.app.tool !== TOOL_NAME) return false
      if (DELETE_KEYS[event.key]) return true
      return state.selected.length > 0 && Boolean(ARROWS[event.key])
    }
  }
}
