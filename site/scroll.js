/* eslint-env browser */
'use strict'
// In a wide window the text scrolls inside <main> and not the document (style.css). A browser gives the document alone its scroll keys,
// the wheel from anywhere on the page, and its old place on Back: this gives them to <main>.
const main = document.querySelector('main')
const menu = document.querySelector('.menu-stay')
const overflows = (box) => box.scrollHeight > box.clientHeight
// Whether a key or a wheel turn at `at` is the text's: not when it is in the text already, or in a menu that scrolls by itself.
const isForText = (at) => overflows(main) && !main.contains(at) && !(menu.contains(at) && overflows(menu))

// A scroll key acts on what has the focus, so <main> has it while the key is down. Not from the load on: Tab would skip the menu.
const SCROLL_KEYS = [' ', 'PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp']
main.tabIndex = -1
addEventListener('keydown', (event) => {
  const from = document.activeElement
  if (!SCROLL_KEYS.includes(event.key) || !isForText(from)) return
  main.focus({ preventScroll: true })
  if (from !== document.body) addEventListener('keyup', () => from.focus({ preventScroll: true }), { once: true })
}, true)
addEventListener('wheel', (event) => {
  // With Ctrl the wheel zooms. Firefox gives deltaY in px only while nobody reads deltaMode.
  if (!event.ctrlKey && isForText(event.target)) main.scrollBy(0, event.deltaY)
}, { passive: true })

// Where the text is, kept in the history entry. A click may leave the page while the text still moves, before its scrollend.
const keep = () => history.replaceState({ top: main.scrollTop }, '')
const putBack = (state) => { if (state) main.scrollTop = state.top }
// A link to the page it is on keeps the entry's state in Chrome, and opens at the top.
let left = performance.getEntriesByType('navigation')[0].type === 'navigate' ? null : history.state
putBack(left)
keep()
// Again once the page is whole: the fonts move the text, and Firefox scrolls to the address's heading right after the load. A reader who
// has begun to scroll is left alone.
for (const type of ['wheel', 'keydown', 'pointerdown']) addEventListener(type, () => { left = null }, { passive: true })
addEventListener('load', () => setTimeout(() => putBack(left)))
main.addEventListener('scrollend', keep)
addEventListener('click', keep, true)
// Another address of the same page, a filter of the changelog: its own listener, ahead of this one, has shown that filter's lines. An entry
// with no state is new, not come back to.
addEventListener('hashchange', () => history.state ? putBack(history.state) : keep())

// A resize or a zoom past the width where the document scrolls instead: the part being read is brought back into view.
const scrollsInside = () => getComputedStyle(main).overflowY === 'auto'
let inside = scrollsInside()
let reading = null
addEventListener('scrollend', () => {
  const top = Math.max(0, main.getBoundingClientRect().top)
  reading = [...main.children].find((part) => part.getBoundingClientRect().bottom > top)
}, true)
addEventListener('resize', () => {
  if (scrollsInside() === inside) return
  inside = !inside
  // At the top there is nothing to bring back, and the menu above the text stays in view.
  if (reading && reading !== main.firstElementChild) reading.scrollIntoView()
})
