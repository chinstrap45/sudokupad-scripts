import { arrowMenuCss, MENU_ROW_CSS, MENU_MUTED, MENU_ACTIVE_FILL, MENU_ACTIVE_INK, MENU_HOVER_FILL, MENU_FOOT_CSS, arrowMenu } from '../../lib/arrow-menu.js'
import { BOTTOM_ROW_CSS, installBottomRowButton } from '../../lib/bottom-row.js'
import { showButtonSwitch } from '../../lib/button-switch.js'
import { parseColor, toHex } from '../../lib/color-math.js'
import { inkReader } from './ink.js'
import { nameToolButton } from '../../lib/off-button.js'
import { rem, PRIMARY_BUTTON, MIN_TARGET_PX, writeStyle } from '../../lib/basics.js'
import { pressIsClaimed, claimPress } from '../../lib/press-claim.js'
import { dropUntilPressEnds } from '../../lib/press-end.js'
import { SWITCH_CLASS, PRESS_LAYER, snapshotStore, addSettingsEntry, showSettingsDialog } from '../../lib/settings-dialog.js'
import { tableKeys, changedRows, withPasted, pastedNames } from '../../lib/settings-table.js'
import { darkPageColor, watchPageStyles } from '../../lib/page-style-watch.js'
import { installSliderGuards, sliderCss } from '../../lib/slider-row.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { SUDOKUPAD_PURPLE, NOTICE_BAR_CSS } from '../../lib/sudokupad.js'
import { darkPage, labelGroup, drawnBoxes, halfOuterBorder, screenshotRule } from './board.js'
import { sideLabels, labelPlacements, selectionBands, BAND_PER_FONT, bandRects, fitDecision, bandRuns, BOARD_SELECTOR, FRAME_ID, frameHole, cellsName, cornerBox, cornerName, cellMiddle, penSpot, cellsTouching, pairedReach, r1c1For, labelledRangeIn, rangeOfCells, numberingOf, cellAtPoint } from './labels.js'
import { FRAMED_CLASS, RUN_CLASS, darkFrame, fixedNumbers, highlightFill, shownHighlight, buildCss, BUTTON_NAME, BUTTON, MENU, ARROW, MENU_SIZE_ID, ROW_CLASS, sizeRow, MENU_SLIDER_ROW, colorRow, frameRow, renderMenu, buttonLabel, ICON_INK_VAR, ICON_INK, ICON_INK_ON_DARK, iconHtml, DIALOG_ID, DIALOG_CSS } from './look.js'
import { GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS } from '../../lib/grid-labels-marks.js'
import { SCRIPT_NAME, CLASS_PREFIX, STYLE_ID, GROUP_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, SVG_NS } from './names.js'
import { loadPick, savePick, forgetPick, loadLabelledRange, saveLabelledRange, forgetLabelledRange, QUIET_COLOR, chosenHex, sidesOn, SETTING_ROWS, OPTION_NAMES, DEFAULT_SETTINGS, readSettings, saveChangedSettings, READERS, upgradeSaved, upgradedSides, copiedSettings } from './saved.js'
/** @typedef {import('./labels.js').Cell} Cell */
/** @typedef {import('./labels.js').Rect} Rect */
/** @typedef {import('./labels.js').Band} Band */
/** @typedef {import('./labels.js').Labels} Labels */
/** @typedef {typeof DEFAULT_SETTINGS} Settings */
/** @typedef {{ forget: (store: Store, puzzle: string) => void, row: string }} Reset */

// Starts the script on a SudokuPad page: `guard` is the entry's, `skips` is filled with what a feature's failure undoes (`FEATURES`' `onSkip`s).
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ version: string, skips: Record<string, () => void> }} entry
 */
