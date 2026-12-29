/* global Framework, ToolPen */
// Not a check itself, so `live/**/*.live.mjs` skips it.
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { PROFILES_KEY } from '../auto-color-cells/auto-color-cells-fixtures.mjs'
import { TEXT_BOX } from '../board.mjs'
import { BACKGROUND_BUTTON, BOX_KEY, KEYPAD, saved as savedNotes, SEEN_TEXTS, SELECTION, TEXT_BGS, TEXTS } from '../text-anywhere/text-anywhere-fixtures.mjs'
import { POLL_MS } from '../settle.mjs'
import { AUTO_COLOR_CELLS_BUTTON, AUTO_COLOR_CELLS_MODE_KEY, cellColorsOf } from '../scripts.mjs'
import { isTransparent } from '../../lib/color-math.js'
import { GRID_LABELS_FRAME_ID } from '../../lib/grid-labels-marks.js'
import { rulesPaneFits } from './rules.mjs'

const { stateFromStored, activeGroups, storedMode, modeWord, buttonLabel } = createRequire(import.meta.url)('../../src/auto-color-cells/auto-color-cells.js')
const { PICK_PREFIX } = createRequire(import.meta.url)('../../src/adjustable-grid-labels/adjustable-grid-labels.js')
const { noteBackdrop } = createRequire(import.meta.url)('../../src/text-anywhere/text-anywhere.js')
const { boxFill, readBoxColor, NOTE_OWN_COLOR_VAR } = createRequire(import.meta.url)('../../lib/note-render.js')
// A note whose middle is this close to the board's edge may be read on either side of it: the page's box and the script's own differ by a fraction of a pixel.
const EDGE_PX = 2

// The saved sizing's key before the puzzle's own part (`SIZING_KEY_PREFIX` of auto-rules-resizer.user.js, typed out like the keys of the other scripts' fixtures).
const SIZING_KEY_PREFIX = 'AutoRulesResizer_sizing_'
const PEN_TOOL = 'pen'
const NOTE_TOOL = 'textanywhere'
// A note selected (its outline) or open for typing (its box): Text Anywhere's panel then shows that note's look, not the next note's.
const NOTE_BUSY = `${SELECTION}, ${TEXT_BOX}`
const COLOR_BUTTON_TITLE = /^Auto Color Cells: (\w+)$/
// Every key `storedMode` reads: the mode (under the ticks' key), what was saved before it, and the profiles and groups that tell an old install.
const MODE_KEYS = [AUTO_COLOR_CELLS_MODE_KEY, 'ColorByDigit_mode', 'ColorByDigit_auto', PROFILES_KEY, 'ColorByDigit_groups']
// Auto Rules Resizer refits 100 ms after the last resize; the rules are read once they fit or this long has passed, so a slow box reads the finished fit and a pane that never fits is still read and reported.
const RULES_FIT_MS = 2000

