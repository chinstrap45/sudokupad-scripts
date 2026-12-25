import { SUDOKUPAD_PURPLE, CONTROLS_SELECTOR } from './sudokupad.js'
import { claimPress } from './press-claim.js'
import { dropUntilPressEnds, PRESS_END_EVENTS } from './press-end.js'
import { trackPointer } from './pointer-session.js'
import { PRIMARY_BUTTON, SECONDARY_BUTTON, MIN_TARGET_PX, wrapIndex } from './basics.js'
const ARROW_BOX_PX = 14

// The corner arrow of a bottom-row menu button, drawn inside the button's `<div class="icon">`.
/**
 * @param {string} label
 * @param {string} title
 */
export function arrowBoxHtml (label, title) {
  return '<span data-role="menu" role="button" tabindex="0" aria-haspopup="menu" aria-label="' + label + '" title="' + title + '" ' +
    'style="pointer-events:auto;position:absolute;right:-4px;bottom:-4px;box-sizing:border-box;width:' + ARROW_BOX_PX + 'px;height:' + ARROW_BOX_PX + 'px;' +
    `border:1.5px solid ${SUDOKUPAD_PURPLE};border-radius:3px;background:#fff;color:${SUDOKUPAD_PURPLE};font:700 7px/11px sans-serif;text-align:center">&#9660;</span>`
}

// SudokuPad's `button:focus { outline: none }` hides the browser's ring,
// so the arrow and the menu's items draw one; the arrow's has a white edge, to show on Dark Page's dark button.
/**
 * @param {string} arrow
 * @param {string} menu
 */
export const arrowMenuCss = (arrow, menu) => [
  `${arrow}::after { content: ''; position: absolute; inset: -${(MIN_TARGET_PX - ARROW_BOX_PX) / 2}px; }`,
  `${arrow}:focus-visible, ${menu} [data-act]:focus-visible { outline: 2px solid ${SUDOKUPAD_PURPLE}; outline-offset: 1px; }`,
  `${arrow}:focus-visible { box-shadow: 0 0 0 5px #fff; }`
].join('\n')

// A bottom-row button with a corner arrow (`arrowBoxHtml`): a short press does the script's own thing; a hold, a right click or a press on the
// arrow opens a menu above it. The script gives the selectors and what to draw and do; the behaviors are not options.

export const MENU_ROW_CSS = 'display:flex;align-items:center;gap:8px;height:26px;padding:0 8px 0 6px;border-radius:6px'
export const MENU_MUTED = '#8a8496'
export const MENU_ACTIVE_FILL = '#f1ebfb'
export const MENU_ACTIVE_INK = '#5b2a9a'
export const MENU_HOVER_FILL = '#f6f3f9'
export const MENU_DIVIDER_HTML = '<div style="height:1px;background:#ece8f2;margin:4px"></div>'
export const MENU_FOOT_CSS = 'padding:4px 6px;border-radius:6px;cursor:pointer;font-size:13px;color:#5d5868'
export const MENU_BOX_CSS = 'position:fixed;z-index:10000;width:max-content;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);overflow-y:auto;box-sizing:border-box;padding:6px;' +
  'border-radius:10px;background:#fff;color:#1d1b26;box-shadow:0 10px 30px rgba(30,20,60,.28),0 0 0 1px rgba(0,0,0,.08);font:14px/1.2 sans-serif;text-align:left;user-select:none'
// A menu should open fast, so the hold is shorter than a hold to edit.
export const MENU_HOLD_MS = 500
const MENU_HOLD_SLOP_PX = 10
const MENU_EDGE_PX = 4
const MENU_GAP_PX = 12
export const MENU_OVERHANG_PX = 8
// A resize in the task of one of these events is the menu's own refit, not the window's.
const MENU_ACTION_EVENTS = ['click', 'input', 'change', 'keydown']
// A field's press must reach it unprevented (a slider's drag, a color picker). A checkbox is no field: its press is prevented with the menu's, so it takes no focus.
const MENU_FIELD = 'input:not([type=checkbox])'
/** @type {Record<string, number>} */
export const ARROW_STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }
export const ACTIVATE_KEYS = ['Enter', ' ']

