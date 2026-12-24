// The on/off switch at the top left of a bottom-row button, in the shape of SudokuPad's own settings toggle: filled with the knob right when on, outlined
// with the knob left when off. Drawn inside the button's `<div class="icon">` in the button's own `color`, and an on switch's knob is a hole the button's
// face shows through, so it follows a dark page by itself. `aria-hidden`: the button's own name says the state.
/** @param {boolean} on */
export function buttonSwitchHtml (on) {
  const picture = on
    ? '<path fill="currentColor" fill-rule="evenodd" d="M5.5 0h9a5.5 5.5 0 0 1 0 11h-9a5.5 5.5 0 0 1 0-11ZM14.5 2a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7Z"/>'
    : '<rect x=".75" y=".75" width="18.5" height="9.5" rx="4.75" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="5.5" cy="5.5" r="3" fill="currentColor"/>'
  return `<span data-role="switch" data-on="${on}" aria-hidden="true" style="pointer-events:none;position:absolute;left:-4px;top:-5px;line-height:0">` +
    `<svg viewBox="0 0 20 11" style="display:block;width:20px;height:11px">${picture}</svg></span>`
}

// Redraws the switch a button already holds. A grayed button (its feature off, lib/off-button.js) is given `on` false, whatever is saved.
/**
 * @param {Element} button
 * @param {boolean} on
 */
export function showButtonSwitch (button, on) {
  const drawn = button.querySelector('[data-role="switch"]')
  if (!drawn) return
  // The holder says it too, so a stylesheet can tell an off button's icon by an attribute of its own, with no `:has()` (a `:has()` makes the browser redo the page's styles on every change under it, #1924).
  drawn.parentElement?.setAttribute('data-on', String(on))
  drawn.outerHTML = buttonSwitchHtml(on)
}
