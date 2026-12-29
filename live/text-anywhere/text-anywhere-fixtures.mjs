// Not a check itself, so `live/**/*.live.mjs` skips it.
// The keys are typed out here, not imported from the script (docs/adr/0001-live-tests-type-storage-keys.md).

import { HOLD_TO_EDIT_MS } from '../../lib/hold-to-edit.js'
import { startPuzzle } from '../page.mjs'
import { addScripts, openWith, reloadWith, scriptSource } from '../session.mjs'
import { TEXT_ANYWHERE_BUTTON as TOOL_BUTTON, TEXT_ANYWHERE_EDITOR as SETTINGS_EDITOR } from '../scripts.mjs'
import { currentTool, gridPoint, selected, muteProgressSaved, noteStart, NOTES_PREFIX, pickTool, plantNotes, puzzleKey, SELECTED, TEXT_BOX, TEXTS, texts } from '../board.mjs'
import { holdUntil } from '../input.mjs'
import { buttonLook } from '../off-button.mjs'

/** @typedef {import('playwright').Page} Page */
/** @typedef {number[]} Point */

export const SCRIPT_FILE = 'text-anywhere.user.js'
export const script = scriptSource(SCRIPT_FILE)

// The undo mark's pen value (`UNDO_MARK.pen` in lib/note-record.js, which the script does not export) and how many undo-stack entries one mark group adds with a cell selected: 6 or 7 (with none selected, SudokuPad records fewer).
export const UNDO_MARK_PEN = 'ß'
export const MARK_ENTRIES = [6, 7]
export const undoMarkCount = (p) => p.evaluate((pen) => Framework.app.puzzle.undoStack.filter((e) => String(e).startsWith(`pe:${pen}`)).length, UNDO_MARK_PEN)

// SudokuPad's tool keys, App.toolHotkeys.
export const TOOL_KEYS = ['z', 'x', 'c', 'v', 'b', 'n', 'm']

export { TOOL_BUTTON, SETTINGS_EDITOR }

// A tool turned off keeps its button on the page, grayed, so the button's count says nothing: the tool is on while its button is not grayed.
/** @param {import('playwright').Page} p */
export const toolButtonGrayed = async (p) => (await buttonLook(p, TOOL_BUTTON)).grayed
export const DIGIT_BUTTON = '#control-normal'
const NOTE_GROUPS = '.text-anywhere-board, .text-anywhere-screen'
// Anything in the layer that is not a note, a handle, a selection outline or a group, such as a stroke or shape an earlier version drew: none is drawn now.
export const NOT_NOTES = `#text-anywhere-layer > :not(.text-anywhere-text, .text-anywhere-resize, .text-anywhere-selection, ${NOTE_GROUPS}), :is(${NOTE_GROUPS}) > :not(.text-anywhere-text)`
export const IN_LAYER = `#text-anywhere-layer > :not(${NOTE_GROUPS}), :is(${NOTE_GROUPS}) > *`
// The notes with Background on, leaving out the one open for typing.
export const TEXT_BGS = '#text-anywhere-layer .text-anywhere-text-bg:not(.text-anywhere-textbox)'
// Every note the player sees: the finished ones and the one open for typing (a text box is a note too).
export const SEEN_TEXTS = '#text-anywhere-layer .text-anywhere-text'
// A struck run in a finished note, and the words and gaps it is drawn in, each with a line of its own.
export const STRIKE_PIECE = '.text-anywhere-strike-piece'
const STRIKES = `${TEXTS} .text-anywhere-strike`
export const STRIKE_PIECES = `${STRIKES} ${STRIKE_PIECE}`
export const CHECK_BOXES = `${TEXTS} .text-anywhere-check`
export const SLIDERS = '.text-anywhere-sliders'
export const TRAY = '.text-anywhere-tray'
export const SIZE_SLIDER = '#text-anywhere-size'
export const OPACITY_SLIDER = '#text-anywhere-opacity'
export const CLEAR_BUTTON = '.text-anywhere-clear'
export const SETTINGS_BUTTON = '.text-anywhere-settings'
export const BACKGROUND_BUTTON = '.text-anywhere-background'
export const HIDE_BUTTON = '.text-anywhere-hide-all'
export const PICKER = '.text-anywhere-picker input'
export const DIALOG = '.dialog'
export const INDEX_KEY = 'TextAnywhere_index'
export const RESTARTED_PREFIX = 'TextAnywhere_restarted_'
export const CHANGES_PREFIX = 'TextAnywhere_changes_'
export const COLOR_KEY = 'TextAnywhere_color'
export const WIDTH_KEY = 'TextAnywhere_width'
export const COLORS_KEY = 'TextAnywhere_colors'
// The stylesheet that shows the nine text colors.
export const COLORS_STYLE = '#text-anywhere-colors'
export const BACKGROUND_KEY = 'TextAnywhere_background'
export const OUTLINE_KEY = 'TextAnywhere_outline'
export const OPACITY_KEY = 'TextAnywhere_opacity'
export const BOX_KEY = 'TextAnywhere_box'
export const FRAME_KEY = 'TextAnywhere_frame'
export const FONT_KEY = 'TextAnywhere_font'

