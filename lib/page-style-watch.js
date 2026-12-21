// The page color Dark Page sets on the body, and a watch on where a page color can change: Dark Page's color and the scripts' own reach the page as style elements, in the head or, from a
// script run before the head was there, beside it, where a style added later is watched for a change of its text. A page's own attributes can
// change what those rules give, for a caller that asks. The board is not watched, so a change on it costs nothing.

// Dark Page's page color, a custom property on the body. Dark Page sets it and the scripts that draw on the page read it.
export const DARK_PAGE_COLOR_VAR = '--dark-page-color'

// Dark Page's page color, or an empty string while Dark Page is not on the page.
export const darkPageColor = () => window.getComputedStyle(document.body).getPropertyValue(DARK_PAGE_COLOR_VAR).trim()

/**
 * @param {() => void} onChange
 * @param {{ attributes?: boolean }} [options] `attributes` watches the page's own too
 */
export function watchPageStyles (onChange, { attributes = false } = {}) {
  const root = document.documentElement
  const mutations = new window.MutationObserver((records) => {
    for (const { addedNodes } of records) for (const node of addedNodes) if (node.nodeName === 'STYLE' && node.parentNode === root) mutations.observe(node, { childList: true })
    onChange()
  })
  mutations.observe(document.head, { childList: true, subtree: true, characterData: true })
  mutations.observe(root, { childList: true, attributes })
  for (const node of root.children) if (node.nodeName === 'STYLE') mutations.observe(node, { childList: true })
}
