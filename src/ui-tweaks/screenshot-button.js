import { installBottomRowButton, removeBottomRowButton } from '../../lib/bottom-row.js'
import { nameToolButton } from '../../lib/off-button.js'

const BUTTON_NAME = 'uitweaksscreenshot'
const BUTTON_LABEL = 'Screenshot'
// A camera in the row's own ink, as SudokuPad's icons are: its rules size the svg, and `evenodd` cuts the lens out of the body.
const ICON = '<div class="icon"><svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="' +
  'M9 4.5h6l1.5 2.3H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.8a2 2 0 0 1 2-2h3.5Z' +
  'M12 8.7a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9ZM12 10.7a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5Z"/></svg></div>'

/**
 * The bottom row's button for SudokuPad's own Screenshot dialog: gives the function that shows or removes it.
 * @param {Guard} guard
 * @returns {(on: boolean) => void}
 */
export function createScreenshotButton (guard) {
  const { screenshotButton: feature } = guard.features
  let wanted = false
  let present = false
  let wired = false
  const drawn = () => /** @type {HTMLElement | null} */ (document.querySelector(`#control-${BUTTON_NAME}`))
  function nameButton () {
    const button = drawn()
    if (button) nameToolButton(button, BUTTON_LABEL, guard.offNote([feature]))
  }
  // SudokuPad has the dialog up by the time its async handler returns, and draws the picture after. A picture that fails is its own error, as from its menu,
  // and leaves the button on; a failure with no dialog up goes to the guard.
  // SudokuPad's `featureEnabled` is not asked: it is false on this feature always, and SudokuPad's own menu entry does not read it.
  const open = feature.bind(() => {
    const opening = Framework.features.screenshot.handleOpenDialog()
    if (!document.querySelector('.dialog')) return opening
  })
  const draw = () => feature.run(() => {
    if (!present || wanted === (drawn() !== null)) return
    if (!wanted) return removeBottomRowButton(Framework, Framework.app, BUTTON_NAME)
    installBottomRowButton(Framework, Framework.app, { name: BUTTON_NAME, title: BUTTON_LABEL, content: ICON, onClick: open })
    wired = true
    nameButton()
  })
  feature.onSkip(() => {
    if (wired) nameButton()
    else drawn()?.remove()
  })
  feature.whenPresent(() => {
    present = true
    draw()
  })
  return (on) => {
    wanted = on
    draw()
  }
}
