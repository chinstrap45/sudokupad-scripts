import { colorSetCss } from '../../lib/color-set.js'
import { pickerCss } from '../../lib/hold-to-edit.js'
import { writeStyle } from '../../lib/write-style.js'
import { active, penColorVar } from './colors.js'
import { DIALOG_CSS } from './dialog-view.js'
import { buildFeedbackCss, buildOpacityCss, buildOutlineCss, buildThicknessCss } from './line-css.js'
import { adoptOutline } from './line-look.js'
import { DOT_FILL_CSS } from './mark-rules.js'
import { buildPagesCss } from './page-look.js'
import { adoptLineStyles } from './pen-pages.js'
import { adoptArrowSpacing, adoptOpacity, adoptShow, adoptThickness, syncPenPanel } from './pen-panel.js'
import { PANEL_CSS } from './panel-view.js'
import { CLASS_PREFIX, STYLE_ID, savedData, steps } from './runtime.js'
import { SETTINGS as ROWS, SETTING_NAMES, inForce, saveChangedSettings } from './settings.js'

// What each setting does once `inForce` holds its new value; the style is written after the effects, so an effect need not. A row not here keeps the effect its row has.
const EFFECTS = {
  thickness: adoptThickness,
  opacity: adoptOpacity,
  dash: syncPenPanel,
  arrowSpacing: adoptArrowSpacing,
  outlineWidth: adoptOutline,
  outline: adoptOutline,
  lineStyles: adoptLineStyles,
  show: adoptShow
}
// The settings table's rows, each with its effect.
export const EFFECT_SETTINGS = Object.fromEntries(SETTING_NAMES.map((name) => [name, { ...ROWS[name], effect: EFFECTS[name] ?? ROWS[name].effect }]))

/** @param {string[]} names */
export function effectsOf (names) {
  return [...new Set(names.map((name) => EFFECT_SETTINGS[name].effect))]
}

// The panel rules are left out once SudokuPad's line mode pulldown, whose row they take, is not ours to hide.
export function applyStyle () {
  writeStyle(STYLE_ID, [
    colorSetCss(active.colors, penColorVar),
    buildThicknessCss(inForce.thickness),
    buildOpacityCss(inForce.opacity),
    buildOutlineCss(inForce.outline),
    buildPagesCss(inForce.thickness, inForce.dash),
    buildFeedbackCss(inForce.dash),
    DOT_FILL_CSS,
    pickerCss(CLASS_PREFIX, 'pen'),
    DIALOG_CSS,
    steps.penPanel.off ? '' : PANEL_CSS
  ].join('\n'))
}

export function saveSettings (draft) {
  const changed = saveChangedSettings(savedData, draft, inForce)
  if (!changed.length) return
  effectsOf(changed).forEach((effect) => effect())
  applyStyle()
}
