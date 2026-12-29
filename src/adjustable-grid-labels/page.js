import { arrowMenuCss, MENU_ROW_CSS, MENU_MUTED, MENU_ACTIVE_FILL, MENU_ACTIVE_INK, MENU_HOVER_FILL, MENU_FOOT_CSS, arrowMenu } from '../../lib/arrow-menu.js'
import { BOTTOM_ROW_CSS, installBottomRowButton } from '../../lib/bottom-row.js'
import { showButtonSwitch } from '../../lib/button-switch.js'
import { inkReader } from './ink.js'
import { createDialog, drawControl, controlValue } from './dialog.js'
import { createPickMode } from './pick.js'
import { createSelection } from './selection.js'
import { nameToolButton } from '../../lib/off-button.js'
import { boxAround } from '../../lib/box-around.js'
import { rem, MIN_TARGET_PX, writeStyle } from '../../lib/basics.js'
import { PRESS_LAYER, addSettingsEntry } from '../../lib/settings-dialog.js'
import { watchPageStyles } from '../../lib/page-style-watch.js'
import { installSliderGuards, sliderCss } from '../../lib/slider-row.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { darkPage, labelGroup, numberGroup, drawnBoxes, halfOuterBorder, measuredWithoutOwn, screenshotRule } from './board.js'
import { sideLabels, labelPlacements, BAND_PER_FONT, bandRects, fitDecision, bandRuns, BOARD_SELECTOR, FRAME_ID, frameHole, lightArea, pairedReach, r1c1For, labelledRangeIn, numberingOf, cellAtPoint } from './labels.js'
import { FRAMED_CLASS, RUN_CLASS, darkFrame, buildCss, BUTTON_NAME, BUTTON, MENU, ARROW, MENU_SIZE_ID, ROW_CLASS, MENU_SLIDER_ROW, renderMenu, buttonLabel, ICON_INK_VAR, ICON_INK, ICON_INK_ON_DARK, iconHtml } from './look.js'
import { SCRIPT_NAME, CLASS_PREFIX, STYLE_ID, GROUP_ID, NUMBERS_ID, R1C1_ROW_ATTR, R1C1_COL_ATTR, SVG_NS } from './names.js'
import { loadPick, savePick, forgetPick, loadLabelledRange, saveLabelledRange, forgetLabelledRange, sidesOn, DEFAULT_SETTINGS, readSettings, saveChangedSettings, upgradeSaved } from './saved.js'
/** @typedef {import('./labels.js').Cell} Cell */
/** @typedef {import('./labels.js').Rect} Rect */
/** @typedef {import('./labels.js').Band} Band */
/** @typedef {import('./labels.js').Labels} Labels */
/** @typedef {typeof DEFAULT_SETTINGS} Settings */
/** @typedef {{ forget: (store: Store, puzzle: string) => void, row: string }} Reset */

// Starts the script on a SudokuPad page: `guard` is the entry's. Each feature is handed what its failure undoes, beside the code that draws it.
/**
 * @param {Guard} guard
 * @param {{ version: string }} entry
 */
