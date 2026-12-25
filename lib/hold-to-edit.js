import { PEN_COLOR_NUMBERS } from './pen-presets.js'
import { PICKER_COLUMNS } from './color-block.js'
import { escapeHtml, PRIMARY_BUTTON } from './basics.js'
import { claimPress } from './press-claim.js'
import { dropUntilPressEnds } from './press-end.js'
// SudokuPad's color tool holds its cell color buttons for the same 1000 ms (HoldToEditDelayMs).
export const HOLD_TO_EDIT_MS = 1000
const HOLD_TO_EDIT_SLOP_PX = 10
// The pickers over the panel's buttons, in the size SudokuPad's color tool uses for the same job.
const PICKER_INPUT_REM = 2.4
// The pickers are rare enough to fade in; ending edit mode takes them away at once, with no fade out.
const PICKER_ENTRY_SCALE = 0.95
const PICKER_ENTRY_MS = 150

// A picker is out of the flow, so it takes no cell from the buttons the panel places itself.
/**
 * @param {string} prefix
 * @param {string} tool
 */
export function pickerCss (prefix, tool) {
  const panel = `.tool-${tool} .controls-input`
  /** @param {number} n */
  const picker = (n) => `${panel} .${prefix}picker[data-key="${n}"]`
  const rows = PEN_COLOR_NUMBERS.length / PICKER_COLUMNS
  return [
    `.${prefix}editing .controls-input button[data-key]::after { opacity: 0; }`,
    // The button held to open edit mode is still pressed, and the panel's press shrink (lib/panel.js) would leave it a different size from the rest.
    `.tool-${tool}.${prefix}editing .controls-input button[data-key]:active { transform: none; transition: none; }`,
    `.${prefix}editing .${prefix}picker { position: absolute; inset: 0; z-index: 10; animation: ${prefix}picker-in ${PICKER_ENTRY_MS}ms ease-out; }`,
    `@keyframes ${prefix}picker-in { from { opacity: 0; transform: scale(${PICKER_ENTRY_SCALE}); } }`,
    `@media (prefers-reduced-motion: reduce) { .${prefix}editing .${prefix}picker { animation: none; } }`,
    `.${prefix}editing .${prefix}picker input { position: absolute; inset: 0; margin: auto; width: ${PICKER_INPUT_REM}rem; height: ${PICKER_INPUT_REM}rem; padding: 0; pointer-events: all; }`,
    ...PEN_COLOR_NUMBERS.map((n) => `${picker(n)} { grid-row: ${Math.ceil(n / PICKER_COLUMNS)} / span 1; grid-column: ${(n - 1) % PICKER_COLUMNS + 1} / span 1; }`),
    // SudokuPad's Keypad Flipped swaps the first and third rows of buttons, so each picker follows its button.
    ...(/** @type {[number[], number][]} */ ([[[1, 2, 3], rows], [[7, 8, 9], 1]])).flatMap(([keys, row]) => keys.map((n) => `.setting-flipkeypad ${picker(n)} { grid-row: ${row} / span 1; }`))
  ].join('\n')
}

/**
 * @param {string} prefix
 * @param {(pen: string) => string} colorOf
 */
export function refreshPickers (prefix, colorOf) {
  /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll(`.${prefix}picker input`)).forEach((input) => { input.value = colorOf(input.dataset.key) })
}

