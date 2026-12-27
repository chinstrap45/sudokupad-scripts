import { pressIsClaimed } from '../../lib/press-claim.js'
import { GRID_LABELS_BAND_CLASS, GRID_LABELS_NAME_CLASS } from '../../lib/grid-labels-marks.js'
import { inkReader } from './ink.js'
import { highlightFill } from './look.js'
import { cellsName, cellsTouching, cellMiddle, cornerBox, cornerName, penSpot, selectionBands } from './labels.js'
import { GROUP_ID, NUMBERS_ID, SVG_NS } from './names.js'
/** @typedef {import('./labels.js').Cell} Cell */
/** @typedef {import('./labels.js').Band} Band */
/** @typedef {import('./labels.js').Labels} Labels */

const SELECTION_ACTS = ['select', 'deselect', 'undo', 'redo']
// The only tool here that marks with no selection; its marks select and deselect inside their own group.
const PEN_TOOL = 'pen'

/**
 * The last press the bands mark when nothing is selected: the cell or spot pressed, and the tool it was made under.
 * @typedef {{ pressed: { r: number, c: number } | null, tool: string | null }} LastPress
 * @typedef {{ kind: 'press', spot: { r: number, c: number } | null, tool: string | null }
 *   | { kind: 'act', type?: string, pen: boolean, inGroup?: boolean, spot?: { r: number, c: number } | null }
 *   | { kind: 'forget' }
 *   | { kind: 'tool', held: boolean, tool: string | null }} PressEvent
 */
/** @type {LastPress} */
export const NO_PRESS = { pressed: null, tool: null }

// Whether an `act` moves the highlight at all: a pen mark under the pen, or a select, deselect, undo or redo.
/**
 * @param {boolean} pen
 * @param {string | undefined} type
 */
export const followsAct = (pen, type) => (pen && type === 'pen') || SELECTION_ACTS.includes(/** @type {string} */ (type))

// A pen mark is where the pen put the press: a drag's line starts at the spot it snapped the press to, a click's edge or corner mark is that edge or corner, and any
// other mark keeps the cell pressed. A selection replaces the last press: a select outside a pen mark's own act group, and a deselect too under a tool that selects.
// A press on the board marks the cell under it (none, outside every cell); a change of tool drops the press, but a tool a held key puts on for the moment, and the way
// back from it, do not.
/**
 * @param {LastPress} last
 * @param {PressEvent} event
 * @returns {LastPress}
 */
export function nextPress (last, event) {
  switch (event.kind) {
    case 'press': return { pressed: event.spot, tool: event.tool }
    case 'forget': return { ...last, pressed: null }
    case 'tool': return event.held || event.tool === last.tool ? last : { ...last, pressed: null }
    case 'act':
      if (event.pen && event.type === 'pen') return event.spot ? { ...last, pressed: event.spot } : last
      if (SELECTION_ACTS.includes(/** @type {string} */ (event.type))) return (event.type === 'select' && event.inGroup !== true) || !event.pen ? { ...last, pressed: null } : last
      return last
    default: return last
  }
}

// The selection highlight and the corner name both mark `highlightedCells`. The highlight is the bands behind the labels of every row and column that
// holds a selected cell. It follows SudokuPad's own selection events, as Show Seen Cells does: an `act` that selects, deselects, undoes or redoes (a restart
// deselects through an act before its reset). With nothing selected, as under the pen, whose every mark ends in a deselect, the bands mark the last press
// instead (Chris, 2026-11-29): the cell pressed, or every cell that touches the edge or corner the pen snapped it to. Nothing follows the pointer.
/**
 * @param {{ feature: Feature, app: () => SudokuPadApp, settings: () => Record<string, any>, bands: () => Band[], drawnLabels: () => Labels, isDark: () => boolean, cellUnder: (event: { clientX: number, clientY: number }) => Cell | null }} context
 */