export function runPage (guard, { version: scriptVersion }) {
  const { saved, labels, trim, settings: settingsEntry, pick, button, highlight } = guard.features
  // The dark state `followDarkPage` keeps, read once before it first runs. Only the cell click's selection fill reads it, since a click is the one hot path; a draw
  // or a dialog open reads the page itself.
  /** @type {boolean | null} */
  let darkNow = null
  const isDark = () => (darkNow ??= darkPage())
  // Kept apart from the frame: a puzzle load empties the board of its elements and leaves the text between them.
  /** @type {Text | undefined} */
  let frameBreak
  const removeFrame = () => {
    frameBreak?.remove()
    document.getElementById(FRAME_ID)?.remove()
  }
  const removeLabels = () => {
    for (const id of [GROUP_ID, NUMBERS_ID]) document.getElementById(id)?.remove()
    removeFrame()
    document.querySelector(BOARD_SELECTOR)?.classList.remove(FRAMED_CLASS)
    document.getElementById(STYLE_ID)?.remove()
    // The next draw measures against a board fitted without labels.
    drawnExtent = undefined
    bareView = undefined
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
   * @param {Rect | null} light where the board stays light under Dark Page; null on a normal page
   */
  function drawFrame (svg, light) {
    removeFrame()
    svg.classList.toggle(FRAMED_CLASS, light !== null)
    if (light === null) return
    const frame = document.createElementNS(SVG_NS, 'rect')
    frame.id = FRAME_ID
    for (const [name, value] of Object.entries(light)) frame.setAttribute(name, String(value))
    frameBreak ??= document.createTextNode('\n')
    // SudokuPad's Screenshot adds the page's setting classes (No Grid's among them) to the last attribute on the first line of the copied board, which must be the root's, not the frame's.
    svg.prepend(frameBreak, frame)
  }

  function draw () {
    if (!settings.show) return
    const { rows, cols } = app.puzzle
    if (!Number.isInteger(rows) || !Number.isInteger(cols)) throw new Error(`SudokuPad's puzzle has no grid size: ${rows} by ${cols}`)
    const renderer = Framework.app.svgRenderer
    const picked = pick.run(() => loadPick(pickStore, currentPuzzleKey()))
    const r1c1 = r1c1For(app.puzzle.getMinMaxRC(), picked, { rows, cols })
    // In pick mode the numbers count from the cell under the pointer; the attributes below keep what is picked.
    const counted = pickMode.countFrom() ?? r1c1
    const labelling = { letters: settings.letters, range: labelledRangeIn(pick.run(() => loadLabelledRange(pickStore, currentPuzzleKey())), { rows, cols }) }
    drawnLabels = sideLabels({ rows, cols }, counted, labelling)
    const svg = renderer.getElem()
    watchForPicture()
    const group = labelGroup(svg)
    const numbers = numberGroup(svg)
    // A load in the tab empties the board and fits it with no labels (#2042), so a group with nothing in it is a board fitted around none: the extent drawn last no longer holds.
    if (group.childElementCount === 0) {
      drawnExtent = undefined
      const { x, y, width, height } = svg.viewBox.baseVal
      bareView = { x, y, width, height }
    }
    const reach = pairedReach(drawnBoxes(svg, { rows, cols }, renderer.constructor.CellSize), { rows, cols }, renderer.constructor.CellSize)
    // A label in the numbers' group takes that group's font rule, which is what the ink is measured in.
    const probe = document.createElementNS(SVG_NS, 'text')
    numbers.replaceChildren(probe)
    const inkOf = inkReader(probe)
    const cellSize = renderer.constructor.CellSize
    const band = BAND_PER_FONT * Number.parseFloat(window.getComputedStyle(probe).fontSize)
    const sides = sidesOn(settings.sides)
    const onDarkPage = darkPage()
    const onLightFrame = onDarkPage && !darkFrame(settings, onDarkPage)
    labelBands = bandRects({ rows, cols }, cellSize, sides, band, reach, halfOuterBorder(svg), onLightFrame)
    const bands = labelBands.map(({ side, ...box }) => {
      const rect = document.createElementNS(SVG_NS, 'rect')
      Object.entries(box).forEach(([name, value]) => rect.setAttribute(name, String(value)))
      return rect
    })
    // Under a Light frame the box past the light area is the page's color, so no band runs on into it.
    const runs = (onLightFrame ? [] : bandRuns(labelBands)).map(({ side, flood, ...ends }) => {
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
    // In `defs`, which no box counts; with all four sides on, or under a Light frame, there are no runs and no `defs`.
    const defs = runs.length > 0 ? [document.createElementNS(SVG_NS, 'defs')] : []
    defs.forEach((element) => element.append(...runs.map(({ filter }) => filter)))
    group.replaceChildren(screenshotRule(), ...defs, ...runs.map(({ run }) => run), ...bands)
    numbers.replaceChildren(...labelPlacements(drawnLabels, cellSize, labelBands, inkOf).map(({ text, x, y }) => {
      const label = document.createElementNS(SVG_NS, 'text')
      label.setAttribute('x', /** @type {any} */ (x))
      label.setAttribute('y', String(y))
      // Styles, since SudokuPad's own CSS for the board's text outranks a `text-anchor` attribute.
      label.style.textAnchor = 'start'
      label.style.dominantBaseline = 'alphabetic'
      label.textContent = text
      return label
    }))
    const light = onLightFrame ? lightArea({ rows, cols }, cellSize, labelBands, reach) : frameHole({ rows, cols }, cellSize, reach)
    drawFrame(svg, onDarkPage ? light : null)
    group.setAttribute(R1C1_ROW_ATTR, r1c1.row)
    group.setAttribute(R1C1_COL_ATTR, r1c1.col)
    fitIfReaching(svg, [group, numbers])
    // After the fit, which reads the groups' extent: the selection highlight and the corner name are inside them too.
    highlight.run(selection.paint)
    pick.run(pickMode.paint)
  }

  // SudokuPad adds a background picture once it has fetched it, after the labels are drawn, and its Hide Background Image takes it off or puts it back: either draws the labels again, outside what is there now.
  const isPicture = (/** @type {Node} */ node) => node.nodeName === 'image'
  const pictures = new window.MutationObserver(labels.bind((records) => {
    const changed = records.flatMap((/** @type {MutationRecord} */ { addedNodes, removedNodes }) => [...addedNodes, ...removedNodes]).filter(isPicture)
    if (changed.length === 0) return
    changed.forEach(framePicture)
    draw()
  }))
  // SudokuPad makes a picture as big as the board's box is when it asks for it. Shown again after Hide Background Image, that box holds the labels, and the picture would push them out by their own room: it gets the
  // box without them, as at a puzzle's opening.
  /** @param {Element} picture */
  function framePicture (picture) {
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((name) => Number(picture.getAttribute(name)))
    if (bareView && (x < bareView.x || y < bareView.y || x + width > bareView.x + bareView.width || y + height > bareView.y + bareView.height)) {
      for (const [name, value] of Object.entries(bareView)) picture.setAttribute(name, String(value))
    }
  }
  // The puzzle may choose the picture's layer.
  function watchForPicture () {
    const layer = document.getElementById(app.puzzle.currentPuzzle?.metadata?.bgimagetarget || 'background')
    if (layer) pictures.observe(layer, { childList: true })
  }

  // The board's box as SudokuPad fitted it with no labels.
  /** @type {Rect | undefined} */
  let bareView
  /** @type {Rect | undefined} */
  let drawnExtent
  // A fit triggers no redraw, and a draw that changes nothing asks for none.
  /**
   * @param {SVGSVGElement} svg
   * @param {SVGGraphicsElement[]} groups
   */
  function fitIfReaching (svg, groups) {
    // A group with nothing in it (no side has a number to show) has a box at the board's corner, which is no extent.
    const box = boxAround(groups.filter((group) => group.childElementCount > 0).map((group) => group.getBBox()))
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

  const syncSelection = () => highlight.run(() => (settings.show && (settings.highlight || settings.nameSelected) && !labels.off ? selection.start() : selection.stop()))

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

  /** @param {{ clientX: number, clientY: number }} event */
  function cellUnder (event) {
    const svg = Framework.app.svgRenderer.getElem()
    // A board with no screen matrix (not rendered) has no cell under the pointer.
    const toBoard = svg.getScreenCTM()?.inverse()
    if (!toBoard) return null
    const at = new window.DOMPoint(event.clientX, event.clientY).matrixTransform(toBoard)
    return cellAtPoint(at, app.puzzle, Framework.app.svgRenderer.constructor.CellSize)
  }

  // Save and Copy go through the store of the feature that reads the settings at startup (lib/settings-dialog.js).
  const savedStore = guard.storeFor(saved)
  const pickStore = guard.storeFor(pick)
  const selection = createSelection({ feature: highlight, app: () => app, settings: () => settings, bands: () => labelBands, drawnLabels: () => drawnLabels, isDark, cellUnder })
  const pickMode = createPickMode({ feature: pick, store: pickStore, cellUnder, redraw: () => labels.run(draw) })
  const { open: openDialog, dialogs } = createDialog({ guard, version: scriptVersion, settingsEntry, saved, store: savedStore, current: () => savedSettings, apply: applySettings, preview: previewSettings, restoreSaved })

  // Only what changed in this tab is written, so a setting another tab saved since this one read them is not put back.
  /**
   * @param {Settings} next
   * @param {Set<string>} [forced] settings written whether changed or not
   */
  function saveAndApply (next, forced) {
    saveChangedSettings(savedStore, next, savedSettings, forced)
    applySettings(next)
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
      pick.run(() => pickMode.start(act))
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
      // groups (docs/research/sudokupad-row-col-labels.md), with saved progress or none.
      app.puzzle.on('progressloaded', labels.bind(draw))
      // A Restart and a Screenshot's Blank Puzzle send `start` and no `progressloaded`. SudokuPad's emoji replacement copies every non-empty `text` of the board at a
      // `start` and puts the copies back by position at the next one, so a label drawn after the digits takes the place of a digit that has gone (SudokuPad's own
      // fault, worked around here; #2041). Its handler runs first, so a draw in a microtask lays the labels over what it put back.
      app.puzzle.on('start', labels.bind(() => queueMicrotask(labels.bind(draw))))
    })
    trim.run(() => trim.wrap(app.svgRenderer, 'getContentBounds', function (stock, ...args) {
      return measuredWithoutOwn(this.getElem(), () => stock(...args))
    }))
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
  labels.onSkip(() => { removeLabels(); selection.stop() })
  pick.onSkip(pickMode.end)
  button.onSkip(() => buttonMenu.close())
  highlight.onSkip(selection.stop)
  guard.start(start)
}
