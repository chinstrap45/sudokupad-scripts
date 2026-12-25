import { editedColorSet } from '../../lib/color-set.js'
import { installHoldToEdit } from '../../lib/hold-to-edit.js'
import { SETTINGS_ICON_SVG } from '../../lib/panel.js'
import { sliderRowMarkup } from '../../lib/slider-row.js'
import { BACKGROUND_CLASS, BACKGROUND_FILL_CLASS, CLASS_PREFIX, CLEAR_CLASS, HIDE_ALL_CLASS, OPACITY_SLIDER, SETTINGS_CLASS, SIZE_SLIDER, SLIDERS_CLASS, SLIDER_ROWS_CLASS, SLIDER_ROW_CLASS, TEXT_GLYPH, TOOL_NAME, TRAY_CLASS } from './constants.js'
import { SLIDER_LOOKS } from './looks.js'

/** @param {import('./types.js').Deps} deps */
export function createPanel ({ textTool, settingsUi, state, parts }) {
  const SETTINGS_LABEL = 'Text Anywhere settings'
  /** @param {string} paths */
  const controlIcon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
  const CLEAR_LABEL = 'Clear all'
  const DELETE_SELECTED_LABEL = 'Delete the selected notes'
  const HIDE_LABEL = 'Hide all notes'
  const SHOW_LABEL = 'Show all notes'
  const EYE_OPEN_ICON = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  const EYE_SHUT_ICON = '<path d="M2 9C6 17 18 17 22 9"/><path d="M4.3 12.1L3.2 14.5M8.5 14.5L7.8 17M15.5 14.5L16.2 17M19.7 12.1L20.8 14.5"/>'
  const CLEAR_ICON = '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>'
  /** @type {HTMLElement[]} */
  let panelParts = []
  const keypad = () => document.querySelector('.controls-input')
  const unmarkColor = () => { for (const button of keypad().querySelectorAll('button.digit.current')) button.classList.remove('current') }
  const BACKGROUND_ON_LABEL = 'Background: on. Click to turn off'
  const BACKGROUND_OFF_LABEL = 'Background: off. Click to turn on'
  const BACKGROUND_MIXED_LABEL = 'Background: on for some selected notes. Click to turn on for all'
  const BACKGROUND_ICON = `<rect class="${BACKGROUND_FILL_CLASS}" x="3" y="5" width="18" height="14" rx="3" fill="currentColor" fill-opacity=".22"/><rect x="3" y="5" width="18" height="14" rx="3" stroke-dasharray="3 3"/>${TEXT_GLYPH}`
  function showBackground () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${BACKGROUND_CLASS}`))
    if (!button) return
    const shown = parts.looks.backgroundShown()
    const label = shown === null ? BACKGROUND_MIXED_LABEL : shown ? BACKGROUND_ON_LABEL : BACKGROUND_OFF_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', shown === null ? 'mixed' : String(shown))
  }
  // A hidden slider keeps an empty row so the other keeps its place.
  const sliderRowsMarkup = () => Object.entries(SLIDER_LOOKS)
    .map(([id, { name, shown, label, panelRange }]) => sliderRowMarkup(SLIDER_ROW_CLASS, state.look[shown], { id, label, range: panelRange(), value: parts.looks.panelValues()[name] })).join('')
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
      parts.noteList.setNotesHidden(false)
      if (state.selected.length) parts.noteList.deleteSelected()
      else parts.noteList.confirmClear()
    }))
    const settings = document.createElement('button')
    settings.className = SETTINGS_CLASS
    settings.title = SETTINGS_LABEL
    settings.setAttribute('aria-label', SETTINGS_LABEL)
    settings.innerHTML = SETTINGS_ICON_SVG
    settings.addEventListener('click', settingsUi.bind(parts.dialog.openDialog))
    const backgroundButton = document.createElement('button')
    backgroundButton.className = BACKGROUND_CLASS
    backgroundButton.innerHTML = controlIcon(BACKGROUND_ICON)
    backgroundButton.addEventListener('click', textTool.bind(parts.looks.pressBackground))
    const hideAll = document.createElement('button')
    hideAll.className = HIDE_ALL_CLASS
    hideAll.addEventListener('click', textTool.bind(() => parts.noteList.setNotesHidden(!state.notesHidden)))
    const sliderRows = document.createElement('div')
    sliderRows.className = SLIDER_ROWS_CLASS
    sliderRows.innerHTML = sliderRowsMarkup()
    const sliders = document.createElement('div')
    sliders.className = SLIDERS_CLASS
    sliders.append(sliderRows, hideAll)
    // Arrow keys on a slider end in a change.
    sliders.addEventListener('change', textTool.bind(() => {
      parts.saving.releaseHeld()
      parts.textBox.returnFocusToNote()
    }))
    // Firefox cancels the drag of a slider taken off the page (a tool hotkey mid-drag) by firing `input` with the value the drag started from, which is not a choice.
    sliders.addEventListener('input', textTool.bind((event) => { if (event.target.isConnected) parts.looks.slideLook(event.target) }))
    panelParts = [tray, clear, backgroundButton, ...(settingsUi.off ? [] : [settings]), sliders]
    keypad().append(...panelParts)
    showHideAllLook()
    showPanelValues()
  }
  function showPanelValues () {
    if (!panelParts[0]?.isConnected) return
    const looks = parts.looks.panelValues()
    unmarkColor()
    if (looks.color !== null) keypad().querySelector(`button[data-key="${looks.color}"]`).classList.add('current')
    // A slider the dialog hid has no element; one shown and missing throws into the feature guard.
    if (state.look.sizeShown) {
      const slider = /** @type {HTMLInputElement} */ (document.getElementById(SIZE_SLIDER))
      // The range is the grid's, and a puzzle loaded in place can change it. The bounds first, so the value is not clamped to the old ones.
      const { min, max, step } = SLIDER_LOOKS[SIZE_SLIDER].panelRange()
      Object.assign(slider, { min: String(min), max: String(max), step: String(step) })
      slider.value = String(looks.width)
    }
    if (state.look.opacityShown) { const slider = /** @type {HTMLInputElement} */ (document.getElementById(OPACITY_SLIDER)); slider.value = String(looks.opacity) }
    showBackground()
    const clear = /** @type {HTMLElement} */ (document.querySelector(`.${CLEAR_CLASS}`))
    const label = state.selected.length ? DELETE_SELECTED_LABEL : CLEAR_LABEL
    clear.title = label
    clear.setAttribute('aria-label', label)
  }
  // The list is emptied first: removing a focused slider fires its blur, in which SudokuPad can switch the tool and come back here (Ctrl pressed with the focus on a slider).
  function hidePanel () {
    const shown = panelParts
    panelParts = []
    for (const part of shown) part.remove()
  }
  function installColorPickers () {
    installHoldToEdit({ prefix: CLASS_PREFIX, tool: TOOL_NAME, label: 'Text color', colorOf: (n) => state.colorSet.colors[n], save: (n, value) => parts.looks.saveColors(editedColorSet(state.colorSet, Number(n), value)), guard: (toggle) => textTool.run(toggle) })
  }
  function showHideAllLook () {
    const button = /** @type {HTMLElement | null} */ (document.querySelector(`.${HIDE_ALL_CLASS}`))
    if (!button) return
    const label = state.notesHidden ? SHOW_LABEL : HIDE_LABEL
    button.title = label
    button.setAttribute('aria-label', label)
    button.setAttribute('aria-pressed', String(state.notesHidden))
    button.innerHTML = controlIcon(state.notesHidden ? EYE_SHUT_ICON : EYE_OPEN_ICON)
  }

  return { showPanelValues, showSliderRows, showHideAllLook, unmarkColor, hidePanel, showPanel, installColorPickers }
}