export function runPage (guard, { version: scriptVersion, skips }) {
  const { saved, labels, settings: settingsEntry, pick, button, highlight } = guard.features
  // The dark state `followDarkPage` keeps, read once before it first runs. Only the cell click's selection fill reads it, since a click is the one hot path; a draw
  // or a dialog open reads the page itself.
  /** @type {boolean | null} */
  let darkNow = null
  const isDark = () => (darkNow ??= darkPage())
  const removeLabels = () => {
    document.getElementById(GROUP_ID)?.remove()
    document.getElementById(FRAME_ID)?.remove()
    document.querySelector(BOARD_SELECTOR)?.classList.remove(FRAMED_CLASS)
    document.getElementById(STYLE_ID)?.remove()
    // The next draw measures against a board fitted without labels.
    drawnExtent = undefined
  }

  let settings = DEFAULT_SETTINGS
  let savedSettings = DEFAULT_SETTINGS
  /** @type {SudokuPadApp} */
  let app
  // The label bands as last drawn, which the selection highlight takes its depth from.
  /** @type {Band[]} */
  let labelBands = []
  // The labels as last drawn (`sideLabels`' output), which the corner name and the selection highlight read, so they follow the letters and the range.
  /** @type {Labels} */
  let drawnLabels = { rows: [], cols: [] }

  /**
   * @param {SVGSVGElement} svg
   * @param {Rect} hole
   */
  function drawFrame (svg, hole) {
    document.getElementById(FRAME_ID)?.remove()
    const framed = darkFrame(settings, darkPage())
    svg.classList.toggle(FRAMED_CLASS, framed)
    if (!framed) return
    const frame = document.createElementNS(SVG_NS, 'rect')
    frame.id = FRAME_ID
    for (const [name, value] of Object.entries(hole)) frame.setAttribute(name, String(value))
    svg.prepend(frame)
  }

  function draw () {
    if (!settings.show) return
    const { rows, cols } = app.puzzle
    if (!Number.isInteger(rows) || !Number.isInteger(cols)) throw new Error(`SudokuPad's puzzle has no grid size: ${rows} by ${cols}`)
    const renderer = Framework.app.svgRenderer
    const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()))
    const r1c1 = r1c1For(app.puzzle.getMinMaxRC(), picked, { rows, cols })
    // In pick mode the numbers count from the cell under the pointer; the attributes below keep what is picked.
    const counted = picking?.renumbers && picking.hover ? picking.hover : r1c1
    const labelling = { letters: settings.letters, range: labelledRangeIn(pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey())), { rows, cols }) }
    drawnLabels = sideLabels({ rows, cols }, counted, labelling)
    const svg = renderer.getElem()
    const group = labelGroup(svg)
    // A load in the tab empties the board and fits it with no labels (#2042), so a group with nothing in it is a board fitted around none: the extent drawn last no longer holds.
    if (group.childElementCount === 0) drawnExtent = undefined
    const reach = pairedReach(drawnBoxes(svg, { rows, cols }, renderer.constructor.CellSize), { rows, cols }, renderer.constructor.CellSize)
    // A label in the group takes the group's font rule, which is what the ink is measured in.
    const probe = document.createElementNS(SVG_NS, 'text')
    group.replaceChildren(probe)
    const inkOf = inkReader(probe)
    const cellSize = renderer.constructor.CellSize
    const band = BAND_PER_FONT * Number.parseFloat(window.getComputedStyle(probe).fontSize)
    const sides = sidesOn(settings.sides)
    labelBands = bandRects({ rows, cols }, cellSize, sides, band, reach, halfOuterBorder(svg))
    const bands = labelBands.map(({ side, ...box }) => {
      const rect = document.createElementNS(SVG_NS, 'rect')
      Object.entries(box).forEach(([name, value]) => rect.setAttribute(name, String(value)))
      return rect
    })
    const runs = bandRuns(labelBands).map(({ side, flood, ...ends }) => {
      const id = `${RUN_CLASS}-${side}`
      const filter = document.createElementNS(SVG_NS, 'filter')
      filter.id = id
      filter.setAttribute('filterUnits', 'userSpaceOnUse')
      // The band's color as written, not mixed in linear light.
      filter.setAttribute('color-interpolation-filters', 'sRGB')
      Object.entries(flood).forEach(([name, value]) => filter.setAttribute(name, /** @type {any} */ (value)))
      filter.append(document.createElementNS(SVG_NS, 'feFlood'))
      const run = document.createElementNS(SVG_NS, 'line')
      // An attribute, not a style: SudokuPad's Screenshot unescapes the quotes a style's url() gets, and the copy no longer loads as a picture (#2129).
      run.setAttribute('filter', `url(#${id})`)
      Object.entries(ends).forEach(([name, value]) => run.setAttribute(name, /** @type {any} */ (value)))
      return { filter, run }
    })
    // In `defs`, which no box counts; with all four sides on there are no runs and no `defs`.
    const defs = runs.length > 0 ? [document.createElementNS(SVG_NS, 'defs')] : []
    defs.forEach((element) => element.append(...runs.map(({ filter }) => filter)))
    group.replaceChildren(screenshotRule(), ...defs, ...runs.map(({ run }) => run), ...bands, ...labelPlacements(drawnLabels, cellSize, labelBands, inkOf).map(({ text, x, y }) => {
      const label = document.createElementNS(SVG_NS, 'text')
      label.setAttribute('x', /** @type {any} */ (x))
      label.setAttribute('y', String(y))
      // Styles, since SudokuPad's own CSS for the board's text outranks a `text-anchor` attribute.
      label.style.textAnchor = 'start'
      label.style.dominantBaseline = 'alphabetic'
      label.textContent = text
      return label
    }))
    drawFrame(svg, frameHole({ rows, cols }, cellSize, reach))
    group.setAttribute(R1C1_ROW_ATTR, r1c1.row)
    group.setAttribute(R1C1_COL_ATTR, r1c1.col)
    fitIfReaching(svg, group)
    // After the fit, which reads the group's extent: the selection highlight is inside the group too.
    highlight.run(paintSelection)
    pick.run(paintPick)
  }

  // The selection highlight and the corner name both mark `highlightedCells`. The highlight is the bands behind the labels of every row and column that
  // holds a selected cell. It follows SudokuPad's own selection events, as Show Seen Cells does: an `act` that selects, deselects, undoes or redoes (a restart
  // deselects through an act before its reset). With nothing selected, as under the pen, whose every mark ends in a deselect, the bands mark the last press
  // instead (Chris, 2026-11-29): the cell pressed, or every cell that touches the edge or corner the pen snapped it to. Nothing follows the pointer.
  const BAND_CLASS = GRID_LABELS_BAND_CLASS
  const SELECTION_ACTS = ['select', 'deselect', 'undo', 'redo']
  // The only tool here that marks with no selection; its marks select and deselect inside their own group.
  const PEN_TOOL = 'pen'
  let following = false
  /** @type {{ r: number, c: number } | null} */
  let pressed = null

  function highlightedCells () {
    const { selectedCells } = app.puzzle
    if (selectedCells.length > 0) return selectedCells
    return pressed ? cellsTouching(pressed, app.puzzle) : []
  }

  const NAME_CLASS = GRID_LABELS_NAME_CLASS
  /**
   * @param {Element} group
   * @param {Cell[]} cells
   * @param {Element} label
   */
  function paintName (group, cells, label) {
    const box = cornerBox(labelBands)
    if (!box) return
    const fontSize = Number.parseFloat(window.getComputedStyle(label).fontSize)
    const placed = cornerName(cellsName(cells, drawnLabels), box, fontSize, inkReader(label, 'bold'))
    if (!placed) return
    const name = document.createElementNS(SVG_NS, 'text')
    name.setAttribute('class', NAME_CLASS)
    name.setAttribute('x', String(placed.x))
    name.setAttribute('y', /** @type {any} */ (placed.y))
    name.style.textAnchor = 'start'
    name.style.dominantBaseline = 'alphabetic'
    name.style.fontSize = `${placed.size}px`
    name.style.fontWeight = 'bold'
    name.style.pointerEvents = 'none'
    name.textContent = placed.text
    group.append(name)
  }

  function paintSelection () {
    const group = document.getElementById(GROUP_ID)
    if (!group) return
    group.querySelectorAll(`.${BAND_CLASS}, .${NAME_CLASS}`).forEach((painted) => painted.remove())
    const firstNumber = group.querySelector('text')
    if (!following || !firstNumber) return
    const cells = highlightedCells()
    if (settings.highlight) {
      const fill = highlightFill(settings, isDark())
      firstNumber.before(...selectionBands(cells, Framework.app.svgRenderer.constructor.CellSize, labelBands, drawnLabels).map(({ x, y, width, height }) => {
        const band = document.createElementNS(SVG_NS, 'rect')
        band.setAttribute('class', BAND_CLASS)
        for (const [name, value] of Object.entries({ x, y, width, height })) band.setAttribute(name, /** @type {any} */ (value))
        band.style.fill = fill
        band.style.pointerEvents = 'none'
        return band
      }))
    }
    if (settings.nameSelected) paintName(group, cells, firstNumber)
  }

  // The tool a press was made under: SudokuPad's own, not one a held Ctrl, Shift or Alt puts on for the moment (`prevTool` holds the own one then).
  const ownTool = () => app.prevTool ?? app.tool
  /** @type {string | null} */
  let pressTool = null

  // A pen mark is where the pen put the press: a drag's line starts at the spot it snapped the press to (`currentPath[0]`, still set while the drag's acts are
  // sent), a click's edge or corner mark is that edge or corner, and any other mark keeps the cell pressed. A selection replaces the last press: a select
  // outside a pen mark's own act group, and a deselect too under a tool that selects.
  /**
   * @param {unknown} _
   * @param {{ type: string, arg: string } | undefined} action
   */
  function onAct (_, action) {
    const pen = ownTool() === PEN_TOOL
    if (pen && action?.type === 'pen') {
      const penStart = app.tools?.[PEN_TOOL]?.currentPath?.[0]
      const [cell] = app.puzzle.selectedCells
      const spot = penStart ? { r: penStart.r, c: penStart.c } : cell && penSpot(cell, action.arg, app.puzzle.cols)
      if (spot) pressed = spot
      paintSelection()
    } else if (SELECTION_ACTS.includes(action?.type)) {
      if ((action.type === 'select' && app.puzzle.inGroup !== true) || !pen) pressed = null
      paintSelection()
    }
  }
  // A press on the board marks the cell under it until the pen says more, and one on the board outside every cell clears the mark. The press is only read,
  // and one a layer has claimed (pick mode, another script's edit mode: lib/press-claim.js) never reaches the puzzle, so it marks nothing.
  /** @param {PointerEvent} event */
  function onPress (event) {
    if (pressIsClaimed() || !Framework.app.svgRenderer.getElem().contains(event.target)) return
    const cell = cellUnder(event)
    pressed = cell ? cellMiddle(cell) : null
    pressTool = ownTool()
    paintSelection()
  }
  function forgetPress () {
    pressed = null
    paintSelection()
  }
  // A change of tool drops the press; a tool a held key puts on for the moment, and the way back from it, do not.
  function onToolChange () {
    if (app.prevTool !== undefined || ownTool() === pressTool) return
    forgetPress()
  }
  const onSelectionAct = highlight.bind(onAct, () => stopSelection())
  const onBoardPress = highlight.bind(onPress, () => stopSelection())
  const onToolEnter = highlight.bind(onToolChange, () => stopSelection())
  const onPuzzleLoaded = highlight.bind(forgetPress, () => stopSelection())
  const PRESS_OPTIONS = { capture: true, passive: true }
  function startSelection () {
    if (!following) {
      app.puzzle.on('act', onSelectionAct)
      app.puzzle.on('progressloaded', onPuzzleLoaded)
      app.on('tool-handleToolEnter', onToolEnter)
      window.addEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = true
    }
    paintSelection()
  }
  function stopSelection () {
    if (following) {
      app.puzzle.off('act', onSelectionAct)
      app.puzzle.off('progressloaded', onPuzzleLoaded)
      app.off('tool-handleToolEnter', onToolEnter)
      window.removeEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = false
    }
    pressed = null
    paintSelection()
  }

  /** @type {Rect | undefined} */
  let drawnExtent
  // A fit triggers no redraw, and a draw that changes nothing asks for none.
  /**
   * @param {SVGSVGElement} svg
   * @param {SVGGraphicsElement} group
   */
  function fitIfReaching (svg, group) {
    const box = group.getBBox()
    const extent = { x: rem(box.x), y: rem(box.y), width: rem(box.width), height: rem(box.height) }
    const { changed, refit } = fitDecision(drawnExtent, extent, svg.viewBox.baseVal)
    if (changed) drawnExtent = extent
    if (refit) refitBoard()
  }

  function paintLabels () {
    // Labels that were drawn and no longer are leave the board fitted around them: a draw refits for its own change, hiding draws nothing.
    const wasDrawn = Boolean(document.getElementById(GROUP_ID))
    labels.run(() => {
      if (!settings.show) return removeLabels()
      writeStyle(STYLE_ID, buildCss(settings, darkPage()))
      // A puzzle not loaded yet has no `currentPuzzle`; its `progressloaded` draws.
      if (app.puzzle.currentPuzzle) draw()
    })
    if (wasDrawn && !settings.show) refitBoard()
  }

  // The labels as `next` would have them, nothing saved: each step of a drag, and a dialog's draft. Painting `savedSettings` again undoes it.
  // The board goes back to the saved settings when a dialog or menu closes with a preview unsaved.
  function restoreSaved () { if (settings !== savedSettings) previewSettings(savedSettings) }

  /** @param {Settings} next */
  function previewSettings (next) {
    settings = next
    paintLabels()
    syncSelection()
  }

  const syncSelection = () => highlight.run(() => (settings.show && (settings.highlight || settings.nameSelected) && !labels.off ? startSelection() : stopSelection()))

  /** @param {Settings} next */
  function applySettings (next) {
    settings = next
    savedSettings = next
    paintLabels()
    syncSelection()
    button.run(() => { showButtonState(); buttonMenu.redraw() })
  }

  // SudokuPad fits the board to what it draws only on its own resize (docs/research/sudokupad-row-col-labels.md), so a change
  // to the labels' extent asks for one.
  const refitBoard = () => window.dispatchEvent(new window.Event('resize'))

  // Pick mode takes its presses in the capture phase on the window, stopped and default-prevented, so SudokuPad and the scripts see no press; the shared marker
  // (lib/press-claim.js) holds Pen Tool Extras' own window listeners back whichever script was installed first, as edit mode does in the scripts with a panel.
  const PICK_CLASS = `${CLASS_PREFIX}picking`
  const PICK_LINE_ID = `${CLASS_PREFIX}pick-line`
  const PICK_STYLE_ID = `${CLASS_PREFIX}pick-style`
  const SHADE_CLASS = `${CLASS_PREFIX}shade`
  const INK = '#1d1b26'
  const CANCEL_NOTE = 'Esc or a click elsewhere cancels.'
  /** @type {Record<string, { renumbers?: boolean, asks: string[], save: (cells: Cell[]) => void }>} */
  const PICKS = {
    pick: { renumbers: true, asks: [`Click the cell that is row 1, column 1. ${CANCEL_NOTE}`], save: ([cell]) => savePick(pickStore, currentPuzzleKey(), cell) },
    'pick-range': {
      asks: [`Click the first labelled cell. ${CANCEL_NOTE}`, `Click the last labelled cell. ${CANCEL_NOTE}`],
      save: ([one, other]) => saveLabelledRange(pickStore, currentPuzzleKey(), rangeOfCells(one, other))
    }
  }
  const PICK_CSS = [
    `html.${PICK_CLASS} ${BOARD_SELECTOR}, html.${PICK_CLASS} ${BOARD_SELECTOR} * { cursor: crosshair !important; }`,
    `#${PICK_LINE_ID} { ${NOTICE_BAR_CSS} background: #fff3bf; color: ${INK}; position: fixed; top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 100vw; box-sizing: border-box; z-index: 10000; pointer-events: none; padding: 6px 14px; }`,
    // The group's id outranks the bands' fill, a rule on every rect in it.
    `#${GROUP_ID} .${SHADE_CLASS} { fill: ${SUDOKUPAD_PURPLE}; fill-opacity: .3; stroke: ${SUDOKUPAD_PURPLE}; stroke-width: 3px; pointer-events: none; }`
  ].join('\n')
  /** @param {{ clientX: number, clientY: number }} event */
  function cellUnder (event) {
    const svg = Framework.app.svgRenderer.getElem()
    // A board with no screen matrix (not rendered) has no cell under the pointer.
    const toBoard = svg.getScreenCTM()?.inverse()
    if (!toBoard) return null
    const at = new window.DOMPoint(event.clientX, event.clientY).matrixTransform(toBoard)
    return cellAtPoint(at, app.puzzle, Framework.app.svgRenderer.constructor.CellSize)
  }

  /** @type {(() => void) | null} */
  let endPick = null
  /** @type {{ renumbers?: boolean, cells: Cell[], hover: Cell | null, line: HTMLElement } | null} */
  let picking = null

  function placeLine () {
    const labelBox = document.getElementById(GROUP_ID)?.getBoundingClientRect()
    if (!picking || !labelBox) return
    const { line } = picking
    line.style.left = `${Math.max(line.offsetWidth / 2, labelBox.left + labelBox.width / 2)}px`
    line.style.top = `${Math.max(0, labelBox.top - line.offsetHeight)}px`
  }

  // The fill of the cell under the pointer, or of the rectangle from the first cell pressed to it, in the labels' group, which a draw empties.
  function paintPick () {
    const group = document.getElementById(GROUP_ID)
    if (!picking || !group) return
    group.querySelector(`.${SHADE_CLASS}`)?.remove()
    const { cells: [first], hover } = picking
    const from = first ?? hover
    if (from) {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const { row1, col1, row2, col2 } = rangeOfCells(from, hover ?? from)
      const rect = document.createElementNS(SVG_NS, 'rect')
      rect.setAttribute('class', SHADE_CLASS)
      for (const [name, value] of Object.entries({ x: col1 * size, y: row1 * size, width: (col2 - col1 + 1) * size, height: (row2 - row1 + 1) * size })) rect.setAttribute(name, String(value))
      group.append(rect)
    }
  }

  /** @param {string} act */
  function startPick (act) {
    if (endPick) return
    const { asks, renumbers, save } = PICKS[act]
    /** @type {Cell[]} */
    const cells = []
    const releaseClaim = claimPress()
    document.documentElement.classList.add(PICK_CLASS)
    writeStyle(PICK_STYLE_ID, PICK_CSS)
    const line = document.createElement('div')
    line.id = PICK_LINE_ID
    line.textContent = asks[0]
    document.body.appendChild(line)
    picking = { renumbers, cells, hover: null, line }
    // Each frame: SudokuPad fits the board some time after a resize, and can move it without resizing it, which no observer reports.
    let frame = 0
    const follow = pick.bind(() => {
      placeLine()
      frame = window.requestAnimationFrame(follow)
    }, () => finish())
    const finish = () => {
      if (!picking) return
      picking = null
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerdown', onPickPress, true)
      window.removeEventListener('keydown', onKey, true)
      document.documentElement.classList.remove(PICK_CLASS)
      document.getElementById(PICK_STYLE_ID)?.remove()
      line.remove()
      releaseClaim()
      endPick = null
      // Takes the fill off and puts the numbers back on what is picked.
      labels.run(draw)
    }
    const onMove = pick.bind((event) => {
      const cell = cellUnder(event)
      if (!picking || (cell?.row === picking.hover?.row && cell?.col === picking.hover?.col)) return
      picking.hover = cell
      if (picking.renumbers) labels.run(draw)
      else paintPick()
    }, () => finish())
    const onPickPress = pick.bind((event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      // The press is dropped and pick mode over even when the pick fails; a press that is no cell ends it with nothing saved.
      let over = true
      try {
        const cell = event.button === PRIMARY_BUTTON ? cellUnder(event) : null
        if (!cell) return
        cells.push(cell)
        over = cells.length === asks.length
        if (over) save(cells)
        else line.textContent = asks[cells.length]
      } finally {
        // After the save, so the one draw that ends pick mode has it.
        if (over) finish()
        // A prevented `pointerdown` stops the press's `mousedown` and `mouseup` but not its `click`, which Pen Tool Extras' panel buttons act on.
        dropUntilPressEnds(['click'])
      }
    }, () => { finish() })
    /** @param {KeyboardEvent} event */
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      finish()
    }
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerdown', onPickPress, true)
    window.addEventListener('keydown', onKey, true)
    endPick = finish
    follow()
  }

  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const SIZE_ID = `${CLASS_PREFIX}size`
  const COLOR_ID = `${CLASS_PREFIX}color`
  const FRAME_SELECT_ID = `${CLASS_PREFIX}frame-select`
  const BAND_COLOR_ID = `${CLASS_PREFIX}band-color`
  const HIGHLIGHT_COLOR_ID = `${CLASS_PREFIX}highlight-color`
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the settings at startup (lib/settings-dialog.js).
  const savedStore = guard.storeFor(saved)
  const pickStore = guard.storeFor(pick)
  const snapshotSave = () => snapshotStore(savedStore, tableKeys(SETTING_ROWS), () => {
    const was = savedSettings
    return () => applySettings(was)
  })

  /**
   * @param {string} name
   * @param {string} text
   * @param {string} [hint]
   */
  const checkbox = (name, text, hint = '') => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-setting="${name}"><span>${text}${hint && `<small>${hint}</small>`}</span></label>`
  // The frame is a choice about Dark Page's look, so its row is there only while Dark Page is: with any page color, not only a dark one, since the saved choice
  // applies as soon as a dark one is picked.
  /** @param {boolean} hasDarkPage */
  const dialogBody = (hasDarkPage) => sizeRow(SIZE_ID, 'Size') + colorRow(COLOR_ID, 'color', 'Number color', 'Default color') + checkbox('bold', OPTION_NAMES.bold) + (hasDarkPage ? frameRow(FRAME_SELECT_ID) : '') +
    colorRow(BAND_COLOR_ID, 'band', 'Band color', 'Default color') + checkbox('highlight', OPTION_NAMES.highlight) + colorRow(HIGHLIGHT_COLOR_ID, 'highlightColor', 'Highlight color', 'Default color', 'Band tint shades the strip behind the numbers.') +
    checkbox('nameSelected', OPTION_NAMES.nameSelected) + checkbox('letters', OPTION_NAMES.letters, 'Rows and columns before 1 read A, B instead of -1, 0. A lone 0 stays 0.')

  // Only what changed in this tab is written, so a setting another tab saved since this one read them is not put back.
  /**
   * @param {Settings} next
   * @param {Set<string>} [forced] settings written whether changed or not
   */
  function saveAndApply (next, forced) {
    saveChangedSettings(savedStore, next, savedSettings, forced)
    applySettings(next)
  }

  function openDialog () {
    const draft = { ...savedSettings }
    // Restore defaults sets every setting the dialog shows, so a Save writes them all.
    const restored = new Set()
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: scriptVersion,
      detailsPage: 'adjustable-grid-labels.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changedRows(SETTING_ROWS, draft, savedSettings).length > 0 || restored.size > 0,
      onClosed: restoreSaved,
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => saveAndApply({ ...draft }, restored),
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(savedStore)),
        readers: READERS,
        upgrade: upgradedSides,
        apply: (values) => {
          const pasted = withPasted(SETTING_ROWS, savedSettings, values)
          saveAndApply(pasted, pastedNames(SETTING_ROWS, values))
          SETTING_ROWS.filter((row) => row.key in values).forEach((row) => {
            draft[row.name] = pasted[row.name]
            drawDraft[row.name]?.()
          })
          previewDraft()
        }
      },
      restore: () => {
        SETTING_ROWS.forEach((row) => {
          draft[row.name] = DEFAULT_SETTINGS[row.name]
          restored.add(row.name)
          drawDraft[row.name]?.()
        })
        previewDraft()
      }
    })
    if (!body) return
    body.innerHTML = dialogBody(darkPageColor() !== '')
    const previewDraft = () => previewSettings({ ...draft })
    /** @type {Record<string, () => void>} */
    const drawDraft = {
      size: () => drawControl(body, 'size', draft),
      color: () => drawControl(body, 'color', draft),
      // The unset highlight's swatch is its tint over the band.
      band: () => { drawControl(body, 'band', draft); drawDraft.highlightColor() },
      highlightColor: () => drawControl(body, 'highlightColor', draft),
      // The frame sets what the unset color and the unset highlight color show.
      frame: () => {
        const choice = /** @type {HTMLSelectElement | null} */ (body.querySelector('[data-setting="frame"]'))
        if (choice) choice.value = draft.frame
        drawDraft.color()
        drawDraft.highlightColor()
      },
      bold: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="bold"]')); box.checked = draft.bold },
      highlight: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="highlight"]')); box.checked = draft.highlight },
      nameSelected: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="nameSelected"]')); box.checked = draft.nameSelected },
      letters: () => { const box = /** @type {HTMLInputElement} */ (body.querySelector('[data-setting="letters"]')); box.checked = draft.letters }
    }
    SETTING_ROWS.forEach((row) => drawDraft[row.name]?.())
    body.addEventListener('click', settingsEntry.bind((event) => {
      const name = event.target.closest('[data-act^="default-"]')?.dataset.act.slice('default-'.length)
      if (!name) return
      draft[name] = DEFAULT_SETTINGS[name]
      drawDraft[name]()
      previewDraft()
    }))
    // `input` fires while the slider moves.
    body.addEventListener('input', settingsEntry.bind((event) => {
      const name = event.target.dataset.setting
      if (!name) return
      draft[name] = controlValue(event.target)
      drawDraft[name]?.()
      previewDraft()
    }))
  }

  // What a control shows for `values`; the menu's Color has no readout and no Default button. A color's input shows the color the board has, which one with no
  // hex of its own takes from the default or the page (the numbers) or mixes with the band under it (the highlight).
  /** @type {Record<string, (values: Settings) => { value: string, readout: string, unset: boolean }>} */
  const COLOR_SHOWN = {
    color: (values) => ({ value: chosenHex(values.color) || unchosenColor(values), readout: chosenHex(values.color) || (values.color === QUIET_COLOR ? 'default' : 'page text color'), unset: values.color === DEFAULT_SETTINGS.color }),
    band: (values) => ({ value: values.band, readout: values.band === DEFAULT_SETTINGS.band ? 'default' : values.band, unset: values.band === DEFAULT_SETTINGS.band }),
    highlightColor: (values) => ({ value: shownHighlight(values, darkPage(), darkPageColor()), readout: values.highlightColor || 'band tint', unset: !values.highlightColor })
  }
  /**
   * @param {HTMLElement} root
   * @param {string} name
   * @param {Settings} values
   */
  function drawControl (root, name, values) {
    const field = /** @type {HTMLInputElement} */ (root.querySelector(`[data-setting="${name}"]`))
    const readout = root.querySelector(`[data-readout="${name}"]`)
    if (name === 'size') {
      field.value = String(values.size)
      readout.textContent = `${values.size}%`
    } else {
      const shown = COLOR_SHOWN[name](values)
      field.value = shown.value
      if (readout) readout.textContent = shown.readout
      const unset = /** @type {HTMLButtonElement | null} */ (root.querySelector(`[data-act="default-${name}"]`))
      if (unset) unset.disabled = shown.unset
    }
  }
  /** @param {HTMLInputElement} target */
  const controlValue = (target) => (target.dataset.setting === 'size' ? Number(target.value) : target.type === 'checkbox' ? target.checked : target.value)

  // The numbers' color while no hex is chosen, as the labels compute it: the default's own, else the page's text color.
  // A body color that does not parse reads as black, the browser's own default.
  /** @param {Settings} values */
  const unchosenColor = (values) => {
    const fixed = fixedNumbers(values, darkPage())
    if (fixed) return fixed
    const rgb = parseColor(window.getComputedStyle(document.body).color)
    return rgb ? toHex(rgb) : '#000000'
  }

  /** @param {Reset['forget']} forget */
  function resetSaved (forget) {
    pick.run(() => forget(pickStore, currentPuzzleKey()))
    labels.run(() => { if (app.puzzle.currentPuzzle) draw() })
  }

  const PRESSED_CLASS = `${CLASS_PREFIX}pressed`
  const BUTTON_STYLE_ID = `${CLASS_PREFIX}button-style`
  const BOTTOM_ROW_STYLE_ID = `${CLASS_PREFIX}row`
  const BUTTON_CSS = [
    `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
    arrowMenuCss(ARROW, MENU),
    `${MENU} { min-width: 240px; }`,
    `${MENU} .${CLASS_PREFIX}menu-title { padding: 8px 8px 4px 6px; font: 600 12px/1 sans-serif; color: ${MENU_MUTED}; }`,
    `${MENU} .${CLASS_PREFIX}menu-title:first-child { padding-top: 2px; }`,
    `${MENU} button { ${MENU_ROW_CSS}; box-sizing: border-box; width: 100%; min-width: 0; margin: 0; border: none; background: none; box-shadow: none; color: inherit; font: inherit; justify-content: flex-start; text-align: left; white-space: nowrap; cursor: pointer; }`,
    `${MENU} button:not(:disabled):hover, ${MENU} .${CLASS_PREFIX}line:not(.${CLASS_PREFIX}line-off):hover { background: ${MENU_HOVER_FILL}; }`,
    `${MENU} button:disabled { opacity: .45; cursor: default; }`,
    `${MENU} [role="menuitemradio"]::before { content: ''; flex: none; box-sizing: border-box; width: 12px; height: 12px; border: 2px solid ${SUDOKUPAD_PURPLE}; border-radius: 50%; }`,
    `${MENU} [role="menuitemradio"][aria-checked="true"] { background: ${MENU_ACTIVE_FILL}; color: ${MENU_ACTIVE_INK}; font-weight: 600; }`,
    `${MENU} [role="menuitemradio"][aria-checked="true"]::before { background: radial-gradient(${SUDOKUPAD_PURPLE} 40%, #fff 45%); }`,
    // The line takes the tint under the pointer, so a row and its reset read as one row. Only its buttons take the pointer, so the empty box of a row with no reset gives no tint.
    // No `:has()` on the line: beside another script's it made the browser restyle much of the page for every mark a big board drew.
    `${MENU} .${CLASS_PREFIX}line { display: flex; border-radius: 6px; pointer-events: none; }`,
    `${MENU} .${CLASS_PREFIX}line button { pointer-events: auto; }`,
    `${MENU} .${CLASS_PREFIX}line button:hover { background: none; }`,
    `${MENU} .${CLASS_PREFIX}line button:first-child { flex: 1; width: auto; padding-right: 0; }`,
    `${MENU} .${CLASS_PREFIX}value { margin-left: auto; padding-left: 8px; font-size: 13px; color: ${MENU_MUTED}; }`,
    `${MENU} .${CLASS_PREFIX}line .${CLASS_PREFIX}reset { flex: none; width: ${MIN_TARGET_PX}px; padding: 0; justify-content: center; color: ${SUDOKUPAD_PURPLE}; }`,
    `${MENU} .${ROW_CLASS} { ${MENU_ROW_CSS}; height: 30px; margin: 0; font: inherit; color: inherit; }`,
    `${MENU} label.${ROW_CLASS} { cursor: pointer; }`,
    ...sliderCss({ sliderRow: MENU_SLIDER_ROW, wedgeSlider: MENU_SIZE_ID }),
    `${MENU} .${MENU_SLIDER_ROW} { flex: 1; min-width: 110px; }`,
    `${MENU} .${ROW_CLASS} output { flex: none; min-width: 2.8em; font-size: 12px; color: ${MENU_MUTED}; white-space: nowrap; }`,
    `${MENU} .${ROW_CLASS} input[type=color] { flex: none; width: 18px; height: 18px; margin: 0; padding: 0; cursor: pointer; }`,
    `${MENU} button.${CLASS_PREFIX}more { ${MENU_FOOT_CSS}; height: auto; }`
  ].join('\n')

  const buttonOffNote = () => guard.offNote([labels])

  const showButtonState = () => {
    const element = /** @type {HTMLElement | null} */ (document.querySelector(BUTTON))
    if (!element) return
    const offNote = buttonOffNote()
    showButtonSwitch(element, offNote === null && Boolean(settings.show))
    if (offNote === null) element.setAttribute('aria-pressed', String(settings.show))
    else element.removeAttribute('aria-pressed')
    nameToolButton(element, buttonLabel(settings.show), offNote)
    element.style.setProperty(ICON_INK_VAR, darkPage() ? ICON_INK_ON_DARK : ICON_INK)
  }

  // Read as the labels read it (`draw`), so a row says what the board shows: a failure in a saved value costs the pick, one in SudokuPad's rule the labels.
  const menuNumbering = () => labels.run(() => {
    // A puzzle not loaded yet has no rule to name.
    if (!app.puzzle.currentPuzzle) return
    const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()))
    const range = pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey()))
    return numberingOf(app.puzzle, app.puzzle.getMinMaxRC(), { picked, range, letters: savedSettings.letters })
  })

  const menuMarkup = () => renderMenu(savedSettings, { numbering: menuNumbering(), pickOff: pick.off || labels.off, more: !settingsEntry.off })

  // The Look controls are drawn from the saved values. A key step on the slider saves, and the redraw keeps its focus for the next step.
  /** @param {HTMLElement} menu */
  function drawMenu (menu) {
    const focused = /** @type {HTMLElement | null} */ (menu.querySelector(':focus'))?.dataset.setting
    menu.innerHTML = menuMarkup()
    for (const name of ['size', 'color']) drawControl(menu, name, savedSettings)
    if (focused) /** @type {HTMLElement | null} */ (menu.querySelector(`[data-setting="${focused}"]`))?.focus()
  }

  /** @param {Partial<Settings>} changes */
  const changeSettings = (changes) => saveAndApply({ ...savedSettings, ...changes })

  /** @type {Record<string, Reset>} */
  const RESETS = { reset: { forget: forgetPick, row: 'pick' }, 'reset-range': { forget: forgetLabelledRange, row: 'pick-range' } }

  // The reset goes with the value it resets, so the keyboard's focus moves to its row.
  /**
   * @param {HTMLElement} item
   * @param {Reset} reset
   */
  function resetFromMenu (item, { forget, row }) {
    const focused = document.activeElement === item
    resetSaved(forget)
    buttonMenu.redraw()
    if (focused) /** @type {HTMLElement | null} */ (document.querySelector(`${MENU} [data-act="${row}"]`))?.focus()
  }

  /** @param {HTMLElement} item */
  function menuAct (item) {
    const { act, sides } = item.dataset
    if (act === 'sides') changeSettings({ sides: Number(sides) })
    else if (RESETS[act]) resetFromMenu(item, RESETS[act])
    else if (act === 'pick' || act === 'pick-range') {
      buttonMenu.close()
      pick.run(() => startPick(act))
    } else {
      buttonMenu.close()
      settingsEntry.run(openDialog)
    }
  }

  const buttonMenu = arrowMenu({
    feature: button,
    button: BUTTON,
    arrow: ARROW,
    menu: MENU,
    pressedClass: PRESSED_CLASS,
    press: () => { if (buttonOffNote() === null) changeSettings({ show: !savedSettings.show }) },
    draw: drawMenu,
    act: menuAct,
    // A close with no `change` puts the board back as saved.
    closed: restoreSaved
  })

  // The Look controls: each step shows at once (`input`) and one `change` saves it, on a drag's release or a key step.
  function listenForMenuControls () {
    /** @param {{ target: HTMLElement }} event */
    const nameOf = (event) => event.target.closest?.(MENU) && event.target.dataset.setting
    document.addEventListener('input', button.bind((event) => {
      const name = nameOf(event)
      if (!name) return
      previewSettings({ ...settings, [name]: controlValue(event.target) })
      drawControl(document.querySelector(MENU), name, settings)
    }))
    document.addEventListener('change', button.bind((event) => {
      const name = nameOf(event)
      if (name) changeSettings({ [name]: controlValue(event.target) })
    }))
  }

  function installButton () {
    writeStyle(BOTTOM_ROW_STYLE_ID, BOTTOM_ROW_CSS)
    writeStyle(BUTTON_STYLE_ID, BUTTON_CSS)
    installSliderGuards(`.${MENU_SLIDER_ROW}`)
    installBottomRowButton(Framework, app, { name: BUTTON_NAME, title: buttonLabel(settings.show), content: iconHtml() })
    showButtonState()
  }

  /** @param {SudokuPadApp} startedApp */
  const start = (startedApp) => {
    app = startedApp
    const read = saved.run(() => {
      // The upgrade writes; a SudokuPad that cannot still has its saved settings read.
      if (typeof Framework.setData === 'function' && typeof Framework.removeData === 'function') upgradeSaved(savedStore)
      return readSettings(savedStore)
    }, () => DEFAULT_SETTINGS)
    labels.run(() => {
      // Every puzzle load, a change in the tab included, ends with `progressloaded`, after SudokuPad's `clearAllLayers` has emptied the
      // group (docs/research/sudokupad-row-col-labels.md), with saved progress or none.
      app.puzzle.on('progressloaded', labels.bind(draw))
      // A Restart and a Screenshot's Blank Puzzle send `start` and no `progressloaded`. SudokuPad's emoji replacement copies every non-empty `text` of the board at a
      // `start` and puts the copies back by position at the next one, so a label drawn after the digits takes the place of a digit that has gone (SudokuPad's own
      // fault, worked around here; #2041). Its handler runs first, so a draw in a microtask lays the labels over what it put back.
      app.puzzle.on('start', labels.bind(() => queueMicrotask(labels.bind(draw))))
    })
    // A puzzle opened keeps its pick and its range among the newest 50.
    pick.run(() => app.puzzle.on('progressloaded', pick.bind(() => {
      const picked = loadPick(pickStore, currentPuzzleKey())
      if (picked) savePick(pickStore, currentPuzzleKey(), picked)
      const range = loadLabelledRange(pickStore, currentPuzzleKey())
      if (range) saveLabelledRange(pickStore, currentPuzzleKey(), range)
    })))
    applySettings(read)
    addSettingsEntry(dialogs, settingsEntry, { name: 'adjustablegridlabels', content: SCRIPT_NAME, open: openDialog })
    button.run(() => {
      installButton(); buttonMenu.listen(); listenForMenuControls()
      guard.onOff(button, () => { showButtonState(); buttonMenu.redraw() })
    })
    // Dark Page can turn on, off or change its color while the page is open; the labels and the button's icon follow. One watch for both,
    // set up under the button when the labels are off.
    const followDarkPage = () => {
      darkNow = darkPage()
      watchPageStyles(() => {
        // Guarded by whichever feature still runs, so one turning off leaves the other following.
        const dark = (labels.off ? button : labels).run(darkPage, () => darkNow)
        if (dark === darkNow) return
        darkNow = dark
        paintLabels()
        button.run(showButtonState)
      }, { attributes: true })
    }
    labels.run(followDarkPage)
    if (labels.off) button.run(followDarkPage)
  }
  Object.assign(skips, { removeLabels, stopSelection, endPick: () => endPick?.(), closeButtonMenu: () => buttonMenu.close() })
  guard.start(start)
}
