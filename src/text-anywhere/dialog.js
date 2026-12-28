import { colorBlockCss, presetChoices, renderColorBlock } from '../../lib/color-block.js'
import { savedHex } from '../../lib/color-math.js'
import { editedColorSet, hexColor } from '../../lib/color-set.js'
import { refreshPickers } from '../../lib/hold-to-edit.js'
import { sliderReadout } from '../../lib/panel.js'
import { paletteNoteHtml, readCellColor, readPenColor } from '../../lib/palette.js'
import { PEN_COLOR_NUMBERS, PRESETS_LEFT_OUT, missingColorsText } from '../../lib/pen-presets.js'
import { FIELD_INDENT_COLOR, FIELD_INDENT_PX, SWITCH_CLASS, redrawKeepingFocus, showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { changedRows, tableKeys, withPasted } from '../../lib/settings-table.js'
import { SCRIPT_NAME } from './constants.js'
import { BOX_KEY, COLORS_KEY } from '../../lib/note-keys.js'
import { withNewKeys } from './keys.js'
import { BOX_CUSTOM, renderFontChoice, renderSamplePicks } from './note-look.js'
import { LOOKS, PRESET_LABELS, READERS, copiedSettings, dialogDefaults, dialogPalette, noteColorSet, presetOptions } from './saved-looks.js'
import { SLIDER_LOOKS } from './looks.js'
import { BOX_WHITE, CLASS_PREFIX, readFont, readOutline } from '../../lib/note-render.js'
/** @import { SliderLook } from './types.js' */

/** @param {import('./types.js').Deps} deps */
export function createDialog ({ version, guard, storage, settingsUi, presets, savedData, dialogs, state, parts }) {
  const snapshotSave = () => snapshotStore(savedData, [COLORS_KEY, ...tableKeys(LOOKS)], () => {
    const wasColorSet = state.colorSet
    const wasLooks = { ...state.look }
    return () => {
      state.colorSet = wasColorSet
      Object.assign(state.look, wasLooks)
      // The slider rows first: a Save that hid or showed a slider has left the rows as the new look wants them.
      parts.panel.showSliderRows()
      parts.panel.showPanelValues()
      parts.looks.showColors()
      if (state.colorSet) refreshPickers(CLASS_PREFIX, (n) => state.colorSet.colors[n])
      parts.looks.showBoxes()
    }
  })
  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const DIALOG_CSS = [
    // Close rows: at 1366x650 the dialog has no height to spare with Save in view.
    `#${DIALOG_ID} .${CLASS_PREFIX}section-title { font-weight: 600; margin: 4px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-note { display: inline; margin: 0 0 0 8px; font-weight: 400; font-size: 0.85em; opacity: 0.8; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting { display: grid; grid-template-columns: 4.5em 110px 2.5em; column-gap: 8px; align-items: center; margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row { display: flex; align-items: flex-start; gap: 28px; margin: 4px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}colors-row .${CLASS_PREFIX}color-block { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-column { margin-top: 4px; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}slider-setting input { width: 100%; min-width: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}under { margin: 0 0 10px ${FIELD_INDENT_PX}px; color: ${FIELD_INDENT_COLOR}; white-space: nowrap; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row { display: flex; align-items: center; gap: 10px; margin: 6px 0 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}font-row .${CLASS_PREFIX}section-title { margin: 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 2px 0; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick { box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 4px; width: auto; height: auto; min-width: 0; margin: 0; padding: 4px 4px 6px; line-height: 1.2; border: 2px solid transparent; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick[aria-pressed="true"] { border-color: #000; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample { box-sizing: border-box; display: flex; align-items: center; justify-content: center; width: 64px; height: 22px; border-radius: 6px; font-weight: 600; line-height: 1; }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}sample[data-cell] { border: 1px solid rgb(0 0 0 / .25); }`,
    `#${DIALOG_ID} .${CLASS_PREFIX}pick-label { font-size: 0.85em; }`,
    `#${DIALOG_ID} input.${CLASS_PREFIX}swatch[data-role="box-custom"] { display: block; margin: 0 0 6px; }`,
    colorBlockCss(CLASS_PREFIX, `#${DIALOG_ID}`),
    // The pulldowns are as wide as their longest option, not as the dialog's column (after colorBlockCss, whose rule they override).
    `#${DIALOG_ID} .${CLASS_PREFIX}color-choice { width: auto; min-width: 0; }`,
    // The block is as wide as its pulldown, so the swatch grid, which takes the block's width, ends where the pulldown does.
    `#${DIALOG_ID} .${CLASS_PREFIX}color-block { justify-content: start; gap: 4px; margin: 4px 0; }`
  ].join('\n')
  function openDialog () {
    const { pages, note: paletteNote } = dialogPalette(presets.off)
    let draft = state.colorSet ?? parts.looks.firstColors(pages)
    // Save writes only the text colors chosen, and a preset chooses every one.
    /** @type {Set<string>} */
    let chosenColors = new Set()
    const chooseEveryColor = () => { chosenColors = new Set(PEN_COLOR_NUMBERS.map(String)) }
    /** @type {Record<string, any>} */
    const looksNow = state.look
    let draftLooks = Object.fromEntries(LOOKS.map(({ name }) => [name, looksNow[name]]))
    let draftCustom = savedHex(state.look.boxColor) ?? BOX_WHITE
    // Restore defaults sets every look, so a Save writes them all.
    let restored = false
    const looksToSave = () => restored ? LOOKS : changedRows(LOOKS, draftLooks, state.look)
    const box = settingsUi.run(() => showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version,
      detailsPage: 'text-anywhere.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => chosenColors.size > 0 || looksToSave().length > 0,
      snapshot: snapshotSave,
      feature: settingsUi,
      save: () => {
        parts.looks.saveChoices(chosenColors.size ? draft : null, looksToSave(), draftLooks, chosenColors)
      },
      copyPaste: {
        // A copy with the saved settings off says so, not the defaults as if saved.
        copied: () => storage.runInDialog(() => copiedSettings(savedData)),
        readers: READERS,
        upgrade: withNewKeys,
        apply: (values) => {
          parts.looks.applyPasted(values)
          // The draft takes only what was pasted: an edit to anything else is still there for Save.
          draftLooks = withPasted(LOOKS, draftLooks, values)
          if (BOX_KEY in values) draftCustom = savedHex(state.look.boxColor) ?? draftCustom
          if (COLORS_KEY in values) {
            draft = state.colorSet
            chosenColors = new Set()
          }
          draw()
        }
      },
      restore: () => restoreDefaults()
    }), () => null)
    if (!box) return
    // Like Pen Tool Extras: the draft takes the defaults, and Save or Cancel decides.
    const restoreDefaults = () => {
      draftLooks = { ...draftLooks, ...dialogDefaults() }
      restored = true
      draft = parts.looks.startingColors(pages)
      chooseEveryColor()
      draw()
    }
    /** @param {SliderLook} slider */
    const sliderRowHtml = ({ name, shown, label, range }) => `<div class="${CLASS_PREFIX}slider-setting">` +
      `<label for="${CLASS_PREFIX}setting-${name}">${label}</label>` +
      `<input type="range" id="${CLASS_PREFIX}setting-${name}" data-role="slider" data-look="${name}" min="${range.min}" max="${range.max}" step="${range.step}" value="${draftLooks[name]}">` +
      `<output data-readout="${name}">${sliderReadout(range, draftLooks[name])}</output></div>` +
      `<label class="${CLASS_PREFIX}under"><input type="checkbox" class="${SWITCH_CLASS}" data-role="shown" data-look="${shown}"${draftLooks[shown] ? ' checked' : ''}>Slider in panel</label>`
    const draw = () => {
      const options = presetChoices(draft.preset, presetOptions(pages.length), PRESET_LABELS)
      const html = `<div class="${CLASS_PREFIX}section-title">Colors</div>` +
        `<div class="${CLASS_PREFIX}colors-row">` +
        renderColorBlock({ prefix: CLASS_PREFIX, label: 'Text color preset', options, swatches: PEN_COLOR_NUMBERS.map((n) => ({ key: String(n), value: draft.colors[n], label: `Text color ${n}` })) }) +
        `<div class="${CLASS_PREFIX}slider-column">${Object.values(SLIDER_LOOKS).map(sliderRowHtml).join('')}</div></div>` +
        paletteNoteHtml(paletteNote, PRESETS_LEFT_OUT) +
        (draft.missing.length ? `<div data-role="missing-note">${missingColorsText(draft.missing, draft.fromPreset)}</div>` : '') +
        `<div class="${CLASS_PREFIX}font-row"><span class="${CLASS_PREFIX}section-title">Font</span>${renderFontChoice(draftLooks.noteFont)}</div>` +
        renderSamplePicks({ outline: draftLooks.outline, box: draftLooks.boxColor, custom: draftCustom, frame: draftLooks.frame, textColor: draft.colors[state.color] })
      redrawKeepingFocus(box, () => { box.innerHTML = html })
    }
    draw()
    // A slider is drafted as it moves, and not drawn again, which would end the drag.
    box.addEventListener('input', settingsUi.bind((event) => {
      const target = event.target
      if (!target.matches('input[data-role="slider"]')) return
      const name = target.dataset.look
      const { read, range } = Object.values(SLIDER_LOOKS).find((slider) => slider.name === name)
      draftLooks[name] = read(Number(target.value))
      box.querySelector(`output[data-readout="${name}"]`).textContent = sliderReadout(range, draftLooks[name])
    }))
    box.addEventListener('change', settingsUi.bind((event) => {
      const target = event.target
      if (target.matches('input[data-role="shown"]')) draftLooks[target.dataset.look] = target.checked
      else if (target.matches('[data-role="color-choice"]')) {
        draft = noteColorSet(target.value, pages, readCellColor, readPenColor)
        chooseEveryColor()
        draw()
      } else if (target.matches('[data-role="font-choice"]')) {
        draftLooks.noteFont = readFont(target.value)
        draw()
      } else if (target.matches('[data-role="box-custom"]')) {
        draftCustom = draftLooks.boxColor = hexColor(target.value)
        draw()
      } else if (target.matches('input[data-role="swatch"]')) {
        draft = editedColorSet(draft, Number(target.dataset.key), target.value)
        chosenColors.add(target.dataset.key)
        draw()
      }
    }))
    box.addEventListener('click', settingsUi.bind((event) => {
      const button = event.target.closest('button[data-role$="-pick"]')
      if (!button) return
      const { role, value } = button.dataset
      if (role === 'outline-pick') draftLooks.outline = readOutline(value)
      else if (role === 'box-pick') draftLooks.boxColor = value === BOX_CUSTOM ? draftCustom : value
      else if (role === 'frame-pick') draftLooks.frame = value === 'on'
      else return
      draw()
    }))
  }

  return { openDialog }
}