// The pickers appear only when the hold timer fires.
export { HOLD_TO_EDIT_MS }
export const HOLD_WAIT_MS = HOLD_TO_EDIT_MS + 5000
export const NEAR_PX = 0.5
// How far a release may move a note to put its left and top on whole device pixels: half a pixel on each axis, and the two together.
export const CRISP_HALF_PX = 0.5
export const CRISP_PX = Math.hypot(CRISP_HALF_PX, CRISP_HALF_PX)
/** @type {(p: Page) => Promise<string[]>} */
export const currentKeys = (p) => p.evaluate(() => [...document.querySelectorAll('.controls-input button.digit.current')].map((/** @type {HTMLElement} */ b) => b.dataset.key))
// The resize handles on a note alone selected or open.
export const HANDLES = '#text-anywhere-layer .text-anywhere-resize'
export const NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9]
export const KEYPAD = '.controls-input'
// The outline of each note selected, or of the note open for typing.
export const SELECTION = '#text-anywhere-layer .text-anywhere-selection'
// The rectangle a drag over empty space draws.
export const SELECTION_RECTANGLE = '#text-anywhere-layer .text-anywhere-selection-rectangle'
export const BOX_PICKS = `${SETTINGS_EDITOR} button[data-role="box-pick"]`
export const BOX_CUSTOM_INPUT = `${SETTINGS_EDITOR} input[data-role="box-custom"]`
export const PICKER_BOX = '.text-anywhere-picker'

/** @type {(p: Page, selector: string, button: 'left' | 'middle' | 'right', state: 'attached' | 'detached' | 'visible' | 'hidden') => Promise<void>} */
export const holdForPickers = (p, selector, button, state) => holdUntil(p, selector, PICKER, { button, state, timeout: HOLD_WAIT_MS })

/** @type {(p: Page, slider: string) => Promise<number>} */
export const valueOf = (p, slider) => p.evaluate((selector) => Number(/** @type {HTMLInputElement} */ (document.querySelector(selector)).value), slider)

/** @type {(p: Page) => Promise<unknown>} */
export const pickTextAnywhere = (p) => pickTool(p, 'textanywhere')
/** The middle of the n-th resize handle of the selected note. @param {import('playwright').Page} p @param {number} which */
export const handleMiddle = async (p, which) => {
  const { x, y, width, height } = await p.locator(HANDLES).nth(which).boundingBox()
  return [x + width / 2, y + height / 2]
}
export { currentTool as tool, noteStart, NOTES_PREFIX, plantNotes, puzzleKey, SELECTED, TEXT_BOX, TEXTS, texts }

// The notes saved for the puzzle on the page: the list inside the `{ v, data }` the store saves (or a planted list, not yet saved over), or null when nothing is saved.
/** @param {any} value the saved value, as the page's storage holds it */
export const notesOf = (value) => {
  if (value === null || value === undefined) return null
  if (Array.isArray(value)) return value
  if (Array.isArray(value.data)) return value.data
  throw new Error(`not saved notes: ${JSON.stringify(value)}`)
}
/** @type {(p: Page) => Promise<any[]>} */
export const saved = async (p) => notesOf(await p.evaluate((key) => Framework.getData(key), NOTES_PREFIX + await puzzleKey(p)))

