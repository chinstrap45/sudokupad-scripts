// The mode button and its profile menu.
import { MENU_ACTIVE_FILL, arrowMenu, arrowMenuCss } from '../../lib/arrow-menu.js'
import { installBottomRowButton } from '../../lib/bottom-row.js'
import { showButtonSwitch } from '../../lib/button-switch.js'
import { nameToolButton } from '../../lib/off-button.js'
import { PRESS_LAYER } from '../../lib/settings-dialog.js'
import { writeStyle } from '../../lib/basics.js'
import { recolor, recordingModeStep, setMode } from './cell-coloring.js'
import { buttonLabel, iconHtml } from './chips.js'
import { planSwitch } from './color-plan.js'
import { CLASS_PREFIX, MENU, MENU_FADE_MS, STYLE_CSS, STYLE_ID } from './editor-css.js'
import { drawMenu, renderMenu } from './editor-view.js'
import { cellChips, sameGroups } from './groups.js'
import { paletteKeyColor } from './palette-layout.js'
import { activeGroups, cellProfile, setActive } from './profiles.js'
import { modeWord, pressedMode } from './saved-settings.js'

/** @typedef {import('./types.js').Chip} Chip */

export const BOTTOM_ROW_STYLE_ID = 'color-by-digit-row'

/**
 * @param {Pick<SudokuPadFramework, 'addControlButton'>} framework
 * @param {Pick<SudokuPadApp, 'refreshControls'>} app
 * @param {string} word
 * @param {Chip[]} chips
 * @param {(key: string) => string} colorOf
 */
export const installButton = (framework, app, word, chips, colorOf) =>
  installBottomRowButton(framework, app, { name: 'colorbydigit', title: buttonLabel(word), content: iconHtml(word, chips, colorOf) })
export const BUTTON = '#control-colorbydigit'
const ARROW = `${BUTTON} [data-role="menu"]`
const PRESSED_CLASS = `${CLASS_PREFIX}pressed`
// The pressed look is a class, set on pointerdown: the button's `mousedown` is cancelled, and an engine may then drop `:active`.
export const BUTTON_CSS = [
  `${BUTTON}.${PRESSED_CLASS} { ${PRESS_LAYER} !important; }`,
  arrowMenuCss(ARROW, MENU)
].join('\n')
export const BUTTON_STYLE_ID = 'color-by-digit-button'

// The button turns the cell coloring on and off, so it is off when that is.
const buttonOffNote = ({ guard, coloring }) => guard.offNote([coloring])

// SudokuPad gives the button the title it was added with and no aria-label.
export function labelButton (session) {
  const button = /** @type {HTMLElement | null} */ (document.querySelector(BUTTON))
  if (!button) return
  const offNote = buttonOffNote(session)
  showButtonSwitch(button, offNote === null && session.mode.on)
  if (offNote === null) button.setAttribute('aria-pressed', String(session.mode.on))
  else button.removeAttribute('aria-pressed')
  nameToolButton(button, buttonLabel(modeWord(session.mode)), offNote)
}

// The palette can change after the button was drawn, so the icon is drawn from it again.
export function redraw (session) {
  session.modeButton.run(() => {
    const icon = document.querySelector(`${BUTTON} .icon`)
    if (icon) icon.outerHTML = iconHtml(modeWord(session.mode), cellChips(session.loadGroups()), paletteKeyColor)
    labelButton(session)
  })
}

// The menu after a pick, fading out: no longer the open menu, so a click on the arrow or the button opens a new one.
let leavingMenu = null
let menuTimer = null
// The button and its menu (lib/arrow-menu.js), built once the mode's actions are at hand.
let buttonMenu = null

// An open menu is drawn again when the feature goes off or on.
export const redrawMenu = () => buttonMenu?.redraw()

// An open menu shows the profile in force after an Undo or Redo that moved it.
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

function switchProfile (session, app, index, pickedRow) {
  const { mode, loadState, saveState, restoredAt } = session
  const state = loadState()
  fadeMenu(pickedRow)
  if (index === state.active) return
  const next = setActive(state, index)
  saveState(next)
  const [oldGroups, groups] = [activeGroups(state), activeGroups(next)]
  if (mode.on && !sameGroups(oldGroups, groups)) {
    recordingModeStep(session, app, mode, mode, () => recolor(session, app, (plans) => planSwitch(plans, oldGroups, groups, restoredAt)), { from: cellProfile(state), to: cellProfile(next) })
  }
  redraw(session)
}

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
}
