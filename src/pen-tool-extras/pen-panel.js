/* global ToolPen */
/** @typedef {import('./runtime.js').Runtime} Runtime */
import { sliderKeyHold } from '../../lib/panel.js'
import { installSliderGuards } from '../../lib/slider-row.js'
import { redrawArrowLines } from './line-tools.js'
import { LINE_MODE_BUTTON, LINE_MODE_KEY, LINE_MODE_PULLDOWN, OPACITY_SLIDER, PEN_PANEL, SETTINGS_BUTTON, SLIDERS, THICKNESS_SLIDER, TRAY_CLASS, controlButtonsSelector, nextLineMode, normalizeLineMode, renderLineModeButton, renderPanelSliders, renderSettingsButton } from './panel-view.js'
import { PAGE_BUTTON } from './page-look.js'
import { removePageButtons, syncPageButton } from './pen-pages.js'
import { heldThicknessStep, thicknessKeyDirection, thicknessKeyStep } from './pen-values.js'

/** @param {Runtime} runtime */
export function adoptArrowSpacing (runtime) {
  redrawArrowLines(runtime)
  syncPenPanel(runtime)
}

/** @param {Runtime} runtime */
export function adoptThickness (runtime) {
  redrawArrowLines(runtime)
  document.querySelectorAll(`#${THICKNESS_SLIDER}`).forEach((/** @type {HTMLInputElement} */ el) => { el.value = runtime.inForce.thickness })
}

/** @param {Runtime} runtime */
export function adoptOpacity (runtime) {
  document.querySelectorAll(`#${OPACITY_SLIDER}`).forEach((/** @type {HTMLInputElement} */ el) => { el.value = runtime.inForce.opacity })
}

// The saved mode: SudokuPad's pen tool holds its default until it first opens and reads the saved mode then.
// Read once and kept: with the pulldown hidden only the panel's button changes it, and the page's mutation watcher asks on every change to the page.
/** @type {WeakMap<Runtime, string>} */
const lineModes = new WeakMap()

/** @param {Runtime} runtime */
function currentLineMode (runtime) {
  if (!lineModes.has(runtime)) lineModes.set(runtime, normalizeLineMode(runtime.savedData.getData(LINE_MODE_KEY)))
  return lineModes.get(runtime)
}

// Rewritten only when its mode changed: see syncPageButton (pen-pages.js).
/**
 * @param {Runtime} runtime
 * @param {Element} pulldown
 */
