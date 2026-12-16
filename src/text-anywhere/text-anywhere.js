import { snapAxis, gridLines, SNAP_PX, nudgeStep, NUDGE_PX, NUDGE_SHIFT_PX, NUDGE_MAX_PX, NUDGE_SHIFT_MAX_PX, pointerSpeed, isPlacing, SNAP_MAX_SPEED, SPEED_WINDOW_MS, lockedAxis, axisLocked, viewShift, WINDOW_PAD_PX } from './drag.js'
import { HELD_REPEAT_MS, HELD_RAMP_MS, heldSliderSteps, HELD_SLIDER_MAX_STEPS } from '../../lib/slider-keys.js'
import { lackingInternals } from '../../lib/sudokupad.js'
import { FEATURES, toolNamesFor, wantsTextTool } from './features.js'
import { READERS, dialogDefaults, presetOptions, noteColorSet, startColorSet, dialogPalette, copiedSettings, LOOKS, readLooks, PRESET_LABELS, copiedPenColors, penColorSet, readNoteColorSet, saveLook } from './saved-looks.js'
import { TOOL_NAME, DEFAULT_COLOR, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH, MIN_OPACITY, MAX_OPACITY, DEFAULT_OPACITY, OUTLINES, DEFAULT_OUTLINE, OUTLINE_LABELS, readOutline, OUTLINE_EM, HIT_MARGIN_PX, RECTANGLE_CLICK_PX, BOX_WIDTH_EM, BOX_LINES, LINE_HEIGHT, MIN_BOX_EM, CLICK_SLOP, NOTE_OWN_COLOR_VAR, TRAY_CLASS } from './constants.js'
import { readNotes, loadNotes, noteSession, saveNotesTo, saveChangesTo, textNote } from './notes-store.js'
import { puzzleKey } from '../../lib/store.js'
import { touchIndex, readIndex } from '../../lib/puzzle-index.js'
import { NOTES_PREFIX, RESTARTED_PREFIX, CHANGES_PREFIX, INDEX_KEY, withNewKeys, COLOR_KEY, COLORS_KEY, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BACKGROUND_KEY, BOX_KEY, FRAME_KEY, FONT_KEY } from './keys.js'
import { savedColorNumber, readColor, readWidth, readBackground, textSizeFor, haloShadow, noteOpacityPercent, readOpacity, readableShade, offBoardInk, shadedAgainst, FONTS, DEFAULT_FONT, FIXED_FONT_STACK, readFont, noteFontFamily, renderFontChoice, sizeStep, steppedNote, newNoteWidth, nextNoteWidth, REFERENCE_GRID, BOX_PRESETS, DEFAULT_BOX_COLOR, BOX_YELLOW, readBoxColor, boxChoice, boxFill, FRAME_COLOR, readFrame, frameShadow, renderSamplePicks, noteBackdrop, noteStyle, flagStyle } from './note-look.js'
import { grownBox, noteAtPoint, textRect, noteBox, isSmallRectangle, notesTouched, touchesBox, placedNote, boardView, screenPoint, SHOWN_AT, noteScreenBox, resizedNote, autoSized, CORNERS, reachablePoint, DRAWN_SIZE, isClick } from './geometry.js'
import { parseMarkdown, closedSymbols, closedText, symbolJustTyped, rawOffset, toggledCheck, pieceKinds } from './markdown.js'
import { panelLooks, lookTarget, noteChanged, noteHold, notesAfterClose, indexAfterKeep, followKept, pressCancelledByDelete, clearAsk } from './note-changes.js'
import { SUDOKUPAD_PEN_COLORS } from '../../lib/pen-presets.js'
import { hasSavedData, copyOldKeys } from './old-keys.js'
import { pastedSettings } from '../../lib/settings-dialog.js'
import { tableKeys, pasteReaders, withPasted, changedRows } from '../../lib/settings-table.js'
import { HOLD_TO_EDIT_MS } from '../../lib/hold-to-edit.js'
import { diffItems, unapplyChange } from '../../lib/undo-marks.js'
import { runScript } from './runtime.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.46.176'

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, snapAxis, gridLines, SNAP_PX, nudgeStep, NUDGE_PX, NUDGE_SHIFT_PX, NUDGE_MAX_PX, NUDGE_SHIFT_MAX_PX, pointerSpeed, isPlacing, SNAP_MAX_SPEED, SPEED_WINDOW_MS, lockedAxis, axisLocked, viewShift, WINDOW_PAD_PX, HELD_REPEAT_MS, HELD_RAMP_MS, heldSliderSteps, HELD_SLIDER_MAX_STEPS, lackingInternals, FEATURES, toolNamesFor, wantsTextTool, READERS, dialogDefaults, presetOptions, noteColorSet, startColorSet, dialogPalette, copiedSettings, LOOKS, readLooks, PRESET_LABELS, copiedPenColors, penColorSet, readNoteColorSet, saveLook, TOOL_NAME, DEFAULT_COLOR, DEFAULT_WIDTH, MIN_WIDTH, MAX_WIDTH, MIN_OPACITY, MAX_OPACITY, DEFAULT_OPACITY, OUTLINES, DEFAULT_OUTLINE, OUTLINE_LABELS, readOutline, OUTLINE_EM, HIT_MARGIN_PX, RECTANGLE_CLICK_PX, BOX_WIDTH_EM, BOX_LINES, LINE_HEIGHT, MIN_BOX_EM, CLICK_SLOP, NOTE_OWN_COLOR_VAR, TRAY_CLASS, readNotes, loadNotes, noteSession, saveNotesTo, saveChangesTo, textNote, puzzleKey, touchIndex, readIndex, NOTES_PREFIX, RESTARTED_PREFIX, CHANGES_PREFIX, INDEX_KEY, withNewKeys, COLOR_KEY, COLORS_KEY, WIDTH_KEY, OPACITY_KEY, SIZE_SHOWN_KEY, OPACITY_SHOWN_KEY, OUTLINE_KEY, BACKGROUND_KEY, BOX_KEY, FRAME_KEY, FONT_KEY, savedColorNumber, readColor, readWidth, readBackground, textSizeFor, haloShadow, noteOpacityPercent, readOpacity, readableShade, offBoardInk, shadedAgainst, FONTS, DEFAULT_FONT, FIXED_FONT_STACK, readFont, noteFontFamily, renderFontChoice, sizeStep, steppedNote, newNoteWidth, nextNoteWidth, REFERENCE_GRID, BOX_PRESETS, DEFAULT_BOX_COLOR, BOX_YELLOW, readBoxColor, boxChoice, boxFill, FRAME_COLOR, readFrame, frameShadow, renderSamplePicks, noteBackdrop, noteStyle, flagStyle, grownBox, noteAtPoint, textRect, noteBox, isSmallRectangle, notesTouched, touchesBox, placedNote, boardView, screenPoint, SHOWN_AT, noteScreenBox, resizedNote, autoSized, CORNERS, reachablePoint, DRAWN_SIZE, isClick, parseMarkdown, closedSymbols, closedText, symbolJustTyped, rawOffset, toggledCheck, pieceKinds, panelLooks, lookTarget, noteChanged, noteHold, notesAfterClose, indexAfterKeep, followKept, pressCancelledByDelete, clearAsk, SUDOKUPAD_PEN_COLORS, hasSavedData, copyOldKeys, pastedSettings, tableKeys, pasteReaders, withPasted, changedRows, HOLD_TO_EDIT_MS, diffItems, unapplyChange }

// Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
// that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
function boot () {
  if (typeof document === 'undefined') return
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', boot, { once: true })
  runScript(VERSION)
}

boot()
