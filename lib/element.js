const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const SVG_TAGS = new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'polyline', 'text', 'tspan', 'use', 'clipPath', 'mask', 'pattern', 'linearGradient', 'radialGradient', 'stop', 'filter'])
const ATTRIBUTE_NAME = /^(data-|aria-)|^role$/

/**
 * Builds a page element, or an SVG one for an SVG tag name. A child that is a string is text, never HTML.
 * In `properties`, `data-*`, `aria-*` and `role` are attributes, `style` is an object of styles, and any other key is a property of the element (`className`, `textContent`, `type`, `id`);
 * on an SVG element every other key is an attribute too, since its properties are read-only. A property that is `undefined` is left out.
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T | string} tag
 * @param {Record<string, any>} [properties]
 * @param {(Node | string)[]} children
 * @returns {T extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[T] : Element}
 */
export function element (tag, properties = {}, ...children) {
  const svg = SVG_TAGS.has(tag)
  const made = /** @type {any} */ (svg ? document.createElementNS(SVG_NAMESPACE, tag) : document.createElement(tag))
  for (const [name, value] of Object.entries(properties)) {
    if (value === undefined) continue
    if (name === 'style' && typeof value === 'object') Object.assign(made.style, value)
    else if (svg || ATTRIBUTE_NAME.test(name)) made.setAttribute(name === 'className' ? 'class' : name, String(value))
    else made[name] = value
  }
  made.append(...children)
  return made
}
