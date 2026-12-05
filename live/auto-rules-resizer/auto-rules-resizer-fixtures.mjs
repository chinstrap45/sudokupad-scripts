// Auto Rules Resizer's selectors, shared by its live checks and the fuzz. Not a check itself, so `live/**/*.live.mjs` skips it.
import { AUTO_RULES_RESIZER_STYLE } from '../scripts.mjs'

export const STYLE = AUTO_RULES_RESIZER_STYLE
export const RULES_PANE = '.puzzle-rules'
// The font bar (the small A and large A) and the two drag corners (`ur` and `dl`) show only while the pointer is over the pane.
export const FONT_BAR = '#auto-rules-resizer-font'
/** @type {(step: number) => string} The large A for a positive step, else the small one. */
export const FONT_BUTTON = (step) => `${FONT_BAR} button[aria-label="${step > 0 ? 'Larger' : 'Smaller'} rules font"]`
/** @type {(p: import('../session.mjs').Page, selector: string) => Promise<boolean>} Whether an A button is grayed, at its end. */
export const isGrayed = (p, selector) => p.evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-disabled') === 'true', selector)
/** @type {(corner: 'ur' | 'dl' | (string & {})) => string} */
export const CORNER = (corner) => `#auto-rules-resizer-drag-${corner}`
export const MAX_WIDTH_INPUT = '#auto-rules-resizer-max-width'
export const MAX_HEIGHT_INPUT = '#auto-rules-resizer-max-height'
// The message under a box whose typed value Save refused: any box's, and one box's.
export const REFUSAL = '.dialog [data-role="refusal"]'
/** @type {(box: string) => string} */
export const refusalUnder = (box) => `${box}-refusal`