/** @type {(p: Page, text: string) => Promise<any>} */
const savedNote = async (p, text) => (await saved(p)).find((note) => note.text === text)
/** @type {(p: Page) => Promise<string>} */
const boxText = (p) => p.locator(TEXT_BOX).textContent()
/** @type {(p: Page, text: string) => ReturnType<import('playwright').Locator['boundingBox']>} */
const noteBox = (p, text) => p.locator(TEXTS).filter({ hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).boundingBox()
/** @type {(p: Page) => Promise<number>} */
const selectedCount = (p) => p.locator(SELECTED).count()

// Helpers bound to page `p`: the suites' one set.
/** @param {Page} p */
export const tools = (p) => ({
  savedNote: (/** @type {string} */ text) => savedNote(p, text),
  boxText: () => boxText(p),
  noteBox: (/** @type {string} */ text) => noteBox(p, text),
  selectedCount: () => selectedCount(p)
})

/** @type {(p: Page) => Promise<{ text: string, color: string, size: number }[]>} */
export const noteLooks = (p) => p.evaluate((selector) => {
  const scale = Framework.app.svgRenderer.getElem().getScreenCTM().a
  return [...document.querySelectorAll(selector)].map((e) => {
    const style = window.getComputedStyle(e)
    // A note on the board sits in a group scaled by the board's transform.
    const boxScale = new window.DOMMatrix(window.getComputedStyle(e.parentElement).transform).a
    return { text: e.textContent, color: style.color, size: Math.round(parseFloat(style.fontSize) * boxScale / scale * 10) / 10 }
  })
}, TEXTS)

// The top left of the text of the note that reads `text`, inside its padding, on the screen: the point a fixed note stores. It stays put while the board's scale changes the note's size.
/** @type {(p: Page, text: string) => Promise<[number, number]>} */
export const notePoint = (p, text) => p.evaluate(([selector, want]) => {
  const element = [...document.querySelectorAll(selector)].find((e) => e.textContent === want)
  const box = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  return /** @type {[number, number]} */ ([box.left + parseFloat(style.paddingLeft), box.top + parseFloat(style.paddingTop)])
}, [TEXTS, text])

// Where the note that reads `text` starts, in cells from the grid's top left, as [row, column] to a tenth.
/** @param {Page} p @param {string} text */
export async function noteInCells (p, text) {
  const [x, y] = await noteStart(p, text)
  const cell = await p.evaluate(() => Framework.app.grid.getCell(0, 0).elem.getBoundingClientRect().toJSON())
  return [(y - cell.y) / cell.height, (x - cell.x) / cell.width].map((v) => Math.round(v * 10) / 10)
}

// The middle of the closed note that starts nearest `[x, y]`: a note starts at the click that made it, where a handle or the edge may take a press, so a press goes to its middle.
/** @type {(p: Page, point: Point) => Promise<[number, number]>} */
export const middleAt = (p, point) => p.evaluate(([selector, [x, y]]) => {
  const boxes = [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect())
  const distance = (box) => Math.hypot(box.left - x, (box.top + box.bottom) / 2 - y)
  const box = boxes.reduce((best, next) => distance(next) < distance(best) ? next : best)
  return /** @type {[number, number]} */ ([box.x + box.width / 2, box.y + box.height / 2])
}, /** @type {[string, Point]} */ ([TEXTS, point]))

// The sorted texts of the selected notes.
/** @type {(p: Page) => Promise<string[]>} */
export const selectedTexts = (p) => p.evaluate((selector) => [...document.querySelectorAll(selector)].map((e) => e.textContent).sort(), SELECTED)
// The middle of the note that starts at cell spot `at`: a press on a note lands there, and a drag keeps the offset between that and the spot.
/** @type {(p: Page, at: Point) => Promise<[number, number]>} */
export const noteAt = async (p, at) => middleAt(p, await gridPoint(p, at))
/** @type {(p: Page, at: Point) => Promise<void>} */
export const clickNote = async (p, at) => p.mouse.click(...await noteAt(p, at))

// Pen color `n` as the page's CSS holds it.
/** @type {(p: Page, n: number) => Promise<string>} */
export const penColor = (p, n) => p.evaluate((i) => window.getComputedStyle(document.documentElement).getPropertyValue(`--puzzle-pencolor-${i}`).trim(), n)
// A #rrggbb color in the rgb() a computed style reads.
/** @type {(hex: string) => string} */
export const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
// Darker page 1's color 2, the dark gray a fresh install's notes are in.
export const DARK_GRAY_HEX = '#525252'
export const DARK_GRAY = rgb(DARK_GRAY_HEX)
// Text Anywhere's own color `n`, as saved, in that rgb().
/** @type {(p: Page, n: number) => Promise<string>} */
export const noteColor = async (p, n) => rgb(await p.evaluate(([key, i]) => Framework.getData(key)[i], /** @type {[string, number]} */ ([COLORS_KEY, n])))
// The font size the Size slider gives a note.
/** @type {(p: Page) => Promise<number>} */
export const sizeShown = async (p) => 2 * await valueOf(p, SIZE_SLIDER) + 8

// Double-clicks the middle of the closed note that starts nearest `point` and takes the caret to the end of its text, where the cases type.
/** @param {Page} p @param {Point} point */
export async function reopen (p, point) {
  await p.mouse.dblclick(...await middleAt(p, point))
  await p.keyboard.press('Control+End')
}

// For each note, what the page shows topmost at its middle: 'note' (itself), 'dialog' or 'other'. Under another tool the
// notes take no pointer, so each note is made hit-testable for its one check.
/** @type {(p: Page) => Promise<string[]>} */
export const topmostAtNotes = (p) => p.evaluate((selector) => [...document.querySelectorAll(selector)].map((/** @type {HTMLElement} */ note) => {
  const { x, y, width, height } = note.getBoundingClientRect()
  note.style.pointerEvents = 'auto'
  try {
    const top = document.elementFromPoint(x + width / 2, y + height / 2)
    return top === note ? 'note' : top.closest('.dialog-overlay') ? 'dialog' : 'other'
  } finally {
    note.style.pointerEvents = ''
  }
}), TEXTS)

// The cells SudokuPad's own cell cursor is on.
/** @type {(p: Page) => Promise<[number, number][]>} */
export const cellCursor = selected
// Whether two page pixels are the same after a drag by a resize handle or of a note: the mouse lands on whole pixels and a release moves a note by up to half a device pixel.
export const HANDLE_NEAR_PX = 1.5
/** @type {(a: number, b: number) => boolean} */
export const nearHandle = (a, b) => Math.abs(a - b) <= HANDLE_NEAR_PX
// A mouse move at page point `at` with no button down, which is what the page sees next when a release was lost.
/** @type {(p: Page, at: Point) => Promise<boolean>} */
export const moveWithButtonUp = (p, at) => p.evaluate(([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y, buttons: 0 })), at)
// Two frames: the pointer's work waits for the next one.
/** @type {(p: Page) => Promise<unknown>} */
export const frames = (p) => p.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))))

