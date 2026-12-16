/* global ToolPen */
import { presetColorSet } from '../../lib/color-set.js'
import { readCellColor } from '../../lib/palette.js'
import { PAGE_PRESETS } from '../../lib/pen-presets.js'
import { SETTINGS_DIALOG_NEEDS, addSettingsEntry } from '../../lib/settings-dialog.js'
import { createGuard } from '../../lib/sudokupad.js'
import { COLORS_KEY, adoptColors, installPenPickers, readPenColors, saveColors, startupPenColors, waitForColorTool } from './colors.js'
import { applyStyle, effectsOf, saveSettings } from './effects.js'
import { installHintLayer } from './line-look.js'
import { installArrowLines, installLineReplace } from './line-tools.js'
import { installMarks } from './marks.js'
import { openDialog, openSettings } from './pen-dialog.js'
import { installDragColor, installPenErase } from './pen-erase.js'
import { installPenPages, putStockPenBack, setPadPage } from './pen-pages.js'
import { installPenPanel, syncPenPanel, watchControls } from './pen-panel.js'
import { trackButton, turnPenToolOn } from './pen-tool.js'
import { SCRIPT_ID, SCRIPT_NAME, bindRuntime, dialogs, savedData, steps } from './runtime.js'
import { SETTING_NAMES, inForce, readSettings } from './settings.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '1.34.4'