function syncLineModeButton (runtime, pulldown) {
  const lineMode = currentLineMode(runtime)
  const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${LINE_MODE_BUTTON}`))
  if (button && button.dataset.mode === lineMode) return
  button?.remove()
  pulldown.insertAdjacentHTML('afterend', renderLineModeButton(lineMode))
}

/**
 * @param {Element} pulldown
 * @param {string} selector
 * @param {string} markup
 */
function syncPart (pulldown, selector, markup) {
  if (!document.querySelector(selector)) pulldown.insertAdjacentHTML('afterend', markup)
}

// Saved where SudokuPad saves it, so its hidden pulldown, when the pen tool is on, shows it too.
/**
 * @param {Runtime} runtime
 * @param {string} lineMode
 */
function applyLineMode (runtime, lineMode) {
  const { savedData } = runtime
  ToolPen.tool.lineMode = lineMode
  lineModes.set(runtime, lineMode)
  savedData.setData(LINE_MODE_KEY, lineMode)
  const select = /** @type {HTMLSelectElement | null} */ (document.querySelector(`${LINE_MODE_PULLDOWN} select`))
  if (select) select.value = lineMode
  syncPenPanel(runtime)
}

/** @param {Runtime} runtime */
export function adoptShow (runtime) {
  document.querySelectorAll(`.${SLIDERS}`).forEach((el) => el.remove())
  syncPenPanel(runtime)
}

// A panel slider changes no cell, so nothing goes on the undo stack or in the replay.
/**
 * @param {Runtime} runtime
 * @param {HTMLInputElement} input
 * @param {(draft: Record<string, any>) => void} onSave
 */
function saveSlider (runtime, input, onSave) {
  const name = input.id === THICKNESS_SLIDER ? 'thickness' : 'opacity'
  onSave({ ...runtime.inForce, [name]: Number(input.value) })
}

// The panel may be up for a moment without a line mode pulldown, since SudokuPad builds it in steps.
const PANEL_CHECK_MS = 1000

const PANEL_MISSES = 2

const TAP_CLICK_MS = 1000

/** @type {number | ReturnType<typeof setTimeout> | null} */
let panelCheck = null

// A panel with no pulldown, whose row the controls take, means SudokuPad renamed the element, so the row is not ours. The step is skipped only when the pen tool is still current and the pulldown is still missing on PANEL_MISSES looks in a row, PANEL_CHECK_MS apart.
const panelWithoutPulldown = () => Framework.app.tool === 'pen' && Boolean(document.querySelector(PEN_PANEL)) && !document.querySelector(LINE_MODE_PULLDOWN)

/**
 * @param {Runtime} runtime
 * @param {number} [misses]
 */
function checkPanelRow (runtime, misses = 0) {
  const { steps } = runtime
  if (panelCheck !== null || !document.querySelector(PEN_PANEL)) return
  panelCheck = setTimeout(steps.penPanel.bind(() => {
    panelCheck = null
    if (!panelWithoutPulldown()) return
    if (misses + 1 >= PANEL_MISSES) steps.penPanel.skip('the pen tool panel has no .penlinemode')
    else checkPanelRow(runtime, misses + 1)
  }), PANEL_CHECK_MS)
}

// SudokuPad builds `.penlinemode` each time the pen tool is turned on and removes it when another tool is; the panel's controls are added beside it and go with it.
// It is hidden, not removed, so SudokuPad's own handlers keep their element. Safe to run any number of times.
/** @param {Runtime} runtime */
export function syncPenPanel (runtime) {
  const { steps } = runtime
  steps.penPanel.run(() => {
    const pulldown = document.querySelector(LINE_MODE_PULLDOWN)
    if (!pulldown) {
      checkPanelRow(runtime)
      return removePanelParts()
    }
    const markup = renderPanelSliders(runtime.inForce.thickness, runtime.inForce.opacity, runtime.inForce.show)
    const sliders = document.querySelector(`.${SLIDERS}`)
    if (!markup && sliders) sliders.remove()
    if (markup) syncPart(pulldown, `.${SLIDERS}`, markup)
    syncPart(pulldown, `.${TRAY_CLASS}`, `<div class="${TRAY_CLASS}"></div>`)
    // With the settings dialog off the button would do nothing, so it is left out, as Text Anywhere leaves its gear out; the settings step's `onSkip` runs this for one already in.
    if (steps.settings.off) document.querySelectorAll(`.${SETTINGS_BUTTON}`).forEach((el) => el.remove())
    else syncPart(pulldown, `.${SETTINGS_BUTTON}`, renderSettingsButton())
    syncLineModeButton(runtime, pulldown)
    syncPageButton(runtime, pulldown)
  }, removePanelParts)
}

const OWN_PARTS = `.${SLIDERS}, .${LINE_MODE_BUTTON}, .${SETTINGS_BUTTON}, .${TRAY_CLASS}, .${PAGE_BUTTON}`

function removePanelParts () {
  document.querySelectorAll(OWN_PARTS).forEach((el) => el.remove())
  removePageButtons()
}

/**
 * @param {Runtime} runtime
 * @param {{ onSave: (draft: Record<string, any>) => void, onOpenSettings: () => void }} callbacks
 */
export function installPenPanel (runtime, { onSave, onOpenSettings }) {
  const { steps } = runtime
  document.addEventListener('input', steps.penPanel.bind((event) => {
    const target = /** @type {HTMLInputElement} */ (event.target)
    if (target.matches(`.${SLIDERS} input`)) saveSlider(runtime, target, onSave)
  }))
  // A hidden Thickness slider leaves the keys unused, since a step with nothing to show it on would look like a bug. SudokuPad does not ask a tool for keys while a dialog
  // is open, and a step behind this script's own dialog would be undone by its Save, which writes the settings it opened with.
  // The + of Shift+= arrives with Shift already held, which has switched the tool to Corner until Shift is released; `prevTool` is the pen tool then.
  /** @param {boolean} shifted */
  const penToolKeyed = (shifted) => Framework.app.tool === 'pen' || (shifted && Framework.app.tool === 'corner' && Framework.app.prevTool === 'pen')
  /** @param {boolean} shifted */
  const thicknessKeysLive = (shifted) => penToolKeyed(shifted) && runtime.inForce.show.thickness && !document.querySelector('.dialog')
  const thicknessHold = sliderKeyHold((hold) => steps.penPanel.run(() => {
    if (!thicknessKeysLive(true)) return thicknessHold.stop()
    const next = heldThicknessStep(hold.direction, Date.now() - hold.start, runtime.inForce.thickness)
    if (next !== runtime.inForce.thickness) onSave({ ...runtime.inForce, thickness: next })
  }))
  window.addEventListener('keydown', (event) => steps.penPanel.run(() => {
    if (!thicknessKeysLive(event.shiftKey)) return
    const next = thicknessKeyStep(event, runtime.inForce.thickness)
    if (next === null) return
    onSave({ ...runtime.inForce, thickness: next })
    thicknessHold.press(event.code, thicknessKeyDirection(event))
  }))
  window.addEventListener('keyup', (event) => steps.penPanel.run(() => thicknessHold.release(event.code)))
  window.addEventListener('blur', () => steps.penPanel.run(thicknessHold.stop))
  // SudokuPad cancels the touch events on its panel buttons, which keeps the browser from sending the click after a tap, so a tap acts at `touchstart`. The click a
  // browser may still send after that tap must not act a second time.
  let tappedAt = -Infinity
  /** @type {[string, () => unknown][]} */
  const actions = [[LINE_MODE_BUTTON, () => steps.penPanel.run(() => applyLineMode(runtime, nextLineMode(currentLineMode(runtime))))], [SETTINGS_BUTTON, onOpenSettings]]
  // SudokuPad stops `mousedown` on the buttons it knew at startup, so a press on them never reaches its board; the panel's own buttons come later and need the same stop.
  document.addEventListener('mousedown', steps.penPanel.bind((event) => {
    if (!(/** @type {Element} */ (event.target).closest(controlButtonsSelector))) return
    event.stopPropagation()
    // Keeps the focus off the button, whichever mouse button pressed it. A held Ctrl or Shift makes SudokuPad take the panel away, and removing a focused button makes it
    // enter the pen tool again halfway through, which turned the panel off (#2027).
    event.preventDefault()
  }))
  window.addEventListener('touchstart', steps.penPanel.bind((event) => {
    const action = actions.find(([name]) => /** @type {Element} */ (event.target).closest(`.${name}`))
    if (!action) return
    event.stopPropagation()
    tappedAt = Date.now()
    action[1]()
  }), true)
  document.addEventListener('click', steps.penPanel.bind((event) => {
    const action = actions.find(([name]) => /** @type {Element} */ (event.target).closest(`.${name}`))
    if (action && Date.now() - tappedAt > TAP_CLICK_MS) action[1]()
  }))
  installSliderGuards(`.${SLIDERS}`)
}

// SudokuPad builds its controls after Start Puzzle and can rebuild them, and builds the line mode pulldown each time the pen tool is turned on, so the panel syncs on every change to the page.
/** @param {Runtime} runtime */
export function watchControls (runtime) {
  const { steps } = runtime
  // Once the panel is skipped the watcher stops. SudokuPad adds and removes nodes for every mark, and the sync searches the whole page, so only a change that adds or removes the pen panel, its pulldown or one of our parts (or a node holding them) runs it.
  // The pulldown and panel are matched by their own classes: a removed node has lost the `.tool-pen` ancestor their selectors name, and SudokuPad removes only the pulldown when another tool is chosen.
  const watched = [LINE_MODE_PULLDOWN, PEN_PANEL].map((selector) => selector.replace('.tool-pen ', '')).concat(OWN_PARTS).join(', ')
  /** @param {Element} node */
  const isControl = (node) => node.nodeType === 1 && (node.matches(watched) || Boolean(node.querySelector(watched)))
  const observer = new window.MutationObserver((records) => {
    if (steps.penPanel.off) observer.disconnect()
    else if (records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some(isControl))) syncPenPanel(runtime)
  })
  observer.observe(document.body, { childList: true, subtree: true })
  syncPenPanel(runtime)
}