// The frames come first: an Undo or Redo saves the notes it leaves in the next one, which would write them back. The notes are then wiped by no tab, so the page's saves of the progress tell the script nothing until it reloads.
/** @type {(p: Page) => Promise<void>} */
export const forgetNotes = async (p) => {
  await frames(p)
  await muteProgressSaved(p)
  await p.evaluate(([prefixes, index]) => {
    Object.keys(window.localStorage).filter((k) => prefixes.some((prefix) => k.includes(prefix))).forEach((k) => window.localStorage.removeItem(k))
    Framework.removeData(index)
  }, /** @type {[string[], string]} */ ([[NOTES_PREFIX, RESTARTED_PREFIX, CHANGES_PREFIX], INDEX_KEY]))
}

/** @type {(p: Page) => Promise<void>} */
const ready = (p) => p.locator(TOOL_BUTTON).waitFor({ state: 'visible' })

// Returns `{ context, p, errors }` once Text Anywhere's button shows. The options are `openWith`'s (live/session.mjs).
/** @param {import('playwright').Browser} browser @param {import('../session.mjs').OpenOptions} [options] */
export async function open (browser, options) {
  const opened = await openWith(browser, [SCRIPT_FILE], options)
  await ready(opened.p)
  return opened
}

/** @param {Page} p */
export async function reload (p) {
  await reloadWith(p, [SCRIPT_FILE])
  await ready(p)
}

// Runs SudokuPad's own Undo or Redo and reloads in the same task, with no frame between or after them, as a reload right behind the key can.
/** @param {Page} p @param {'undo' | 'redo'} step */
export async function reloadRightAfter (p, step) {
  const loaded = p.waitForEvent('load')
  await p.evaluate((name) => {
    setTimeout(() => {
      window.requestAnimationFrame = () => 1
      Framework.app[name]()
      window.location.reload()
    }, 0)
  }, `${step}Once`)
  await loaded
  await startPuzzle(p)
  await addScripts(p, [SCRIPT_FILE])
  await ready(p)
  await pickTextAnywhere(p)
}

/** @param {Page} p */
export async function reloadOnTextAnywhere (p) {
  await reload(p)
  await pickTextAnywhere(p)
}

// The tool buttons in the order they are drawn (the bar fills a column down, then the next one), not their order in the page:
// Text Anywhere's place comes from a CSS rule, so the page order does not change.
/** @type {(p: Page) => Promise<string[]>} */
export const buttonIds = (p) => p.evaluate(() => [...document.querySelectorAll('.controls-tool > button')]
  .map((b) => ({ id: b.id, ...b.getBoundingClientRect().toJSON() }))
  .sort((a, b) => Math.round(a.left) - Math.round(b.left) || a.top - b.top)
  .map((b) => b.id))
