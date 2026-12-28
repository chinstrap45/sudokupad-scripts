import { MENU_ACTIVE_FILL, arrowMenu, arrowMenuCss } from '../../lib/arrow-menu.js'
import { installBottomRowButton } from '../../lib/bottom-row.js'
import { showButtonSwitch } from '../../lib/button-switch.js'
import { nameToolButton } from '../../lib/off-button.js'
import { PRESS_LAYER } from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/basics.js'
import { paint, setMode } from './cell-coloring.js'
import { buttonLabel, iconHtml } from './chips.js'
import { CLASS_PREFIX, MENU, MENU_FADE_MS, STYLE_CSS, STYLE_ID } from './editor-css.js'
import { drawMenu, renderMenu } from './editor-view.js'
import { cellChips } from './groups.js'
import { paletteKeyColor } from './palette-layout.js'
import { setActive } from './profiles.js'
import { modeWord, pressedMode } from './saved-settings.js'

/** @typedef {import('./types.js').Chip} Chip */
/** @typedef {import('./types.js').Session} Session */
/** @typedef {import('./types.js').App} App */

export const BOTTOM_ROW_STYLE_ID = 'auto-color-layer-row'

/**
 * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {string} word
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 */
export const installButton = (framework, app, word, chips, colorOf) =>
  installBottomRowButton(framework, app, { name: 'autocolorlayer', title: buttonLabel(word), content: iconHtml(word, chips, colorOf) })
export const BUTTON = '#control-autocolorlayer'
const ARROW = `${BUTTON} [data-role="menu"]`
const PRESSED_CLASS = `${CLASS_PREFIX}pressed`
// The pressed look is a class, set on pointerdown: the button's `mousedown` is cancelled, and an engine may then drop `:active`.
export const BUTTON_CSS = [
  `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
  arrowMenuCss(ARROW, MENU)
].join('\n')
export const BUTTON_STYLE_ID = 'auto-color-layer-button'

// The button switches the cell coloring, so it is off when that is.
/** @param {Pick<Session, 'guard' | 'coloring'>} session */
const buttonOffNote = ({ guard, coloring }) => guard.offNote([coloring])

// The present script, alone or as the Megapack's part, by its button.
const oldCopyRuns = () => document.querySelector('#control-colorbydigit') !== null
const OLD_COPY_NOTE = '. The old Auto Color Cells is running too: switch it off in the Puzzle Megapack.'

// SudokuPad gives the button the title it was added with and no aria-label.
/** @param {Session} session */
export function labelButton (session) {
  const button = /** @type {HTMLElement | null} */ (document.querySelector(BUTTON))
  if (!button) return
  const offNote = buttonOffNote(session)
  showButtonSwitch(button, offNote === null && session.mode.on)
  if (offNote === null) button.setAttribute('aria-pressed', String(session.mode.on))
  else button.removeAttribute('aria-pressed')
  nameToolButton(button, buttonLabel(modeWord(session.mode)) + (oldCopyRuns() ? OLD_COPY_NOTE : ''), offNote)
}

// The palette can change after the button was drawn, so the icon is redrawn.
/** @param {Session} session */
export function redraw (session) {
  session.modeButton.run(() => {
    const icon = document.querySelector(`${BUTTON} .icon`)
    if (icon) icon.outerHTML = iconHtml(modeWord(session.mode), cellChips(session.loadGroups()), paletteKeyColor)
    labelButton(session)
  })
}

// The menu after a pick, fading out: no longer the open menu, so a click on the arrow or the button opens a new one.
/** @type {HTMLElement | null} */
let leavingMenu = null
/** @type {ReturnType<typeof setTimeout> | null} */
let menuTimer = null
/** @type {ReturnType<typeof arrowMenu> | null} */
let buttonMenu = null

export const redrawMenu = () => buttonMenu?.redraw()

// An open menu shows the profile in force after an Undo or Redo that moved it.
/** @param {Session} session */
export function followMode (session) {
  session.onModeShown(() => {
    redraw(session)
    buttonMenu?.redraw()
  })
}

const dropLeavingMenu = () => {
  clearTimeout(menuTimer)
  menuTimer = null
  leavingMenu?.remove()
  leavingMenu = null
}
export const closeMenu = () => {
  dropLeavingMenu()
  buttonMenu?.close()
}

const MENU_BLINK_MS = 60
/** @param {HTMLElement} pickedRow */
function fadeMenu (pickedRow) {
  if (!buttonMenu?.isOpen() || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return closeMenu()
  dropLeavingMenu()
  leavingMenu = buttonMenu.release()
  const leaving = leavingMenu
  pickedRow.style.background = MENU_ACTIVE_FILL
  menuTimer = setTimeout(() => {
    leaving.classList.add(`${CLASS_PREFIX}closing`)
    menuTimer = setTimeout(dropLeavingMenu, MENU_FADE_MS)
  }, MENU_BLINK_MS)
}

/**
 * @param {Session} session
 * @param {App} app
 * @param {number} index
 * @param {HTMLElement} pickedRow
 */
function switchProfile (session, app, index, pickedRow) {
  const { loadState, saveState } = session
  const state = loadState()
  fadeMenu(pickedRow)
  if (index === state.active) return
  const next = setActive(state, index)
  saveState(next)
  paint(session, app)
  redraw(session)
}

/**
 * @param {Session} session
 * @param {App} app
 * @param {() => void} openEditor
 */
export function listenForButton (session, app, openEditor) {
  const { modeButton, editor, loadState } = session
  buttonMenu = arrowMenu({
    feature: modeButton,
    button: BUTTON,
    arrow: ARROW,
    menu: MENU,
    pressedClass: PRESSED_CLASS,
    press: () => { if (buttonOffNote(session) === null) setMode(session, app, pressedMode(session.mode)) },
    beforeOpen () {
      dropLeavingMenu()
      redraw(session)
      writeStyle(STYLE_ID, STYLE_CSS)
    },
    draw: (element) => drawMenu(element, renderMenu(loadState(), paletteKeyColor, { edit: !editor.off })),
    act (row) {
      if (row.dataset.act === 'edit') {
        closeMenu()
        openEditor()
      } else {
        switchProfile(session, app, Number(row.dataset.index), row)
      }
    }
  })
  buttonMenu.listen()
  // The old copy can start after this one, so the tooltip is read again as the pointer reaches the button.
  document.addEventListener('pointerover', (event) => { if (/** @type {Element} */ (event.target).closest?.(BUTTON)) labelButton(session) }, true)
}
