import { SUDOKUPAD_PURPLE, createGuard, lackingInternals } from '../../lib/sudokupad.js'
import { SETTINGS_DIALOG_NEEDS, showSettingsDialog, addSettingsEntry, snapshotStore, DIALOG_BUTTON_BORDER, pastedSettings } from '../../lib/settings-dialog.js'
import { saveTable, tableKeys } from '../../lib/settings-table.js'
import { DATA_KEY, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, SETTING_ROWS, readPageColor, earlyColor, LOCAL_DATA_KEY, READERS, copiedSettings } from './page-color.js'
import { CLASS_PREFIX, STYLE_ID, BOARD_ID, PAGE, PAGE_COLOR_VAR, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, buildCss } from './page-css.js'

// GM_info is absent without Tampermonkey, so the script cannot read @version; keep this equal to it.
const VERSION = '0.7.103'
// guardId in script-registry.js reads this line as written.
const SCRIPT_ID = 'dark-page'
const SCRIPT_NAME = 'Dark Page'

/** @type {Record<string, FeatureDeclaration>} */
const FEATURES = {
  savedPageColor: { label: 'saved color', needs: { 'Framework.getData': 'function' } },
  settings: {
    label: 'settings',
    needs: {
      ...SETTINGS_DIALOG_NEEDS,
      'Framework.setData': 'function',
      'Framework.removeData': 'function'
    },
    onSkip () {
      Framework.closeDialog()
    }
  }
}
const guard = createGuard({ script: SCRIPT_ID, name: SCRIPT_NAME, version: VERSION, features: FEATURES })
const { savedPageColor, settings: settingsEntry } = guard.features

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { VERSION, READERS, DATA_KEY, copiedSettings, pastedSettings, DEFAULT_COLOR, PAGE_SWATCHES, swatchIndexOf, readPageColor, earlyColor, LOCAL_DATA_KEY, buildCss, PAGE, BOARD_ID, STYLE_ID, PAGE_COLOR_VAR, PEN_TOOL_EXTRAS_TRAY_CLASS, TEXT_ANYWHERE_TRAY_CLASS, RULES_FONT_BAR_ID, lackingInternals, FEATURES }

function runPage () {
  // The page color goes in before the first paint, so the page is never SudokuPad's white first. The board's `#svgrenderer`
  // is in the page's own HTML, so `PAGE` matches as soon as the parser reaches it (the board watch below has the restyle that can
  // lag). A page whose storage cannot be read gets the default.
  let pageColor = DEFAULT_COLOR
  try {
    pageColor = earlyColor(window.localStorage) || DEFAULT_COLOR
  } catch (e) {
    // Best effort: `start` reads the color through Framework, which reports a storage it cannot read.
  }

  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = buildCss(pageColor)
  // Neither `document.head` nor, in some injectors, `document.documentElement` exists yet: the style goes in as the parser creates one.
  const attach = () => (document.head || document.documentElement).appendChild(style)
  if (document.documentElement) attach()
  else {
    new window.MutationObserver((records, observer) => {
      if (!document.documentElement) return
      observer.disconnect()
      attach()
    }).observe(document, { childList: true })
  }

  // Chrome can leave `body` unrestyled for `:has()` while the page is parsing, painting SudokuPad's white with the rule in place
  // (docs/research/dark-page/load-flash.md). Writing the rules again as the parser adds the board restyles it.
  if (document.readyState === 'loading') {
    const boardWatch = new window.MutationObserver(() => {
      if (!document.getElementById(BOARD_ID)) return
      boardWatch.disconnect()
      style.textContent = buildCss(pageColor)
    })
    boardWatch.observe(document, { childList: true, subtree: true })
    // A page with no board.
    document.addEventListener('DOMContentLoaded', () => boardWatch.disconnect())
  }

  // Save and Copy go through the store of the feature that reads the color at startup (lib/settings-dialog.js).
  const savedColorStore = guard.storeFor(savedPageColor)

  function saveColor (color) {
    saveTable(savedColorStore, SETTING_ROWS, { color })
    pageColor = color
    style.textContent = buildCss(pageColor)
  }

  const DIALOG_ID = `${CLASS_PREFIX}dialog`
  const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
  const INPUT_ID = `${CLASS_PREFIX}input`
  const SWATCH_CLASS = `${CLASS_PREFIX}swatch`
  const CUSTOM_CLASS = `${CLASS_PREFIX}custom`
  // One row of six swatches and Custom… (not the three-column palette of lib/color-block.js, which carries a pulldown above it), the marked one ringed. The page behind the dialog is the preview, so the dialog holds only the swatches. The color input lies unseen over the Custom… box, so a press on the box is a press on the input and opens the browser's picker.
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
  const dialogs = guard.dialogsFor(settingsEntry)
  // `pageColor` is set only after the write, so the stored color is all a failed Save or Paste can leave changed.
  const snapshotSave = () => snapshotStore(savedColorStore, tableKeys(SETTING_ROWS))

  function openDialog () {
    let picked = pageColor
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: VERSION,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => picked !== pageColor,
      // However the dialog closes (Save, Cancel, Escape), the page goes back to the saved color; a Save has already made it the saved one.
      onClosed: () => { style.textContent = buildCss(pageColor) },
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => saveColor(picked),
      copyPaste: {
        copied: () => savedPageColor.runInDialog(() => copiedSettings(savedColorStore)),
        readers: READERS,
        // The draft takes the paste only once it is saved, so a paste that failed leaves the dialog showing what it showed.
        apply: (values) => {
          if (!(DATA_KEY in values)) return
          saveColor(values[DATA_KEY])
          show(pageColor)
        }
      },
      restore: () => show(DEFAULT_COLOR)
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
      style.textContent = buildCss(picked)
    }
    const show = (color) => {
      picked = color
      input.value = color
      preview()
    }
    preview()
    // One listener for the swatches; a press on Custom… lands on the color input, which opens the picker itself.
    body.addEventListener('click', settingsEntry.bind((event) => {
      const swatch = /** @type {HTMLElement} */ (event.target).closest(`.${SWATCH_CLASS}`)
      if (swatch) show(/** @type {HTMLElement} */ (swatch).dataset.color)
    }))
    // `input` fires while the picker moves.
    input.addEventListener('input', settingsEntry.bind(() => { picked = input.value.toLowerCase(); preview() }))
  }

  // At DOMContentLoaded Framework exists (before the app is ready). What it reads is the saved color, and the early
  // read is corrected to it, "nothing saved" included; a read that fails keeps the color already painted.
  function start () {
    // Tampermonkey can run this before SudokuPad's deferred scripts, at 'interactive' too, so with no Framework it starts again at DOMContentLoaded (#1641). After
    // that event, a page with no Framework is not SudokuPad (the match covers other crackingthecryptic.com pages).
    if (typeof Framework === 'undefined') return document.addEventListener('DOMContentLoaded', startPage, { once: true })
    guard.probe({ roots: { Framework } })
    const saved = savedPageColor.run(() => readPageColor(Framework), () => pageColor)
    if (saved !== pageColor) {
      pageColor = saved
      style.textContent = buildCss(pageColor)
    }
    // The entry waits for the app, as every other script's does; with no getApp it goes in now, as theirs do.
    const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: 'darkpage', content: SCRIPT_NAME, open: openDialog })
    if (typeof Framework.getApp !== 'function') return addEntry()
    return Framework.getApp().then(addEntry)
  }
  const startPage = guard.catchStartup(start)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPage)
  else startPage()
}

if (typeof document !== 'undefined') runPage()