export function createSelection ({ feature, app, settings, bands, drawnLabels, isDark, cellUnder }) {
  let following = false
  /** @type {LastPress} */
  let last = NO_PRESS
  const PRESS_OPTIONS = { capture: true, passive: true }

  function highlightedCells () {
    const { selectedCells } = app().puzzle
    if (selectedCells.length > 0) return selectedCells
    return last.pressed ? cellsTouching(last.pressed, app().puzzle) : []
  }

  /**
   * @param {Element} numbers
   * @param {Cell[]} cells
   * @param {Element} label
   */
  function paintName (numbers, cells, label) {
    const box = cornerBox(bands())
    if (!box) return
    const fontSize = Number.parseFloat(window.getComputedStyle(label).fontSize)
    const placed = cornerName(cellsName(cells, drawnLabels()), box, fontSize, inkReader(label, 'bold'))
    if (!placed) return
    const name = document.createElementNS(SVG_NS, 'text')
    name.setAttribute('class', GRID_LABELS_NAME_CLASS)
    name.setAttribute('x', String(placed.x))
    name.setAttribute('y', /** @type {any} */ (placed.y))
    name.style.textAnchor = 'start'
    name.style.dominantBaseline = 'alphabetic'
    name.style.fontSize = `${placed.size}px`
    name.style.fontWeight = 'bold'
    name.style.pointerEvents = 'none'
    name.textContent = placed.text
    numbers.append(name)
  }

  function paint () {
    const group = document.getElementById(GROUP_ID)
    const numbers = document.getElementById(NUMBERS_ID)
    if (!group || !numbers) return
    for (const painted of [...group.querySelectorAll(`.${GRID_LABELS_BAND_CLASS}`), ...numbers.querySelectorAll(`.${GRID_LABELS_NAME_CLASS}`)]) painted.remove()
    const firstNumber = numbers.querySelector('text')
    if (!following || !firstNumber) return
    const cells = highlightedCells()
    const shown = settings()
    if (shown.highlight) {
      const fill = highlightFill(shown, isDark())
      group.append(...selectionBands(cells, Framework.app.svgRenderer.constructor.CellSize, bands(), drawnLabels()).map(({ x, y, width, height }) => {
        const band = document.createElementNS(SVG_NS, 'rect')
        band.setAttribute('class', GRID_LABELS_BAND_CLASS)
        for (const [name, value] of Object.entries({ x, y, width, height })) band.setAttribute(name, /** @type {any} */ (value))
        band.style.fill = fill
        band.style.pointerEvents = 'none'
        return band
      }))
    }
    if (shown.nameSelected) paintName(numbers, cells, firstNumber)
  }

  // The tool a press was made under: SudokuPad's own, not one a held Ctrl, Shift or Alt puts on for the moment (`prevTool` holds the own one then).
  const ownTool = () => app().prevTool ?? app().tool

  /** @param {PressEvent} event */
  function step (event) {
    last = nextPress(last, event)
    paint()
  }

  /**
   * @param {unknown} _
   * @param {{ type: string, arg: string } | undefined} action
   */
  function onAct (_, action) {
    const pen = ownTool() === PEN_TOOL
    if (!followsAct(pen, action?.type)) return
    const puzzle = app().puzzle
    let spot
    if (pen && action?.type === 'pen') {
      const penStart = app().tools?.[PEN_TOOL]?.currentPath?.[0]
      const [cell] = puzzle.selectedCells
      spot = penStart ? { r: penStart.r, c: penStart.c } : cell && penSpot(cell, action.arg, puzzle.cols)
    }
    step({ kind: 'act', type: action?.type, pen, inGroup: puzzle.inGroup, spot })
  }
  // The press is only read, and one a layer has claimed (pick mode, another script's edit mode: lib/press-claim.js) never reaches the puzzle, so it marks nothing.
  /** @param {PointerEvent} event */
  function onPress (event) {
    if (pressIsClaimed() || !Framework.app.svgRenderer.getElem().contains(/** @type {Node} */ (event.target))) return
    const cell = cellUnder(event)
    step({ kind: 'press', spot: cell ? cellMiddle(cell) : null, tool: ownTool() })
  }
  function onToolChange () {
    const event = /** @type {PressEvent} */ ({ kind: 'tool', held: app().prevTool !== undefined, tool: ownTool() })
    if (nextPress(last, event) !== last) step(event)
  }
  const onPuzzleLoaded = () => step({ kind: 'forget' })

  const onSelectionAct = feature.bind(onAct, () => stop())
  const onBoardPress = feature.bind(onPress, () => stop())
  const onToolEnter = feature.bind(onToolChange, () => stop())
  const onLoaded = feature.bind(onPuzzleLoaded, () => stop())

  function start () {
    if (!following) {
      app().puzzle.on('act', onSelectionAct)
      app().puzzle.on('progressloaded', onLoaded)
      app().on('tool-handleToolEnter', onToolEnter)
      window.addEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = true
    }
    paint()
  }
  function stop () {
    if (following) {
      app().puzzle.off('act', onSelectionAct)
      app().puzzle.off('progressloaded', onLoaded)
      app().off('tool-handleToolEnter', onToolEnter)
      window.removeEventListener('pointerdown', onBoardPress, PRESS_OPTIONS)
      following = false
    }
    last = NO_PRESS
    paint()
  }
  return { paint, start, stop }
}
