import { colorSetCss, editedColorSet, storedColorSet } from '../../lib/color-set.js'
import { pickerCss } from '../../lib/hold-to-edit.js'
import { writeStyle } from '../../lib/basics.js'
import { COLORS_KEY, penColorVar, setActiveColors } from './colors.js'
import { buildFeedbackCss, buildOpacityCss, buildOutlineCss, buildThicknessCss } from './line-css.js'
import { adoptOutline } from './line-look.js'
import { DOT_FILL_CSS } from './mark-rules.js'
import { buildPagesCss } from './page-look.js'
import { adoptLineStyles } from './pen-pages.js'
import { adoptArrowSpacing, adoptOpacity, adoptShow, adoptThickness, syncPenPanel } from './pen-panel.js'
import { PANEL_CSS } from './panel-view.js'
import { CLASS_PREFIX, STYLE_ID } from './runtime.js'
import { SETTINGS as ROWS, SETTING_NAMES, saveChangedSettings } from './settings.js'

const doNothing = () => {}

// What each setting does once `inForce` holds its new value; the style is written after the effects, so an effect need not. A row not here does nothing.
const EFFECTS = {
  thickness: adoptThickness,
  opacity: adoptOpacity,
  dash: syncPenPanel,
  arrowSpacing: adoptArrowSpacing,
  outlineWidth: adoptOutline,
  outline: adoptOutline,
  lineStyles: (runtime) => {
    adoptLineStyles(runtime)
    syncPenPanel(runtime)
  },
  show: adoptShow
}
// The settings table's rows, each with its effect.
export const EFFECT_SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { ...ROWS[name], effect: EFFECTS[name] ?? doNothing }]))

/** @param {string[]} names */
export function effectsOf (names) {
  return [...new Set(names.map((name) => EFFECT_SETTINGS[name].effect))]
}

// The panel rules are left out once SudokuPad's line mode pulldown, whose row they take, is not ours to hide.
export function applyStyle (runtime) {
  const { steps, inForce, active } = runtime
  writeStyle(STYLE_ID, [
    colorSetCss(active.colors, penColorVar),
    buildThicknessCss(inForce.thickness),
    buildOpacityCss(inForce.opacity),
    buildOutlineCss(inForce.outline),
    buildPagesCss(inForce.thickness, inForce.dash),
    buildFeedbackCss(inForce.dash),
    DOT_FILL_CSS,
    pickerCss(CLASS_PREFIX, 'pen'),
    steps.penPanel.off ? '' : PANEL_CSS
  ].join('\n'))
}

export function saveSettings (runtime, draft) {
  const { savedData } = runtime
  const changed = saveChangedSettings(savedData, draft, runtime.inForce)
  if (!changed.length) return
  effectsOf(changed).forEach((effect) => effect(runtime))
  applyStyle(runtime)
}

export function adoptColors (runtime, set) {
  setActiveColors(runtime, set)
  applyStyle(runtime)
}

export function saveColors (runtime, set) {
  const { savedData } = runtime
  savedData.setData(COLORS_KEY, storedColorSet(set))
  adoptColors(runtime, set)
}

export function savePenColor (runtime, pen, value) {
  saveColors(runtime, editedColorSet(runtime.active, pen, value))
}
