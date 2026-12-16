// A watch on where a page color can change: Dark Page's color and the scripts' own reach the page as style elements, in the head or, from a
// script run before the head was there, beside it, and a page's own attributes can change what those rules give. The board is not watched, so
// a change on it costs nothing.

/** @param {() => void} onChange */
export function watchPageStyles (onChange) {
  const root = document.documentElement
  const mutations = new window.MutationObserver((records) => {
    // A style added beside the head is watched for a later change of its text.
    for (const { addedNodes } of records) for (const node of addedNodes || []) if (node.nodeName === 'STYLE' && node.parentNode === root) mutations.observe(node, { childList: true })
    onChange()
  })
  mutations.observe(document.head, { childList: true, subtree: true, characterData: true })
  mutations.observe(root, { childList: true, attributes: true })
  for (const node of root.children) if (node.nodeName === 'STYLE') mutations.observe(node, { childList: true })
}