const readDom = ({ pickPrefix, autoColorCellsButton, texts, seenTexts, boxedTexts, boxKey, profilesKey, sizingKeyPrefix, expectRules, penToolName, noteToolName, noteBackground, noteBusy, keypad, ownColorVar, modeKeys, frameId }) => {
  const puzzle = Framework.app.puzzle
  const rootVar = (name) => window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const colorVars = (prefix) => Array.from({ length: 9 }, (_, i) => rootVar(`${prefix}${i + 1}`))
  // Read where the player reads them. `ToolPen.tool.selectedColor` is undefined until the pen tool first opens and the line mode holds its default until then, so the pen is read only while its tool is current. Text Anywhere's panel follows a selected or open note, so it is read with none.
  const tool = Framework.app.tool
  const noteBoxOpen = document.querySelector(noteBusy)
  const noteLooksOf = () => {
    const background = document.querySelector(noteBackground)
    if (!background) throw new Error("Text Anywhere's tool is current with no note selected or open, but its Background button is not on the page")
    return { color: [...document.querySelectorAll(`${keypad} button.digit.current`)].map((/** @type {HTMLElement} */ b) => b.dataset.key).join(), background: background.getAttribute('aria-pressed') }
  }
  const strokeOf = (names) => `pen-${names[0]} pencolor-${names.slice(1)}`
  const rules = /** @type {HTMLElement | null} */ (document.querySelector('.puzzle-rules'))
  const controls = document.querySelector('.controls-main')
  // A puzzle with no rules text shows no pane; a puzzle with rules text that shows none is a crash.
  if (expectRules && (!rules || rules.offsetWidth === 0)) throw new Error('the rules pane is not shown, though this fuzz page has rules')
  const shown = rules && rules.offsetWidth > 0
  if (!controls) throw new Error('the number pad (.controls-main) is not on the page')
  // SudokuPad's own font for the pane, from a sibling the script has not styled.
  let ownFontPx = 0
  if (shown) {
    const bare = document.createElement('div')
    bare.className = 'puzzle-rules selectable'
    rules.parentElement.appendChild(bare)
    ownFontPx = parseFloat(window.getComputedStyle(bare).fontSize)
    bare.remove()
  }
  // The saved row is `{ v, data }` under a key of the puzzle's own; null when none is saved.
  const savedData = (prefix) => {
    const key = Object.keys(window.localStorage).find((k) => k.replace(/^svencodes_/, '').startsWith(prefix))
    return key ? JSON.parse(window.localStorage.getItem(key)).data : null
  }
  // The puzzle's saved sizing, whose `nudgePx` is the font offset the A buttons keep; none saved is 0.
  const fontOffsetPx = savedData(sizingKeyPrefix)?.nudgePx ?? 0
  const pick = savedData(pickPrefix)
  const numberingPick = pick ? { ...pick, rows: puzzle.rows, cols: puzzle.cols } : null
  return {
    numberingPick,
    undoDepth: puzzle.undoStack.length,
    cells: JSON.parse(puzzle.serializeState()).cells,
    penState: puzzle.cells.flatMap((cell) => cell.pen.map((entry) => strokeOf(String(entry)))),
    penDrawn: [...document.querySelectorAll('#cell-pen .cell-pen')].map((e) => [...e.classList].filter((c) => /^pen(?:color)?-/.test(c)).join(' ')),
    notesDrawn: [...document.querySelectorAll(texts)].map((e) => e.textContent),
    // What the player sees: the note open for typing too, once something is typed in it (an empty box is no text).
    notesSeen: [...document.querySelectorAll(seenTexts)].map((e) => e.textContent).filter((t) => t !== ''),
    // A boxed note's fill, own color (not its text's, which Dark Page may shade off the board) and middle as computed, with the box color Text Anywhere has saved (read raw; the node side turns it into the fill it should give).
    boxedNotes: [...document.querySelectorAll(boxedTexts)].map((e) => {
      const style = window.getComputedStyle(e)
      const box = e.getBoundingClientRect()
      const ownColor = style.getPropertyValue(ownColorVar).trim()
      if (!ownColor) throw new Error(`the boxed note ${JSON.stringify(e.textContent)} states no own color in ${ownColorVar}`)
      return { text: e.textContent, fill: style.backgroundColor, ownColor, middle: [box.left + box.width / 2, box.top + box.height / 2] }
    }),
    // The light part of the board, as the script reads it (`litBox`): Adjustable Grid Labels' frame when it is drawn, else the board's whole box.
    board: (({ left, top, right, bottom }) => ({ left, top, right, bottom }))((document.getElementById(frameId) ?? document.getElementById('svgrenderer')).getBoundingClientRect()),
    savedBox: Framework.getData(boxKey) ?? null,
    buttonTitle: document.querySelector(autoColorCellsButton)?.title ?? null,
    profiles: Framework.getData(profilesKey),
    modeData: Object.fromEntries(modeKeys.map((key) => [key, Framework.getData(key)])),
    cellColors: Object.fromEntries(puzzle.cells.flatMap((cell) => cell.colours).map((key) => [key, rootVar(`--cell-color-${key}`)])),
    digits: puzzle.cells.map((cell) => String(cell.given || cell.value || '')),
    pageColor: window.getComputedStyle(document.body).backgroundColor,
    rulesPane: !shown ? null : { fontPx: parseFloat(window.getComputedStyle(rules).fontSize), ownFontPx, scrollHeight: rules.scrollHeight, clientHeight: rules.clientHeight, fontOffsetPx },
    letterMode: controls.classList.contains('input-letter'),
    // Text Anywhere's tool current with no note busy must show its panel: a missing Background button is a crash, not a side with nothing to compare.
    noteLooks: tool === noteToolName && !noteBoxOpen ? noteLooksOf() : null,
    penTool: tool === penToolName ? { selected: String(ToolPen.tool.selectedColor), lineMode: ToolPen.tool.lineMode } : null,
    penColors: colorVars('--puzzle-pencolor-'),
    noteColors: colorVars('--text-anywhere-color-')
  }
}

