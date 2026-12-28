'use strict'

// SudokuPad's color toggle adds the key to the cells that lack it unless every cell holds it, then takes it off them. With Multi-color off
// (Cell.toggleColour, `single`) a cell that holds two colors, or not the key, is cleared first.
function mockApp (cellDefs, { single = false } = {}) {
  const calls = []
  const cells = cellDefs.map((def, i) => {
    const cell = { row: 0, col: i, given: def.given || '', value: def.value || '', colours: [...(def.colours || [])] }
    cell.propVisible = (tool) => (tool === 'normal' ? !def.given : true)
    cell.propGet = () => [...(def.centre || [])]
    cell.renderContent = () => {}
    return cell
  })
  const puzzle = { cells, selectedCells: [], undoStack: [], redoStack: [], inGroup: false, replayStack: [], saveProgress: () => {}, logUndoAct: () => {}, findHighestCellProp: () => 'normal', isCompleted: () => false, addEventListener: () => {}, removeEventListener: () => {}, on: () => {} }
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
    },
    check: () => [],
    select (list) { puzzle.selectedCells = [...[].concat(list)] },
    deselect () { puzzle.selectedCells = [] },
    on: (name, fn) => { (app.handlers[name] ||= []).push(fn) },
    handlers: {},
    refreshControls: () => {}
  }
  return app
}

module.exports = { mockApp }
