import { onDocumentReady, onSudokuPad } from '../../lib/boot.js'
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { saveTable } from '../../lib/settings-table.js'
import { createColorDialog } from './dialog.js'
import { DEFAULT_COLOR, SETTING_ROWS, readPageColor, earlyColor } from './page-color.js'
import { STYLE_ID, BOARD_CLASS, BOARD_ID, buildCss } from './page-css.js'

/**
 * Paints the page and starts the script on a SudokuPad page, with the entry's `guard` and `script`.
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { savedPageColor, settings: settingsEntry } = guard.features
  // The page color goes in before the first paint, so SudokuPad's white never shows. The board's `#svgrenderer` is in the page's own HTML,
  // and the rules apply from the moment the parser reaches it (`markPage` below). A page whose storage cannot be read gets the default.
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

  // True once the page has its board, which the class on the root tells the rules.
  const markPage = () => {
    if (!document.getElementById(BOARD_ID)) return false
    document.documentElement.classList.add(BOARD_CLASS)
    return true
  }
  // A page still being parsed is marked as the parser adds the board, before the next frame.
  if (!markPage() && document.readyState === 'loading') {
    const boardWatch = new window.MutationObserver(() => { if (markPage()) boardWatch.disconnect() })
    boardWatch.observe(document, { childList: true, subtree: true })
    // A page with no board.
    document.addEventListener('DOMContentLoaded', () => boardWatch.disconnect())
  }

  // Save and Copy go through the store of the feature that reads the color at startup (lib/settings-dialog.js).
  const savedColorStore = guard.storeFor(savedPageColor)

  /** @param {string} color */
  function saveColor (color) {
    saveTable(savedColorStore, SETTING_ROWS, { color })
    pageColor = color
    style.textContent = buildCss(pageColor)
  }

  const dialogs = guard.dialogsFor(settingsEntry)
  const openDialog = createColorDialog({
    guard,
    script,
    dialogs,
    entry: settingsEntry,
    feature: savedPageColor,
    store: savedColorStore,
    page: { color: () => pageColor, show: (/** @type {string} */ color) => { style.textContent = buildCss(color) }, save: saveColor }
  })

  // At DOMContentLoaded Framework exists (before the app is ready). What it reads is the saved color, and the early
  // read is corrected to it, "nothing saved" included; a read that fails keeps the color already painted.
  function start () {
    guard.probe({ roots: { Framework } })
    const saved = savedPageColor.run(() => readPageColor(Framework), () => pageColor)
    if (saved !== pageColor) {
      pageColor = saved
      style.textContent = buildCss(pageColor)
    }
    // The entry waits for the app, as every other script's does; with no getApp it goes in now, as theirs do.
    const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: 'darkpage', content: script.name, open: openDialog })
    if (typeof Framework.getApp !== 'function') return addEntry()
    return Framework.getApp().then(addEntry)
  }
  onDocumentReady(() => onSudokuPad(guard.catchStartup(start)))
}
