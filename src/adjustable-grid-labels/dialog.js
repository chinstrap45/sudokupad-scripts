import { parseColor, savedHex, toHex } from '../../lib/color-math.js'
import { SWITCH_CLASS, showSettingsDialog } from '../../lib/settings-dialog.js'
import { settingsDraft } from '../../lib/settings-draft.js'
import { darkPageColor } from '../../lib/page-style-watch.js'
import { darkPage } from './board.js'
import { fixedNumbers, shownHighlight, sizeRow, colorRow, frameRow, DIALOG_ID, DIALOG_CSS, ROW_CLASS, ROW_HIDDEN } from './look.js'
import { SCRIPT_NAME, CLASS_PREFIX } from './names.js'
import { QUIET_COLOR, SETTING_ROWS, OPTION_NAMES, DEFAULT_SETTINGS, settingsTable, upgradedSides } from './saved.js'
/** @typedef {typeof DEFAULT_SETTINGS} Settings */

const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
const SIZE_ID = `${CLASS_PREFIX}size`
const COLOR_ID = `${CLASS_PREFIX}color`
const FRAME_SELECT_ID = `${CLASS_PREFIX}frame-select`
const BAND_COLOR_ID = `${CLASS_PREFIX}band-color`
const HIGHLIGHT_COLOR_ID = `${CLASS_PREFIX}highlight-color`

/**
 * @param {string} name
 * @param {string} text
 * @param {string} [hint]
 */
const checkbox = (name, text, hint = '') => `<label class="${CLASS_PREFIX}option"><input type="checkbox" class="${SWITCH_CLASS}" data-setting="${name}"><span>${text}${hint && `<small>${hint}</small>`}</span></label>`
// The frame is a choice about Dark Page's look, so its row is there only while Dark Page is: with any page color, not only a dark one, since the saved choice
// applies as soon as a dark one is picked.
/** @param {boolean} hasDarkPage */
const dialogBody = (hasDarkPage) => sizeRow(SIZE_ID, 'Size') + colorRow(COLOR_ID, 'color', 'Number color') + checkbox('bold', OPTION_NAMES.bold) + (hasDarkPage ? frameRow(FRAME_SELECT_ID) : '') +
  colorRow(BAND_COLOR_ID, 'band', 'Band color') + checkbox('highlight', OPTION_NAMES.highlight) + colorRow(HIGHLIGHT_COLOR_ID, 'highlightColor', 'Highlight color', 'Band tint shades the strip behind the numbers.') +
  checkbox('nameSelected', OPTION_NAMES.nameSelected) + checkbox('letters', OPTION_NAMES.letters, 'Rows and columns before 1 read A, B instead of -1, 0. A lone 0 stays 0.')

// The numbers' color while no hex is chosen, as the labels compute it: the default's own, else the page's text color.
// A body color that does not parse reads as black, the browser's own default.
/** @param {Settings} values */
const unchosenColor = (values) => {
  const fixed = fixedNumbers(values, darkPage())
  if (fixed) return fixed
  const rgb = parseColor(window.getComputedStyle(document.body).color)
  return rgb ? toHex(rgb) : '#000000'
}

// What a control shows for `values`; the menu's Color has no readout and no Default button. A color's input shows the color the board has, which one with no
// hex of its own takes from the default or the page (the numbers) or mixes with the band under it (the highlight).
/** @type {Record<string, (values: Settings) => { value: string, readout: string, unset: boolean }>} */
const COLOR_SHOWN = {
  color: (values) => ({ value: savedHex(values.color) || unchosenColor(values), readout: savedHex(values.color) || (values.color === QUIET_COLOR ? 'default' : 'page text color'), unset: values.color === DEFAULT_SETTINGS.color }),
  band: (values) => ({ value: values.band, readout: values.band === DEFAULT_SETTINGS.band ? 'default' : values.band, unset: values.band === DEFAULT_SETTINGS.band }),
  highlightColor: (values) => ({ value: shownHighlight(values, darkPage(), darkPageColor()), readout: values.highlightColor || 'band tint', unset: !values.highlightColor })
}
/**
 * @param {HTMLElement} root
 * @param {string} name
 * @param {Settings} values
 */