/** @type {FeatureDeclaration['needs']} */
const PEN_ACTIONS = {
  'ToolPen.tool.actStart': 'function',
  'ToolPen.tool.actAdd': 'function',
  'ToolPen.tool.actSend': 'function',
  'ToolPen.tool.clickCell': 'function',
  'ToolPen.tool._actList': 'array'
}
/** @type {FeatureDeclaration['needs']} */
const GRID_SIZE = { 'Framework.app.grid.getCell': 'function', 'Framework.app.grid.rows': 'integer', 'Framework.app.grid.cols': 'integer' }
/** @type {FeatureDeclaration['needs']} */
const CELLS = { 'Framework.app.puzzle.cells': 'array' }
// Each install step starts once `Framework.getApp` says the app is ready, so without it every one is off.
/** @type {FeatureDeclaration['needs']} */
const APP = { 'Framework.getApp': 'function' }
/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  saved: { label: 'saved settings', needs: { 'Framework.getData': 'function', 'Framework.setData': 'function', 'Framework.removeData': 'function' } },
  // The panel's settings button goes with the step, so one already showing is taken out now rather than at the next change to the page.
  settings: {
    label: 'settings',
    needs: SETTINGS_DIALOG_NEEDS,
    onSkip () {
      syncPenPanel()
      Framework.closeDialog()
    }
  },
  colors: { label: 'colors', needs: { ...APP, 'Framework.app.tools.colour': 'object' } },
  // The install save runs once the app is ready and waits for the color tool to hold a palette; one that is not ready in time turns only this off, and the pen keeps SudokuPad's own colors.
  colorSave: { label: 'color save', needs: { ...APP, 'Framework.setData': 'function' } },
  // With pen pages off the pad cannot turn back from page 2 or 3, so it and the pen go back to page 1.
  pages: {
    label: 'pen pages',
    needs: { ...APP, 'ToolPen.tool.setSelectedColor': 'function', 'ToolPen.tool.handleToolEnter': 'function', 'ToolPen.tool.handleToolExit': 'function' },
    onSkip () {
      setPadPage(0)
      putStockPenBack()
      syncPenPanel()
    }
  },
  arrowLines: {
    label: 'arrow lines',
    needs: { ...APP, 'Framework.app.svgRenderer.renderPen': 'function', 'Framework.app.svgRenderer.renderPart': 'function', ...PEN_ACTIONS, ...CELLS }
  },
  dragHint: { label: 'line preview', needs: { ...APP, 'ToolPen.tool.drawLineHint': 'function' } },
  marks: {
    label: 'marks',
    needs: {
      ...APP,
      ...PEN_ACTIONS,
      'ToolPen.tool.getInputRc': 'function',
      ...GRID_SIZE,
      'Framework.app.svgRenderer.renderPen': 'function',
      'Framework.app.svgRenderer.constructor.rcToPathData': 'function',
      'Framework.app.svgRenderer.constructor.CellSize': 'number',
      'Framework.app.xyToRCExact': 'function',
      'Framework.app.constructor.DoubleInputDistance': 'number',
      ...CELLS
    }
  },
  // `lineMode` is not on the tool on every page load, so the pulldown the sliders sit beside is what is watched (checkPanelRow).
  penPanel: {
    label: 'pen panel',
    needs: { ...APP, 'ToolPen.tool': 'object' },
    onSkip () {
      applyStyle()
      syncPenPanel()
    }
  },
  penErase: {
    label: 'pen erase',
    needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.getInputRc': 'function', 'Framework.app.xyToRCExact': 'function', ...GRID_SIZE, ...CELLS }
  },
  dragColor: {
    label: 'line color pickup',
    needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.drawLineHint': 'function', 'ToolPen.tool.getInputRc': 'function', 'Framework.app.xyToRCExact': 'function', ...GRID_SIZE, ...CELLS }
  },
  lineReplace: {
    label: 'line replace',
    needs: { ...APP, ...PEN_ACTIONS, 'ToolPen.tool.getEraseMode': 'function', 'ToolPen.tool.handleDragEnd': 'function', 'ToolPen.tool.cellHasPen': 'function', ...CELLS }
  },
  penTool: {
    label: 'automatic pen tool',
    needs: { ...APP, 'Framework.getSetting': 'function', 'Framework.setSetting': 'function' }
  }
}

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, FEATURES }
export { clickedMarks, cornerMarks, marksAtPoint, holdsMark, DOT_FILL_CSS, MARK_VALUES, MARKS_LAYER_ID, hitRadiusAt, HIT_FLOOR_PX, CORNER_RADIUS_MAX, LINE_HIT_RADIUS_MAX, stepType, addedMark, isEdgeActs, penValuesOf, planActs, cornerAt, cornerStorage, shapePath, EDGE_CYCLE, CORNER_RADIUS, CORNER_VALUES } from './mark-rules.js'
export { READERS, copiedSettings, readPenColors, startupPenColors, PRESET_LABELS } from './colors.js'
export { pastedSettings } from '../../lib/settings-dialog.js'
export { EFFECT_SETTINGS as SETTINGS, effectsOf } from './effects.js'
export { draftWithBox, slider, flag, flags, settingDefaults, readSettings, changedSettings, saveChangedSettings, OUTLINE_WIDTH, ARROW_SPACING, DASH, normalizeMarkSettings, THICKNESS, OPACITY } from './settings.js'
export { saveRow } from '../../lib/settings-table.js'
export { presetColorSet } from '../../lib/color-set.js'
export { parseColor } from '../../lib/color-math.js'
export { darkenColor } from '../../lib/oklab.js'
export { buildThicknessCss, buildOpacityCss, buildOutlineCss, buildFeedbackCss, renderOutlineFilter, OUTLINE_FILTER_ID, markGrowthScale } from './line-css.js'
export { enabledPages, stepEnabledPage, pageAfterSave, PEN_PAGES, penPageOf, penNumber, penCharOn, digitKeyPen, thicknessKeyStep, heldThicknessStep, normalizePen } from './pen-values.js'
export { LINE_VALUES, directionCharOf, arrowLineWayOf, ARROW_LINE, lineSegment, splitLineActs, holdsLineOfType, lineReplaceActs, linePoints, lineIdentityOf, segmentNear, connectedLine, eraseActs, LINE_HIT_RADIUS, arrowLine, arrowLineOf, lineSegmentsOf, crossPoint, crossTo, FULL_WIDTH_VALUES, arrowHeads } from './pen-lines.js'
export { HELD_REPEAT_MS, HELD_RAMP_MS, HELD_SLIDER_MAX_STEPS } from '../../lib/slider-keys.js'
export { normalizeLineMode, LINE_MODES, renderPanelSliders, renderLineModeButton, renderSettingsButton, nextLineMode, PANEL_CSS, TRAY_CLASS } from './panel-view.js'
export { buildPagesCss, pageSwatch, PAGE_BUTTON_ANGLE, renderPageIcon } from './page-look.js'
export { renderEditor, DIALOG_CSS } from './dialog-view.js'
export { lackingInternals } from '../../lib/sudokupad.js'
export { whenReady } from './pen-tool.js'
export { SUDOKUPAD_PEN_COLORS } from '../../lib/pen-presets.js'
export { HOLD_TO_EDIT_MS } from '../../lib/hold-to-edit.js'