// A note off the board's own box has the page color behind it, one on it the board's (noteBackdrop); one at the edge is left out.
const within = ([x, y], { left, top, right, bottom }, by) => x >= left - by && x <= right + by && y >= top - by && y <= bottom + by
const nearEdge = (middle, board) => within(middle, board, EDGE_PX) && !within(middle, board, -EDGE_PX)

// Each boxed note as `{ text, fill, expected }`: `expected` is the fill of `boxFill` of the saved box color, the note's `ownColor` and the color behind it, as the page computes it
// (the fill is CSS that may hold `var(--body-bg)` or `color-mix`, which only the page can resolve).
const withExpectedFills = (p, boxedNotes, boxColor, board) => p.evaluate(([notes, wanted]) => notes.map(({ text, fill }, i) => {
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.background = wanted[i]
  const expected = window.getComputedStyle(probe).backgroundColor
  probe.remove()
  return { text, fill, expected }
}), [boxedNotes, boxedNotes.map(({ ownColor, middle }) => boxFill(boxColor, ownColor, noteBackdrop(middle, board)))])

// `expectRules` says whether the puzzle has rules text. A puzzle that does must show the pane (or the read throws); the snapshot's `rulesPane` is null when no pane is shown.
/** @param {import('playwright').Page} p @param {{ expectRules: boolean }} options */
export async function readPageState (p, { expectRules }) {
  const args = { autoColorCellsButton: AUTO_COLOR_CELLS_BUTTON, texts: TEXTS, seenTexts: SEEN_TEXTS, boxedTexts: TEXT_BGS, boxKey: BOX_KEY, profilesKey: PROFILES_KEY, sizingKeyPrefix: SIZING_KEY_PREFIX, expectRules, penToolName: PEN_TOOL, noteToolName: NOTE_TOOL, noteBackground: BACKGROUND_BUTTON, noteBusy: NOTE_BUSY, keypad: KEYPAD, ownColorVar: NOTE_OWN_COLOR_VAR, modeKeys: MODE_KEYS, pickPrefix: PICK_PREFIX, frameId: GRID_LABELS_FRAME_ID }
  let dom = await p.evaluate(readDom, args)
  for (const deadline = Date.now() + RULES_FIT_MS; dom.rulesPane !== null && !rulesPaneFits(dom.rulesPane) && Date.now() < deadline;) {
    await sleep(POLL_MS)
    dom = await p.evaluate(readDom, args)
  }
  const notesSaved = await savedNotes(p)
  const mode = COLOR_BUTTON_TITLE.exec(dom.buttonTitle ?? '')?.[1]
  if (!mode) throw new Error(`Auto Color Cells' button has no mode in its title: ${JSON.stringify(dom.buttonTitle)}`)
  const { profiles, modeData, cellColors, digits, buttonTitle, boxedNotes, savedBox, board, ...rest } = dom
  const noteBoxes = await withExpectedFills(p, boxedNotes.filter(({ middle }) => !nearEdge(middle, board)), readBoxColor(savedBox), board)
  const savedMode = COLOR_BUTTON_TITLE.exec(buttonLabel(modeWord(storedMode({ getData: (key) => modeData[key] }))))?.[1]
  const { player, painted } = await cellColorsOf(p)
  return { ...rest, notesSaved, noteBoxes, autoColorCells: { mode, savedMode, groups: activeGroups(stateFromStored({ getData: () => profiles })), cells: digits.map((digit, i) => ({ digit, colours: player[i], shaded: player[i].some((key) => !isTransparent(cellColors[key])), painted: painted[i] })) } }
}
