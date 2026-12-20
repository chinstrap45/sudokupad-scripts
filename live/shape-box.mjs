// Run in the page: `window.__shapeBox(el)` is the box of an SVG shape or text itself, read with every stroke off. Firefox's `getBoundingClientRect`
// takes the stroke in (live/README.md § Running in Firefox).
export const installShapeBox = () => {
  ;/** @type {any} */ (window).__shapeBox = (el) => {
    const parts = [el, ...el.querySelectorAll('*')]
    const styles = parts.map((part) => part.getAttribute('style'))
    for (const part of parts) part.style.setProperty('stroke', 'none', 'important')
    const box = el.getBoundingClientRect()
    parts.forEach((part, i) => { if (styles[i] === null) part.removeAttribute('style'); else part.setAttribute('style', styles[i]) })
    return box
  }
}
