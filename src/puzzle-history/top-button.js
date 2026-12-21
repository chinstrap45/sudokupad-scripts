// The Puzzle History button in SudokuPad's top bar, left of the timer. It is the timer's sibling: SudokuPad's Hide Timer setting hides the
// whole `.game-clock`, and a press inside it pauses the timer.
import { writeStyle } from '../../lib/basics.js'
import { keepPressKeys } from '../../lib/welcome-bar.js'

export const TOP_BUTTON_CLASS = 'puzzle-history-top-button'
// On the button while the top bar has no room for its words.
const ICON_ONLY = 'data-icon-only'
// A list with a clock, stroked in the bar's white.
const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5h17M3 11.5h7M3 17.5h6"/><circle cx="17" cy="16" r="5.2"/><path d="M17 13.4V16l1.8 1.2"/></svg>'

const BUTTON = `.topbar .${TOP_BUTTON_CLASS}`
// SudokuPad styles buttons by tag and fills every SVG path in its top bar.
const CSS = [
  `${BUTTON} { display: flex; flex: none; align-items: center; align-self: center; gap: 7px; box-sizing: border-box; width: auto; height: 30px; margin: 0 10px 0 auto; padding: 0 12px 0 9px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .16); color: #fff; font: 15px/20px Roboto, Arial, sans-serif; white-space: nowrap; cursor: pointer; }`,
  `${BUTTON}:hover { background: rgba(255, 255, 255, .28); }`,
  `${BUTTON}:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }`,
  `${BUTTON} svg, ${BUTTON} svg * { fill: none !important; }`,
  `${BUTTON}[${ICON_ONLY}] { margin-right: 6px; padding: 0 5px; }`,
  `${BUTTON}[${ICON_ONLY}] span { display: none; }`,
  // The timer's own `margin-left: auto` would share the free space with the button's.
  `${BUTTON} + .game-clock { margin-left: 0; }`,
  `.setting-hidetimer ${BUTTON} { margin-right: 1rem; }`
].join('\n')

// Whether the button, as it is now, lies over what comes before it in the bar, or that has wrapped under the bar. The "Play in SudokuPad"
// link overflows its shrunk box, so every element is measured and not only the bar's own children.
/** @param {Element} button */
function crowded (button) {
  const bar = button.parentElement.getBoundingClientRect()
  const { left } = button.getBoundingClientRect()
  let before = button.previousElementSibling
  while (before) {
    const over = [before, ...before.querySelectorAll('*')].some((el) => {
      const box = el.getBoundingClientRect()
      return box.width > 0 && (box.right > left || box.bottom > bar.bottom)
    })
    if (over) return true
    before = before.previousElementSibling
  }
  return false
}

/** @param {{ feature: Feature, name: string, open: () => void }} options */
export function addTopButton ({ feature, name, open }) {
  const clock = document.querySelector('.topbar .game-clock')
  if (!clock) throw new Error('SudokuPad has no timer in its top bar')
  const bar = clock.parentElement
  writeStyle(`${TOP_BUTTON_CLASS}-style`, CSS)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = TOP_BUTTON_CLASS
  button.setAttribute('aria-label', name)
  button.innerHTML = ICON
  const words = document.createElement('span')
  words.textContent = name
  button.append(words)
  button.addEventListener('click', feature.bind(open))
  keepPressKeys(feature, button)
  bar.insertBefore(button, clock)
  const fit = feature.bind(() => {
    button.removeAttribute(ICON_ONLY)
    button.removeAttribute('title')
    if (!crowded(button)) return
    button.setAttribute(ICON_ONLY, '')
    button.title = name
  })
  // The window, the link SudokuPad shows or hides and the timer each change a size here.
  const sizes = new window.ResizeObserver(fit)
  for (const el of [bar, ...bar.children, ...bar.querySelectorAll('a')]) if (el !== button) sizes.observe(el)
  document.fonts.ready.then(fit)
  fit()
}
