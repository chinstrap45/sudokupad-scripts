import { colorSetCss, editedColorSet, storedColorPicks } from '../../lib/color-set.js'
import { pickerCss } from '../../lib/hold-to-edit.js'
import { writeStyle } from '../../lib/basics.js'
import { PEN_COLOR_NUMBERS } from '../../lib/pen-presets.js'
import { COLORS_KEY, penColorVar, readPenColors, setActiveColors } from './colors.js'
import { buildFeedbackCss, buildOpacityCss, buildOutlineCss, buildThicknessCss } from './line-css.js'
import { adoptOutline } from './line-look.js'
import { DOT_FILL_CSS } from './mark-rules.js'
import { buildPagesCss } from './page-look.js'
import { redrawArrowLines } from './line-tools.js'
import { adoptLineStyles } from './pen-pages.js'
import { adoptOpacity, adoptShow, adoptThickness, syncPenPanel } from './pen-panel.js'
import { PANEL_CSS } from './panel-view.js'
import { CLASS_PREFIX, STYLE_ID } from './runtime.js'
import { SETTINGS as ROWS, SETTING_NAMES, saveChangedSettings } from './settings.js'

/** @typedef {import('./runtime.js').Runtime} Runtime */

const doNothing = () => {}

// What each setting does once `inForce` holds its new value; the style is written after the effects, so an effect need not. A row not here does nothing.
/** @type {Record<string, (runtime: Runtime) => void>} */
const EFFECTS = {
  thickness: adoptThickness,
  opacity: adoptOpacity,
  dash: syncPenPanel,
  arrowSpacing: redrawArrowLines,
  outlineWidth: adoptOutline,
  outline: adoptOutline,
  lineStyles: (runtime) => {
    adoptLineStyles(runtime)
    syncPenPanel(runtime)
  },
  show: adoptShow
}
export const EFFECT_SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { ...ROWS[name], effect: EFFECTS[name] ?? doNothing }]))

/** @param {string[]} names */
export function effectsOf (names) {
  return [...new Set(names.map((name) => EFFECT_SETTINGS[name].effect))]
}

// The panel rules are left out once SudokuPad's line mode pulldown, whose row they take, is not ours to hide.
/** @param {Runtime} runtime */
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

/**
 * @param {Runtime} runtime
 * @param {Record<string, any>} draft
 * @param {Set<string>} [forced] settings written whether changed or not
 */
export function saveSettings (runtime, draft, forced) {
  const { savedData } = runtime
  const changed = saveChangedSettings(savedData, draft, runtime.inForce, forced)
  if (!changed.length) return
  effectsOf(changed).forEach((effect) => effect(runtime))
  applyStyle(runtime)
}

/**
 * @param {Runtime} runtime
 * @param {ColorSet} set
 */
export function adoptColors (runtime, set) {
  setActiveColors(runtime, set)
  applyStyle(runtime)
}

/**
 * @param {Runtime} runtime
 * @param {ColorSet} set
 * @param {Iterable<string | number>} [pens] the pens picked, every one for a preset
 */
export function saveColors (runtime, set, pens = PEN_COLOR_NUMBERS) {
  const { savedData } = runtime
  savedData.setData(COLORS_KEY, storedColorPicks(set, pens, readPenColors(savedData.getData(COLORS_KEY))))
  adoptColors(runtime, set)
}

/**
 * @param {Runtime} runtime
 * @param {string} pen
 * @param {string} value
 */
export function savePenColor (runtime, pen, value) {
  saveColors(runtime, editedColorSet(runtime.active, pen, value), [pen])
}
