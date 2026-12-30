export const BOTTOM_ROW = '.controls-aux'
// SudokuPad wraps this row and sizes its buttons in rem under a scale transform, so a rem cap holds five a row at every window size. !important: an inline max-width on the row beats a stylesheet cap.
export const BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`

// At whatever width: an installed script may carry an older or newer `BOTTOM_ROW_CSS`.
/** @param {Document} doc @param {string} ownStyleId */
export const rowIsCapped = (doc, ownStyleId) => [...doc.querySelectorAll('style')]
  .some((style) => style.id !== ownStyleId && /\.controls-aux\s*\{\s*max-width:/.test(style.textContent))

// With no bottom row Framework skips the button. SudokuPad binds handlers only to buttons present when the controls were built, so a later one needs refreshControls. SudokuPad calls `onClick` on the press, as for its own buttons; a button with a menu leaves it out, since the script's own listeners (lib/arrow-menu.js) take the press before SudokuPad sees it.
/**
 * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {{ name: string, title: string, content: string, onClick?: () => void }} button
 */
export function installBottomRowButton (framework, app, { name, title, content, onClick = () => {} }) {
  framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick })
  app.refreshControls()
}

/**
 * @param {Pick<SudokuPadFramework, 'removeControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {string} name
 */
export function removeBottomRowButton (framework, app, name) {
  framework.removeControlButton(name)
  app.refreshControls()
}
