import { colorBlockCss, presetChoices, renderColorBlock } from '../../lib/color-block.js'
import { savedHex } from '../../lib/color-math.js'
import { colorSetCss, editedColorSet, hexColor, storedColorSet } from '../../lib/color-set.js'
import { installHoldToEdit, pickerCss, refreshPickers } from '../../lib/hold-to-edit.js'
import { nameToolButton } from '../../lib/off-button.js'
import { paletteNoteHtml, readCellColor, readPenColor } from '../../lib/palette.js'
import { PANEL_COLUMNS, SETTINGS_ICON_SVG, TRAY_COLOR, panelCss } from '../../lib/panel.js'
import { PRESETS_LEFT_OUT, missingColorsText } from '../../lib/pen-presets.js'
import { PRIMARY_BUTTON, PRIMARY_HELD, SECONDARY_BUTTON, SECONDARY_HELD, hasChord, typedIntoField } from '../../lib/plain.js'
import { PRESS_END_EVENTS } from '../../lib/press-end.js'
import { CANCEL_LABEL, FIELD_INDENT_COLOR, FIELD_INDENT_PX, SWITCH_CLASS, addSettingsEntry, redrawKeepingFocus, showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { changedRows, tableKeys, withPasted } from '../../lib/settings-table.js'
import { HELD_TICK_MS, SLIDER_STEP_KEYS, heldSliderSteps, sliderKeyHold } from '../../lib/slider-keys.js'
import { installSliderGuards, sliderRowMarkup } from '../../lib/slider-row.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { SUDOKUPAD_PURPLE, createGuard } from '../../lib/sudokupad.js'
import { UNDO_MARK, applyChange, createMarkTimeline, diffItems, sameItems, sendUndoMark } from '../../lib/undo-marks.js'
import { writeStyle } from '../../lib/write-style.js'
import { ACTIVE_CLASS, BACKGROUND_CLASS, BACKGROUND_FILL_CLASS, BOARD_NOTES_CLASS, BODY_BG_VAR, BOX_LINES, BOX_SHAPE_CSS, BOX_WIDTH_EM, BUTTON_ICON, CHECK_CLASS, CHECK_DONE_CLASS, CLASS_PREFIX, CLEAR_CLASS, CODE_BLOCK_CLASS, CODE_CLASS, COLORS_STYLE_ID, COLOR_NUMBERS, DARK_PAGE_COLOR_VAR, DEFAULT_COLOR, DIALOG_BLUR_PX, DONE_OPACITY, EMPTY_CLASS, ENTERING_CLASS, FADE_IN_EASE, FADE_IN_MS, GUIDE_CLASS, GUIDE_PX, HANDLE_CLASS, HANDLE_PX, HELD_CURSOR_CLASS, HELD_CURSOR_VAR, HIDDEN_CLASS, HIDE_ALL_CLASS, HIT_MARGIN_PX, HOVERED_CLASS, LAYER_ID, LINE_HEIGHT, MARGIN_COLOR, MOTION_OK, MOVING_OPACITY, NOTE_COLOR_VAR, NOTE_OPACITY_VAR, NUDGING_CLASS, OK_LABEL, OPACITY_LABEL, OPACITY_RANGE, OPACITY_SLIDER, OPEN_OUTLINE_CLASS, PANEL_STYLE_ID, PIXEL_VAR, RECTANGLE_CLASS, SCREEN_NOTES_CLASS, SCRIPT_ID, SCRIPT_NAME, SCROLLS_CLASS, SELECTED_CLASS, SELECTION_CLASS, SELECTION_OFFSET_PX, SELECTION_OUTLINE_PX, SELECTION_TINT_PERCENT, SETTINGS_CLASS, SIZE_LABEL, SIZE_SLIDER, SLIDERS_CLASS, SLIDER_ROWS_CLASS, SLIDER_ROW_CLASS, STRIKE_CLASS, STRIKE_PIECE_CLASS, TEXT_BACKGROUND_CLASS, TEXT_BOX_CLASS, TEXT_CLASS, TEXT_GLYPH, TOOL_BUTTON_STYLE_ID, TOOL_NAME, TRAY_CLASS, WIDTH_RANGE, colorVar, readOutline } from './constants.js'
import { CELL_UNITS, NUDGE_PX, NUDGE_SHIFT_PX, SETTLE_SLACK_MS, SPEED_WINDOW_MS, axisLocked, gridLines, isPlacing, lockedAxis, nudgeStep, snapAxis, viewShift } from './drag.js'
import { FEATURES, LETTER_MODE_CLASS, skipHooks, toolNamesFor, wantsTextTool } from './features.js'
import { CORNERS, DRAWN_SIZE, PIXEL_SNAP_EPSILON_PX, SHOWN_AT, autoSized, boardView, drawnPoint, grownBox, inBox, isClick, isSmallRectangle, noteAtPoint, noteMiddle, noteScreenBox, notesTouched, placedNote, reachablePoint, resizedNote, roundPoint, roundToTenth, screenPoint, storedPoint, touchesBox } from './geometry.js'
import { BACKGROUND_KEY, BOX_KEY, COLORS_KEY, COLOR_KEY, withNewKeys } from './keys.js'
import { FLAGS, SUBTEXT_OPACITY, closedSymbols, closedText, levelIndentEm, lineScale, markerIndentEm, parsedText, parsedTexts, pieceKinds, rawOffset, symbolJustTyped, toggledCheck } from './markdown.js'
import { clearAsk, followKept, lookTarget, noteChanged, noteHold, notesAfterClose, panelLooks, pressCancelledByDelete } from './note-changes.js'
import { BOX_CUSTOM, BOX_WHITE, FIXED_FONT_STACK, flagStyle, newNoteWidth, nextNoteWidth, noteBackdrop, noteColorCss, noteFontFamily, noteOpacity, noteStyle, readBackground, readColor, readFont, readOpacity, readWidth, readableShade, renderFontChoice, renderSamplePicks, savedColorNumber, shadedAgainst, sizeStep, steppedNote, textSizeFor } from './note-look.js'
import { noteSession, readNotes, textNote } from './notes-store.js'
import { copyOldKeys, hasSavedData } from './old-keys.js'
import { LOOKS, PRESET_LABELS, READERS, copiedSettings, dialogDefaults, dialogPalette, lookRow, noteColorSet, penColorSet, presetOptions, readLooks, readNoteColorSet, saveLook, startColorSet } from './saved-looks.js'

export function runScript (version) {
  const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version, features: FEATURES })
  const { saved: storage, notes: boardNotes, tool: textTool, settings: settingsUi, presets, undoMarks } = guard.features
  // The saved data is read and written only here: with no getData, setData or removeData nothing is read, so the defaults show, and nothing is kept.
  const savedData = guard.storeFor(storage)
  const dialogs = guard.dialogsFor(settingsUi)

  const boardSvg = () => Framework.app.svgRenderer.getElem()

  // What is drawn above the notes' layer: an open dialog, the menu drawer, any script's popup menu (a role="menu" element on the page)
  const ABOVE_NOTES = '.dialog-overlay, #appmenu, [role="menu"]'

  const CONTROLS = `.topbar, ${ABOVE_NOTES}, button, a, input, select, textarea`
  // The control panel's box is larger than what is drawn in it: a div with no text, fill or picture of its own is only layout.
  const CONTROLS_BOX = '#controls'
  const isLayoutOnly = (element) => {
    if (element.tagName !== 'DIV') return false
    const style = window.getComputedStyle(element)
    const ownText = [...element.childNodes].some((node) => node.nodeType === window.Node.TEXT_NODE && node.textContent.trim() !== '')
    return !ownText && style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none'
  }
  // Inside the controls box, a press is on a control when anything drawn under the pointer there is not layout only (a panel's fill sits under its empty divs).
  const overControl = (event) => {
    if (!(event.target instanceof window.Element)) return false
    if (event.target.closest(CONTROLS) !== null) return true
    const box = event.target.closest(CONTROLS_BOX)
    if (box === null) return false
    return document.elementsFromPoint(event.clientX, event.clientY).some((element) => box.contains(element) && !isLayoutOnly(element))
  }

  // The notes' layer covers the page, above the board's digits and SudokuPad's clock and rules copy (z-index 10) and below its dialogs and menu drawer (1000).
  const LAYER_Z = 20

  function notesLayer () {
    let layer = document.getElementById(LAYER_ID)
    if (!layer) {
      layer = document.createElement('div')
      layer.id = LAYER_ID
      document.body.appendChild(layer)
    }
    return layer
  }

  const eventPoint = (event) => [event.clientX, event.clientY]

  // The board is fitted to the screen by its longer side; newNoteWidth reads a missing size as the 9x9's.
  const gridSize = () => Math.max(Framework.app.puzzle.rows, Framework.app.puzzle.cols)

  function boardMap () {
    const svg = boardSvg()
    const ctm = svg.getScreenCTM()
    const through = (matrix) => (/** @type {number[]} */ [x, y]) => {
      const p = new window.DOMPoint(x, y).matrixTransform(matrix)
      return [p.x, p.y]
    }
    const { left, top, right, bottom } = svg.getBoundingClientRect()
    return { box: { left, top, right, bottom }, toBoard: through(ctm.inverse()), toScreen: through(ctm), scale: ctm.a, matrix: [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] }
  }

  // A custom property needs setProperty: assigning to the style's own fields does not set it.
  function applyNoteStyle (element, style) {
    for (const [name, value] of Object.entries(style)) {
      if (name.startsWith('--')) element.style.setProperty(name, value)
      else element.style[name] = value
    }
  }

  // `offset` is how far on screen a move has the note from where it is saved.
  const backdropOf = (note, map, offset = [0, 0]) => noteBackdrop(noteMiddle(note, map, look.outline).map((v, i) => v + offset[i]), map.box)

  // Dark Page's page color, '' without Dark Page.
  const darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim()

  // The color a note's text is drawn in: its own, or, off the board on Dark Page's color or in a box it does not read on, a shade of it. The saved color number stays.
  function noteInk (note, backdrop) {
    const css = noteColorCss(note.color)
    if (backdrop !== MARGIN_COLOR) return css
    const page = darkPageColor()
    if (!page) return css
    const ink = colorSet ? colorSet.colors[note.color] : readPenColor(note.color)
    const light = window.getComputedStyle(document.body).getPropertyValue(BODY_BG_VAR).trim() || BOX_WHITE
    const behind = shadedAgainst(note, look.boxColor, { ink, page, light })
    return (behind && readableShade(ink, behind)) || css
  }

  // What the shades are drawn from, so a change of it draws the notes again; '' without Dark Page, where nothing is shaded.
  function shadeKey () {
    const page = darkPageColor()
    if (!page) return ''
    return JSON.stringify([page, colorSet?.colors ?? COLOR_NUMBERS.map(readPenColor)])
  }
  let shadedFor = ''

  // Dark Page's color and Text Anywhere's own colors reach the page as style elements, in the head or, from a script run before the head was there, beside it.
  function watchShades () {
    const mutations = new window.MutationObserver((records) => {
      for (const { addedNodes } of records) for (const node of addedNodes) if (node.nodeName === 'STYLE' && node.parentNode === document.documentElement) mutations.observe(node, { childList: true })
      inFrame('shade', () => { if (shadeKey() !== shadedFor) showBoxes() }, boardNotes)
    })
    mutations.observe(document.head, { childList: true, subtree: true, characterData: true })
    mutations.observe(document.documentElement, { childList: true })
    for (const node of document.documentElement.children) if (node.nodeName === 'STYLE') mutations.observe(node, { childList: true })
  }

  function styleNote (element, note, map) {
    const backdrop = backdropOf(note, map)
    applyNoteStyle(element, noteStyle(note, screenPoint(note, map.toScreen), map.scale, backdrop, look, noteInk(note, backdrop)))
    element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
  }

  // A struck run is drawn by its own line, not `text-decoration: line-through`: the browser paints a decoration's halo shadow over the letters, which hides their top half. Each word and each
  // gap is a piece with its own line (a stylesheet rule), so the line follows the text over a wrapped line, and the text itself stays as it was.
  function struckPieces (text) {
    return text.split(/(\s+)/).filter(Boolean).map((part) => {
      const piece = document.createElement('span')
      piece.className = STRIKE_PIECE_CLASS
      piece.textContent = part
      return piece
    })
  }

  function runElement (run) {
    if (!FLAGS.some((flag) => run[flag])) return run.text
    const element = document.createElement('span')
    if (run.strike) element.append(...struckPieces(run.text))
    else element.textContent = run.text
    element.className = [run.code && CODE_CLASS, run.strike && STRIKE_CLASS].filter(Boolean).join(' ')
    Object.assign(element.style, flagStyle(run))
    return element
  }

  function checkBox (checked, lineIndex) {
    const box = document.createElement('span')
    box.className = checked ? `${CHECK_CLASS} ${CHECK_DONE_CLASS}` : CHECK_CLASS
    box.dataset.line = String(lineIndex)
    return box
  }

  function bulletElement ([mark, ...runs], lineIndex) {
    const line = document.createElement('div')
    const indent = markerIndentEm(mark)
    Object.assign(line.style, { marginLeft: `${levelIndentEm(mark)}em`, paddingLeft: `${indent}em`, textIndent: `-${indent}em` })
    const bullet = document.createElement('span')
    if (mark.checked === undefined) bullet.textContent = mark.text
    else {
      bullet.append(checkBox(mark.checked, lineIndex))
      if (mark.checked) line.style.opacity = String(DONE_OPACITY)
    }
    Object.assign(bullet.style, { display: 'inline-block', width: `${indent}em`, textIndent: '0' })
    line.append(bullet, ...runs.map((run) => runElement(mark.checked ? { ...run, strike: true } : run)))
    return line
  }

  function sizedLineElement ([mark, ...runs]) {
    const line = document.createElement('div')
    Object.assign(line.style, { fontSize: `${lineScale([mark])}em`, ...(mark.header ? { fontWeight: 'bold' } : { opacity: String(SUBTEXT_OPACITY) }) })
    line.append(...runs.map(runElement))
    return line
  }

  // A trailing empty line needs a second line feed to show, since a single one at the end of a block is dropped.
  function codeBlockElement (lines) {
    const block = document.createElement('div')
    block.className = `${CODE_CLASS} ${CODE_BLOCK_CLASS}`
    block.textContent = lines.join('\n') + (lines[lines.length - 1] === '' ? '\n' : '')
    return block
  }

  const PIECE_BUILDERS = {
    code: (piece) => [codeBlockElement(piece.lines)],
    bullet: (piece) => [bulletElement(piece.runs, piece.index)],
    sized: (piece) => [sizedLineElement(piece.runs)],
    plain: (piece) => piece.runs.map(runElement)
  }

  const notePieces = (lines) => pieceKinds(lines).map((piece) => ({ block: piece.block, empty: piece.empty, content: PIECE_BUILDERS[piece.kind](piece) }))

  // A block ends its own line, so a line break goes only between two plain lines, and before a block that follows an empty line.
  const breaksBefore = (piece, previous) => piece.block ? previous.empty : !previous.block

  function noteContent (text) {
    const pieces = notePieces(parsedText(text))
    return pieces.flatMap((piece, i) => [...(i && breaksBefore(piece, pieces[i - 1]) ? ['\n'] : []), ...piece.content])
  }

  function newTextBox (note, map) {
    const element = document.createElement('div')
    element.className = `${TEXT_CLASS} ${TEXT_BOX_CLASS}`
    element.textContent = note.text
    styleNote(element, note, map)
    return element
  }

  const COLOR_LABEL_REM = 1.7
  // The eye is a square that fills the sliders block's height, with its icon a little smaller.
  const HIDE_BUTTON_REM = 2.8
  const HIDE_ICON_REM = 2.2
  const CONTROL_COLUMNS = { [CLEAR_CLASS]: 1, [BACKGROUND_CLASS]: 2, [SETTINGS_CLASS]: 3 }
  const PANEL = '.tool-textanywhere .controls-input'
  // Under the panel's own button rule, which sets a color and background on every button in it.
  const HIDE_ALL = `${PANEL} button.${HIDE_ALL_CLASS}`
  const controlButtons = Object.keys(CONTROL_COLUMNS).map((name) => `${PANEL} button.${name}`).join(', ')
  const hoverShare = (percent) => `color-mix(in srgb, ${SUDOKUPAD_PURPLE} min(100%, calc(${percent}% / var(${NOTE_OPACITY_VAR}))), transparent)`
  const hoverLook = (outlinePercent, fillPercent) => `outline: 1px solid ${hoverShare(outlinePercent)}; outline-offset: 2px; background-image: linear-gradient(${hoverShare(fillPercent)}, ${hoverShare(fillPercent)});`
  const IDLE_NOTE = `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}, .${SELECTED_CLASS})`
  // The tool button's own rules, which a grayed button keeps once the panel's rules are gone.
  const TOOL_BUTTON_CSS = [
    // SudokuPad's CSS fills the paths in a tool button's icon, which would turn the note into a solid square.
    `#control-${TOOL_NAME} :is(path, circle, rect, ellipse) { fill: none !important; }`,
    // The tool bar is a grid and stock buttons have order 0, so Text Anywhere's stays last whenever another is added.
    `.controls-tool #control-${TOOL_NAME} { order: 1; }`
  ].join('\n')
  // What SudokuPad's tool buttons act on (docs/research/sudokupad-custom-tool.md § The right button).
  const PRESS_TYPES = ['mousedown', 'touchstart']

  const TOOL_BUTTON_CONTENT = `<div class="icon">${BUTTON_ICON}</div>Text`

  // A tool that could not start has no button yet (`Framework.addTool` sits inside the feature), so one is made here, with what SudokuPad's own tool buttons hold.
  function toolButtonOrNew () {
    const existing = document.getElementById(`control-${TOOL_NAME}`)
    if (existing) return existing
    const bar = document.querySelector('.controls-tool')
    if (!bar) return null
    const made = document.createElement('button')
    made.id = `control-${TOOL_NAME}`
    made.dataset.control = TOOL_NAME
    made.innerHTML = TOOL_BUTTON_CONTENT
    bar.append(made)
    return made
  }

  let toolButtonGrayed = false
  // The button of a tool that failed stays, grayed. SudokuPad still has the tool and its handlers on the button, so a press is stopped before them.
  function grayToolButton () {
    if (toolButtonGrayed) return
    const button = toolButtonOrNew()
    if (!button) return
    toolButtonGrayed = true
    writeStyle(TOOL_BUTTON_STYLE_ID, TOOL_BUTTON_CSS)
    nameToolButton(button, SCRIPT_NAME, guard.offNote([textTool]))
    for (const type of PRESS_TYPES) {
      window.addEventListener(type, (event) => {
        if (!button.contains(/** @type {Node} */ (event.target))) return
        event.preventDefault()
        event.stopImmediatePropagation()
      }, { capture: true, passive: false })
    }
  }

  const PANEL_CSS = [
    ...panelCss({ panel: PANEL, colorButton: 'button.digit', controlButtons, pressButtons: HIDE_ALL, tray: TRAY_CLASS, sliders: SLIDERS_CLASS, sliderRow: SLIDER_ROW_CLASS, picker: `${CLASS_PREFIX}picker`, wedgeSlider: SIZE_SLIDER, fadeSlider: OPACITY_SLIDER }),
    `${PANEL} button.digit { text-indent: -999em; overflow: hidden; color: transparent; }`,
    `${PANEL} button.digit:not(.current) { background-color: var(--body-bg); }`,
    `${PANEL} button.digit::after { content: "Aa"; position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-indent: 0; font-size: ${COLOR_LABEL_REM}rem; font-weight: 600; line-height: 1; }`,
    ...COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"]::after { color: var(${colorVar(n)}); }`),
    ...Object.entries(CONTROL_COLUMNS).map(([name, column]) => `${PANEL} button.${name} { grid-column: ${column}; }`),
    `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, .${BACKGROUND_CLASS}) svg { width: 2.6rem; height: 2.6rem; }`,
    // SudokuPad's CSS fills every 'svg path' and the paths in a tool button's icon, which would turn the icons' lines into blobs, the tool button's note into a solid square.
    `:is(.${CLEAR_CLASS}, .${SETTINGS_CLASS}, ${HIDE_ALL}) :is(path, circle, rect, ellipse), .${BACKGROUND_CLASS} :is(path, circle, rect, ellipse):not(.${BACKGROUND_FILL_CLASS}) { fill: none !important; }`,
    `:is(.${BACKGROUND_CLASS}, ${HIDE_ALL})[aria-pressed="true"] { background-color: ${TRAY_COLOR}; outline: 2px solid ${SUDOKUPAD_PURPLE}; }`,
    `.${SLIDERS_CLASS} { flex-direction: row; align-items: center; gap: 0.4rem; }`,
    `.${SLIDER_ROWS_CLASS} { flex: 1; min-width: 0; align-self: stretch; display: flex; flex-direction: column; justify-content: space-evenly; }`,
    `${HIDE_ALL} { flex: none; display: flex; align-items: center; justify-content: center; width: ${HIDE_BUTTON_REM}rem; height: ${HIDE_BUTTON_REM}rem; min-height: 0; margin: 0; padding: 0; background-color: var(--body-bg); color: ${SUDOKUPAD_PURPLE}; }`,
    `${HIDE_ALL} svg { width: ${HIDE_ICON_REM}rem; height: ${HIDE_ICON_REM}rem; }`,
    // Hidden notes keep their layout, so they measure and come back in place; a hidden element takes no pointer, so none can be hit.
    `#${LAYER_ID}.${HIDDEN_CLASS} { visibility: hidden; }`,
    `.${BACKGROUND_CLASS}[aria-pressed="mixed"] { outline: 2px dashed ${SUDOKUPAD_PURPLE}; }`,
    ...COLOR_NUMBERS.map((n) => `${PANEL} button[data-key="${n}"] { grid-row: ${Math.ceil(n / PANEL_COLUMNS)} / span 1; grid-column: ${(n - 1) % PANEL_COLUMNS + 1} / span 1; }`),
    pickerCss(CLASS_PREFIX, TOOL_NAME),
    `#${LAYER_ID} { position: fixed; inset: 0; z-index: ${LAYER_Z}; pointer-events: none; overflow: hidden; }`,
    // SudokuPad blurs the board under a dialog opened with `overlayBlur` (`body.overlay-visible .boardsvg > *`), which is how it hides the grid while paused.
    // The notes would give the solve away, so they blur with it and take no pointer; selection and an open note stay as they are underneath.
    `body.overlay-visible #${LAYER_ID} { filter: blur(${DIALOG_BLUR_PX}px); }`,
    `body.overlay-visible #${LAYER_ID} * { pointer-events: none !important; }`,
    // A line as tall as the hit box, so a note's background box is as tall as a digit and covers one under it.
    // SudokuPad sizes every box border-box; a note's sizes are its text's, as its hit box is, with the padding around them.
    `.${TEXT_CLASS} { position: absolute; box-sizing: content-box; line-height: ${LINE_HEIGHT}; white-space: pre-wrap; overflow-wrap: anywhere; width: max-content; max-width: ${BOX_WIDTH_EM}em; max-height: ${roundToTenth(BOX_LINES * LINE_HEIGHT)}em; overflow: hidden; }`,
    // A thin bar whose room is kept whether it shows or not, so the text does not wrap again as it appears.
    // A closed note that scrolls always shows it, in the note's own color, so a solver sees there is more text; it fades with the note.
    // The open box is being typed in, so its bar stays out of the way until the pointer is over it.
    `.${TEXT_CLASS}.${SCROLLS_CLASS} { overflow-y: auto; scrollbar-width: thin; scrollbar-color: currentColor transparent; }`,
    `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS} { scrollbar-color: transparent transparent; }`,
    `.${TEXT_CLASS}.${TEXT_BOX_CLASS}.${SCROLLS_CLASS}:hover { scrollbar-color: currentColor transparent; }`,
    // Under every other tool a press or a move over a note goes to what lies under it, as if the notes were not there. Under this one a closed note shows
    // the move cursor, and a note neither selected nor open shows a faint outline and fill, so a click reads as selecting it and not as starting a new note.
    // The hover look is drawn on the note itself, so each share is divided by the note's opacity, to a cap of all of it: a faded note's cue stays about as visible as the note.
    // The fill is a background image because the note's inline background color, empty or its box, wins over any stylesheet color.
    `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) { pointer-events: auto; cursor: move; }`,
    // The outline is there and clear until the pointer comes, so its color is what fades in.
    `${IDLE_NOTE} { outline: 1px solid transparent; outline-offset: 2px; }`,
    `${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { ${hoverLook(35, 4)} }`,
    `.${TEXT_BOX_CLASS}.${EMPTY_CLASS} { min-width: 1em; outline: 1px solid color-mix(in srgb, currentColor 30%, transparent); }`,
    `html.${HELD_CURSOR_CLASS}, html.${HELD_CURSOR_CLASS} * { cursor: var(${HELD_CURSOR_VAR}) !important; }`,
    `@media ${MOTION_OK} {`,
    `  ${IDLE_NOTE}:is(:hover, .${HOVERED_CLASS}) { transition: outline-color ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
    `  .${HANDLE_CLASS} { transition: opacity ${FADE_IN_MS}ms ${FADE_IN_EASE}; }`,
    '}',
    `.${HANDLE_CLASS}.${ENTERING_CLASS} { opacity: 0; }`,
    `.${CHECK_CLASS} { display: inline-block; box-sizing: border-box; width: 0.8em; height: 0.8em; border: 2px solid currentColor; border-radius: 3px; vertical-align: -0.05em; position: relative; }`,
    `.${CODE_CLASS} { font-family: ${FIXED_FONT_STACK}; font-size: 0.9em; background: color-mix(in srgb, currentColor 15%, transparent); border-radius: 0.25em; padding: 0.05em 0.25em; box-decoration-break: clone; -webkit-box-decoration-break: clone; }`,
    // A struck run is a stacking context of its own, so its lines paint with it: a note drawn later still covers them.
    `.${STRIKE_CLASS} { isolation: isolate; }`,
    `.${STRIKE_PIECE_CLASS} { position: relative; }`,
    `.${STRIKE_PIECE_CLASS}::after { content: ''; position: absolute; left: 0; right: 0; top: 52%; height: 0.07em; background: currentColor; }`,
    `.${CODE_BLOCK_CLASS} { display: block; ${BOX_SHAPE_CSS} }`,
    `.${CHECK_DONE_CLASS}::after { content: ''; position: absolute; left: 0.2em; top: -0.1em; width: 0.25em; height: 0.5em; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(45deg); }`,
    `.${ACTIVE_CLASS} .${TEXT_CLASS}:not(.${TEXT_BOX_CLASS}) .${CHECK_CLASS} { cursor: pointer; }`,
    `:is(.${BOARD_NOTES_CLASS}, .${SCREEN_NOTES_CLASS}) { position: absolute; left: 0; top: 0; transform-origin: 0 0; }`,
    // The outline is a box of its own in the layer, since a note's opacity would fade an outline drawn on the note itself.
    `.${SELECTION_CLASS} { position: absolute; box-sizing: border-box; pointer-events: none; outline: ${SELECTION_OUTLINE_PX}px solid ${SUDOKUPAD_PURPLE}; outline-offset: ${SELECTION_OFFSET_PX}px; }`,
    `.${GUIDE_CLASS} { position: absolute; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 35%, transparent); pointer-events: none; }`,
    `.${SELECTION_CLASS}.${OPEN_OUTLINE_CLASS} { outline-width: 1px; outline-offset: 1px; }`,
    `.${NUDGING_CLASS} :is(.${SELECTION_CLASS}, .${HANDLE_CLASS}) { visibility: hidden; }`,
    `.${RECTANGLE_CLASS} { position: absolute; box-sizing: border-box; border: 1px solid ${SUDOKUPAD_PURPLE}; background: color-mix(in srgb, ${SUDOKUPAD_PURPLE} 6%, transparent); }`,
    `.${HANDLE_CLASS} { position: absolute; box-sizing: border-box; width: ${HANDLE_PX}px; height: ${HANDLE_PX}px; background: ${SUDOKUPAD_PURPLE}; border: 2px solid #fff; border-radius: 2px; box-shadow: 0 0 0 1px ${SUDOKUPAD_PURPLE}, 0 1px 3px rgb(0 0 0 / .3); pointer-events: auto; }`,
    `.${TEXT_BOX_CLASS} { pointer-events: auto; min-width: 0.3em; cursor: text; }`,
    // The note's color is a property of its own because the selection's `currentColor` stays the color before a recolor. The browser's blue would hide it: a selection is the note's color at low opacity behind the text, with no halo to blur it.
    `.${TEXT_BOX_CLASS}::selection { background: color-mix(in srgb, var(${NOTE_COLOR_VAR}) ${SELECTION_TINT_PERCENT}%, transparent); text-shadow: none; }`,
    TOOL_BUTTON_CSS
  ].join('\n')
  const SETTINGS_LABEL = 'Text Anywhere settings'
  const controlIcon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  const CLEAR_LABEL = 'Clear all'
  const DELETE_SELECTED_LABEL = 'Delete the selected notes'
  const HIDE_LABEL = 'Hide all notes'
  const SHOW_LABEL = 'Show all notes'
  const EYE_OPEN_ICON = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  const EYE_SHUT_ICON = '<path d="M2 9C6 17 18 17 22 9"/><path d="M4.3 12.1L3.2 14.5M8.5 14.5L7.8 17M15.5 14.5L16.2 17M19.7 12.1L20.8 14.5"/>'
  const CLEAR_ICON = '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>'
  let color = DEFAULT_COLOR
  // Width and opacity are the next note's; outline and font are every note's, and box color and frame every boxed note's.
  const look = readLooks(/** @type {any} */ ({ getData: () => null }))
  let background = false
  // Text Anywhere's color set, or null until its first colors are saved.
  let colorSet = null
  // No note, color choice or look was saved when the page loaded, so the first colors are the starting ones; otherwise the pen colors this install has been showing.
  let freshInstall = false
  let panelParts = []

  const keypad = () => document.querySelector('.controls-input')

  const unmarkColor = () => { for (const button of keypad().querySelectorAll('button.digit.current')) button.classList.remove('current') }

  function changeOpen (change) {
    writeNote(textBox.index, change(textBox.note))
    showPanelValues()
  }

  function setColor (next) {
    color = next
    savedData.setData(COLOR_KEY, color)
  }

  // An explicit change reaches the notes `lookTarget` names and is also the next note's setting (`setNext`); selecting or opening a note sets nothing.
  function applyLook (change, setNext, continuing) {
    setNext()
    const target = lookTarget(textBox, selected)
    if (target === 'open') changeOpen(change)
    else if (target === 'selected') changeSelected(change, continuing)
    else showPanelValues()
  }

  function targetNotes () {
    const target = lookTarget(textBox, selected)
    return target === 'open' ? [textBox.note] : target === 'selected' ? selectedNotes() : null
  }

  const pickColor = (next) => applyLook((note) => ({ ...note, color: next }), () => setColor(next))

  function showColors () {
    writeStyle(COLORS_STYLE_ID, colorSet ? colorSetCss(colorSet.colors, colorVar) : '')
  }

  const snapshotSave = () => snapshotStore(savedData, [COLORS_KEY, ...tableKeys(LOOKS)], () => {
    const wasColorSet = colorSet
    const wasLooks = { ...look }
    return () => {
      colorSet = wasColorSet
      Object.assign(look, wasLooks)
      showPanelValues()
      showColors()
      if (colorSet) refreshPickers(CLASS_PREFIX, (n) => colorSet.colors[n])
      showBoxes()
    }
  })

  function saveColors (next) {
    colorSet = next
    savedData.setData(COLORS_KEY, storedColorSet(colorSet))
    showColors()
    refreshPickers(CLASS_PREFIX, (n) => colorSet.colors[n])
  }

  function showBoxes () {
    boardNotes.run(() => { if (Framework.app.puzzle.currentPuzzle) redraw() })
  }

  function setLook (name, value) {
    const row = lookRow(name)
    look[name] = value
    saveLook(savedData, row, value)
    if (row.redraws) showBoxes()
    if (row.shows) showSliderRows()
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const DIALOG_CSS = [
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    `#${DIALOG_ID} .${CLASS_PREFIX}section-title { font-weight: 600; margin: 4px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-note { display: inline; margin: 0 0 0 8px; font-weight: 400; font-size: 0.85em; opacity: 0.8; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting { display: grid; grid-template-columns: 4.5em 110px 2.5em; column-gap: 8px; align-items: center; margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row { display: flex; align-items: flex-start; gap: 28px; margin: 4px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row .${CLASS_PREFIX}color-block { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-column { margin-top: 4px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting input { width: 100%; min-width: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}under { margin: 0 0 10px ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; white-space: nowrap; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row .${CLASS_PREFIX}section-title { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; width: auto; height: auto; min-width: 0; margin: 0; padding: 4px 4px 6px; line-height: 1.2; border: 2px solid transparent; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick[aria-pressed="true"] { border-color: #000; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 64px; height: 22px; border-radius: 6px; font-weight: 600; line-height: 1; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample[data-cell] { border: 1px solid rgb(0 0 0 / .25); }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-label { font-size: 0.85em; }`,
    `#${DIALOG_ID} input.${CLASS_PREFIX}swatch[data-role="box-custom"] { display: block; margin: 0 0 6px; }`,
    colorBlockCss(CLASS_PREFIX, `#${DIALOG_ID}`),
    // The pulldowns are as wide as their longest option, not as the dialog's column (after colorBlockCss, whose rule they override).
    `#${DIALOG_ID} .${CLASS_PREFIX}color-choice { width: auto; min-width: 0; }`,
    // The block is as wide as its pulldown, so the swatch grid, which takes the block's width, ends where the pulldown does.
    `#${DIALOG_ID} .${CLASS_PREFIX}color-block { justify-content: start; gap: 4px; margin: 4px 0; }`
  ].join('\n')

  const startingColors = (pages = dialogPalette(presets.off).pages) => startColorSet(pages, readCellColor, readPenColor)
  const firstColors = (pages) => freshInstall ? startingColors(pages) : penColorSet(readPenColor)
  // A look saved on a fresh install would make it read as an older one at the next load, so its colors are saved with it.
  const keepStartingColors = () => { if (!colorSet && freshInstall) saveColors(startingColors()) }

  // A pasted value is saved and shown at once, whether or not Text Anywhere is current.
  function applyPasted (values) {
    if (COLORS_KEY in values) saveColors(readNoteColorSet(values[COLORS_KEY]))
    else if (LOOKS.some(({ key }) => key in values)) keepStartingColors()
    for (const { name, key } of LOOKS) if (key in values) setLook(name, values[key])
    showPanelValues()
  }

  function openDialog () {
    const { pages, note: paletteNote } = dialogPalette(presets.off)
    let draft = colorSet ?? firstColors(pages)
    let colorsEdited = false
    let draftLooks = Object.fromEntries(LOOKS.map(({ name }) => [name, look[name]]))
    let draftCustom = savedHex(look.boxColor) ?? BOX_WHITE
    const editedLooks = () => changedRows(LOOKS, draftLooks, look)
    const box = settingsUi.run(() => showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version,
      detailsPage: 'text-anywhere.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => colorsEdited || editedLooks().length > 0,
      snapshot: snapshotSave,
      feature: settingsUi,
      save: () => {
        if (colorsEdited) saveColors(draft)
        else if (editedLooks().length) keepStartingColors()
        for (const { name } of editedLooks()) setLook(name, draftLooks[name])
        showPanelValues()
      },
      copyPaste: {
        // A copy with the saved settings off says so, rather than copy the defaults as if they were saved.
        copied: () => storage.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        upgrade: withNewKeys,
        apply: (values) => {
          applyPasted(values)
          // The draft takes only what was pasted: an edit to anything else is still there for Save.
          draftLooks = withPasted(LOOKS, draftLooks, values)
          if (BOX_KEY in values) draftCustom = savedHex(look.boxColor) ?? draftCustom
          if (COLORS_KEY in values) {
            draft = colorSet
            colorsEdited = false
          }
          draw()
        }
      },
      restore: () => restoreDefaults()
    }), () => null)
    if (!box) return
    // Like Pen Tool Extras: the draft takes the defaults, and Save or Cancel decides.
    const restoreDefaults = () => {
      draftLooks = { ...draftLooks, ...dialogDefaults() }
      draft = startingColors(pages)
      colorsEdited = true
      draw()
    }
    const sliderRowHtml = ({ name, shown, label, range }) => `<div class="${CLASS_PREFIX}slider-setting">` +
      `<label for="${CLASS_PREFIX}setting-${name}">${label}</label>` +
      `<input type="range" id="${CLASS_PREFIX}setting-${name}" data-role="slider" data-look="${name}" min="${range.min}" max="${range.max}" step="${range.step}" value="${draftLooks[name]}">` +
      `<output data-readout="${name}">${draftLooks[name]}</output></div>` +
      `<label class="${CLASS_PREFIX}under"><input type="checkbox" class="${SWITCH_CLASS}" data-role="shown" data-look="${shown}"${draftLooks[shown] ? ' checked' : ''}>Slider in panel</label>`
    const draw = () => {
      const options = presetChoices(draft.preset, presetOptions(pages.length), PRESET_LABELS)
      const html = `<div class="${CLASS_PREFIX}section-title">Colors</div>` +
        `<div class="${CLASS_PREFIX}colors-row">` +
        renderColorBlock({ prefix: CLASS_PREFIX, label: 'Text color preset', options, swatches: COLOR_NUMBERS.map((n) => ({ key: String(n), value: draft.colors[n], label: `Text color ${n}` })) }) +
        `<div class="${CLASS_PREFIX}slider-column">${Object.values(SLIDER_LOOKS).map(sliderRowHtml).join('')}</div></div>` +
        paletteNoteHtml(paletteNote, PRESETS_LEFT_OUT) +
        (draft.missing.length ? `<div data-role="missing-note">${missingColorsText(draft.missing, draft.fromPreset)}</div>` : '') +
        `<div class="${CLASS_PREFIX}font-row"><span class="${CLASS_PREFIX}section-title">Font</span>${renderFontChoice(draftLooks.noteFont)}</div>` +
        renderSamplePicks({ outline: draftLooks.outline, box: draftLooks.boxColor, custom: draftCustom, frame: draftLooks.frame, textColor: draft.colors[color] })
      redrawKeepingFocus(box, () => { box.innerHTML = html })
    }
    draw()
    // A slider is drafted as it moves, and not drawn again, which would end the drag.
    box.addEventListener('input', settingsUi.bind((event) => {
      const target = event.target
      if (!target.matches('input[data-role="slider"]')) return
      const name = target.dataset.look
      const { read } = Object.values(SLIDER_LOOKS).find((slider) => slider.name === name)
      draftLooks[name] = read(Number(target.value))
      box.querySelector(`output[data-readout="${name}"]`).textContent = draftLooks[name]
    }))
    box.addEventListener('change', settingsUi.bind((event) => {
      const target = event.target
      if (target.matches('input[data-role="shown"]')) draftLooks[target.dataset.look] = target.checked
      else if (target.matches('[data-role="color-choice"]')) {
        draft = noteColorSet(target.value, pages, readCellColor, readPenColor)
        colorsEdited = true
        draw()
      } else if (target.matches('[data-role="font-choice"]')) {
        draftLooks.noteFont = readFont(target.value)
        draw()
      } else if (target.matches('[data-role="box-custom"]')) {
        draftCustom = draftLooks.boxColor = hexColor(target.value)
        draw()
      } else if (target.matches('input[data-role="swatch"]')) {
        draft = editedColorSet(draft, Number(target.dataset.key), target.value)
        colorsEdited = true
        draw()
      }
    }))
    box.addEventListener('click', settingsUi.bind((event) => {
      const button = event.target.closest('button[data-role$="-pick"]')
      if (!button) return
      const { role, value } = button.dataset
      if (role === 'outline-pick') draftLooks.outline = readOutline(value)
      else if (role === 'box-pick') draftLooks.boxColor = value === BOX_CUSTOM ? draftCustom : value
      else if (role === 'frame-pick') draftLooks.frame = value === 'on'
      else return
      draw()
    }))
  }

  const BACKGROUND_ON_LABEL = 'Background: on. Click to turn off'
  const BACKGROUND_OFF_LABEL = 'Background: off. Click to turn on'
  const BACKGROUND_MIXED_LABEL = 'Background: on for some selected notes. Click to turn on for all'
  const BACKGROUND_ICON = `<rect class="${BACKGROUND_FILL_CLASS}" x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".22"/><rect x="3" y="5" width="18" height="14" rx="3" stroke-dasharray="3 3"/>${TEXT_GLYPH}`

  const backgroundShown = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes).bg : background
  }

  function showBackground () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${BACKGROUND_CLASS}`))
    if (!button) return
    const shown = backgroundShown()
    const label = shown === null ? BACKGROUND_MIXED_LABEL : shown ? BACKGROUND_ON_LABEL : BACKGROUND_OFF_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', shown === null ? 'mixed' : String(shown))
  }

  function setBackground (on) {
    background = on
    savedData.setData(BACKGROUND_KEY, on)
  }

  function pressBackground () {
    const on = backgroundShown() !== true
    applyLook(({ bg, ...rest }) => on ? { ...rest, bg: true } : rest, () => setBackground(on))
  }

  const panelValues = () => {
    const notes = targetNotes()
    return notes ? panelLooks(notes) : { color, width: look.width, opacity: look.opacity }
  }

  // `read` puts a value off the slider's steps on the default, where the row's reader would refuse it: a slider always sets a look.
  const SLIDER_LOOKS = {
    [SIZE_SLIDER]: { name: 'width', shown: 'sizeShown', label: SIZE_LABEL, range: WIDTH_RANGE, read: readWidth, change: (value) => (note) => ({ ...note, size: textSizeFor(value) }) },
    [OPACITY_SLIDER]: { name: 'opacity', shown: 'opacityShown', label: OPACITY_LABEL, range: OPACITY_RANGE, read: readOpacity, change: (value) => (note) => ({ ...note, opacity: value }) }
  }

  // A width the panel shows for a note is that note's, scaled to this grid; the next note's is saved in 9x9 units.
  const setNextLook = (name, value) => setLook(name, name === 'width' && targetNotes() ? readWidth(nextNoteWidth(value, gridSize())) : value)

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
    showPanelValues()
  }

  // A hidden slider keeps an empty row so the other keeps its place.
  const sliderRowsMarkup = () => Object.entries(SLIDER_LOOKS)
    .map(([id, { name, shown, label, range }]) => sliderRowMarkup(SLIDER_ROW_CLASS, look[shown], { id, label, range, value: look[name] })).join('')

  function showSliderRows () {
    // A paste while another tool is current has no panel on the page.
    const sliderRows = document.querySelector(`.${SLIDER_ROWS_CLASS}`)
    if (sliderRows) sliderRows.innerHTML = sliderRowsMarkup()
  }

  function showPanel () {
    const tray = document.createElement('div')
    tray.className = TRAY_CLASS
    const clear = document.createElement('button')
    clear.className = CLEAR_CLASS
    clear.innerHTML = controlIcon(CLEAR_ICON)
    clear.addEventListener('click', textTool.bind(() => {
      setNotesHidden(false)
      if (selected.length) deleteSelected()
      else confirmClear()
    }))
    const settings = document.createElement('button')
    settings.className = SETTINGS_CLASS
    settings.title = SETTINGS_LABEL
    settings.setAttribute('aria-label', SETTINGS_LABEL)
    settings.innerHTML = SETTINGS_ICON_SVG
    settings.addEventListener('click', settingsUi.bind(openDialog))
    const backgroundButton = document.createElement('button')
    backgroundButton.className = BACKGROUND_CLASS
    backgroundButton.innerHTML = controlIcon(BACKGROUND_ICON)
    backgroundButton.addEventListener('click', textTool.bind(pressBackground))
    const hideAll = document.createElement('button')
    hideAll.className = HIDE_ALL_CLASS
    hideAll.addEventListener('click', textTool.bind(() => setNotesHidden(!notesHidden)))
    const sliderRows = document.createElement('div')
    sliderRows.className = SLIDER_ROWS_CLASS
    sliderRows.innerHTML = sliderRowsMarkup()
    const sliders = document.createElement('div')
    sliders.className = SLIDERS_CLASS
    sliders.append(sliderRows, hideAll)
    // Arrow keys on a slider end in a change.
    sliders.addEventListener('change', textTool.bind(() => {
      releaseHeld()
      returnFocusToNote()
    }))
    sliders.addEventListener('input', textTool.bind((event) => slideLook(event.target)))
    panelParts = [tray, clear, backgroundButton, ...(settingsUi.off ? [] : [settings]), sliders]
    keypad().append(...panelParts)
    showHideAllLook()
    showPanelValues()
  }

  function showPanelValues () {
    if (!panelParts[0]?.isConnected) return
    const looks = panelValues()
    unmarkColor()
    if (looks.color !== null) keypad().querySelector(`button[data-key="${looks.color}"]`).classList.add('current')
    // A slider the dialog hid has no element; one shown and missing throws into the feature guard.
    if (look.sizeShown) { const slider = /** @type {HTMLInputElement} */ (document.getElementById(SIZE_SLIDER)); slider.value = looks.width }
    if (look.opacityShown) { const slider = /** @type {HTMLInputElement} */ (document.getElementById(OPACITY_SLIDER)); slider.value = looks.opacity }
    showBackground()
    const clear = /** @type {HTMLElement} */ (document.querySelector(`.${CLEAR_CLASS}`))
    const label = selected.length ? DELETE_SELECTED_LABEL : CLEAR_LABEL
    clear.title = label
    clear.setAttribute('aria-label', label)
  }

  // Removing a focused slider fires its blur, in which SudokuPad can switch the tool again and come back here (Ctrl pressed with the focus on a slider), so the list is
  // emptied first and no part is removed twice.
  function hidePanel () {
    const parts = panelParts
    panelParts = []
    for (const part of parts) part.remove()
  }

  function installColorPickers () {
    installHoldToEdit({ prefix: CLASS_PREFIX, tool: TOOL_NAME, label: 'Text color', colorOf: (n) => colorSet.colors[n], save: (n, value) => saveColors(editedColorSet(colorSet, Number(n), value)), guard: (toggle) => textTool.run(toggle) })
  }

  // A left press in progress: `start` is the index of the note it began on, or -1 for none; `points` its points on the screen, and `pending` those its
  // moves reached since the last frame; `samples` the pointer's `[x, y, time]` of the last SPEED_WINDOW_MS, and `settle` the timer that draws the move again once
  // that window has passed with the pointer still; `move` the notes it moves (each with its index and the note as it was at the press), or null; `shift` and `detail`
  // the press's Shift key and click count; and `rectangle`, the selection rectangle's element once a press on no note has dragged.
  let drag = null
  // Whether a press that Text Anywhere took (a drag, a resize or an erase) is still down: until its pointerup or pointercancel, or an endGesture that is not a tool switch (a blur, a release the page never saw).
  let pressHeld = false
  // A right-drag in progress: the last point it reached, the points its moves reached since the last frame, and the notes it has touched, which go on its release.
  // The right button's `buttons` bit holds it.
  let erasing = null
  // The note open for typing: the index of the text it reopened, or -1 for a new one, the note and its element, which the solver types in.
  let textBox = null
  let handles = []
  // A drag of a resize handle: the note's index in `puzzleNotes`, the note as it was at the press, the corner dragged, the opposite corner on
  // the screen, the dragged corner's offset from the pointer at the press, and the point the last move reached, or null.
  let resizing = null
  // True from a press that only finished a text box until its release, so the press does nothing else on the page.
  let pressFinishedText = false
  let endedByEnter = false
  let puzzleNotes = []
  let selected = []
  // The selection a rectangle being dragged would leave at its release, outlined in place of the selection; null with no rectangle.
  let previewed = null
  const reported = new Set()
  // Each drawn note's element is kept on the note under a symbol, which a spread copies and JSON leaves out, so a moved, recolored or retyped note keeps
  // its element and no save stores it. Its scroll position is kept the same way, for an element put back in the page, which starts unscrolled.
  const NOTE_ELEMENT = Symbol('note element')
  const SCROLL = Symbol('scroll')
  const shownNotes = new WeakMap()
  let groups = null
  let layerFont = ''
  let lastLayout = ''

  const selectedNotes = () => selected.map((i) => puzzleNotes[i])

  // Pointer work waits for the next frame, so a mouse that sends several moves a frame costs one update. Each kind of work keeps only its latest call.
  // Each kind of work belongs to a feature: a note placed again is the notes', and a gesture's work is the tool's.
  const frameWork = new Map()
  let frameRequest = 0
  function runFrame () {
    window.cancelAnimationFrame(frameRequest)
    frameRequest = 0
    const work = [...frameWork.values()]
    frameWork.clear()
    for (const run of work) run()
  }
  function inFrame (kind, run, feature = textTool) {
    frameWork.set(kind, () => feature.run(run))
    if (!frameRequest) frameRequest = window.requestAnimationFrame(runFrame)
  }
  // A release, or anything else that ends a gesture, first does the work its last moves are waiting on.
  function flushFrame () {
    if (frameRequest) runFrame()
  }

  const layoutKey = (map) => JSON.stringify([map.matrix, map.box, window.innerWidth, window.innerHeight])

  // The board moves and scales with the window and SudokuPad's layout, which sets the styles of the board and the boxes round it, so the notes are
  // placed again whenever those change, and the board or the window has moved. A scroll of the page moves the board under the notes' layer, which stays on the window,
  // and writes no attribute, so it is heard on its own.
  const watchedBoards = new WeakSet()
  const placeIfMoved = () => { if (layoutKey(boardMap()) !== lastLayout) renderNotes() }
  const placeSoon = () => inFrame('place', placeIfMoved, boardNotes)

  function watchBoard (svg) {
    if (watchedBoards.has(svg)) return
    watchedBoards.add(svg)
    const mutations = new window.MutationObserver(placeSoon)
    for (let box = svg; box && box !== document.body; box = box.parentElement) mutations.observe(box, { attributes: true, attributeFilter: ['style', 'class', 'viewBox', 'width', 'height', 'transform'] })
    window.addEventListener('scroll', placeSoon, { passive: true })
  }

  const notesOnBoard = (map) => puzzleNotes.map((note) => boardView(note, map.toBoard))

  function noteGroups (layer) {
    if (groups?.board.parentNode !== layer) {
      const [board, screen] = [BOARD_NOTES_CLASS, SCREEN_NOTES_CLASS].map((name) => Object.assign(document.createElement('div'), { className: name }))
      layer.prepend(board, screen)
      groups = { board, screen, css: '' }
    }
    return groups
  }

  // A board change is this one style write: the notes on the board keep their own styles in board units.
  function placeBoardGroup (map) {
    const css = `transform: matrix(${map.matrix.join(', ')}); ${PIXEL_VAR}: ${1 / map.scale}px;`
    if (css === groups.css) return
    groups.board.style.cssText = css
    groups.css = css
  }

  // A note on the board is placed in board units, in the group that carries the board's transform; a fixed one in screen pixels at the board's scale.
  function showNote (element, note, map, backdrop = backdropOf(note, map)) {
    const shown = shownNotes.get(element) ?? {}
    if (shown.text !== note.text) element.replaceChildren(...noteContent(note.text))
    const ink = noteInk(note, backdrop)
    const style = note.fixed ? noteStyle(note, drawnPoint(note), map.scale, backdrop, look, ink) : noteStyle(note, drawnPoint(note), 1, backdrop, look, ink)
    const drawn = JSON.stringify(style)
    if (drawn !== shown.drawn) {
      applyNoteStyle(element, style)
      element.classList.toggle(TEXT_BACKGROUND_CLASS, Boolean(note.bg))
    }
    shownNotes.set(element, { ...shown, note, text: note.text, drawn })
  }

  // Puts each group's notes in the order of `puzzleNotes`, moving only the elements out of place. The elements it put back in the page.
  function orderNotes (notes) {
    const kept = new Set(notes.map(({ element }) => element))
    for (const group of [groups.board, groups.screen]) for (const child of [...group.children]) if (!kept.has(child)) child.remove()
    const inserted = []
    for (const group of [groups.board, groups.screen]) {
      let next = group.firstChild
      for (const { element, note } of notes) {
        if ((note.fixed ? groups.screen : groups.board) !== group) continue
        if (element === next) {
          next = next.nextSibling
          continue
        }
        group.insertBefore(element, next)
        inserted.push(element)
      }
    }
    return inserted
  }

  // A note's size depends on these, on the layer's font, and on the board's scale for a fixed note, which is drawn in screen pixels.
  const measuredFor = (note, map) => JSON.stringify([note.text, note.size, note.box, Boolean(note.bg), look.outline, layerFont, note.fixed ? map.scale : null])

  // Measures the notes whose size may have changed, every read before every write: whether its text runs past its box, then, with its scroll bar's
  // room settled, its text's size in board units.
  function measureNotes (notes, map) {
    const stale = notes.filter(({ element, note }) => shownNotes.get(element).measured !== measuredFor(note, map))
    const rooms = stale.map(({ element }) => scrollRoom(element))
    stale.forEach(({ element }, i) => element.classList.toggle(SCROLLS_CLASS, rooms[i] > 1))
    const boxes = stale.map(({ element, note }) => contentBox(element, note.fixed ? 1 : map.scale))
    stale.forEach(({ element, note }, i) => {
      note[DRAWN_SIZE] = [boxes[i].right - boxes[i].left, boxes[i].bottom - boxes[i].top].map((side) => side / map.scale)
      shownNotes.get(element).measured = measuredFor(note, map)
    })
    return stale
  }

  // The open note's element, its outline, the selection outlines, the handles and the selection rectangle sit in the layer beside the two groups, where a redraw leaves them, so the note
  // keeps the focus. Each note keeps its element, and only what changed is written: a board change is one write to the board group.
  function renderNotes () {
    const layer = notesLayer()
    const svg = boardSvg()
    watchBoard(svg)
    const map = boardMap()
    lastLayout = layoutKey(map)
    shadedFor = shadeKey()
    const font = noteFontFamily(look.noteFont, window.getComputedStyle(svg).fontFamily)
    if (font !== layerFont) layer.style.fontFamily = layerFont = font
    noteGroups(layer)
    placeBoardGroup(map)
    const claimed = new Set()
    const notes = puzzleNotes.flatMap((note, index) => {
      if (textBox && textBox.index === index) return []
      if (!note[NOTE_ELEMENT] || claimed.has(note[NOTE_ELEMENT])) note[NOTE_ELEMENT] = Object.assign(document.createElement('div'), { className: TEXT_CLASS })
      const element = note[NOTE_ELEMENT]
      claimed.add(element)
      showNote(element, note, map)
      element.classList.toggle(SELECTED_CLASS, selected.includes(index))
      return [{ element, note, index }]
    })
    const inserted = orderNotes(notes)
    // The color behind a note comes from where its middle is, which its drawn size sets, so a note is styled again once measured.
    for (const { element, note } of measureNotes(notes, map)) showNote(element, note, map)
    for (const element of inserted) element.scrollTop = shownNotes.get(element).note[SCROLL] ?? 0
    if (!drag?.move && !resizing) showReachable(notes, map)
    if (drag?.move) showMove(drag, map)
    if (textBox) showTextBox(map)
    else showHandles(drag?.move ? null : selectedBox(map))
    if (!drag?.move) showSelection(map)
    if (hoverPoint) showHover()
  }

  // A note the window or the layout has put out of reach is drawn at the nearest point inside the window, and its stored
  // point is left as it is: a short-lived small window (devtools opened, a window snap) never moves a note for good. Only the solver's own move or resize saves
  // a new point. A note being dragged or resized is left to follow the pointer, and is drawn in reach once it is let go.
  function showReachable (notes, map) {
    for (const { element, note } of notes) {
      const stored = storedPoint(note)
      const point = reachOf(note, map)
      // Within float noise of the stored point (the epsilon is a screen pixel's, far finer than a board unit's rounding).
      if (point.every((v, i) => Math.abs(v - stored[i]) <= PIXEL_SNAP_EPSILON_PX)) delete note[SHOWN_AT]
      else note[SHOWN_AT] = { from: stored, point }
      showNote(element, note, map)
    }
  }

  // The point, in the units the note's own point is stored in, where the note is wholly inside the window and nearest where it is stored.
  function reachOf (note, map) {
    const { left, right, top, bottom } = noteScreenBox(note, map, look.outline)
    const win = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    // The box is where the note is drawn now, which may not be its stored point, so the middle is taken from the stored point by the box's own offset from the drawn one.
    const drawn = screenPoint(note, map.toScreen)
    const toMiddle = noteMiddle(note, map, look.outline).map((v, i) => v - drawn[i])
    const storedAt = note.fixed ?? map.toScreen(note.at)
    const reached = reachablePoint(storedAt.map((v, i) => v + toMiddle[i]), [right - left, bottom - top], win).map((v, i) => v - toMiddle[i])
    if (note.fixed) return roundPoint(reached)
    return reached.every((v, i) => Math.abs(v - storedAt[i]) <= PIXEL_SNAP_EPSILON_PX) ? note.at : roundPoint(map.toBoard(reached))
  }

  // Restyles the open note and puts the handles on its corners. The note is shown moved in from the window's edge when its box would cross it: the view of it,
  // `textBox.shift`, is a translation of its element, and its note's point is never changed.
  function showTextBox (map) {
    const { element, note } = textBox
    element.style.translate = ''
    styleNote(element, note, map)
    element.classList.toggle(EMPTY_CLASS, typedText(element) === '')
    markScrolling(element)
    const { left, top, right, bottom } = element.getBoundingClientRect()
    const shift = viewShift({ left, top, right, bottom }, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight })
    element.style.translate = `${shift[0]}px ${shift[1]}px`
    textBox.shift = shift
    textBox.box = { left: left + shift[0], top: top + shift[1], right: right + shift[0], bottom: bottom + shift[1] }
    showHandles(textBox.box)
    showSelection(map)
    showEdgeCursor(hoverPoint)
  }

  const cornerPoint = (box, corner, opposite = false) => [0, 1].map((i) => (corner[i] < 0) !== opposite ? [box.left, box.top][i] : [box.right, box.bottom][i])

  const selectedBox = (map) => selected.length === 1 ? noteScreenBox(puzzleNotes[selected[0]], map, look.outline) : null

  function placeOver (element, { left, top, right, bottom }, offset = [0, 0]) {
    Object.assign(element.style, { left: `${roundToTenth(left + offset[0])}px`, top: `${roundToTenth(top + offset[1])}px`, width: `${roundToTenth(right - left)}px`, height: `${roundToTenth(bottom - top)}px` })
  }

  function showSelection (map, offset = [0, 0]) {
    const outlines = textBox ? [{ box: textBox.box, color: noteInk(textBox.note, backdropOf(textBox.note, map)) }] : (previewed ?? selected).map((index) => ({ box: noteScreenBox(puzzleNotes[index], map, look.outline) }))
    const layer = notesLayer()
    const shown = [...layer.querySelectorAll(`.${SELECTION_CLASS}`)]
    for (const element of shown.slice(outlines.length)) element.remove()
    outlines.forEach(({ box, color: outline }, i) => {
      const element = /** @type {HTMLElement} */ (shown[i] ?? layer.appendChild(Object.assign(document.createElement('div'), { className: SELECTION_CLASS })))
      element.classList.toggle(OPEN_OUTLINE_CLASS, Boolean(outline))
      element.style.outlineColor = outline ?? ''
      placeOver(element, box, offset)
    })
  }

  const cornerCursor = (corner) => corner[0] * corner[1] > 0 ? 'nwse-resize' : 'nesw-resize'

  // Every element on the page shows `cursor` until this is called with null, so a drag keeps its cursor when the pointer runs ahead of what it drags.
  function holdCursor (cursor) {
    const root = document.documentElement
    root.classList.toggle(HELD_CURSOR_CLASS, cursor !== null)
    if (cursor === null) root.style.removeProperty(HELD_CURSOR_VAR)
    else root.style.setProperty(HELD_CURSOR_VAR, cursor)
  }

  function showHandles (box) {
    if (!box) {
      for (const { element } of handles) element.remove()
      handles = []
      return
    }
    if (handles.length === 0) {
      handles = Object.values(CORNERS).map((corner) => {
        const element = document.createElement('div')
        element.className = `${HANDLE_CLASS} ${ENTERING_CLASS}`
        element.style.cursor = cornerCursor(corner)
        element.addEventListener('mousedown', textTool.bind((event) => startResize(event, corner)))
        element.addEventListener('dblclick', textTool.bind(resetSize))
        element.addEventListener('touchstart', (event) => event.stopPropagation())
        notesLayer().append(element)
        return { element, corner }
      })
      // A layout read settles the handles at opacity 0, and dropping the class then is what fades them in.
      window.getComputedStyle(handles[0].element).getPropertyValue('opacity')
      for (const { element } of handles) element.classList.remove(ENTERING_CLASS)
    }
    for (const { element, corner } of handles) {
      const [x, y] = cornerPoint(box, corner)
      element.style.left = `${roundToTenth(x - HANDLE_PX / 2)}px`
      element.style.top = `${roundToTenth(y - HANDLE_PX / 2)}px`
    }
  }

  // A note's text box, inside its padding, on the screen. `unit` is screen pixels per pixel of the note's own box: the board's scale for a note on the board.
  function contentBox (element, unit = 1) {
    const { left, top, right, bottom } = element.getBoundingClientRect()
    const style = window.getComputedStyle(element)
    const pad = (side) => parseFloat(style[`padding${side}`]) * unit
    return { left: left + pad('Left'), top: top + pad('Top'), right: right - pad('Right'), bottom: bottom - pad('Bottom') }
  }

  const readNote = (index) => textBox ? textBox.note : puzzleNotes[index]

  function writeNote (index, note) {
    if (textBox) {
      textBox.note = note
      showTextBox(boardMap())
    } else {
      puzzleNotes[index] = note
      renderNotes()
    }
  }

  const resizedIndex = () => textBox ? textBox.index : selected.length === 1 ? selected[0] : null

  // A press on a handle, with any button, keeps the note's focus and never reaches SudokuPad; only the left button resizes.
  function startResize (event, corner) {
    event.preventDefault()
    event.stopPropagation()
    const index = resizedIndex()
    if (event.button !== PRIMARY_BUTTON || index === null) return
    endNudge()
    pressHeld = true
    const note = readNote(index)
    const element = textBox ? textBox.element : note[NOTE_ELEMENT]
    const unit = textBox || note.fixed ? 1 : boardMap().scale
    const box = contentBox(element, unit)
    const [x, y] = eventPoint(event)
    const shift = textBox?.shift ?? [0, 0]
    const grabbed = cornerPoint(box, corner)
    const anchor = cornerPoint(box, corner, true).map((v, i) => v - shift[i])
    const autoSize = unresizedSize(element, unit)
    resizing = { index, note, corner, anchor, offset: [grabbed[0] - x, grabbed[1] - y], autoSize, to: null }
    holdCursor(cornerCursor(corner))
  }

  // The size in board units the note has with no box, measured live because a typed or resized note's stored size is stale. Clearing the box styles for one synchronous
  // read paints nothing between, but resets the scroll, so it is put back.
  function unresizedSize (element, unit) {
    const { style } = element
    const kept = ['width', 'height', 'maxWidth', 'maxHeight'].map((name) => [name, style[name]])
    const { scrollTop } = element
    kept.forEach(([name]) => { style[name] = '' })
    const box = contentBox(element, unit)
    kept.forEach(([name, value]) => { style[name] = value })
    element.scrollTop = scrollTop
    return [box.right - box.left, box.bottom - box.top].map((side) => side / boardMap().scale)
  }

  // A release the page never saw leaves the button up on the next move, which ends the resize.
  function resizeMove (event) {
    if (!resizing) return
    event.stopImmediatePropagation()
    const released = !(event.buttons & PRIMARY_HELD)
    if (released || resizedIndex() === null) {
      // A resize Ctrl's tool switch ended still has its button down, so its press stays held.
      if (released) pressHeld = false
      loseResize(event)
      return
    }
    if (resizing.cancelled) return
    resizing.to = eventPoint(event)
    inFrame('resize', showResize)
  }

  function showResize () {
    if (!resizing?.to || resizing.cancelled) return
    const { index, note, corner, anchor, offset, autoSize, to } = resizing
    const map = boardMap()
    // The anchor is where the note's box lies without the view shift of an open note, so the pointer is taken out of that shift too.
    const shift = textBox?.shift ?? [0, 0]
    const resized = resizedNote(note, anchor, [to[0] + offset[0] - shift[0], to[1] + offset[1] - shift[1]], map, corner, autoSize)
    writeNote(index, resized)
  }

  // A pointer lost mid-resize cancels it as Escape does, so nothing the release never confirmed is saved.
  function loseResize (event) {
    if (!resizing.cancelled && resizedIndex() !== null) cancelResize()
    endResize(event)
  }

  function endResize (event) {
    if (!resizing) return
    event?.stopImmediatePropagation()
    flushFrame()
    const { index, note, cancelled } = resizing
    resizing = null
    holdCursor(null)
    if (cancelled || textBox || String(puzzleNotes[index]?.box) === String(note.box)) return
    // The note as it was at the press is the notes before the resize; the drag's moves changed only it.
    const before = puzzleNotes.slice()
    before[index] = note
    keepDrawnPoints([index], boardMap())
    renderNotes()
    snapToPixels([index])
    saveNotes(before)
  }

  function resetSize () {
    const index = resizedIndex()
    if (index === null) return
    const note = readNote(index)
    if (!textBox && !note.box) return
    const before = puzzleNotes.slice()
    writeNote(index, autoSized(note))
    if (!textBox) {
      snapToPixels([index])
      saveNotes(before)
    }
  }

  const scrollRoom = (element) => element.scrollHeight - element.clientHeight
  // A pixel of rounding is not text past the box.
  function markScrolling (element) {
    element.classList.toggle(SCROLLS_CLASS, scrollRoom(element) > 1)
  }

  // Whether the notes are hidden by the eye. Not saved, so a reload shows them, and not an undo step.
  let notesHidden = false

  function showHideAllLook () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${HIDE_ALL_CLASS}`))
    if (!button) return
    const label = notesHidden ? SHOW_LABEL : HIDE_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(notesHidden))
    button.innerHTML = controlIcon(notesHidden ? EYE_SHUT_ICON : EYE_OPEN_ICON)
  }

  // Hiding closes the open note and ends the selection, so nothing is left to act on unseen. A hidden note can be neither hit nor snapped to: no gesture can reach one.
  function setNotesHidden (hide) {
    if (hide === notesHidden) return
    if (hide && textBox) finishText()
    notesHidden = hide
    notesLayer().classList.toggle(HIDDEN_CLASS, hide)
    if (hide) select([])
    else redraw()
    showHideAllLook()
  }

  // The note an event's target is in, or null; only while Text Anywhere is current is a note ever the target.
  const noteOf = (event) => event.target instanceof window.Element ? event.target.closest(`#${LAYER_ID} .${TEXT_CLASS}`) : null

  // The note the wheel is over. Under another tool the notes take no pointer, so the topmost drawn note whose box holds the point answers, unless a
  // dialog, the menu drawer, a script's popup menu, which sit above the notes, is the wheel's target.
  function wheelNote (event) {
    if (notesLayer().classList.contains(ACTIVE_CLASS)) return noteOf(event)
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return null
    return noteAt(eventPoint(event), 0)
  }

  // The topmost drawn note whose screen box, grown by `margin` px, holds `point`, as its element, or null. The notes on the board are under the fixed ones.
  function noteAt (point, margin) {
    if (notesHidden) return null
    const map = boardMap()
    const drawn = puzzleNotes.filter((note) => note[NOTE_ELEMENT]?.isConnected)
    const onTop = [...drawn.filter((note) => !note.fixed), ...drawn.filter((note) => note.fixed)]
    return onTop[noteAtPoint(onTop.map((note) => noteScreenBox(note, map, look.outline)), point, margin)]?.[NOTE_ELEMENT] ?? null
  }

  const indexOfNote = (element) => element ? puzzleNotes.findIndex((note) => note[NOTE_ELEMENT] === element) : -1

  const pressedNote = (event) => noteOf(event) ?? noteAt(eventPoint(event), HIT_MARGIN_PX)

  // A note within the hit margin of the pointer but not under it shows its hover look from a class, since :hover needs the pointer on the element.
  let hoverPoint = null
  function showHover () {
    const layer = notesLayer()
    const near = hoverPoint && layer.classList.contains(ACTIVE_CLASS) && !drag && !erasing && !resizing ? noteAt(hoverPoint, HIT_MARGIN_PX) : null
    for (const element of layer.querySelectorAll(`.${HOVERED_CLASS}`)) if (element !== near) element.classList.remove(HOVERED_CLASS)
    near?.classList.add(HOVERED_CLASS)
  }

  const WHEEL_UNITS = { [window.WheelEvent.DOM_DELTA_LINE]: (element) => parseFloat(window.getComputedStyle(element).fontSize) * LINE_HEIGHT, [window.WheelEvent.DOM_DELTA_PAGE]: (element) => element.clientHeight }

  // The wheel over a note with text past its box scrolls it, under any tool, and never reaches SudokuPad, until the note can scroll no further that
  // way; Ctrl+wheel stays the browser's zoom.
  function scrollNote (event) {
    if (event.ctrlKey || event.deltaY === 0) return
    const element = wheelNote(event)
    if (!element || !element.classList.contains(SCROLLS_CLASS)) return
    const room = event.deltaY < 0 ? element.scrollTop : scrollRoom(element) - element.scrollTop
    if (room < 1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    element.scrollTop += event.deltaY * (WHEEL_UNITS[event.deltaMode]?.(element) ?? 1)
    const note = shownNotes.get(element)?.note
    if (note) note[SCROLL] = element.scrollTop
  }

  function redraw () {
    renderNotes()
    showPanelValues()
  }

  function select (indices) {
    selected = [...new Set(indices)].sort((a, b) => a - b)
    if (selected.length === 0) stopHold()
    redraw()
  }

  // The solver loses work they think is kept, so each failure is shown once a page in SudokuPad's own dialog. Its
  // showDialog does nothing while another dialog is open, so the failure is shown at the next save instead.
  function report (message, id = message) {
    console.warn(`text-anywhere: ${message}`)
    if (reported.has(id) || document.querySelector('.dialog-overlay')) return
    reported.add(id)
    textTool.run(() => Framework.showDialog({
      parts: [{ tag: 'text', content: message }, { tag: 'options', options: [{ tag: 'button', content: OK_LABEL }] }],
      centerOverBoard: true
    }))
  }

  function forgetParsedTexts () {
    const texts = new Set(puzzleNotes.map((note) => note.text))
    for (const text of parsedTexts.keys()) if (!texts.has(text)) parsedTexts.delete(text)
  }

  const savedNotes = noteSession({ store: savedData, report })

  function writeNotes (notes = puzzleNotes) {
    forgetParsedTexts()
    savedNotes.save(notes)
  }

  // The notes as the undo marks on SudokuPad's undo stack describe them (lib/undo-marks.js). Used only while the undo marks feature is on.
  const marks = createMarkTimeline({ pen: UNDO_MARK.pen })
  const marking = () => !undoMarks.off

  // `before`, the notes before a gesture that sends an undo mark, is given by that gesture only; any other
  // edit has no mark, so it becomes part of the starting set the marks apply to.
  function saveNotes (before) {
    if (!marking()) {
      writeNotes()
      return
    }
    if (before) {
      sendMark(before)
      return
    }
    writeNotes()
    // An edit with no mark of its own is part of the starting set, so what a gesture in progress held is no longer what its mark would change.
    gestureHold.drop()
    loadedMarks = null
    if (textBox) textBox.before = puzzleNotes.slice()
    marks.unmarkedEdit(puzzleNotes)
    savedNotes.saveChanges(marks.snapshot())
  }

  // A gesture that finished with notes unlike `before` sends one undo mark carrying the change; the notes in memory already hold it. An Undo or Redo in this frame has
  // already moved the notes the marks describe, which `puzzleNotes` show only from the next frame, so the change goes on top of those.
  function sendMark (before) {
    const change = diffItems(before, puzzleNotes)
    if (markShow && change.length > 0) {
      catchUpMarks()
      puzzleNotes = applyChange(marks.shown(), change)
    }
    writeNotes()
    if (change.length === 0) return
    loadedMarks = null
    marks.expectMark(puzzleNotes, change)
    undoMarks.run(() => sendUndoMark(Framework.app, UNDO_MARK))
  }

  // The notes before the slider drag, held key or nudge in progress; its release sends one mark for all of its saves.
  const gestureHold = noteHold()

  // The gesture ended: one undo mark for everything it changed since `gestureHold.start`.
  function releaseHeld () {
    const before = gestureHold.end()
    if (before) saveNotes(before)
  }

  // An Undo or Redo of a mark, or a load of the stack, changed the notes the marks describe: they are shown, and saved as the notes now. A held Undo key or a replay playing
  // acts many times a frame, so each act only steps the timeline, and a load only says the stack is to be read; the stack is read once, and the notes saved and drawn once,
  // in the next frame.
  let markShow = null
  function showMarkedNotes () {
    markShow ??= { rebuilt: false }
    inFrame('undoMarks', applyMarkedNotes, undoMarks)
  }

  function stepMarks () {
    const { changed, save, rebuild } = marks.step(Framework.app.puzzle.undoStack)
    if (save) savedNotes.saveChanges(marks.snapshot())
    if (changed || rebuild) showMarkedNotes()
  }

  function marksLoaded () {
    marks.stackLoaded()
    showMarkedNotes()
  }

  // The rebuild a load asked for, run now. SudokuPad's saved progress can arrive after the puzzle loaded, so the stack read at the load was not final.
  function catchUpMarks () {
    if (!marks.rebuildDue()) return
    if (markShow) markShow.rebuilt = true
    if (loadedMarks) {
      reconcileMarks(loadedMarks)
      return
    }
    if (marks.rebuild(Framework.app.puzzle.undoStack).save) savedNotes.saveChanges(marks.snapshot())
  }

  function applyMarkedNotes () {
    if (!markShow) return
    // An open note is finished, not dropped: its typing goes on top of the notes the marks now describe, with a mark of its own.
    if (textBox) finishText()
    catchUpMarks()
    const { rebuilt } = markShow
    markShow = null
    gestureHold.drop()
    endGesture()
    const chosen = selectedNotes()
    // The Undo after Restart loads the stack back (a rebuild) and brings the notes back, so the solver sees them though they were hidden.
    if (rebuilt) setNotesHidden(false)
    puzzleNotes = marks.shown().slice()
    selected = chosen.map((note) => puzzleNotes.indexOf(note)).filter((i) => i !== -1)
    writeNotes()
    // Only a note that changed is a new object, and only a new object is drawn again (`showNote`); the others keep their elements.
    redraw()
  }

  // What the last load read: the notes saved, and the record (starting set and changes) they came with, kept until a gesture or Restart.
  let loadedMarks = null

  // Shows the record's notes for the stack as it is now. A reload soon after a gesture can come before SudokuPad has saved the gesture's mark, while the saved notes already
  // hold it: they are then an edit with no mark, what is shown, and the starting set is what they were before the marks still on the stack, so no mark's change is applied twice.
  function reconcileMarks ({ saved, record }) {
    marks.load(record)
    marks.rebuild(Framework.app.puzzle.undoStack)
    if (!sameItems(marks.shown(), saved)) {
      marks.unmarkedEdit(saved)
      savedNotes.saveChanges(marks.snapshot())
    }
  }

  // The puzzle's saved notes are the starting set unless it has a saved record of its own: notes saved before undo marks existed show with no mark on the stack.
  function loadMarks () {
    if (!marking()) return
    undoMarks.run(() => {
      const saved = puzzleNotes
      const record = savedNotes.loadChanges()
      marks.load(record ? { start: readNotes(record.start).notes, changes: record.changes } : { start: saved })
      // Saved notes the record does not describe (planted, or saved by an older Text Anywhere) are a starting set of their own, and the record goes.
      if (record && !marks.describes(saved)) {
        marks.load({ start: saved })
        savedNotes.saveChanges(marks.snapshot())
      }
      loadedMarks = { saved, record: marks.snapshot() }
      reconcileMarks(loadedMarks)
      puzzleNotes = marks.shown().slice()
    })
  }

  // A change that goes on (a slider's input events, a held size key) is saved as it goes and sends its one mark at its release; any other is one mark now.
  function changeSelected (change, continuing) {
    gestureHold.start(puzzleNotes)
    for (const i of selected) puzzleNotes[i] = change(puzzleNotes[i])
    // A change still going on is saved as it goes, with no mark.
    if (continuing) writeNotes()
    else releaseHeld()
    redraw()
  }

  function keepNotes (keep) {
    const kept = []
    const stillSelected = []
    const keptFlags = puzzleNotes.map((note, i) => keep(note, i))
    puzzleNotes.forEach((note, i) => {
      if (!keptFlags[i]) return
      if (selected.includes(i)) stillSelected.push(kept.length)
      kept.push(note)
    })
    const removed = kept.length !== puzzleNotes.length
    puzzleNotes = kept
    selected = stillSelected
    if (removed) keepMarked(keptFlags)
    return removed
  }

  function keepMarked (flags) {
    const next = followKept({ textBoxIndex: textBox ? textBox.index : null, resizing }, flags)
    if (textBox) textBox.index = next.textBoxIndex
    resizing = next.resizing
  }

  function deleteSelected () {
    // Cancelled before the notes go, while its indexes still hold, so its release does nothing.
    if (pressCancelledByDelete(drag)) cancelDrag()
    // A resize in progress is put back first, so Undo returns the note as it was at the press.
    if (resizing && !resizing.cancelled) cancelResize()
    const gone = selected
    const before = puzzleNotes.slice()
    keepNotes((_, i) => !gone.includes(i))
    saveNotes(before)
    redraw()
  }

  // A new note starts at screen point `point`: its first line's middle is on the point, so its stored point is a half line up.
  function newNote (point, map) {
    const size = textSizeFor(newNoteWidth(look.width, gridSize()))
    const placed = placedNote(textNote(map.toBoard(point), '', color, size, background, look.opacity), point, map)
    const halfLine = LINE_HEIGHT * size / 2
    return { ...placed, at: roundPoint([placed.at[0], placed.at[1] - halfLine]) }
  }

  // The text node and offset under screen point `[x, y]`: Chromium names the first call, older browsers only the second.
  function caretAt ([x, y]) {
    const position = document.caretPositionFromPoint?.(x, y)
    if (position) return { node: position.offsetNode, offset: position.offset }
    const range = document.caretRangeFromPoint?.(x, y)
    return range ? { node: range.startContainer, offset: range.startOffset } : null
  }

  function shownCaretIndex (element, point) {
    const caret = caretAt(point)
    if (!caret || !(element === caret.node || element.contains(caret.node))) return null
    const range = document.createRange()
    range.setStart(element, 0)
    range.setEnd(caret.node, caret.offset)
    return range.toString().length
  }

  // The note is typed in place: `index` names the text to reopen, with the caret at screen point `point` (the end of its text with none), or -1 for a new one starting at `point`. Opening a note ends the selection.
  function openText (index, point) {
    setNotesHidden(false)
    selected = []
    const map = boardMap()
    const note = index === -1 ? newNote(point, map) : { ...puzzleNotes[index] }
    // The note the solver double-clicked shows its text without markers, and the open one shows them, so the caret is worked out against the closed one before it goes.
    const closed = index === -1 ? null : note[NOTE_ELEMENT]
    const shownIndex = closed && point ? shownCaretIndex(closed, point) : null
    const shownText = closed?.textContent
    const element = newTextBox(note, map)
    element.contentEditable = 'plaintext-only'
    element.spellcheck = false
    // As SudokuPad's own buttons do: a press in the note is the note's, and never reaches a tool.
    for (const type of ['mousedown', 'touchstart']) element.addEventListener(type, (event) => event.stopPropagation())
    element.addEventListener('blur', textTool.bind((event) => {
      if (!textBox || textBox.element !== element) return
      if (isPanelControl(event.relatedTarget)) textBox.caret = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null
      else finishText()
    }))
    // Typing grows the box, which carries the handles and may start the text scrolling.
    element.addEventListener('input', textTool.bind((event) => {
      if (!textBox || textBox.element !== element) return
      // Only a typed character completes a symbol: deleting, pasting and Undo leave the text as it is.
      if (event.inputType === 'insertText') {
        textBox.swapCaret = replaceTypedSymbol()
        splitTypingUndo()
      }
      showTextBox(boardMap())
      clearTimeout(openNoteSaveTimer)
      openNoteSaveTimer = setTimeout(textTool.bind(saveOpenNote), OPEN_NOTE_SAVE_MS)
    }))
    // `before` is the notes the session's one undo mark changes.
    textBox = { index, note, element, before: puzzleNotes.slice() }
    notesLayer().append(element)
    redraw()
    element.focus()
    window.getSelection().selectAllChildren(element)
    window.getSelection().collapseToEnd()
    if (shownIndex !== null && element.firstChild) window.getSelection().collapse(element.firstChild, rawOffset(note.text, shownText, shownIndex))
  }

  // A symbol the last typed character completed is typed over with its sign, as an insertion, so the caret stays after it and the browser's Undo can give the typed characters back.
  function replaceTypedSymbol () {
    const selection = window.getSelection()
    const { anchorNode, anchorOffset } = selection
    if (!selection.isCollapsed || anchorNode?.nodeType !== window.Node.TEXT_NODE || !textBox.element.contains(anchorNode)) return null
    // A line break is a text node of its own, so the whole note is read, for whether the caret is in code, and the pair is then found in the caret's node.
    const toCaret = document.createRange()
    toCaret.setStart(textBox.element, 0)
    toCaret.setEnd(anchorNode, anchorOffset)
    const nodeStart = toCaret.toString().length - anchorOffset
    const found = symbolJustTyped(textBox.element.textContent, nodeStart + anchorOffset)
    if (!found || found.start < nodeStart) return null
    const range = document.createRange()
    range.setStart(anchorNode, found.start - nodeStart)
    range.setEnd(anchorNode, found.end - nodeStart)
    selection.removeAllRanges()
    selection.addRange(range)
    document.execCommand('insertText', false, found.symbol)
    // `sum` ends before the character typed after it, which the insertion carried the caret behind.
    if (found.end - nodeStart !== anchorOffset) selection.modify('move', 'forward', 'character')
    return { node: selection.anchorNode, offset: selection.anchorOffset }
  }

  function caretIsAt (spot) {
    const { isCollapsed, anchorNode, anchorOffset } = window.getSelection()
    return Boolean(spot) && isCollapsed && anchorNode === spot.node && anchorOffset === spot.offset
  }

  // Chromium undoes a run of typed characters as one step; putting the caret back where it is ends the run, so Ctrl+Z takes one character at a time.
  function splitTypingUndo () {
    const selection = window.getSelection()
    if (!selection.rangeCount) return
    const range = selection.getRangeAt(0)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  // The focus went to a panel button (`caret` was saved then, null with no caret); the note takes it back, once.
  function returnFocusToNote () {
    if (!textBox || !('caret' in textBox)) return
    const { element, caret } = textBox
    delete textBox.caret
    element.focus()
    if (!caret) return
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(caret)
  }

  const isPanelControl = (target) => Boolean(target?.closest?.(`${PANEL} button.digit[data-key], ${PANEL} .${SLIDERS_CLASS}, ${PANEL} .${BACKGROUND_CLASS}`))

  const typedText = (element) => element.textContent.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '')

  // The open note is saved with the rest of the notes, as typed so far, once typing pauses and when the page is hidden or unloaded, so a reload or a crashed tab
  // keeps it. The notes in memory are not changed: finishing the note decides them.
  const OPEN_NOTE_SAVE_MS = 500
  let openNoteSaveTimer

  // What the open note's text becomes when it closes. A last word `sum` becomes a sigma before the trailing spaces go, so a sigma the typist undid stays the word.
  function closingText ({ index, element }) {
    const typed = typedText(element)
    return typed === (index === -1 ? '' : puzzleNotes[index].text) ? typed : closedText(closedSymbols(typed))
  }

  // An empty note is saved as no note, which is what closing it does; one never saved leaves the saved notes as they are.
  function saveOpenNote () {
    clearTimeout(openNoteSaveTimer)
    if (!textBox) return
    const text = closingText(textBox)
    if (text === '' && !textBox.saved) return
    const { index, note } = textBox
    textBox.saved = true
    writeNotes(notesAfterClose(puzzleNotes, index, note, text).notes)
  }

  function closeTextBox () {
    clearTimeout(openNoteSaveTimer)
    const open = textBox
    textBox = null
    resizing = null
    holdCursor(null)
    open.element.remove()
    showHandles(null)
    return open
  }

  // The index of the note it leaves, or -1 when it was empty.
  function finishText () {
    const open = closeTextBox()
    const back = returnTool
    returnTool = null
    const { index, note, saved } = open
    const text = closingText(open)
    const resized = index !== -1 && String(note.box) !== String(puzzleNotes[index].box)
    let left = index
    const changed = noteChanged(note, text, index === -1 ? null : puzzleNotes[index])
    if (changed) ({ notes: puzzleNotes, index: left } = notesAfterClose(puzzleNotes, index, note, text))
    renderNotes()
    if (changed && resized && text !== '') snapToPixels([index])
    // A save made while typing is written over, even when the note ended as it began; that is no edit, so it sends no mark.
    if (changed) saveNotes(open.before)
    else if (saved) writeNotes()
    showPanelValues()
    if (back && Framework.app.tool === TOOL_NAME) Framework.app.changeTool(back)
    return left
  }

  // The tool a double click on a note switched from, which the box's closing goes back to; null when the solver is in the tool on their own.
  let returnTool = null

  // A double click on a note's drawn text opens the note from any other tool, and is SudokuPad's no more: SudokuPad's own double click selects the cells like the one pressed. The first
  // press of the double click went to SudokuPad as a single click; its second is taken here, in the capture phase before SudokuPad's listeners.
  function openNoteOnDoubleClick (event) {
    if (event.button !== PRIMARY_BUTTON || event.detail < 2 || textBox || Framework.app.tool === TOOL_NAME || !notesLayer() || overControl(event)) return
    if (!(event.target instanceof window.Element) || event.target.closest(ABOVE_NOTES)) return
    const point = eventPoint(event)
    const index = indexOfNote(noteAt(point, 0))
    if (index === -1) return
    event.preventDefault()
    event.stopImmediatePropagation()
    // The tool the solver is in, not the one a held Shift or Ctrl has switched to for as long as it is held.
    const before = Framework.app.prevTool || Framework.app.tool
    Framework.app.changeTool(TOOL_NAME)
    openText(index, point)
    returnTool = before
  }

  // SudokuPad's key listeners are on the document and the window, and its App's in the document's capture phase, so
  // a key typed in the box is stopped in the window's capture phase, before them all. Its default is left alone, so
  // the note types, edits, pastes and composes as any editable text does, and F5 does what it does anywhere.
  function keepBoxKeys (event) {
    // The Enter that closed a note is released after the box is gone, and SudokuPad would end the selection on it. A key
    // pressed since means that release never came (a Mac sends no keyup for a key released under Cmd).
    if (event.type === 'keydown') endedByEnter = false
    if (event.type === 'keyup' && event.key === 'Enter' && endedByEnter) {
      endedByEnter = false
      event.stopImmediatePropagation()
      return
    }
    if (!textBox || event.target !== textBox.element) return
    event.stopImmediatePropagation()
    if (event.type !== 'keydown' || event.isComposing) return
    if (event.key === 'Tab') event.preventDefault()
    // The first plain Backspace right after a swap is the browser's Undo, as on other platforms' autocorrect; any other key clears the swap's caret.
    if (event.key === 'Backspace' && caretIsAt(textBox.swapCaret)) {
      event.preventDefault()
      document.execCommand('undo')
      // Undo leaves the text it gave back selected, and the next character typed would replace it.
      window.getSelection().collapseToEnd()
    }
    textBox.swapCaret = null
    if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault()
      if (resizing && !resizing.cancelled) return cancelResize()
      endedByEnter = event.key === 'Enter'
      const left = finishText()
      // A box a double click opened in another mode closes back into that mode, where nothing is selected.
      if (left !== -1 && Framework.app.tool === TOOL_NAME) select([left])
    }
  }

  // Notes are off Undo and Redo, and a gesture holds them as they were at the press: an Undo or Redo mid-gesture would take a step off SudokuPad's stack that the player did not mean to (#1308).
  // The press stays held after Ctrl has switched SudokuPad to Centre and ended the drag, so the tool is read as stopCellCopy reads it. The key's default is left alone.
  // Pen Tool Extras has no twin: its strokes are SudokuPad's own undo steps, so an Undo mid-stroke is SudokuPad's to act on (docs/agents/keys.md).
  function stopUndoInGesture (event) {
    if (pressHeld && (isCommandKey(event, 'KeyZ') || isCommandKey(event, 'KeyY')) && underTextAnywhere()) event.stopImmediatePropagation()
  }

  const dialogIsOpen = () => document.querySelector('.dialog') !== null

  function switchOnT (event) {
    const state = {
      tool: Framework.app.tool,
      letterMode: document.querySelector('.controls-main')?.classList.contains(LETTER_MODE_CLASS) === true,
      dialogOpen: dialogIsOpen(),
      inField: typedIntoField(event)
    }
    if (!wantsTextTool(event, state)) return
    event.preventDefault()
    Framework.app.changeTool(TOOL_NAME)
  }

  // SudokuPad's cell copy (feature-cellpaste.js) runs on Ctrl+C or Cmd+C and throws for a tool with no entry in its SmartSelectToolOrder, which Text Anywhere lacks.
  // It reads the tool the key was pressed under (prevTool while Ctrl has switched to Centre), so Ctrl still switches and only the copy is stopped. The key's default is left
  // alone, so a copy in an open note is still the browser's.
  const underTextAnywhere = () => (Framework.app.prevTool || Framework.app.tool) === TOOL_NAME
  const isCommandKey = (event, code) => (event.ctrlKey || event.metaKey) && event.code === code
  function stopCellCopy (event) {
    if (isCommandKey(event, 'KeyC') && underTextAnywhere()) event.stopImmediatePropagation()
  }

  // SudokuPad's buttons and dialogs stop their mousedown, so a press outside the box finishes it from the window's
  // capture phase, before any of them. A press on a control that works on the open note (isPanelControl) leaves it open.
  function finishTextOnPress (event) {
    // A press whose release never came leaves nothing for this one.
    forgetPress()
    if (!textBox || textBox.element.contains(event.target) || isHandle(event.target) || isPanelControl(event.target)) return
    // A left press on another note goes on to select it, and to drag it. So does one on the open note's edge, on the note as it closes: its closed box is not the open one's
    // (trailing blank lines go, and the open one may be shifted clear of the window's edge), so it is not looked for again by position.
    const left = event.button === PRIMARY_BUTTON
    const onEdge = left && onOpenEdge(eventPoint(event))
    const onOther = left && !onEdge && pressedNote(event)
    // A press that goes on to select or move a note is the tool's own work, so the box's closing no longer goes back to the tool before.
    if (onEdge || onOther) returnTool = null
    const closed = finishText()
    edgeNote = onEdge && closed !== -1 ? puzzleNotes[closed][NOTE_ELEMENT] : null
    pressFinishedText = !(onOther || edgeNote)
  }

  function forgetPress () {
    pressFinishedText = false
    edgeNote = null
  }

  const isHandle = (target) => handles.some(({ element }) => element === target)

  let edgeNote = null

  const onOpenEdge = (point) => Boolean(textBox) && inBox(point, grownBox(textBox.box, HIT_MARGIN_PX)) && !inBox(point, textBox.box)

  // The move cursor over the open note's edge, which lies outside its element and so cannot carry a cursor of its own.
  let edgeCursor = false
  function showEdgeCursor (point) {
    const over = Boolean(point) && !drag && !resizing && onOpenEdge(point)
    if (over !== edgeCursor) holdCursor(over ? 'move' : null)
    edgeCursor = over
  }

  // A press on a panel button keeps the focus in the open note, so its caret stays. A slider takes the focus, and the note gets it back when the
  // pointer is released, even when the slider did not move.
  function keepNoteFocus (event) {
    if (textBox && isPanelControl(event.target) && !event.target.closest(`.${SLIDERS_CLASS} input`)) event.preventDefault()
  }

  function tickCheck (element, box) {
    const index = indexOfNote(element)
    if (index === -1) return
    const before = puzzleNotes.slice()
    puzzleNotes[index] = { ...puzzleNotes[index], text: toggledCheck(puzzleNotes[index].text, Number(box.dataset.line)) }
    saveNotes(before)
    redraw()
  }

  // Keeps the pointer's samples of the last SPEED_WINDOW_MS and draws a move again once the pointer has stood still that long, so a note held near a line then snaps.
  function recordSample (d, point) {
    const now = window.performance.now()
    d.samples = [...d.samples.filter(([, , time]) => time >= now - SPEED_WINDOW_MS), [...point, now]]
    clearTimeout(d.settle)
    if (d.move) d.settle = setTimeout(() => { if (drag === d) inFrame('drag', dragMoves) }, SPEED_WINDOW_MS + SETTLE_SLACK_MS)
  }

  function clearDrag (d, between = () => {}) {
    clearTimeout(d.settle)
    between()
    d.rectangle?.remove()
    if (previewed) {
      previewed = null
      showSelection(boardMap())
    }
  }

  /** @param {(ended?: any) => void} [click] */
  function endDrag (click = () => {}) {
    const ended = drag
    drag = null
    clearDrag(ended, () => holdCursor(null))
    if (ended.cancelled) return
    if (isClick(ended.points)) click(ended)
    else if (ended.move) endMove(ended)
    else if (ended.start === -1) selectInRectangle(ended, click)
  }

  // Cancelling a drag puts the notes back where they were at the press. The press stays the tool's until its release, which then does nothing.
  function cancelDrag () {
    const d = drag
    if (d.move) clearMove(d)
    clearDrag(d)
    Object.assign(d, { move: null, rectangle: null, pending: [], cancelled: true })
    redraw()
  }

  function cancelResize () {
    const { index, note } = resizing
    resizing.cancelled = true
    writeNote(index, note)
  }

  // A press that never moved opens no text box. A lost pointer (a blur, a tool switch, a move with the button up) cancels an erase, a move and a resize as Escape does, so nothing is saved that the release never confirmed.
  // A held Ctrl or Shift switches the tool for as long as it is held with the button still down, which loses nothing: `kept` lets the move end as the release would.
  function endGesture (kept = false) {
    stopHold()
    sizeHold.stop()
    releaseHeld()
    flushFrame()
    erasing = null
    if (!kept) pressHeld = false
    if (drag && !kept && !drag.cancelled) cancelDrag()
    if (drag) endDrag()
    if (resizing && !kept) loseResize()
    saveNudge()
  }

  // The second press of a double-click has a click count (`detail`) of 2.
  function clickNote ({ start, points, shift, detail }) {
    if (start === -1) {
      if (selected.length) select([])
      else openText(-1, points[0])
    } else if (detail >= 2) openText(start, points[0])
    else if (shift) select(selected.includes(start) ? selected.filter((i) => i !== start) : [...selected, start])
    else select([start])
  }

  function rectangleBox ({ points }) {
    const [[ax, ay], [bx, by]] = [points[0], points[points.length - 1]]
    return { left: Math.min(ax, bx), top: Math.min(ay, by), width: Math.abs(bx - ax), height: Math.abs(by - ay) }
  }

  const notesInRectangle = (d, map) => notesHidden ? [] : notesTouched(notesOnBoard(map), map.toBoard(d.points[0]), map.toBoard(d.points[d.points.length - 1]), look.outline)

  function showRectangle (d) {
    if (!d.rectangle) {
      d.rectangle = document.createElement('div')
      d.rectangle.className = RECTANGLE_CLASS
      notesLayer().appendChild(d.rectangle)
    }
    const box = rectangleBox(d)
    placeOver(d.rectangle, { left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height })
    const map = boardMap()
    previewed = rectangleSelection(d, notesInRectangle(d, map))
    showSelection(map)
  }

  const rectangleSelection = (d, touched) => d.shift ? [...new Set([...selected, ...touched])] : touched

  function selectInRectangle (d, click) {
    const map = boardMap()
    const touched = notesInRectangle(d, map)
    if (touched.length === 0 && isSmallRectangle(d.points)) return click(d)
    select(rectangleSelection(d, touched))
  }

  const dragDelta = (d, [px, py] = d.points[d.points.length - 1]) => [px - d.points[0][0], py - d.points[0][1]]
  const dragOffset = (d, point) => axisLocked(dragDelta(d, point), holdShift)

  // While a move is in progress each moving note's element follows the pointer by a translation, in the units of its own group, and nothing is drawn again.
  function showMove (d, map) {
    const { offset: [dx, dy], guides } = snappedOffset(d, map)
    // The release drops the note where this showed it, so it never jumps.
    d.shown = [dx, dy]
    showHandles(null)
    showSelection(map, [dx, dy])
    showGuides(guides)
    const dark = darkPageColor() !== ''
    for (const { note } of d.move) {
      const element = note[NOTE_ELEMENT]
      if (!element) continue
      // On Dark Page the note takes the look of where it is over now: its shade, its halo and a Page box.
      if (dark) showNote(element, note, map, backdropOf(note, map, [dx, dy]))
      const [x, y] = screenPoint(note, map.toScreen)
      const [tx, ty] = note.fixed ? [dx, dy] : map.toBoard([x + dx, y + dy]).map((v, i) => v - drawnPoint(note)[i])
      element.style.translate = `${tx}px ${ty}px`
      element.style.opacity = String(noteOpacity(note) * MOVING_OPACITY)
    }
  }

  function snappedOffset (d, map) {
    const raw = dragOffset(d)
    const note = puzzleNotes[d.start]
    if (!note) return { offset: raw, guides: [] }
    const reach = SELECTION_OFFSET_PX + SELECTION_OUTLINE_PX / 2
    const lines = (axis) => gridLines(Framework.app.grid[axis === 0 ? 'cols' : 'rows'], (k) => map.toScreen(axis === 0 ? [k * CELL_UNITS, 0] : [0, k * CELL_UNITS])[axis])
    const box = noteScreenBox(note, map, look.outline)
    const others = puzzleNotes.filter((other, i) => !d.move.some(({ index }) => index === i)).map((other) => noteScreenBox(other, map, look.outline))
    const snaps = [['left', 'right'], ['top', 'bottom']].map(([near, far], axis) => snapAxis(box[near] + raw[axis], box[far] + raw[axis], {
      lines: lines(axis), reach, others: others.map((other) => ({ lo: other[near], hi: other[far] }))
    }))
    // A fast drag passes the lines freely: only a note being placed is pulled. With Shift held the locked axis stays as it is, and only the free one is pulled.
    if (!isPlacing(d.samples, window.performance.now())) return { offset: raw, guides: [] }
    const locked = holdShift ? lockedAxis(dragDelta(d)) : -1
    if (locked !== -1) snaps[locked] = null
    const offset = raw.map((v, axis) => v + (snaps[axis]?.shift ?? 0))
    // The pull may carry a note past what the pointer left reachable, so then the note stays where the pointer put it.
    if (!movedBy(d.move, offset, map).every(({ middle }) => reachable(middle))) return { offset: raw, guides: [] }
    // The pressed note then lands on whole device pixels, as it will once let go, and a guide moves with it so the outline lies on its guide.
    const ratio = window.devicePixelRatio
    // Read at the first move, before any translation moves the note, and not at the press, which a click never needs.
    d.origin ??= (({ left, top }) => [left, top])(note[NOTE_ELEMENT].getBoundingClientRect())
    const crisp = d.origin.map((side, axis) => Math.round((side + offset[axis]) * ratio) / ratio - side - offset[axis])
    return { offset: offset.map((v, axis) => v + crisp[axis]), guides: snaps.map((snap, axis) => snap ? snap.guide + crisp[axis] : null) }
  }

  function showGuides (guides) {
    const layer = notesLayer()
    ;['x', 'y'].forEach((axis, i) => {
      let line = /** @type {HTMLElement | null} */ (layer.querySelector(`.${GUIDE_CLASS}[data-axis="${axis}"]`))
      if (guides?.[i] == null) return line?.remove()
      line ??= layer.appendChild(Object.assign(document.createElement('div'), { className: GUIDE_CLASS }))
      line.dataset.axis = axis
      const at = `${roundToTenth(guides[i] - GUIDE_PX / 2)}px`
      const thick = `${GUIDE_PX}px`
      Object.assign(line.style, axis === 'x' ? { left: at, top: '0', width: thick, height: '100%' } : { top: at, left: '0', height: thick, width: '100%' })
    })
  }

  function clearMove (d) {
    showGuides(null)
    for (const { note } of d.move) if (note[NOTE_ELEMENT]) Object.assign(note[NOTE_ELEMENT].style, { translate: '', opacity: String(noteOpacity(note)) })
  }

  function dragMoves () {
    if (!drag || drag.cancelled) return
    const d = drag
    const map = boardMap()
    for (const point of d.pending.splice(0)) if (!d.move || moveKeepsReachable(d, point, map)) d.points.push(point)
    if (isClick(d.points)) return
    if (d.move) {
      holdCursor('move')
      showMove(d, map)
    } else if (d.start === -1) showRectangle(d)
  }

  /**
   * @param {any[]} moves
   * @param {number[]} offset
   * @param {any} map
   */
  const movedBy = (moves, [dx, dy], map) => moves.map(({ index, note }) => {
    const [x, y] = screenPoint(note, map.toScreen)
    const [middleX, middleY] = noteMiddle(note, map, look.outline)
    return { index, note, point: [x + dx, y + dy], middle: [middleX + dx, middleY + dy] }
  })

  function place (moved, map) {
    for (const { index, note, point } of moved) puzzleNotes[index] = placedNote(note, point, map)
  }

  // Moves each note of `indices` by the part of a device pixel that puts its drawn left and top on whole device pixels, so its text is never rendered soft between pixels,
  // and draws them again when any moved. Run after the notes are drawn where they were put, since it reads their elements.
  function snapToPixels (indices) {
    const ratio = window.devicePixelRatio
    const map = boardMap()
    const shifts = indices.flatMap((index) => {
      const element = puzzleNotes[index][NOTE_ELEMENT]
      if (!element?.isConnected) return []
      const { left, top } = element.getBoundingClientRect()
      return [{ index, shift: [left, top].map((side) => Math.round(side * ratio) / ratio - side) }]
    })
    const moving = shifts.filter(({ shift }) => shift.some((side) => Math.abs(side) > PIXEL_SNAP_EPSILON_PX))
    if (moving.length === 0) return
    for (const { index, shift } of moving) {
      const [x, y] = screenPoint(puzzleNotes[index], map.toScreen)
      puzzleNotes[index] = placedNote(puzzleNotes[index], [x + shift[0], y + shift[1]], map)
    }
    renderNotes()
  }

  // A note stays where a press can still reach it: its middle inside the window.
  const reachable = (point) => inBox(point, { left: 0, top: 0, right: window.innerWidth - 1, bottom: window.innerHeight - 1 })

  const moveKeepsReachable = (d, point, map) => movedBy(d.move, dragOffset(d, point), map).every(({ middle }) => reachable(middle))

  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  const DELETE_KEYS = { Delete: true, Backspace: true }
  let nudged = false

  function nudgeSelected (direction, step) {
    const map = boardMap()
    const moved = movedBy(selected.map((index) => ({ index, note: puzzleNotes[index] })), direction.map((v) => v * step), map)
    if (!moved.every(({ middle }) => reachable(middle))) return
    gestureHold.start(puzzleNotes)
    place(moved, map)
    keepDrawnPoints(selected, map)
    nudged = true
    hideChrome()
    redraw()
    // Below one device pixel a nudge is finer than the grid, and rounding to it would take a tap back to where it began.
    if (NUDGE_PX * window.devicePixelRatio >= 1) snapToPixels(selected)
  }

  // The outline and the handles are hidden while arrow keys nudge, so the notes are easier to line up by eye, and come back CHROME_BACK_MS after the last nudge or on a pointer move.
  const CHROME_BACK_MS = 300
  let chromeTimer = null
  function hideChrome () {
    notesLayer().classList.add(NUDGING_CLASS)
    clearTimeout(chromeTimer)
    chromeTimer = setTimeout(showChrome, CHROME_BACK_MS)
  }

  function showChrome () {
    if (chromeTimer === null) return
    clearTimeout(chromeTimer)
    chromeTimer = null
    notesLayer().classList.remove(NUDGING_CLASS)
  }

  function saveNudge () {
    if (!nudged) return
    nudged = false
    releaseHeld()
  }

  // A move or a resize holds its notes as they were at the press, so a nudge still running ends there.
  function endNudge () {
    stopHold()
    saveNudge()
  }

  const heldArrows = new Set()
  let holdStart = 0
  let holdShift = false
  let holdTimer = null

  function stopHold () {
    clearInterval(holdTimer)
    holdTimer = null
    heldArrows.clear()
  }

  function repeatNudge () {
    if (selected.length === 0) return stopHold()
    const step = nudgeStep(Date.now() - holdStart, holdShift)
    if (step === 0) return
    const direction = [...heldArrows].reduce(([x, y], key) => [x + ARROWS[key][0], y + ARROWS[key][1]], [0, 0])
    nudgeSelected(direction, step)
  }

  function pressArrow (key, shift) {
    nudgeSelected(ARROWS[key], shift ? NUDGE_SHIFT_PX : NUDGE_PX)
    if (heldArrows.size === 0) {
      holdStart = Date.now()
      holdTimer = setInterval(repeatNudge, HELD_TICK_MS)
    }
    heldArrows.add(key)
  }

  // With nothing selected a hold steps the next note's size. A dialog stops it, as Pen Tool Extras' thickness hold: a step behind this script's own dialog would be undone by its Save.
  const sizeHold = sliderKeyHold((hold) => {
    if (textBox || drag || resizing || dialogIsOpen()) return sizeHold.stop()
    const steps = heldSliderSteps(Date.now() - hold.start)
    if (steps > 0) stepSize(hold.direction, steps)
  })

  function pressSizeKey (code, direction) {
    stepSize(direction)
    sizeHold.press(code, direction)
  }

  function releaseKey (event) {
    sizeHold.release(event.code)
    releaseHeld()
    heldArrows.delete(event.key)
    if (heldArrows.size > 0) return
    endNudge()
  }

  function endMove (d) {
    const before = puzzleNotes.slice()
    const map = boardMap()
    place(movedBy(d.move, d.shown, map), map)
    clearMove(d)
    const indices = d.move.map(({ index }) => index)
    keepDrawnPoints(indices, map)
    renderNotes()
    snapToPixels(indices)
    saveNotes(before)
  }

  // The solver's own move or resize keeps the point a note will be drawn at, so a note dropped partly past the window's edge stays where it is seen.
  function keepDrawnPoints (indices, map) {
    // Every caller has just placed or resized the note, which stores it in board units, so no `fixed` note reaches here.
    for (const i of indices) puzzleNotes[i] = { ...puzzleNotes[i], at: reachOf(puzzleNotes[i], map) }
  }

  function endErase () {
    const { touched } = erasing
    erasing = null
    const before = puzzleNotes.slice()
    if (!keepNotes((note) => !touched.has(note))) return
    saveNotes(before)
    redraw()
  }

  // An unsaved nudge is dropped too: saving it later would overwrite the notes Undo keeps after a Restart.
  function cancelInput () {
    stopHold()
    nudged = false
    gestureHold.drop()
    if (drag?.move) clearMove(drag)
    if (drag) clearDrag(drag)
    drag = null
    showChrome()
    erasing = null
    resizing = null
    holdCursor(null)
    selected = []
    if (textBox) closeTextBox()
  }

  function showSavedNotes () {
    markShow = null
    cancelInput()
    puzzleNotes = []
    setNotesHidden(false)
    puzzleNotes = savedNotes.load(currentPuzzleKey())
    loadMarks()
    forgetParsedTexts()
    redraw()
  }

  // The saved strokes and shapes of an earlier version, and the entries that failed their check, are the session's kept entries and are left as they are.
  function clearNotes () {
    puzzleNotes = []
    cancelInput()
    savedNotes.replaceUnreadable()
  }

  function clearAll () {
    const before = puzzleNotes.slice()
    clearNotes()
    saveNotes(before)
    redraw()
  }

  // Restart empties SudokuPad's stack, so no mark is left and the starting set is empty too: no notes show. The changes stay in the record, and the Undo after Restart, which
  // brings back the stack from before it, brings back the starting set and every note shown before it (`createMarkTimeline`'s `restart`).
  function restartNotes () {
    markShow = null
    clearNotes()
    writeNotes()
    loadedMarks = null
    if (marking()) {
      marks.restart()
      savedNotes.saveChanges(marks.snapshot())
    }
    redraw()
  }

  function touchAlong (from, to, map) {
    const [a, b] = [from, to].map(map.toScreen)
    for (const note of puzzleNotes) {
      if (touchesBox(grownBox(noteScreenBox(note, map, look.outline), HIT_MARGIN_PX), a, b)) erasing.touched.add(note)
    }
  }

  function touchMoves () {
    if (!erasing) return
    const map = boardMap()
    for (const point of erasing.pending.splice(0)) {
      const at = map.toBoard(point)
      touchAlong(erasing.last, at, map)
      erasing.last = at
    }
  }

  // SudokuPad gives a tool every button's mousedown; the browser opens its menu on the press on Linux and on the
  // release on Windows, so it is suppressed everywhere but over the controls for as long as Text Anywhere is current.
  // On Windows a right-drag that ends over a control still opens the menu there.
  function suppressMenu (event) {
    if (Framework.app.tool === TOOL_NAME && !overControl(event)) event.preventDefault()
  }

  function confirmClear () {
    const ask = clearAsk(puzzleNotes.length, marking())
    if (!ask) return
    textTool.run(() => Framework.showDialog({
      parts: [
        { tag: 'text', content: ask.question },
        { tag: 'options', options: [{ tag: 'button', content: ask.button }, { tag: 'button', content: CANCEL_LABEL }] }
      ],
      onButton: textTool.bind((label) => { if (label === ask.button) clearAll() }),
      centerOverBoard: true
    }))
  }

  const toolHandlers = {
    name: TOOL_NAME,
    isTool: true,
    // A press that starts a drag returns true, so SudokuPad starts no drag of its own and selects no cell. A press that
    // only finished a text box does nothing else on the page.
    handleInputdown (event) {
      if (event.type !== 'mousedown' || drag || erasing || overControl(event)) return false
      if (pressFinishedText) return true
      const map = boardMap()
      const point = eventPoint(event)
      if (event.button === SECONDARY_BUTTON) {
        if (notesHidden) return true
        const at = map.toBoard(point)
        erasing = { last: at, pending: [], touched: new Set() }
        pressHeld = true
        touchAlong(at, at, map)
        return true
      }
      if (event.button !== PRIMARY_BUTTON) return false
      const element = edgeNote ?? pressedNote(event)
      edgeNote = null
      const box = event.target.closest(`.${CHECK_CLASS}`)
      if (element && box) {
        tickCheck(element, box)
        return true
      }
      const start = indexOfNote(element)
      const shift = event.shiftKey
      if (start !== -1 && !shift && !selected.includes(start)) select([start])
      if (start !== -1 && !shift) endNudge()
      const move = start === -1 || shift ? null : selected.map((index) => ({ index, note: puzzleNotes[index] }))
      drag = { start, move, points: [point], pending: [], samples: [[...point, window.performance.now()]], settle: null, shift, detail: event.detail, rectangle: null }
      pressHeld = true
      return true
    },
    // A release the page never saw (off the window, or under another tool) leaves the button up on the next move.
    handleInputMove (event) {
      if (event.type === 'mousemove' && (erasing || drag) && !(event.buttons & (erasing ? SECONDARY_HELD : PRIMARY_HELD))) {
        endGesture()
        return false
      }
      if (erasing) {
        erasing.pending.push(eventPoint(event))
        inFrame('erase', touchMoves)
        return true
      }
      if (!drag) return false
      if (event.type === 'mousemove') holdShift = event.shiftKey
      if (drag.cancelled) return true
      // The browser goes on sending a held drag's moves past the window's edge, so the frame checks each one.
      drag.pending.push(eventPoint(event))
      recordSample(drag, eventPoint(event))
      inFrame('drag', dragMoves)
      return true
    },
    handleInputup (event) {
      flushFrame()
      if (erasing) {
        erasing.pending.push(eventPoint(event))
        touchMoves()
        endErase()
        return true
      }
      if (!drag) return false
      // A click acts only on the release of Text Anywhere's own press, never on a release or click alone.
      endDrag(clickNote)
      return true
    },
    handleToolEnter () {
      if (!colorSet) saveColors(firstColors())
      notesLayer().classList.add(ACTIVE_CLASS)
      showPanel()
    },
    handleToolExit () {
      returnTool = null
      notesLayer().classList.remove(ACTIVE_CLASS)
      hoverPoint = null
      showHover()
      showChrome()
      endGesture(Framework.app.prevTool === TOOL_NAME)
      if (textBox) finishText()
      selected = []
      renderNotes()
      hidePanel()
      unmarkColor()
    },
    // A digit key or keypad button gets the button's data-value. With Text Anywhere current it picks a color, and no key
    // or button enters anything in a cell.
    handleToolButton (value) {
      const picked = savedColorNumber(value)
      // A held erase, move or resize keeps the notes as they were at the press, and a color pick would be put back by its end.
      if (picked !== undefined && !erasing && !drag && !resizing) pickColor(picked)
      return true
    },
    // SudokuPad calls every tool's handleKeydown first, and true ends the keydown there. Shift would otherwise switch to Corner for as long as it is held (that
    // tool's tempKey), and a drag with it held would never reach Text Anywhere.
    handleKeydown (event) {
      if (Framework.app.tool !== TOOL_NAME) return false
      holdShift = event.shiftKey
      if (event.key === 'Shift') {
        if (drag?.move) inFrame('drag', dragMoves)
        return true
      }
      if (event.key === 'Escape' && erasing) {
        erasing = null
        return true
      }
      // A key that changes notes would replace the ones the erase touched, so it waits for the release.
      if (erasing && (ARROWS[event.key] || SLIDER_STEP_KEYS[event.key] || DELETE_KEYS[event.key])) return true
      if (event.key === 'Escape' && drag && !drag.cancelled) {
        cancelDrag()
        return true
      }
      if (event.key === 'Escape' && resizing && !resizing.cancelled) {
        cancelResize()
        return true
      }
      if (event.key === 'Enter' && !hasChord(event) && !event.shiftKey && selected.length === 1 && !textBox && !drag) {
        event.preventDefault()
        openText(selected[0])
        return true
      }
      // With the Size slider out of the panel a step would have nothing to show it on, as Pen Tool Extras' + and - with its Thickness slider hidden.
      const sizeDirection = hasChord(event) || !look.sizeShown ? undefined : SLIDER_STEP_KEYS[event.key]
      if (sizeDirection && !textBox) {
        // A gesture holds its notes as they were at the press, and its release would put the old size back.
        if (!drag && !resizing) pressSizeKey(event.code, sizeDirection)
        return true
      }
      // A nudge would move or save a note the gesture holds as it was at the press.
      if ((drag?.move || resizing) && ARROWS[event.key]) return true
      if (selected.length === 0) return false
      if (event.key === 'Escape') select([])
      else if (ARROWS[event.key]) pressArrow(event.key, event.shiftKey)
      else if (DELETE_KEYS[event.key]) deleteSelected()
      else return false
      return true
    },
    // SudokuPad calls every tool's handleKeyup too. An arrow, Delete or Backspace released with Shift still held would otherwise switch to Corner (its tempKey), which leaves
    // this tool and ends the selection. A Delete or Backspace leaves nothing selected, so its release is claimed with or without a selection, whether or not its press deleted a note.
    handleKeyup (event) {
      holdShift = event.shiftKey
      if (event.key === 'Shift' && drag?.move) inFrame('drag', dragMoves)
      if (Framework.app.tool !== TOOL_NAME) return false
      if (DELETE_KEYS[event.key]) return true
      return selected.length > 0 && Boolean(ARROWS[event.key])
    }
  }

  // SudokuPad calls these. A throw from one turns the Text Anywhere tool off, and the event goes on to SudokuPad's own tools.
  const tool = Object.fromEntries(Object.entries(toolHandlers).map(([name, handler]) => [name, typeof handler === 'function' ? (...args) => textTool.run(() => handler(...args), () => false) : handler]))

  const startOnApp = (app) => {
    if (!storage.off) copyOldKeys(savedData)
    freshInstall = !hasSavedData(savedData)
    color = readColor(savedData.getData(COLOR_KEY))
    Object.assign(look, readLooks(savedData))
    background = readBackground(savedData.getData(BACKGROUND_KEY))
    colorSet = readNoteColorSet(savedData.getData(COLORS_KEY))
    showColors()
    // The features are independent: one that fails to install costs the others nothing.
    textTool.run(() => {
      writeStyle(PANEL_STYLE_ID, PANEL_CSS)
      textTool.wrap(app, 'getToolNames', function (stock) { return toolNamesFor(stock(), this.currentEvent) })
      Framework.addTool({
        button: { name: TOOL_NAME, title: SCRIPT_NAME, content: TOOL_BUTTON_CONTENT },
        tool
      })
      window.addEventListener('contextmenu', textTool.bind(suppressMenu))
      installColorPickers()
      window.addEventListener('blur', textTool.bind(() => endGesture()))
      installSliderGuards(`.${SLIDERS_CLASS}`)
      window.addEventListener('pointerdown', textTool.bind(finishTextOnPress), { capture: true })
      window.addEventListener('mousedown', textTool.bind(openNoteOnDoubleClick), { capture: true })
      window.addEventListener('mousedown', textTool.bind(keepNoteFocus), { capture: true })
      // After the slider guards' own release handler, which takes the focus off the slider.
      window.addEventListener('pointerup', textTool.bind(returnFocusToNote), { capture: true })
      window.addEventListener('pointerup', textTool.bind(forgetPress), { capture: true })
      for (const type of PRESS_END_EVENTS) window.addEventListener(type, textTool.bind(() => { pressHeld = false }), { capture: true })
      window.addEventListener('wheel', textTool.bind(scrollNote), { capture: true, passive: false })
      window.addEventListener('mousemove', textTool.bind(resizeMove), { capture: true })
      window.addEventListener('mousemove', textTool.bind((event) => {
        showChrome()
        hoverPoint = overControl(event) ? null : eventPoint(event)
        showEdgeCursor(isHandle(event.target) ? null : hoverPoint)
        inFrame('hover', showHover)
      }), { capture: true })
      window.addEventListener('mouseout', textTool.bind((event) => {
        if (event.relatedTarget) return
        hoverPoint = null
        inFrame('hover', showHover)
      }), { capture: true })
      window.addEventListener('mouseup', textTool.bind(endResize), { capture: true })
      for (const type of ['keydown', 'keypress', 'keyup']) window.addEventListener(type, textTool.bind(keepBoxKeys), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopCellCopy), { capture: true })
      window.addEventListener('keydown', textTool.bind(stopUndoInGesture), { capture: true })
      window.addEventListener('keydown', textTool.bind(switchOnT), { capture: true })
      window.addEventListener('keyup', textTool.bind(releaseKey), { capture: true })
      window.addEventListener('pagehide', textTool.bind(saveOpenNote))
      document.addEventListener('visibilitychange', textTool.bind(() => {
        if (document.visibilityState !== 'hidden') return
        sizeHold.stop()
        releaseHeld()
        saveOpenNote()
      }))
    })
    // A tool off at the probe never ran its feature, so its skip undid nothing and no button is on the page.
    if (textTool.off) grayToolButton()
    addSettingsEntry(dialogs, settingsUi, { name: 'textanywhere', content: SCRIPT_NAME, open: openDialog })
    undoMarks.run(() => {
      app.puzzle.on('act', undoMarks.bind(stepMarks))
      app.puzzle.on('progressloaded', undoMarks.bind(marksLoaded))
    })
    boardNotes.run(() => {
      watchShades()
      app.puzzle.on('loaded', boardNotes.bind(showSavedNotes))
      app.on('restarted', boardNotes.bind(restartNotes))
      if (app.puzzle.currentPuzzle) showSavedNotes()
    })
  }
  // The features' skips undo what the tool button and the panel put on the page.
  skipHooks.grayToolButton = grayToolButton
  skipHooks.hidePanel = hidePanel
  guard.start(startOnApp)
}
