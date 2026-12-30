/** @typedef {import('./runtime.js').Runtime} Runtime */
/** @typedef {import('./pen-lines.js').Act} Act */
/** @typedef {import('./pen-lines.js').Rc} Rc */
/** @typedef {import('./mark-rules.js').HeldMarks} HeldMarks */
/** @typedef {any} PenTool SudokuPad's pen tool: its members are SudokuPad's own, whatever they take and hold. */
/** @typedef {{ (...args: any[]): any, sudokupad: (fn: () => any, fallback?: any) => any }} Stock SudokuPad's own method a `wrap` hands its body, which takes and gives what the method does. */
import { SECONDARY_BUTTON } from '../../lib/basics.js'
import { CORNER_RADIUS, CORNER_RADIUS_MAX, hitRadiusAt, marksAtPoint } from './mark-rules.js'
import { GRID_SELECTOR, PEN_LAYER, SVG_NAMESPACE } from './runtime.js'

/**
 * @param {Runtime} runtime
 * @param {string | null} pen
 */
export const lendPen = (runtime, pen) => {
  runtime.lentPen = pen
}

/**
 * @param {Runtime} runtime
 * @param {number} button
 */
export const isEraseButton = (runtime, button) => button === SECONDARY_BUTTON && runtime.inForce.eraseClicks

/** @param {Runtime} runtime */
export function trackButton (runtime) {
  /** @param {PointerEvent} event */
  const remember = (event) => { runtime.lastButton = event.button }
  window.addEventListener('pointerdown', remember, true)
  window.addEventListener('pointerup', remember, true)
}

// `holds` is asked of each pen stroke of a cell, as [value, color character].
/** @param {(valueColor: string) => boolean} holds */
export function redrawCells (holds) {
  Framework.app.puzzle.cells.forEach((cell) => {
    if ((cell.pen || []).some(holds)) cell.renderContent(true)
  })
}

/**
 * @param {PenTool} tool
 * @param {Act[]} acts
 */
export function sendActs (tool, acts) {
  acts.forEach((act) => tool.actAdd(act))
  tool.actSend()
}

// SudokuPad asks a tool's `handleKeydown` when it has one, and its pen tool has none to wrap.
/** @param {PenTool} tool */
export function ensureKeydown (tool) {
  if (typeof tool.handleKeydown !== 'function') tool.handleKeydown = () => false
}

/**
 * @param {string} id
 * @param {boolean} beside
 */
export function layerIn (id, beside) {
  /** @type {Element | null} */
  let layer = document.getElementById(id)
  const penLayer = document.querySelector(PEN_LAYER)
  if (!layer && penLayer) {
    layer = document.createElementNS(SVG_NAMESPACE, 'g')
    layer.id = id
    if (beside) penLayer.after(layer)
    else penLayer.appendChild(layer)
  }
  return layer
}

/**
 * @template T
 * @param {() => T} check
 * @param {{ timeoutMs: number, what: string, pollMs?: number }} options
 */
export async function whenReady (check, { timeoutMs, what, pollMs = 100 }) {
  const deadline = Date.now() + timeoutMs
  for (let value = check(); ; value = check()) {
    if (value !== null && value !== undefined && value !== false) return value
    if (Date.now() >= deadline) throw new Error(`${what} not ready after ${timeoutMs} ms`)
    await new Promise((resolve) => setTimeout(resolve, pollMs))
  }
}

/**
 * @param {SudokuPadApp} app
 * @param {{ target: any }} event The target is an Element, or a document or window, which have no `closest`.
 */
export const overGridInPenTool = (app, event) => app.tool === 'pen' && Boolean(event.target.closest && event.target.closest(GRID_SELECTOR))

// A cell's side in screen pixels. A bad size throws, turning off the feature that asked, rather than every hit test failing on NaN.
export function cellPixels () {
  const [from, to] = [Framework.app.xyToRCExact(0, 0), Framework.app.xyToRCExact(100, 0)]
  const size = 100 / Math.hypot(to.r - from.r, to.c - from.c)
  if (!(size > 0 && Number.isFinite(size))) throw new Error(`pen-tool-extras: xyToRCExact gave a cell size of ${size} px`)
  return size
}

const cornerRadiusNow = () => hitRadiusAt(CORNER_RADIUS, CORNER_RADIUS_MAX, cellPixels())

/**
 * @template T
 * @param {Record<string, any>} owner
 * @param {string} name
 * @param {unknown} value
 * @param {() => T} fn
 * @returns {T}
 */
export function withOwnProperty (owner, name, value, fn) {
  const hadOwn = Object.hasOwn(owner, name)
  const ownValue = owner[name]
  owner[name] = value
  try {
    return fn()
  } finally {
    if (hadOwn) owner[name] = ownValue
    else delete owner[name]
  }
}

// The actions `click` (SudokuPad's own `clickCell`) queues, with its `actSend` held back. Acts queued and never sent mean SudokuPad changed how a click is sent, which throws.
/**
 * @param {PenTool} tool
 * @param {() => void} click
 * @returns {Act[] | null}
 */
export function queuedActs (tool, click) {
  let queued = null
  try {
    withOwnProperty(tool, 'actSend', function () { queued = this._actList.slice() }, click)
    if (queued === null && tool._actList.length) throw new Error('clickCell queued its acts but never sent them')
  } finally {
    tool._actList.length = 0
  }
  return queued
}

/** @param {Runtime} runtime */
export const cornerTicked = (runtime) => runtime.inForce.marks.cornerX || runtime.inForce.marks.cornerCircle

/** @param {{ clientX: number, clientY: number }} event */
export const pointerRc = (event) => Framework.app.xyToRCExact(event.clientX, event.clientY)

/**
 * @param {Rc} point
 * @param {(marks: HeldMarks) => boolean} takesCorner
 * @param {(point: Rc) => Act[] | null} stockActs
 */
export function marksAtPointNow (point, takesCorner, stockActs) {
  return marksAtPoint(point, { grid: Framework.app.grid, radius: cornerRadiusNow(), takesCorner, stockActs })
}

// SudokuPad's own `clickCell` hit-tests `getInputRc()`, which is put at the point for the call.
/**
 * @param {PenTool} tool
 * @param {(...args: any[]) => any} stockClick SudokuPad's own `clickCell`.
 * @param {Rc} point
 */
export function stockClickActsAt (tool, stockClick, { r, c }) {
  return withOwnProperty(tool, 'getInputRc', () => ({ r, c }), () => queuedActs(tool, () => stockClick.apply(tool, [])))
}

const PEN_SETTING = 'toolpen'

const SETTINGS_TIMEOUT_MS = 10000

/** @param {Runtime} runtime */
export async function turnPenToolOn (runtime) {
  const { steps } = runtime
  if (steps.penTool.off) return
  try {
    // `Framework.getApp` resolves before SudokuPad reads its saved settings, and until then the pen tool reads as off.
    await whenReady(() => Framework.settingsInitialized, { timeoutMs: SETTINGS_TIMEOUT_MS, what: 'SudokuPad\'s settings' })
  } catch (error) {
    steps.penTool.skip(error)
    return
  }
  steps.penTool.run(() => {
    if (!Framework.getSetting(PEN_SETTING)) Framework.setSetting(PEN_SETTING, true)
  })
}
