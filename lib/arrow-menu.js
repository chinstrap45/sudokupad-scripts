/* eslint-disable no-unused-vars */
/* global SUDOKUPAD_PURPLE, claimPress, dropUntilPressEnds, PRESS_END_EVENTS, trackPointer, PRIMARY_BUTTON */ // eslint-disable-line no-redeclare
// WCAG 2.2 SC 2.5.8: a target is at least this many px each way.
const MIN_TARGET_PX = 24
const ARROW_BOX_PX = 14

// The corner arrow of a bottom-row button that opens a menu, drawn inside the button's `<div class="icon">`, in SudokuPad's purple.
function arrowBoxHtml (label, title) {
  return '<span data-role="menu" role="button" aria-haspopup="menu" aria-label="' + label + '" title="' + title + '" ' +
    'style="pointer-events:auto;position:absolute;right:-4px;bottom:-4px;box-sizing:border-box;width:' + ARROW_BOX_PX + 'px;height:' + ARROW_BOX_PX + 'px;' +
    `border:1.5px solid ${SUDOKUPAD_PURPLE};border-radius:3px;background:#fff;color:${SUDOKUPAD_PURPLE};font:700 7px/11px sans-serif;text-align:center">&#9660;</span>`
}

// The arrow's ::after widens its box to MIN_TARGET_PX, outward over the button's corner.
const arrowBoxCss = (arrow) => `${arrow}::after { content: ''; position: absolute; inset: -${(MIN_TARGET_PX - ARROW_BOX_PX) / 2}px; }`

// A bottom-row button with a corner arrow (`arrowBoxHtml`) that opens a menu above it. The button proper does the script's own thing on a short press;
// a hold or a right click on it, or a press on the arrow, opens the menu. The script gives the selectors and what to draw and do; the behaviors are not options.
const MENU_BOX_CSS = 'position:fixed;z-index:10000;width:max-content;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);overflow-y:auto;box-sizing:border-box;padding:6px;' +
  'border-radius:10px;background:#fff;color:#1d1b26;box-shadow:0 10px 30px rgba(30,20,60,.28),0 0 0 1px rgba(0,0,0,.08);font:14px/1.2 sans-serif;text-align:left;user-select:none'
// A menu should open fast, so the hold is shorter than a hold to edit.
const MENU_HOLD_MS = 500
const MENU_HOLD_SLOP_PX = 10
const MENU_EDGE_PX = 4
const MENU_GAP_PX = 12
// The menu's right edge reaches this far past the button's.
const MENU_OVERHANG_PX = 8
// What a user does inside the menu: a resize that comes in the task of one of these events is the menu's own refit, not the window's.
const MENU_ACTION_EVENTS = ['click', 'input', 'change', 'keydown']
// A field a press must reach unprevented (a slider's drag, a color picker). A checkbox is no field: its press is prevented with the rest of the menu's, so it takes no focus.
const MENU_FIELD = 'input:not([type=checkbox])'

// `feature` is the script's guard feature for the button (`bind` and `run`): a handler that throws turns it off. `button`, `arrow` and `menu` are selectors, `menu` an id selector (`#name`).
// `press` is what a short press on the button proper does; `draw(element)` fills the menu and `act(item)` follows a click on one of its `[data-act]` items;
// `beforeOpen` runs before each open.
function arrowMenu ({ feature, button, arrow, menu: menuSelector, pressedClass, press, draw, act, beforeOpen = () => {} }) {
  let menu = null
  // The open menu claims the press that would only close it (lib/press-claim.js).
  let releaseClaim = null
  // A press is on an input in the menu: a refit under a drag moves the button and with it the menu, which would move the slider under the pointer.
  let held = false
  let ownAction = false

  const within = (event, selector) => event.target.closest && event.target.closest(selector)
  const onArrow = (event) => within(event, arrow)
  const onButtonProper = (event) => within(event, button) && !onArrow(event)

  // The menu leaves the open state and is handed back still on the page, for a script that fades it out.
  function release () {
    const leaving = menu
    releaseClaim?.()
    releaseClaim = null
    menu = null
    held = false
    return leaving
  }

  const close = () => release()?.remove()

  function place () {
    const element = document.querySelector(button)
    if (!menu || !element) return
    const rect = element.getBoundingClientRect()
    const left = Math.min(Math.max(rect.right - menu.offsetWidth + MENU_OVERHANG_PX, MENU_EDGE_PX), window.innerWidth - menu.offsetWidth - MENU_EDGE_PX)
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

  // SudokuPad reads `event.target.dataset.control` on a control press, which the arrow lacks, and on a touch cancels the touchstart so no click follows: the arrow
  // takes the touch itself. SudokuPad runs a button's handler on press, which would step the button under a right click or a hold, so a press on the button proper
  // never reaches it. A mouse press on the button or arrow must not focus the button, so the keyboard stays with the puzzle.
  function listen () {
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
      if (!menu) open()
    }), true)
    let hold = null
    const endHold = () => {
      clearTimeout(hold)
      hold = null
    }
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
      if (!menu) return
      if (event.key !== 'Escape') {
        if (menu.contains(event.target)) event.stopPropagation()
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    }), true)
    // A refit the menu's own action asks for (a chip, a slider step) only places the menu again, once the press ends if one is held; the window's resize closes it.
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
      const focused = document.activeElement
      if (focused?.type !== 'color' || !menu.contains(focused)) close()
    }))
  }

  return {
    listen,
    close,
    release,
    isOpen: () => menu !== null,
    redraw: () => { if (menu) draw(menu) }
  }
}
