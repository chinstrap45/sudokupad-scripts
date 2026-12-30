import { watchPageStyles } from '../../lib/page-style-watch.js'
import { SECONDARY_BUTTON, typedIntoField, writeStyle } from '../../lib/basics.js'
import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { installSliderGuards } from '../../lib/slider-row.js'
import { PANEL_STYLE_ID, SCRIPT_NAME, SLIDERS_CLASS, TOOL_NAME } from './constants.js'
import { LETTER_MODE_CLASS, toolNamesFor, wantsTextTool } from './features.js'
import { COLORS_KEY } from '../../lib/note-keys.js'
import { BACKGROUND_KEY, COLOR_KEY } from './keys.js'
import { readBackground, readColor } from './note-look.js'
import { copyOldKeys, hasSavedData } from './old-keys.js'
import { dialogIsOpen, overControl } from './page.js'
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
import { createKeyHolds } from './key-holds.js'
import { createTool } from './tool.js'
import { createState } from './state.js'
/** @import { ElementEvent } from './types.js' */

/**
 * @param {Guard} guard
 * @param {{ version: string }} script
 */
export function runPage (guard, { version }) {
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
  parts.tool = createTool(deps)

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
  // A throw from one turns the Text Anywhere tool off, and the event goes on to SudokuPad's own tools.
  const tool = Object.fromEntries(Object.entries(parts.tool).map(([name, handler]) => [name, typeof handler === 'function' ? (/** @type {any[]} */ ...args) => textTool.run(() => handler(...args), () => false) : handler]))
  // The index signature is what `textTool.wrap` asks of its owner (types/lib.d.ts's Feature), which SudokuPadApp, an interface, does not have.
  /** @param {SudokuPadApp} app */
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
        state.lastMove = event
        parts.textBox.showEdgeCursor(parts.board.isHandle(event.target) ? null : event)
        parts.board.inFrame('hover', parts.board.showHover)
      }), { capture: true })
      window.addEventListener('mouseout', textTool.bind((event) => {
        if (event.relatedTarget) return
        state.lastMove = null
        parts.board.inFrame('hover', parts.board.showHover)
      }), { capture: true })
      // A right release is not the end of a resize (a middle one ends it, as it ends a move).
      window.addEventListener('mouseup', textTool.bind((event) => { if (event.button !== SECONDARY_BUTTON) parts.resize.endResize(event) }), { capture: true })
      for (const type of ['keydown', 'keypress', 'keyup']) window.addEventListener(type, textTool.bind(parts.textBox.keepBoxKeys), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopCellCopy), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopUndoInGesture), { capture: true })
      window.addEventListener('keydown', textTool.bind(switchOnT), { capture: true })
      window.addEventListener('keyup', textTool.bind(parts.keyHolds.releaseKey), { capture: true })
      window.addEventListener('pagehide', textTool.bind(() => {
        state.pageHidden = true
        parts.textBox.saveOpenNote()
      }))
      window.addEventListener('pageshow', textTool.bind(() => { state.pageHidden = false }))
      document.addEventListener('visibilitychange', textTool.bind(() => {
        if (document.visibilityState !== 'hidden') return
        parts.keyHolds.endHolds()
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
  textTool.onSkip(() => {
    parts.toolButton.grayToolButton()
    parts.panel.hidePanel()
  })
  guard.start(startOnApp)
}
