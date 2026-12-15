import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { saveTable } from '../../lib/settings-table.js'
import { createColorDialog } from './dialog.js'
import { DEFAULT_COLOR, SETTING_ROWS, readPageColor, earlyColor } from './page-color.js'
import { STYLE_ID, BOARD_ID, buildCss } from './page-css.js'

/**
 * Paints the page and starts the script on a SudokuPad page: `guard` is the entry's, `script` its name and version.
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { savedPageColor, settings: settingsEntry } = guard.features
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

  const dialogs = guard.dialogsFor(settingsEntry)
  const openDialog = createColorDialog({
    guard,
    script,
    dialogs,
    entry: settingsEntry,
    feature: savedPageColor,
    store: savedColorStore,
    page: { color: () => pageColor, show: (color) => { style.textContent = buildCss(color) }, save: saveColor }
  })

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
    const addEntry = () => addSettingsEntry(dialogs, settingsEntry, { name: 'darkpage', content: script.name, open: openDialog })
    if (typeof Framework.getApp !== 'function') return addEntry()
    return Framework.getApp().then(addEntry)
  }
  const startPage = guard.catchStartup(start)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPage)
  else startPage()
}
