import { PRIMARY_BUTTON, writeStyle } from '../../lib/basics.js'
import { claimPress } from '../../lib/press-claim.js'
import { dropUntilPressEnds } from '../../lib/press-end.js'
import { currentPuzzleKey } from '../../lib/store.js'
import { SUDOKUPAD_PURPLE, NOTICE_BAR_CSS } from '../../lib/sudokupad.js'
import { BOARD_SELECTOR, rangeOfCells } from './labels.js'
import { savePick, saveLabelledRange } from './saved.js'
import { CLASS_PREFIX, GROUP_ID, SVG_NS } from './names.js'
/** @typedef {import('./labels.js').Cell} Cell */

// Pick mode takes its presses in the capture phase on the window, stopped and default-prevented, so SudokuPad and the scripts see no press; the shared marker
// (lib/press-claim.js) holds Pen Tool Extras' own window listeners back whichever script was installed first, as edit mode does in the scripts with a panel.
const PICK_CLASS = `${CLASS_PREFIX}picking`
const PICK_LINE_ID = `${CLASS_PREFIX}pick-line`
const PICK_STYLE_ID = `${CLASS_PREFIX}pick-style`
const SHADE_CLASS = `${CLASS_PREFIX}shade`
const INK = '#1d1b26'
const CANCEL_NOTE = 'Esc or a click elsewhere cancels.'
const PICK_CSS = [
  `html.${PICK_CLASS} ${BOARD_SELECTOR}, html.${PICK_CLASS} ${BOARD_SELECTOR} * { cursor: crosshair !important; }`,
  `#${PICK_LINE_ID} { ${NOTICE_BAR_CSS} background: #fff3bf; color: ${INK}; position: fixed; top: 8px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 100vw; box-sizing: border-box; z-index: 10000; pointer-events: none; padding: 6px 14px; }`,
  // The group's id outranks the bands' fill, a rule on every rect in it.
  `#${GROUP_ID} .${SHADE_CLASS} { fill: ${SUDOKUPAD_PURPLE}; fill-opacity: .3; stroke: ${SUDOKUPAD_PURPLE}; stroke-width: 3px; pointer-events: none; }`
].join('\n')

/**
 * @param {{ feature: Feature, store: Store, cellUnder: (event: { clientX: number, clientY: number }) => Cell | null, redraw: () => void }} context
 *   `redraw` draws the labels again, which numbers them from the cell hovered and puts the shade back.
 */
export function createPickMode ({ feature, store, cellUnder, redraw }) {
  /** @type {Record<string, { renumbers?: boolean, asks: string[], save: (cells: Cell[]) => void }>} */
  const PICKS = {
    pick: { renumbers: true, asks: [`Click the cell that is row 1, column 1. ${CANCEL_NOTE}`], save: ([cell]) => savePick(store, currentPuzzleKey(), cell) },
    'pick-range': {
      asks: [`Click the first labelled cell. ${CANCEL_NOTE}`, `Click the last labelled cell. ${CANCEL_NOTE}`],
      save: ([one, other]) => saveLabelledRange(store, currentPuzzleKey(), rangeOfCells(one, other))
    }
  }
  /** @type {(() => void) | null} */
  let endPick = null
  /** @type {{ renumbers?: boolean, cells: Cell[], hover: Cell | null, line: HTMLElement } | null} */
  let picking = null

  function placeLine () {
    const labelBox = document.getElementById(GROUP_ID)?.getBoundingClientRect()
    if (!picking || !labelBox) return
    const { line } = picking
    line.style.left = `${Math.max(line.offsetWidth / 2, labelBox.left + labelBox.width / 2)}px`
    line.style.top = `${Math.max(0, labelBox.top - line.offsetHeight)}px`
  }

  // The fill of the cell under the pointer, or of the rectangle from the first cell pressed to it, in the labels' group, which a draw empties.
  function paint () {
    const group = document.getElementById(GROUP_ID)
    if (!picking || !group) return
    group.querySelector(`.${SHADE_CLASS}`)?.remove()
    const { cells: [first], hover } = picking
    const from = first ?? hover
    if (from) {
      const size = Framework.app.svgRenderer.constructor.CellSize
      const { row1, col1, row2, col2 } = rangeOfCells(from, hover ?? from)
      const rect = document.createElementNS(SVG_NS, 'rect')
      rect.setAttribute('class', SHADE_CLASS)
      for (const [name, value] of Object.entries({ x: col1 * size, y: row1 * size, width: (col2 - col1 + 1) * size, height: (row2 - row1 + 1) * size })) rect.setAttribute(name, String(value))
      group.append(rect)
    }
  }

  // In pick mode the numbers count from the cell under the pointer; null when no pick that renumbers is running.
  const countFrom = () => (picking?.renumbers && picking.hover ? picking.hover : null)

  /** @param {string} act */
  function start (act) {
    if (endPick) return
    const { asks, renumbers, save } = PICKS[act]
    /** @type {Cell[]} */
    const cells = []
    const releaseClaim = claimPress()
    document.documentElement.classList.add(PICK_CLASS)
    writeStyle(PICK_STYLE_ID, PICK_CSS)
    const line = document.createElement('div')
    line.id = PICK_LINE_ID
    line.textContent = asks[0]
    document.body.appendChild(line)
    picking = { renumbers, cells, hover: null, line }
    // Each frame: SudokuPad fits the board some time after a resize, and can move it without resizing it, which no observer reports.
    let frame = 0
    const follow = feature.bind(() => {
      placeLine()
      frame = window.requestAnimationFrame(follow)
    }, () => finish())
    const finish = () => {
      if (!picking) return
      picking = null
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove, true)
      window.removeEventListener('pointerdown', onPickPress, true)
      window.removeEventListener('keydown', onKey, true)
      document.documentElement.classList.remove(PICK_CLASS)
      document.getElementById(PICK_STYLE_ID)?.remove()
      line.remove()
      releaseClaim()
      endPick = null
      // Takes the fill off and puts the numbers back on what is picked.
      redraw()
    }
    const onMove = feature.bind((event) => {
      const cell = cellUnder(event)
      if (!picking || (cell?.row === picking.hover?.row && cell?.col === picking.hover?.col)) return
      picking.hover = cell
      if (picking.renumbers) redraw()
      else paint()
    }, () => finish())
    const onPickPress = feature.bind((event) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      // The press is dropped and pick mode over even when the pick fails; a press that is no cell ends it with nothing saved.
      let over = true
      try {
        const cell = event.button === PRIMARY_BUTTON ? cellUnder(event) : null
        if (!cell) return
        cells.push(cell)
        over = cells.length === asks.length
        if (over) save(cells)
        else line.textContent = asks[cells.length]
      } finally {
        // After the save, so the one draw that ends pick mode has it.
        if (over) finish()
        // A prevented `pointerdown` stops the press's `mousedown` and `mouseup` but not its `click`, which Pen Tool Extras' panel buttons act on.
        dropUntilPressEnds(['click'])
      }
    }, () => { finish() })
    /** @param {KeyboardEvent} event */
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      finish()
    }
    window.addEventListener('pointermove', onMove, true)
    window.addEventListener('pointerdown', onPickPress, true)
    window.addEventListener('keydown', onKey, true)
    endPick = finish
    follow()
  }
  return { start, end: () => endPick?.(), paint, countFrom }
}