// `feature` is the script's guard feature for the button: a handler that throws turns it off. `menu` is an id selector (`#name`). `press` is a short press on the button proper;
// `draw(element)` fills the menu and `act(item)` follows a click on one of its `[data-act]` items, each focusable (a `<button>` or `tabindex="0"`);
// `closed` runs after every close, whichever way it comes, so a script can drop a preview the menu left unsaved.
/** @param {{ feature: Feature, button: string, arrow: string, menu: string, pressedClass: string, press: () => void, draw: (menu: HTMLElement) => void, act: (item: HTMLElement) => void, beforeOpen?: () => void, closed?: () => void }} options */
export function arrowMenu ({ feature, button, arrow, menu: menuSelector, pressedClass, press, draw, act, beforeOpen = () => {}, closed = () => {} }) {
  /** @type {HTMLElement | null} */
  let menu = null
  // The open menu claims the press that would only close it (lib/press-claim.js).
  /** @type {(() => void) | null} */
  let releaseClaim = null
  // A press is on an input in the menu: a refit under a drag would move the slider under the pointer.
  let held = false
  let ownAction = false

  // The target is any: a press can land on the document, which has no `closest`.
  /**
   * @param {{ target: any }} event
   * @param {string} selector
   */
  const within = (event, selector) => event.target.closest && event.target.closest(selector)
  /** @param {{ target: any }} event */
  const onArrow = (event) => within(event, arrow)
  /** @param {{ target: any }} event */
  const onButtonProper = (event) => within(event, button) && !onArrow(event)

  // An item is a `<button>` or a `tabindex="0"` element: any, as the elements `draw` puts under `[data-act]` are the script's own.
  /** @returns {any[]} */
  const items = () => [...menu.querySelectorAll('[data-act]')]
  // Only the keyboard puts the focus on an item: a press on one is prevented.
  const focusedItem = () => (menu ? items().indexOf(document.activeElement) : -1)
  // A press on a field does take the focus, so `:focus-visible` tells whether the keyboard reached it.
  const focusedByKeyboard = () => focusedItem() >= 0 || Boolean(menu?.contains(document.activeElement) && document.activeElement.matches(':focus-visible'))

  // The menu is handed back still on the page, for a script that fades it out. The button takes the focus back, not the arrow, which a script's redraw replaces.
  function release () {
    const leaving = menu
    const fromKeyboard = focusedByKeyboard()
    releaseClaim?.()
    releaseClaim = null
    menu = null
    held = false
    if (fromKeyboard) /** @type {HTMLElement | null} */ (document.querySelector(button))?.focus()
    if (leaving) feature.run(closed)
    return leaving
  }

  const close = () => release()?.remove()

  function place () {
    const element = document.querySelector(button)
    if (!menu || !element) return
    const rect = element.getBoundingClientRect()
    // A menu wider than the room left of its button covers more of the controls, never the board beside them.
    const columnLeft = document.querySelector(CONTROLS_SELECTOR)?.getBoundingClientRect().left ?? 0
    const left = Math.min(Math.max(rect.right - menu.offsetWidth + MENU_OVERHANG_PX, columnLeft, MENU_EDGE_PX), window.innerWidth - menu.offsetWidth - MENU_EDGE_PX)
    menu.style.left = `${Math.max(left, 0)}px`
    menu.style.top = `${Math.max(rect.top - menu.offsetHeight - MENU_GAP_PX, MENU_EDGE_PX)}px`
  }

  function open () {
    close()
    beforeOpen()
    if (!document.querySelector(button)) return
    menu = document.createElement('div')
    menu.id = menuSelector.slice(1)
    menu.setAttribute('role', 'menu')
    menu.style.cssText = MENU_BOX_CSS
    document.body.appendChild(menu)
    draw(menu)
    releaseClaim = claimPress()
    menu.addEventListener('pointerdown', feature.bind((event) => { held = Boolean(event.target.closest(MENU_FIELD)) }))
    // SudokuPad prevents the default of a press that reaches the page, which stops a slider's drag.
    for (const type of ['mousedown', 'pointerdown']) menu.addEventListener(type, feature.bind((event) => event.stopPropagation()))
    place()
  }

  // A menu opened from the keyboard takes the focus; one opened with a pointer leaves the keyboard with the puzzle.
  const focusFirst = () => { if (menu) items()[0]?.focus() }

  // A native button's Enter and Space are the browser's click, but not their repeats: a key held since it opened the menu would click the first item.
  /** @param {KeyboardEvent & { target: any }} event */
  function onItemKey (event) {
    const item = within(event, '[data-act]')
    if (!item) return
    if (ARROW_STEP[event.key]) {
      event.preventDefault()
      const usable = items().filter((each) => !each.disabled)
      usable[wrapIndex(usable.indexOf(item), ARROW_STEP[event.key], usable.length)].focus()
    } else if (ACTIVATE_KEYS.includes(event.key) && (event.repeat || !item.matches('button'))) {
      event.preventDefault()
      if (!event.repeat) act(item)
    }
  }

  // SudokuPad reads `event.target.dataset.control` on a control press, which the arrow lacks, and on a touch cancels the touchstart so no click follows: the arrow
  // takes the touch itself. SudokuPad runs a button's handler on press, which would step the button under a right click or a hold, so a press on the button proper
  // never reaches it. A mouse press on the button or arrow must not focus the button, so the keyboard stays with the puzzle.
  function listen () {
    /** @param {Event} event */
    const toggle = (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (menu) close()
      else open()
    }
    document.addEventListener('mousedown', feature.bind((event) => {
      if (onButtonProper(event)) event.stopPropagation()
      if (onArrow(event) || onButtonProper(event) || (within(event, menuSelector) && !within(event, MENU_FIELD))) event.preventDefault()
    }), true)
    document.addEventListener('click', feature.bind((event) => {
      if (onArrow(event)) return toggle(event)
      const item = within(event, `${menuSelector} [data-act]`)
      if (!item) return
      event.preventDefault()
      event.stopPropagation()
      act(item)
    }), true)
    document.addEventListener('touchstart', feature.bind((event) => {
      if (onArrow(event)) toggle(event)
      else if (onButtonProper(event)) { event.preventDefault(); event.stopPropagation() }
    }), { capture: true, passive: false })
    document.addEventListener('contextmenu', feature.bind((event) => {
      if (!within(event, button)) return
      event.preventDefault()
      if (menu) return
      // The Menu key and Shift+F10 come to the focused button as a contextmenu event with no right button.
      const fromKeyboard = event.button !== SECONDARY_BUTTON && document.querySelector(button).contains(document.activeElement)
      open()
      if (fromKeyboard) focusFirst()
    }), true)
    /** @type {ReturnType<typeof setTimeout> | null} */
    let hold = null
    const endHold = () => {
      clearTimeout(hold)
      hold = null
    }
    /** @param {boolean} on */
    const setPressed = (on) => document.querySelector(button)?.classList.toggle(pressedClass, on)
    document.addEventListener('pointerdown', feature.bind((event) => {
      if (menu && !within(event, menuSelector) && !onArrow(event)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        // A press outside the menu only closes it, so the click it ends with is dropped as well.
        if (event.button === PRIMARY_BUTTON) dropUntilPressEnds(['click'], document)
        close()
        return
      }
      endHold()
      if (!onButtonProper(event) || (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON)) return
      const { clientX, clientY } = event
      /** @param {PointerEvent} e */
      const moved = (e) => Math.hypot(e.clientX - clientX, e.clientY - clientY) > MENU_HOLD_SLOP_PX
      setPressed(true)
      hold = setTimeout(() => {
        hold = null
        feature.run(open)
      }, MENU_HOLD_MS)
      trackPointer(document, {
        move: (e) => { if (moved(e)) { endHold(); setPressed(false) } },
        end: (e) => {
          setPressed(false)
          feature.run(() => { if (hold !== null && e.type === 'pointerup') press() })
          endHold()
        }
      })
    }), true)
    // SudokuPad takes the arrow keys for the grid and prevents them, which would stop a slider's step: a key in the menu goes no further than the menu.
    window.addEventListener('keydown', feature.bind((event) => {
      if (ACTIVATE_KEYS.includes(event.key) && onArrow(event)) {
        if (event.repeat) return
        toggle(event)
        focusFirst()
        return
      }
      if (!menu) return
      if (event.key !== 'Escape') {
        if (!menu.contains(event.target)) return
        event.stopPropagation()
        onItemKey(event)
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    }), true)
    // A refit the menu's own action asks for only places the menu again, once any held press ends; the window's resize closes it.
    MENU_ACTION_EVENTS.forEach((type) => window.addEventListener(type, feature.bind((event) => {
      if (!menu?.contains(event.target)) return
      ownAction = true
      setTimeout(() => { ownAction = false }, 0)
    }), true))
    window.addEventListener('resize', feature.bind(() => {
      if (!menu) return
      if (!ownAction) close()
      else if (!held) place()
    }))
    PRESS_END_EVENTS.forEach((type) => window.addEventListener(type, feature.bind(() => {
      if (!held) return
      held = false
      place()
    }), true))
    // The window loses focus to a color input's own picker, which is not leaving the menu.
    window.addEventListener('blur', feature.bind(() => {
      if (!menu) return
      const focused = /** @type {HTMLInputElement | null} */ (document.activeElement)
      if (focused?.type !== 'color' || !menu.contains(focused)) close()
    }))
  }

  return {
    listen,
    close,
    release,
    isOpen: () => menu !== null,
    // The redraw replaces the items, so a focused one hands the focus to its successor.
    redraw () {
      if (!menu) return
      const focused = focusedItem()
      draw(menu)
      if (focused >= 0) items()[focused]?.focus()
    }
  }
}
