import { createGuard } from '../../lib/sudokupad.js'
import { onSudokuPad } from '../../lib/boot.js'
import { SETTINGS_DIALOG_NEEDS } from '../../lib/settings-dialog.js'
import { snapAxis, gridLines, SNAP_PX, nudgeStep, NUDGE_PX, NUDGE_SHIFT_PX, NUDGE_MAX_PX, NUDGE_SHIFT_MAX_PX, pointerSpeed, isPlacing, SNAP_MAX_SPEED, SPEED_WINDOW_MS, lockedAxis, axisLocked, viewShift, WINDOW_PAD_PX } from './drag.js'
import { toolNamesFor, wantsTextTool } from './features.js'
import { READERS, dialogDefaults, presetOptions, noteColorSet, startColorSet, dialogPalette, copiedSettings, LOOKS, readLooks, PRESET_LABELS, copiedPenColors, penColorSet, readNoteColorSet, saveLook } from './saved-looks.js'
import { ACTIVE_CLASS, LAYER_ID, PANEL_STYLE_ID, SCRIPT_ID, SCRIPT_NAME, SETTINGS_CLASS, TOOL_NAME, DEFAULT_COLOR, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH, MIN_OPACITY, MAX_OPACITY, DEFAULT_OPACITY, OUTLINES, DEFAULT_OUTLINE, OUTLINE_LABELS, readOutline, OUTLINE_EM, HIT_MARGIN_PX, RECTANGLE_CLICK_PX, BOX_WIDTH_EM, BOX_LINES, LINE_HEIGHT, MIN_BOX_EM, CLICK_SLOP, NOTE_OWN_COLOR_VAR, TRAY_CLASS } from './constants.js'
import { readNotes, loadNotes, noteSession, saveNotesTo, saveChangesTo, textNote } from './notes-store.js'
import { RESTARTED_PREFIX, withNewKeys, COLOR_KEY, COLORS_KEY, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BACKGROUND_KEY, BOX_KEY, FRAME_KEY, FONT_KEY } from './keys.js'
import { savedColorNumber, readColor, readWidth, readBackground, textSizeFor, haloShadow, noteOpacityPercent, readOpacity, readableShade, offBoardInk, shadedAgainst, FONTS, DEFAULT_FONT, FIXED_FONT_STACK, readFont, noteFontFamily, renderFontChoice, sizeStep, steppedNote, newNoteWidth, nextNoteWidth, REFERENCE_GRID, BOX_PRESETS, DEFAULT_BOX_COLOR, BOX_YELLOW, readBoxColor, boxChoice, boxFill, FRAME_COLOR, readFrame, frameShadow, renderSamplePicks, noteBackdrop, noteStyle, flagStyle } from './note-look.js'
import { grownBox, noteAtPoint, textRect, noteBox, isSmallRectangle, notesTouched, touchesBox, placedNote, boardView, screenPoint, SHOWN_AT, noteScreenBox, resizedNote, autoSized, CORNERS, reachablePoint, DRAWN_SIZE, isClick } from './geometry.js'
import { parseMarkdown, closedSymbols, closedText, symbolJustTyped, rawOffset, toggledCheck, pieceKinds } from './markdown.js'
import { panelLooks, lookTarget, noteChanged, noteHold, notesAfterClose, indexAfterKeep, followKept, pressCancelledByDelete, clearAsk } from './note-changes.js'
import { hasSavedData, copyOldKeys } from './old-keys.js'
import { diffItems, unapplyChange } from './undo-marks.js'
import { runPage } from './runtime.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.46.178'

// What a feature's failure undoes lives in the runtime (runtime.js), which fills this before the script starts.
/** @type {Record<string, () => void>} */
const pageSkips = {}

