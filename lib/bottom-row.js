/* eslint-disable no-unused-vars */
const BOTTOM_ROW = '.controls-aux'
// SudokuPad's own rules make this row wrap and size its buttons in rem under a scale transform, so a cap in rem holds five a row at every window size, whichever script added which button. !important because an inline max-width on the row beats a stylesheet cap.
const BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`

// The button joins the bottom row SudokuPad already wraps; with no such row Framework skips it. SudokuPad binds button handlers only to buttons present when the controls were built, so a button added later needs refreshControls. Its onClick is left empty: the script's own listeners (lib/arrow-menu.js) take the press before SudokuPad sees it.
/**
 * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {{ name: string, title: string, content: string }} button
 */
function installBottomRowButton (framework, app, { name, title, content }) {
  framework.addControlButton({ parent: BOTTOM_ROW, name, title, content, onClick () {} })
  app.refreshControls()
}