const scriptGuard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
bindRuntime({ guard: scriptGuard, version: VERSION, applyStyle, saveSettings, syncPenPanel, openSettings })

function runPage () {
  // Tampermonkey can run this before SudokuPad's deferred scripts, so with no Framework it starts again at DOMContentLoaded (#1641). After
  // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages). A Framework without `getApp`
  // holds every install step off, which the probe reports.
  if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', runPage, { once: true })

  const start = async () => {
    const app = Framework.app
    // Read before the panel is built, which the first sync does with the pen tool already on.
    Object.assign(inForce, readSettings(savedData))
    // Read before any step runs, so only the startup check can have turned the colors step off.
    const hasColorTool = !steps.colors.off
    trackButton()
    // SudokuPad's own clickCell, read once before either wrap, so both wraps call SudokuPad's and not each other's whatever their order.
    const sudokupadClick = typeof ToolPen !== 'undefined' && ToolPen.tool ? ToolPen.tool.clickCell : undefined
    steps.penErase.run(() => installPenErase(app, ToolPen.tool, sudokupadClick))
    steps.lineReplace.run(() => installLineReplace(ToolPen.tool))
    steps.arrowLines.run(() => installArrowLines(app, ToolPen.tool))
    steps.marks.run(() => installMarks(app, ToolPen.tool, sudokupadClick))
    steps.pages.run(() => installPenPages(ToolPen.tool))
    steps.dragHint.run(() => installHintLayer(ToolPen.tool))
    steps.dragColor.run(() => installDragColor(app, ToolPen.tool, sudokupadClick))
    steps.colors.run(installPenPickers)
    steps.penPanel.run(installPenPanel)
    watchControls()
    effectsOf(SETTING_NAMES).forEach((effect) => effect())
    applyStyle()
    addSettingsEntry(dialogs, steps.settings, { name: 'pentoolextras', content: SCRIPT_NAME, open: openDialog })
    turnPenToolOn()
    const colorsAtStart = startupPenColors(savedData.getData(COLORS_KEY), hasColorTool)
    if (colorsAtStart.load) return adoptColors(colorsAtStart.load)
    // The install save, once. Off (no Framework.setData) there is nothing to save with.
    if (steps.colorSave.off) return
    if (colorsAtStart.save) return saveColors(colorsAtStart.save)
    let tool
    try {
      tool = await waitForColorTool()
    } catch (error) {
      steps.colorSave.skip(error)
      return
    }
    // A save made in the dialog while waiting outranks it.
    if (readPenColors(savedData.getData(COLORS_KEY))) return
    // Tried even with the colors step off since startup (edit mode failing to install): only a failure to read page 1 itself leaves nothing saved, reported as the step's.
    let derived = null
    try {
      derived = presetColorSet(PAGE_PRESETS[0], tool.palette.pages, readCellColor)
    } catch (error) {
      steps.colors.skip(error)
    }
    if (derived) saveColors(derived)
  }
  scriptGuard.start(start, { roots: () => ({ ToolPen: typeof ToolPen !== 'undefined' ? ToolPen : undefined }) })
}
if (typeof document !== 'undefined') runPage()