// Each feature with the SudokuPad internals it cannot work without. A path's first part is a root of `guard.probe`: `Framework`, or `app`, which is what
// `Framework.getApp` resolves to. Not declared, because a check at startup cannot tell them from "not there yet": `Framework.app.puzzle.puzzleId` and
// `currentPuzzle` (a puzzle not loaded has neither), and `Framework.app.tool`, a name and not a kind the guard checks.
/** @type {FeatureDeclaration['needs']} */
const BOARD = { 'Framework.getApp': 'function', 'Framework.app.svgRenderer.getElem': 'function', 'Framework.app.puzzle': 'object', 'app.puzzle.on': 'function', 'app.on': 'function' }
/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  saved: { label: 'saved notes and settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  notes: {
    label: 'notes on the board',
    needs: BOARD,
    onSkip () {
      document.getElementById(LAYER_ID)?.remove()
    }
  },
  tool: {
    label: 'Text Anywhere tool',
    needs: { ...BOARD, 'Framework.addTool': 'function', 'Framework.showDialog': 'function', 'app.getToolNames': 'function', 'Framework.app.grid.rows': 'integer', 'Framework.app.grid.cols': 'integer' },
    onSkip () {
      pageSkips.grayToolButton?.()
      document.getElementById(LAYER_ID)?.classList.remove(ACTIVE_CLASS)
      document.getElementById(PANEL_STYLE_ID)?.remove()
      pageSkips.hidePanel?.()
    }
  },
  settings: {
    label: 'settings',
    needs: SETTINGS_DIALOG_NEEDS,
    onSkip () {
      document.querySelector(`.${SETTINGS_CLASS}`)?.remove()
      Framework.closeDialog()
    }
  },
  // A finished change to the notes puts one undo mark on SudokuPad's undo stack, and the notes shown follow the marks still on it (docs/adr/0010-text-anywhere-notes-follow-undo-through-undo-marks.md).
  undoMarks: { label: 'note undo', needs: { 'app.act': 'function', 'Framework.app.puzzle': 'object', 'Framework.app.puzzle.undoStack': 'array', 'app.puzzle.on': 'function' } },
  presets: { label: 'color presets', needs: { 'Framework.app.tools.colour': 'object' } }
}

const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, snapAxis, gridLines, SNAP_PX, nudgeStep, NUDGE_PX, NUDGE_SHIFT_PX, NUDGE_MAX_PX, NUDGE_SHIFT_MAX_PX, pointerSpeed, isPlacing, SNAP_MAX_SPEED, SPEED_WINDOW_MS, lockedAxis, axisLocked, viewShift, WINDOW_PAD_PX, FEATURES, toolNamesFor, wantsTextTool, READERS, dialogDefaults, presetOptions, noteColorSet, startColorSet, dialogPalette, copiedSettings, LOOKS, readLooks, PRESET_LABELS, copiedPenColors, penColorSet, readNoteColorSet, saveLook, TOOL_NAME, DEFAULT_COLOR, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH, MIN_OPACITY, MAX_OPACITY, DEFAULT_OPACITY, OUTLINES, DEFAULT_OUTLINE, OUTLINE_LABELS, readOutline, OUTLINE_EM, HIT_MARGIN_PX, RECTANGLE_CLICK_PX, BOX_WIDTH_EM, BOX_LINES, LINE_HEIGHT, MIN_BOX_EM, CLICK_SLOP, NOTE_OWN_COLOR_VAR, TRAY_CLASS, readNotes, loadNotes, noteSession, saveNotesTo, saveChangesTo, textNote, RESTARTED_PREFIX, withNewKeys, COLOR_KEY, COLORS_KEY, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BACKGROUND_KEY, BOX_KEY, FRAME_KEY, FONT_KEY, savedColorNumber, readColor, readWidth, readBackground, textSizeFor, haloShadow, noteOpacityPercent, readOpacity, readableShade, offBoardInk, shadedAgainst, FONTS, DEFAULT_FONT, FIXED_FONT_STACK, readFont, noteFontFamily, renderFontChoice, sizeStep, steppedNote, newNoteWidth, nextNoteWidth, REFERENCE_GRID, BOX_PRESETS, DEFAULT_BOX_COLOR, BOX_YELLOW, readBoxColor, boxChoice, boxFill, FRAME_COLOR, readFrame, frameShadow, renderSamplePicks, noteBackdrop, noteStyle, flagStyle, grownBox, noteAtPoint, textRect, noteBox, isSmallRectangle, notesTouched, touchesBox, placedNote, boardView, screenPoint, SHOWN_AT, noteScreenBox, resizedNote, autoSized, CORNERS, reachablePoint, DRAWN_SIZE, isClick, parseMarkdown, closedSymbols, closedText, symbolJustTyped, rawOffset, toggledCheck, pieceKinds, panelLooks, lookTarget, noteChanged, noteHold, notesAfterClose, indexAfterKeep, followKept, pressCancelledByDelete, clearAsk, hasSavedData, copyOldKeys, diffItems, unapplyChange }

onSudokuPad(() => runPage(scriptGuard, { version: VERSION, skips: pageSkips }))