export function drawControl (root, name, values) {
  const field = /** @type {HTMLInputElement} */ (root.querySelector(`[data-setting="${name}"]`))
  const readout = root.querySelector(`[data-readout="${name}"]`)
  if (name === 'size') {
    field.value = String(values.size)
    readout.textContent = `${values.size}%`
  } else {
    const shown = COLOR_SHOWN[name](values)
    field.value = shown.value
    if (readout) readout.textContent = shown.readout
    const unset = /** @type {HTMLButtonElement | null} */ (root.querySelector(`[data-act="default-${name}"]`))
    if (unset) unset.disabled = shown.unset
  }
}
/** @param {HTMLInputElement} target */
export const controlValue = (target) => (target.dataset.setting === 'size' ? Number(target.value) : target.type === 'checkbox' ? target.checked : target.value)

/**
 * @param {{ guard: Guard, version: string, settingsEntry: Feature, saved: Feature, store: Store, current: () => Settings, apply: (next: Settings) => void, preview: (next: Settings) => void, restoreSaved: () => void }} context
 *   `current` is the saved settings; `apply` saves-and-shows a draft, `preview` shows one unsaved, and `restoreSaved` goes back when the dialog closes.
 */
export function createDialog ({ guard, version, settingsEntry, saved, store, current, apply, preview, restoreSaved }) {
  const dialogs = guard.dialogsFor(settingsEntry)
  function open () {
    const { draft, changed, snapshot, save, restore, paste, copyPaste } = settingsDraft({ table: settingsTable, store, current, apply, show: (name) => drawDraft[name]?.(), runInDialog: (read) => saved.runInDialog(read) })
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version,
      detailsPage: 'adjustable-grid-labels.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed,
      onClosed: restoreSaved,
      snapshot,
      feature: settingsEntry,
      save,
      copyPaste: { ...copyPaste, upgrade: upgradedSides, apply: (values) => { paste(values); previewDraft() } },
      restore: () => { restore(); previewDraft() }
    })
    if (!body) return
    body.innerHTML = dialogBody(darkPageColor() !== '')
    const previewDraft = () => preview({ ...draft })
    /**
     * @param {string} name
     * @param {() => boolean} get
     */
    const drawBox = (name, get) => { const box = /** @type {HTMLInputElement} */ (body.querySelector(`[data-setting="${name}"]`)); box.checked = get() }
    /** @type {Record<string, () => void>} */
    const drawDraft = {
      size: () => drawControl(body, 'size', draft),
      color: () => drawControl(body, 'color', draft),
      // The unset highlight's swatch is its tint over the band.
      band: () => { drawControl(body, 'band', draft); drawDraft.highlightColor() },
      highlightColor: () => drawControl(body, 'highlightColor', draft),
      // The frame sets what the unset color and the unset highlight color show.
      frame: () => {
        const choice = /** @type {HTMLSelectElement | null} */ (body.querySelector('[data-setting="frame"]'))
        if (choice) choice.value = draft.frame
        drawDraft.color()
        drawDraft.highlightColor()
      }
    }
    for (const name of ['bold', 'nameSelected', 'letters']) drawDraft[name] = () => drawBox(name, () => draft[name])
    // Highlight color does nothing while there is no highlight, so its row goes and keeps its room, as Pen Tool Extras' rows do.
    drawDraft.highlight = () => {
      drawBox('highlight', () => draft.highlight)
      body.querySelector('[data-setting="highlightColor"]').closest(`.${ROW_CLASS}`).classList.toggle(ROW_HIDDEN, !draft.highlight)
    }
    SETTING_ROWS.forEach((row) => drawDraft[row.name]?.())
    body.addEventListener('click', settingsEntry.bind((event) => {
      const name = event.target.closest('[data-act^="default-"]')?.dataset.act.slice('default-'.length)
      if (!name) return
      draft[name] = DEFAULT_SETTINGS[name]
      drawDraft[name]()
      previewDraft()
    }))
    // `input` fires while the slider moves.
    body.addEventListener('input', settingsEntry.bind((event) => {
      const name = event.target.dataset.setting
      if (!name) return
      draft[name] = controlValue(event.target)
      drawDraft[name]?.()
      previewDraft()
    }))
  }
  return { open, dialogs }
}
