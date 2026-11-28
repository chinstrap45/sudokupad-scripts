/* eslint-disable no-unused-vars */
const BOTTOM_ROW = '.controls-aux'
// SudokuPad's own rules make this row wrap and size its buttons in rem under a scale transform, so a cap in rem holds five a row at every window size, whichever script added which button. !important because an inline max-width on the row beats a stylesheet cap.
const BOTTOM_ROW_CSS = `${BOTTOM_ROW} { max-width: 21.6rem !important; }`

// WCAG 2.2 SC 2.5.8: a target is at least this many px each way.
const MIN_TARGET_PX = 24
const ARROW_BOX_PX = 14

// The corner arrow of a bottom-row button that opens a menu, drawn inside the button's `<div class="icon">`. `purple` is its border and glyph.
function arrowBoxHtml (label, title, purple) {
  return '<span data-role="menu" role="button" aria-haspopup="menu" aria-label="' + label + '" title="' + title + '" ' +
    'style="pointer-events:auto;position:absolute;right:-4px;bottom:-4px;box-sizing:border-box;width:' + ARROW_BOX_PX + 'px;height:' + ARROW_BOX_PX + 'px;' +
    `border:1.5px solid ${purple};border-radius:3px;background:#fff;color:${purple};font:700 7px/11px sans-serif;text-align:center">&#9660;</span>`
}

// The arrow's ::after widens its box to MIN_TARGET_PX, outward over the button's corner.
const arrowBoxCss = (arrow) => `${arrow}::after { content: ''; position: absolute; inset: -${(MIN_TARGET_PX - ARROW_BOX_PX) / 2}px; }`
