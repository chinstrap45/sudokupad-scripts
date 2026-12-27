import { SUDOKUPAD_PURPLE } from '../../lib/sudokupad.js'
import { showSettingsDialog, snapshotStore, DIALOG_BUTTON_BORDER } from '../../lib/settings-dialog.js'
import { tableKeys } from '../../lib/settings-table.js'
import { DATA_KEY, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, SETTING_ROWS, READERS, copiedSettings } from './page-color.js'
import { CLASS_PREFIX } from './page-css.js'

const DIALOG_ID = `${CLASS_PREFIX}dialog`
const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
const INPUT_ID = `${CLASS_PREFIX}input`
const SWATCH_CLASS = `${CLASS_PREFIX}swatch`
const CUSTOM_CLASS = `${CLASS_PREFIX}custom`
// One row of six swatches and Custom… (lib/color-block.js's three-column palette carries a pulldown). The page behind is the preview. The color input lies unseen over Custom…, so a press on the box opens the browser's picker.
const DIALOG_CSS = [
  `#${DIALOG_ID} .${CLASS_PREFIX}color-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 6px 0; position: relative; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}color-label { display: block; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap { position: relative; display: inline-block; }`,
  `#${DIALOG_ID} .${CLASS_PREFIX}custom-wrap:focus-within { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 2px; border-radius: 8px; }`,
  `#${DIALOG_ID} .${SWATCH_CLASS} { width: 36px; height: 36px; padding: 0; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; cursor: pointer; }`,
  `#${DIALOG_ID} .${CUSTOM_CLASS} { display: block; box-sizing: border-box; height: 36px; padding: 0 10px; line-height: 32px; border: 2px solid ${DIALOG_BUTTON_BORDER}; border-radius: 8px; background: #fff; color: #222; font-size: 14px; }`,
  `#${DIALOG_ID} .${SWATCH_CLASS}[aria-pressed="true"], #${DIALOG_ID} .${CUSTOM_CLASS}[data-marked="true"] { border-color: ${SUDOKUPAD_PURPLE}; box-shadow: 0 0 0 2px #fff, 0 0 0 4px ${SUDOKUPAD_PURPLE}; }`,
  `#${DIALOG_ID} #${INPUT_ID} { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }`
].join('\n')

/**
 * Returns a function that opens the Page color dialog. `page`: `color()` is the color in force, `show(color)` paints one without saving it, `save(color)` keeps it.
 * @param {{ guard: Guard, script: { name: string, version: string }, dialogs: DialogFramework, entry: Feature, feature: Feature, store: Store, page: { color: () => string, show: (color: string) => void, save: (color: string) => void } }} context
 */
export function createColorDialog ({ guard, script, dialogs, entry, feature, store, page }) {
  // `page.color()` is set only after the write, so the stored color is all a failed Save or Paste can leave changed.
  const snapshotSave = () => snapshotStore(store, tableKeys(SETTING_ROWS))

  return function openDialog () {
    let picked = page.color()
    // A Save after Restore defaults writes the color even when this tab already had it, since another tab may have saved another.
    let restored = false
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: script.name,
      detailsPage: 'dark-page.html',
      version: script.version,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => restored || picked !== page.color(),
      // However the dialog closes, the page goes back to the saved color; a Save has already made the pick the saved one.
      onClosed: () => page.show(page.color()),
      snapshot: snapshotSave,
      feature: entry,
      save: () => page.save(picked),
      copyPaste: {
        copied: () => feature.runInDialog(() => copiedSettings(store)),
        readers: READERS,
        // The draft takes the paste only once it is saved, so a paste that failed leaves the dialog showing what it showed.
        apply: (values) => {
          if (!(DATA_KEY in values)) return
          page.save(values[DATA_KEY])
          show(page.color())
        }
      },
      restore: () => {
        restored = true
        show(DEFAULT_COLOR)
      }
    })
    if (!body) return
    const swatches = PAGE_SWATCHES.map((swatch) => `<button type="button" class="${SWATCH_CLASS}" data-color="${swatch.color}" title="${swatch.name}" aria-label="${swatch.name}" style="background-color: ${swatch.color}"></button>`).join('')
    body.innerHTML = `<label class="${CLASS_PREFIX}color-label" for="${INPUT_ID}">Page color</label><div class="${CLASS_PREFIX}color-row">${swatches}<span class="${CLASS_PREFIX}custom-wrap"><span class="${CUSTOM_CLASS}">Custom…</span><input type="color" id="${INPUT_ID}" value="${picked}"></span></div>`
    const input = /** @type {HTMLInputElement} */ (document.getElementById(INPUT_ID))
    const buttons = /** @type {HTMLButtonElement[]} */ ([...body.querySelectorAll(`.${SWATCH_CLASS}`)])
    const custom = /** @type {HTMLElement} */ (body.querySelector(`.${CUSTOM_CLASS}`))
    const preview = () => {
      const marked = swatchIndexOf(picked)
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === marked)))
      custom.dataset.marked = String(marked < 0)
      page.show(picked)
    }
    /** @param {string} color */
    const show = (color) => {
      picked = color
      input.value = color
      preview()
    }
    preview()
    body.addEventListener('click', entry.bind((/** @type {MouseEvent} */ event) => {
      const swatch = /** @type {HTMLElement} */ (event.target).closest(`.${SWATCH_CLASS}`)
      if (swatch) show(/** @type {HTMLElement} */ (swatch).dataset.color)
    }))
    // `input` fires while the picker moves.
    input.addEventListener('input', entry.bind(() => { picked = input.value.toLowerCase(); preview() }))
  }
}
