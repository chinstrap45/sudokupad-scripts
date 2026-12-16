export const BOTTOM_ROW = '.controls-aux'
// SudokuPad's own rules make this row wrap and size its buttons in rem under a scale transform, so a cap in rem holds five a row at every window size, whichever script added which button. !important because an inline max-width on the row beats a stylesheet cap.
export const BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`

// Whether a style other than `ownStyleId` caps the row, at whatever width: an installed script may carry an older or newer `BOTTOM_ROW_CSS`.
/** @param {Document} doc @param {string} ownStyleId */
export const rowIsCapped = (doc, ownStyleId) => [...doc.querySelectorAll('style')]
  .some((style) => style.id !== ownStyleId && /\.controls-aux\s*\{\s*max-width:/.test(style.textContent))

// The button joins the bottom row SudokuPad already wraps; with no such row Framework skips it. SudokuPad binds button handlers only to buttons present when the controls were built, so a button added later needs refreshControls. Its onClick is left empty: the script's own listeners (lib/arrow-menu.js) take the press before SudokuPad sees it.
/**
 * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {{ name: string, title: string, content: string }} button
 */
export function installBottomRowButton (framework, app, { name, title, content }) {
  framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick () {} })
  app.refreshControls()
}
