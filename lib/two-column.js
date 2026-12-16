// A settings dialog of two columns (#1739): `twoColumnHtml` writes the markup and `twoColumnCss` styles it. Pass `centerOverBoard: false` to
// `showSettingsDialog`, so the wide dialog is centred in the window.
const GRID_LINE_COLOR = '#ddd'
const COLUMN_GAP_PX = 24
export const ONE_COLUMN_BELOW_PX = 600

// Scoped by the editor's id, so SudokuPad's other dialogs are left alone; `:has` reaches the dialog and its buttons from the editor, so they are styled from the first frame.
// The dialog is placed at left 50%, so `fit-content` stops at half the window. That is enough for columns sized by their content; columns of
// set widths pass `max-content`.
/** @param {{ editor: string, prefix: string, columns: string, width?: 'fit-content' | 'max-content' }} layout `editor` the editor's id selector, `columns` the grid's two column tracks */
export const twoColumnCss = ({ editor, prefix, columns, width = 'fit-content' }) => [
  // Sized to its content and centred in the window; the paragraph around the editor loses SudokuPad's bottom margin so the vertical line meets the footer's line.
  `.dialog:has(${editor}) { width: ${width} !important; max-width: 96vw !important; }`,
  `.dialog p:has(> ${editor}) { margin-bottom: 0 !important; }`,
  `.dialog:has(${editor}) .dialog-options { margin-top: 0 !important; }`,
  `${editor} .${prefix}layout { display: grid; grid-template-columns: ${columns}; margin-top: 8px; }`,
  // Every cell has its own top line, so the vertical line starts at the line under the title.
  `${editor} .${prefix}cell { min-width: 0; padding: 10px ${COLUMN_GAP_PX}px 10px 0; border-top: 1px solid ${GRID_LINE_COLOR}; }`,
  `${editor} .${prefix}cell:nth-child(2n) { border-left: 1px solid ${GRID_LINE_COLOR}; padding: 10px 0 10px ${COLUMN_GAP_PX}px; }`,
  `${editor} .${prefix}section-title { font-weight: 600; margin: 0 0 4px; }`,
  // It starts at the vertical line: the column gap and the line's own width back.
  `${editor} .${prefix}divider { border-top: 1px solid ${GRID_LINE_COLOR}; margin: 10px 0 10px calc(-1 * (${COLUMN_GAP_PX}px + 1px)); }`,
  `@media (max-width: ${ONE_COLUMN_BELOW_PX}px) {
${editor} .${prefix}layout { grid-template-columns: minmax(0, 1fr); }
${editor} .${prefix}cell:nth-child(n) { border-left: none; padding: 10px 0; }
${editor} .${prefix}divider { margin-left: 0; }
}`
].join('\n')

/** @param {string} prefix */
export const twoColumnHtml = (prefix) => {
  const cell = (/** @type {string} */ markup) => `<div class="${prefix}cell">${markup}</div>`
  return {
    /** @param {...string} cells each block's markup, left to right, then top to bottom */
    layout: (...cells) => `<div class="${prefix}layout">${cells.map(cell).join('')}</div>`,
    /** @param {string} text */
    sectionTitle: (text) => `<div class="${prefix}section-title">${text}</div>`,
    divider: `<div class="${prefix}divider"></div>`
  }
}
