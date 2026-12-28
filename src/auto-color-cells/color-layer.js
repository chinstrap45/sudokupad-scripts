import { SVG_NAMESPACE } from '../../lib/element.js'

// Inside SudokuPad's own `#cell-colors`, under the player's colors, so what SudokuPad and the other scripts do to that layer (its opacity, the stream effects, a Screenshot, the minimap's scan) holds for this one.
const LAYER_ID = 'auto-color-cells-layer'

/** @type {Map<number, { key: string, element: Element }>} */
const wedges = new Map()

function layer () {
  const found = document.getElementById(LAYER_ID)
  if (found) return found
  const made = document.createElementNS(SVG_NAMESPACE, 'g')
  made.id = LAYER_ID
  document.getElementById('cell-colors').prepend(made)
  return made
}

// Touches only the cells whose color differs from the one shown, and nothing of SudokuPad's.
/**
 * @param {SudokuPadApp} app
 * @param {SudokuCell[]} cells
 * @param {Array<string | undefined>} keys the color of each cell, by index
 */
export function showColors (app, cells, keys) {
  const target = layer()
  // A new board empties SudokuPad's layers, this one with them.
  for (const [index, { key, element }] of wedges) {
    if (element.parentNode === target && keys[index] === key) continue
    element.remove()
    wedges.delete(index)
  }
  keys.forEach((key, index) => {
    if (key === undefined || wedges.has(index)) return
    const { row, col } = cells[index]
    // The one-color wedge of SudokuPad's Cell.renderPropColor.
    const element = app.svgRenderer.renderCellWedge({ target: LAYER_ID, className: `cell-color color-${key}`, a1: 25, a2: 385, center: [row + 0.5, col + 0.5] })
    wedges.set(index, { key, element })
  })
}

export const removeLayer = () => document.getElementById(LAYER_ID)?.remove()
