'use strict'

// SudokuPad's color toggle adds the key to the cells that lack it unless every cell holds it, then takes it off them. With Multi-color off
// (Cell.toggleColour, `single`) a cell that holds two colors, or not the key, is cleared first.
// `boardDocument` is the board SVG's part of a document, and `shown()` the color the script shows on each cell, '' for none.
function mockApp (cellDefs, { single = false } = {}) {
  const calls = []
  const cells = cellDefs.map((def, i) => {
    const cell = { row: 0, col: i, given: def.given || '', value: def.value || '', colours: [...(def.colours || [])] }
    cell.propVisible = (tool) => (tool === 'normal' ? !def.given : true)
    cell.propGet = () => [...(def.centre || [])]
    return cell
  })
  const handlers = {}
  const puzzle = { puzzleId: 'made-up', cells, selectedCells: [], undoStack: [], redoStack: [], inGroup: false, replayStack: [], saveProgress: (force) => { calls.push(force ? 'save at once' : 'save soon') }, addEventListener: () => {}, removeEventListener: () => {}, on: (name, fn) => { (handlers[name] ||= []).push(fn) } }
  let layer = null
  const wedges = new Set()
  const app = {
    puzzle,
    calls,
    act (action) {
      calls.push(action.type + (action.arg === undefined ? '' : ':' + action.arg))
      const sel = puzzle.selectedCells
      if (action.type === 'groupstart') puzzle.inGroup = true
      if (action.type === 'groupend') puzzle.inGroup = false
      if (action.type === 'value') sel.forEach((c) => { c.value = c.value === action.arg ? '' : action.arg })
      if (action.type === 'clear') sel.forEach((c) => { if (action.arg === 'colour') c.colours = []; else c.value = '' })
      if (action.type === 'colour') {
        const key = action.arg
        const all = sel.every((c) => c.colours.includes(key))
        sel.filter((c) => all || !c.colours.includes(key)).forEach((c) => {
          if (single && (c.colours.length > 1 || !c.colours.includes(key))) c.colours = []
          c.colours = c.colours.includes(key) ? c.colours.filter((k) => k !== key) : [...c.colours, key]
        })
      }
      app.fire('act', action.type)
    },
    select (list) { puzzle.selectedCells = [...[].concat(list)] },
    deselect () { puzzle.selectedCells = [] },
    fire: (name, ...args) => [...(handlers[name] || [])].forEach((fn) => fn(...args)),
    refreshControls: () => {},
    svgRenderer: {
      renderCellWedge ({ className, center }) {
        const wedge = { className, col: center[1] - 0.5, parentNode: layer, remove () { wedges.delete(wedge) } }
        wedges.add(wedge)
        return wedge
      }
    },
    // As a new board does.
    emptyLayers () { layer = null; wedges.clear() },
    boardDocument: {
      createElementNS: () => ({ id: '' }),
      getElementById: (id) => id === 'cell-colors' ? { prepend (made) { layer = made } } : id === layer?.id ? layer : null
    },
    shown: () => puzzle.cells.map((_, i) => [...wedges].filter(({ col }) => col === i).map(({ className }) => /color-(\S+)$/.exec(className)[1]).join())
  }
  return app
}

module.exports = { mockApp }
