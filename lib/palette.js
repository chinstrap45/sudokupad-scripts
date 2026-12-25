export const colorTool = () => Framework.app?.tools?.colour

const BAD_PALETTE = 'SudokuPad\'s color palette has no pages of color keys'

// None while SudokuPad has no palette; throws for a palette of a shape the script does not know.
export function palettePages () {
  const palette = colorTool()?.palette
  if (!palette) return []
  if (!Array.isArray(palette.pages) || !palette.pages.every(Array.isArray)) throw new Error(BAD_PALETTE)
  return palette.pages
}

// `init` assigns the page and sets the `--cell-color-<key>` variables in one synchronous step, so a palette on the tool means the variables are set too (the stylesheet's own
// values for them exist earlier and say nothing about a custom palette).
export const readyColorTool = () => palettePages().length > 0 ? colorTool() : null

// A bad palette is a warning under the script's id and no pages, so a dialog still opens; `note` is the warning's text, for the dialog to show.
/**
 * @param {string} scriptId
 * @returns {{ pages: ReturnType<typeof palettePages>, note: string }}
 */
export function readPalettePages (scriptId) {
  try {
    return { pages: palettePages(), note: '' }
  } catch (error) {
    console.warn(`${scriptId}: ${error.message}`)
    return { pages: [], note: error.message }
  }
}

// A dialog's line for a bad palette: readPalettePages' `note`, then `outcome`, what the script does without the palette's pages. '' with no note.
/**
 * @param {string} note
 * @param {string} outcome
 * @param {string} [className]
 */
export const paletteNoteHtml = (note, outcome, className = '') => note ? `<div${className ? ` class="${className}"` : ''} data-role="palette-note">${note}, so ${outcome}.</div>` : ''

// A custom palette can hold any CSS color (`#f00`, `red`, `hsl()`) and the variable reads back as written, so the browser turns it into `rgb()` text on a probe.
// '' for a value it rejects or a variable with none.
/** @param {string} name */
function readRootColor (name) {
  const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const probe = document.createElement('span')
  probe.style.color = value
  if (!probe.style.color) return ''
  document.body.appendChild(probe)
  try {
    return window.getComputedStyle(probe).color
  } finally {
    probe.remove()
  }
}

/** @param {string | number} n */
export const readPenColor = (n) => readRootColor(`--puzzle-pencolor-${n}`)
// The raw `--cell-color-<key>` value, not the 60% opacity it shows with on the grid. SudokuPad sets the variable of every key in the palette, so any page reads.
/** @param {string | number} key */
export const readCellColor = (key) => readRootColor(`--cell-color-${key}`)
