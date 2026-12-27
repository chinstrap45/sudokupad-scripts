/** @typedef {import('./runtime.js').Runtime} Runtime */
import { editedColorSet, presetColorSet } from '../../lib/color-set.js'
import { sliderReadout } from '../../lib/panel.js'
import { palettePages, readCellColor } from '../../lib/palette.js'
import { PEN_COLOR_NUMBERS, SUDOKUPAD_PRESET, paletteOptions } from '../../lib/pen-presets.js'
import { redrawKeepingFocus, setOffNote, showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { pastedNames, tableKeys, withPasted } from '../../lib/settings-table.js'
import { COLORS_KEY, READERS, SUDOKUPAD_COLOR_SET, copiedSettings, dialogPalette, readPenColors } from './colors.js'
import { DIALOG_CSS, DIALOG_ID, DIALOG_STYLE_ID, renderEditor, syncHiddenRows } from './dialog-view.js'
import { adoptColors, effectsOf, saveColors, saveSettings } from './effects.js'
import { CLASS_PREFIX, SCRIPT_NAME } from './runtime.js'
import { SETTINGS, SETTING_NAMES, SETTING_ROWS, changedSettings, draftWithBox, settingDefaults } from './settings.js'

/** @param {Runtime} runtime */
function snapshotSave (runtime) {
  const { savedData, inForce } = runtime
  return snapshotStore(savedData, [COLORS_KEY, ...tableKeys(SETTING_ROWS)], () => {
    const wasActive = runtime.active
    const wasSettings = { ...inForce }
    return () => {
      Object.assign(inForce, wasSettings)
      effectsOf(SETTING_NAMES).forEach((effect) => effect(runtime))
      adoptColors(runtime, wasActive)
    }
  })
}

/** @param {Runtime} runtime */
export function openSettings (runtime) {
  const { steps } = runtime
  steps.settings.run(() => openDialog(runtime))
}

/** @param {Runtime} runtime */
export function openDialog (runtime) {
  const { guard, steps, savedData, dialogs, scriptVersion, inForce } = runtime
  /** @type {ColorSet} */
  let set = runtime.active
  // Save writes the colors only once a preset is picked or a picker edited, so opening and saving never stands in for the install save.
  // It writes only the pens chosen, and a preset chooses every pen.
  /** @type {Set<string>} */
  let chosenPens = new Set()
  let draft = { ...inForce }
  // The settings Restore defaults set, which a Save writes whether changed or not.
  /** @type {Set<string>} */
  let restored = new Set()
  /** @type {ReturnType<typeof showSettingsDialog>} */
  let box = null
  const { pages, note: paletteNote } = dialogPalette(runtime)
  const presets = paletteOptions(pages.length)
  const draw = () => {
    redrawKeepingFocus(box, () => { box.innerHTML = renderEditor({ ...set, presets, paletteNote, ...draft }) })
    setOffNote(box.closest('.dialog'), guard.off)
  }
  // Computed now, from the palette in force: the saved colors are a snapshot. False when the colors step is off or goes off reading the palette.
  /** @param {string} id */
  const pickPreset = (id) => {
    const picked = id === SUDOKUPAD_PRESET ? SUDOKUPAD_COLOR_SET : steps.colors.run(() => presetColorSet(id, palettePages(), readCellColor), () => null)
    if (picked) {
      set = picked
      chosenPens = new Set(PEN_COLOR_NUMBERS.map(String))
    }
    draw()
    return Boolean(picked)
  }
  const restoreDefaults = () => {
    // The sliders and boxes, the mark boxes too, are drafts like the colors: Cancel leaves what is in force.
    draft = settingDefaults()
    restored = new Set(SETTING_NAMES)
    if (!pickPreset(presets[0])) pickPreset(SUDOKUPAD_PRESET)
  }
  box = showSettingsDialog(dialogs, {
    prefix: CLASS_PREFIX,
    name: SCRIPT_NAME,
    version: scriptVersion,
    detailsPage: 'pen-tool-extras.html',
    bodyId: DIALOG_ID,
    styleId: DIALOG_STYLE_ID,
    css: DIALOG_CSS,
    // The largest, two-column dialog: centred in the window instead of over the board.
    centerOverBoard: false,
    off: guard.off,
    changed: () => chosenPens.size > 0 || changedSettings(draft, inForce).length > 0 || restored.size > 0,
    snapshot: () => snapshotSave(runtime),
    feature: steps.settings,
    save: () => {
      if (chosenPens.size) saveColors(runtime, set, chosenPens)
      saveSettings(runtime, draft, restored)
    },
    copyPaste: {
      // A copy with the saved settings off says so, not the defaults as if saved.
      copied: () => steps.saved.runInDialog(() => copiedSettings(savedData)),
      readers: READERS,
      apply: (values) => {
        saveSettings(runtime, withPasted(SETTING_ROWS, inForce, values), pastedNames(SETTING_ROWS, values))
        // The draft takes the paste only once every write is done, so a paste the snapshot put back leaves the draft as the dialog shows it.
        const pastedSet = COLORS_KEY in values ? readPenColors(values[COLORS_KEY]) : null
        if (pastedSet) saveColors(runtime, pastedSet)
        draft = withPasted(SETTING_ROWS, draft, values)
        if (pastedSet) {
          set = pastedSet
          chosenPens = new Set()
        }
        draw()
      }
    },
    restore: () => restoreDefaults()
  })
  if (!box) return
  draw()
  // `change` fires when a color picker closes (the swatch the user sees is already the new color), and when a mark box or a slider box is ticked.
  box.addEventListener('input', steps.settings.bind((event) => {
    const el = event.target.closest('input[type="range"]')
    if (!el) return
    const value = Number(el.value)
    if (!SETTINGS[el.dataset.setting]) throw new Error(`pen-tool-extras: the dialog has no slider named ${el.dataset.setting}`)
    draft[el.dataset.setting] = value
    box.querySelector(`output[data-readout="${el.dataset.setting}"]`).textContent = sliderReadout(SETTINGS[el.dataset.setting].range, value)
  }))
  box.addEventListener('change', steps.settings.bind((event) => {
    const choice = event.target.closest('select[data-role="color-choice"]')
    if (choice) {
      pickPreset(choice.value)
      return
    }
    const ticked = event.target.closest('input[type="checkbox"]')
    if (ticked) {
      draft = draftWithBox(draft, ticked.dataset.box || '', ticked.checked)
      syncHiddenRows(box, draft)
      return
    }
    const el = event.target.closest('input[data-role="swatch"]')
    if (!el) return
    // A pen picked by hand leaves the missing-color note; the others stay on it.
    set = editedColorSet(set, el.dataset.key, el.value)
    chosenPens.add(el.dataset.key)
    draw()
  }))
}