/** @param {{ prefix: string, tool: string, label: string, colorOf: (pen: string) => string, save: (pen: string, value: string) => void, guard?: (toggle: () => void) => void }} options */
export function installHoldToEdit ({ prefix, tool, label, colorOf, save, guard: runGuarded = (toggle) => toggle() }) {
  const toolClass = `tool-${tool}`
  const editing = `${prefix}editing`
  const pickerClass = `${prefix}picker`
  // A right-click hold ends over a picker in edit mode, and Windows opens the context menu on release, so it is suppressed over the pickers as well as the buttons.
  const targets = `.${toolClass} .controls-input button[data-key], .${toolClass} .${pickerClass} input`
  // SudokuPad keeps one panel element and swaps its `tool-<name>` class for the next tool's, so a class watcher ends edit mode when the panel stops being this tool's.
  /** @type {MutationObserver | null} */
  let leaveWatch = null
  // `contains` takes the press's target, which is any EventTarget the pointer was over.
  /** @type {(Element & { contains (other: EventTarget | null): boolean }) | null} */
  let editPanel = null
  /** @type {(() => void) | null} */
  let releasePress = null

  function exit () {
    releasePress?.()
    releasePress = null
    if (leaveWatch) leaveWatch.disconnect()
    leaveWatch = null
    editPanel.classList.remove(editing)
    editPanel.querySelectorAll(`.${pickerClass}`).forEach((el) => el.remove())
    editPanel = null
  }

  const endEditMode = () => { if (editPanel) exit() }

  /** @param {Element & { contains (other: EventTarget | null): boolean }} panel */
  function enter (panel) {
    // Every button is found before anything changes, so a missing one leaves no half edit mode.
    const buttons = PEN_COLOR_NUMBERS.map((n) => {
      const button = panel.querySelector(`.controls-input button[data-key="${n}"]`)
      if (!button) throw new Error(`${prefix}hold-to-edit: the ${tool} tool has no button for color ${n}`)
      return button
    })
    panel.classList.add(editing)
    editPanel = panel
    releasePress = claimPress()
    buttons.forEach((button, i) => {
      const n = PEN_COLOR_NUMBERS[i]
      button.insertAdjacentHTML('beforebegin', `<div class="${pickerClass}" data-key="${n}"><input type="color" data-key="${n}" value="${escapeHtml(colorOf(String(n)))}" aria-label="${escapeHtml(label)} ${n}"></div>`)
    })
    leaveWatch = new window.MutationObserver(() => {
      if (!panel.classList.contains(toolClass)) exit()
    })
    leaveWatch.observe(panel, { attributes: true, attributeFilter: ['class'] })
  }

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  let holdDone = false
  /** @type {{ x: number, y: number } | null} */
  let pressAt = null
  const cancel = () => { clearTimeout(timer); timer = undefined; pressAt = null }
  // Pointer events carry a mouse button of either kind.
  document.addEventListener('pointerdown', (event) => {
    cancel()
    holdDone = false
    if (editPanel && !editPanel.contains(event.target)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      // The press only ends edit mode, so the click it ends with is dropped as well.
      if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(['click'], document)
      endEditMode()
      return
    }
    const target = /** @type {Element} */ (event.target).closest(targets)
    if (!target) return
    const panel = target.closest(`.${toolClass}`)
    pressAt = { x: event.clientX, y: event.clientY }
    timer = setTimeout(() => {
      timer = undefined
      holdDone = true
      if (!panel.classList.contains(toolClass)) return
      runGuarded(() => panel.classList.contains(editing) ? exit() : enter(panel))
    }, HOLD_TO_EDIT_MS)
  }, true)
  window.addEventListener('pointermove', (event) => {
    if (pressAt && Math.hypot(event.clientX - pressAt.x, event.clientY - pressAt.y) > HOLD_TO_EDIT_SLOP_PX) cancel()
  }, true)
  window.addEventListener('pointerup', cancel, true)
  window.addEventListener('pointercancel', cancel, true)
  // The browser's menu would open over the picker during a right-click hold: on the press on Linux, on the release on Windows, over the picker that has appeared under the pointer.
  // A quick right-click on a button, released before the delay, keeps its menu on Windows.
  document.addEventListener('contextmenu', (event) => {
    if ((timer !== undefined || holdDone) && /** @type {Element} */ (event.target).closest(targets)) event.preventDefault()
  }, true)
  window.addEventListener('keydown', (event) => runGuarded(() => {
    if (!editPanel || (event.code !== 'Escape' && event.key !== 'Escape')) return
    // The Escape that ends edit mode does only that: Text Anywhere would otherwise clear the selected notes with it.
    event.preventDefault()
    event.stopImmediatePropagation()
    endEditMode()
  }), true)
  window.addEventListener('blur', () => runGuarded(endEditMode))
  document.addEventListener('input', (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target)
    if (input.matches(`.${pickerClass} input`)) save(input.dataset.key, input.value)
  })
  return { endEditMode }
}
