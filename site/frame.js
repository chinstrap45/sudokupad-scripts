/* eslint-env browser */
'use strict'
// In a wide window the text scrolls inside <main> and not the document (style.css), and a browser leaves two things to the page then.
const main = document.querySelector('main')

// A scroll key acts on the focused element or the document, so <main> takes the focus first. Not on load: Tab would skip the menu.
const SCROLL_KEYS = [' ', 'PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp']
main.tabIndex = -1
addEventListener('keydown', (event) => {
  if (SCROLL_KEYS.includes(event.key) && !main.contains(document.activeElement) && main.scrollHeight > main.clientHeight) main.focus({ preventScroll: true })
}, true)

// Where the text was left, kept in the history entry: on Back and a reload Chrome puts only the document back. A link to the page it is on
// keeps the entry's state in Chrome and opens at the top.
const putBack = (state) => { if (state) main.scrollTop = state.top }
if (performance.getEntriesByType('navigation')[0].type === 'navigate') history.replaceState(null, '')
let left = history.state
putBack(left)
// Again once the page is whole: the fonts move the text, and Firefox scrolls to the address's heading right after the load. A reader who
// has begun to scroll is left alone.
for (const type of ['wheel', 'keydown', 'pointerdown']) addEventListener(type, () => { left = null }, { passive: true })
addEventListener('load', () => setTimeout(() => putBack(left)))
// Back to another address of the same page, a filter of the changelog: its own listener, ahead of this one, has shown that filter's lines.
addEventListener('hashchange', () => putBack(history.state))
main.addEventListener('scrollend', () => history.replaceState({ top: main.scrollTop }, ''))
