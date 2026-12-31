// The fuzz on real SudokuPad: `engine.mjs` gets a page of its own (`live/page.mjs`) for every action list, on the puzzle the list names (`puzzle-set.mjs`), with every script installed at DOMContentLoaded of every load, as a userscript manager does, so a reload keeps them. Not a check itself.
import { setTimeout as sleep } from 'node:timers/promises'
import { closeRouted } from '../cache.mjs'
import { ERROR_LOG_KEY, captureConsoleErrors, openPage, restartPuzzle, saveSettings, startPuzzle, START } from '../page.mjs'
import { NOTICE_BAR } from '../all-scripts.mjs'
import { cellCentre, finishNote, gridPoint, undoAll } from '../board.mjs'
import { goToPenPage, openPenTool, PAGE_BUTTON, PAGE_THREE } from '../pen.mjs'
import { holdUntil, middleOf, setInputValue } from '../input.mjs'
import { actButton, copy, animationsDone, closeDialogWith, dialogButton, paste, STATUS } from '../settings.mjs'
import { closeExtrasEditorWith, AUTO_COLOR_CELLS_DIALOG, EXTRAS_EDITOR, GRID_LABELS_BUTTON, GRID_LABELS_MENU, openExtrasEditor, SETTINGS_SCRIPTS, settingsScript } from '../scripts.mjs'
import { CORNER, FONT_BUTTON, isGrayed, MAX_HEIGHT_INPUT, MAX_WIDTH_INPUT, REFUSAL, RULES_PANE } from '../auto-rules-resizer/auto-rules-resizer-fixtures.mjs'
import { HOLD_WAIT_MS } from '../pen-tool-extras/pen-tool-extras-fixtures.mjs'
import { BACKGROUND_BUTTON, BOX_CUSTOM_INPUT, BOX_PICKS, CHECK_BOXES, CLEAR_BUTTON, DIALOG, HANDLES, HIDE_BUTTON, KEYPAD, PICKER_BOX, OPACITY_SLIDER as NOTE_OPACITY_SLIDER, SELECTED, SETTINGS_BUTTON, SETTINGS_EDITOR, SIZE_SLIDER as NOTE_SIZE_SLIDER, pickTextAnywhere, TEXT_BOX, TEXTS, tool as noteTool } from '../text-anywhere/text-anywhere-fixtures.mjs'
import { ARROW, BUTTON as COLOR_BUTTON, buttonPoint, deleteProfileRow, dragProfileRow, EDITOR as PROFILE_EDITOR, MENU as PROFILE_MENU, PROFILE_ROWS, ROW_CORNER, typeProfileName } from '../auto-color-cells/auto-color-cells-fixtures.mjs'
import { installAll, puzzleIdFor, openPuzzleId, resumeAfterHistory, startWithTools } from '../puzzles.mjs'
import { configOptions, DEFAULT_CONFIG } from './configs.mjs'
import { runFuzz, runScript } from './engine.mjs'
import { choiceIn, DIGIT_KEYS, DIGITS, KINDS, MARK_BOXES, PROFILE_NAMES, ROW_KEYS, scriptedList, SLIDERS, SWATCH_KEYS } from './actions.mjs'
import { readPageState } from './page-state.mjs'
import { tagSource } from './coverage.mjs'
import { plantPatch } from './plants.mjs'
import { reachFor } from './reach.mjs'
import { replayCommand } from './replay-command.mjs'
import { trackClosing } from './track-closing.mjs'
import { FUZZ_PUZZLES, insideGrid, rulesTextFor } from './puzzle-set.mjs'
import { newestErrorRecords } from './signals.mjs'

const plantEscapeError = (p) => p.addInitScript(() => {
  let down = false
  window.addEventListener('mousedown', () => { down = true }, true)
  window.addEventListener('mouseup', () => { down = false }, true)
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && down) setTimeout(() => { throw new Error('planted page error') }, 0) }, true)
})

async function showRules (p, puzzle) {
  const rules = rulesTextFor(puzzle)
  if (rules === null) return
  await p.evaluate((text) => {
    Framework.app.showMetaInfoUI({ title: 'fuzz', author: 'fuzz', rules: text })
    Framework.app.resize()
  }, rules)
}

// `shown`: the key of the slider box that can hide a pen slider. Pen Tool Extras' ids are typed out, as the live tests type them.
const SLIDER_SELECTORS = {
  'pen thickness': { selector: '#pen-tool-extras-thickness', tool: 'pen', shown: 'thickness' },
  'pen opacity': { selector: '#pen-tool-extras-opacity', tool: 'pen', shown: 'opacity' },
  'note size': { selector: NOTE_SIZE_SLIDER, tool: 'notes' },
  'note opacity': { selector: NOTE_OPACITY_SLIDER, tool: 'notes' }
}
for (const name of SLIDERS) if (!SLIDER_SELECTORS[name]) throw new Error(`actions.mjs names a ${name} slider that fuzz.mjs has no selector for`)
// A press on a track this far in from its end is on the track, not on the edge pixel that belongs to the next element.
const TRACK_MARGIN_PX = 6

const BOX_TIMEOUT_MS = 2000
// Longer than the button's hold, so a hold that drifted off had time to open a menu and did not.
const COLOR_HOLD_DRIFT_WAIT_MS = 800
const COLOR_HOLD_DRIFT_PX = 40

const UI_TWEAKS = settingsScript('ui-tweaks.user.js')
const UI_TWEAKS_DIALOG = UI_TWEAKS.editor
const DARK_PAGE_INPUT = '#dark-page-input'
// The dialog of each script by the lower-case words of its entry, which is how `actions.mjs` names it.
const SETTINGS_DIALOGS = Object.fromEntries(SETTINGS_SCRIPTS.map((script) => [script.entry.toLowerCase(), script]))
const PEN_SETTINGS_BUTTON = '.pen-tool-extras-settings'
const NOTE_COLOR_PRESET = `${SETTINGS_EDITOR} select[data-role="color-choice"]`
// The answers on a page where nothing is broken. The links show only while the log has records, so an answer that it is empty is a failure too.
const ERROR_LOG_ANSWERS = { copy: /^Error log copied\.$/, clear: /^Error log cleared\.$/ }
const isSettingsObject = (text) => {
  try {
    const data = JSON.parse(text)
    return data !== null && typeof data === 'object' && !Array.isArray(data)
  } catch {
    return false
  }
}
const LINE_MODE_BUTTON = '[data-control="penlinemode-step"]'
export const COLOR_PICKERS = '.pen-tool-extras-picker'
const COLOR_CHOICE = `${EXTRAS_EDITOR} select[data-role="color-choice"]`
// A click this far (in cells) inside the edge of a cell is an edge click, and a corner's own point is a corner click.
const EDGE_INSET = 0.04

// `pick` wraps to the options that can be picked: the option for the colors in force (Custom after a hand edit) is selected and disabled.
async function pickPreset (p, selector, pick) {
  const values = await p.locator(selector).evaluate((el) => [...el.options].filter((o) => !o.disabled).map((o) => o.value))
  await p.locator(selector).selectOption(values[pick % values.length])
}

const reachOn = (p) => reachFor(p, { layer: '#text-anywhere-layer', notes: TEXTS, open: TEXT_BOX, nudged: '.text-anywhere-nudging .text-anywhere-resize' })

// [DEBUG-2337] temporary
const DIAG = ([arrowSel, menuSel]) => {
  if (globalThis.__diag) return
  const log = globalThis.__diag = []
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10) }
  const note = (kind, x) => log.push([Math.round(performance.now()), kind, x])
  globalThis.__diagState = () => {
    const pane = document.querySelector('.puzzle-rules'); const controls = document.querySelector('#controls'); const arrow = document.querySelector(arrowSel)
    const buttons = [...document.querySelectorAll('#controls button')].map((b) => [b.getBoundingClientRect().bottom, b.id || b.className])
    const a = arrow?.getBoundingClientRect(); const mid = a && [a.x + a.width / 2, a.y + a.height / 2]; const hit = mid && document.elementFromPoint(...mid)
    let kids = pane; while (kids && kids.parentElement && kids.parentElement.children.length < 2) kids = kids.parentElement
    return { win: [innerWidth, innerHeight], arrow: r(arrow), under: hit && [hit.tagName, hit.id, String(hit.className)], lowest: buttons.sort((x, y) => y[0] - x[0])[0], pane: r(pane), paneCss: pane?.offsetHeight, paneFont: pane?.style.fontSize, controls: r(controls), parts: kids && [...kids.parentElement.children].map((e) => [e.id || String(e.className), e.offsetHeight]), menu: Boolean(document.querySelector(menuSel)), font: getComputedStyle(document.body).fontFamily }
  }
  let last = ''
  const frame = () => { const now = JSON.stringify([r(document.querySelector(arrowSel)), Boolean(document.querySelector(menuSel))]); if (now !== last) note('arrow,menu', last = now); requestAnimationFrame(frame) }
  frame()
  const app = Framework.app; const resize = app.resize
  app.resize = function (...a) { note('resize start', ''); const v = resize.apply(this, a); note('resize end', r(document.querySelector(arrowSel))); return v }
  for (const t of ['pointerdown', 'pointerup', 'click', 'resize', 'blur', 'scroll']) window.addEventListener(t, (e) => note(t, [e.clientX, e.clientY, e.target?.id || String(e.target?.className), e.target?.closest?.('button')?.id]), true)
}

async function openPadMenu (p) {
  const clicks = []
  const mouse = { move: (...a) => p.mouse.move(...a), click: (...a) => { clicks.push(a); return p.mouse.click(...a) } }
  const seen = new Proxy(p, { get: (t, k) => k === 'mouse' ? mouse : typeof t[k] === 'function' ? t[k].bind(t) : t[k] })
  await reachOn(seen).press(ARROW)
  const after = await p.evaluate(() => [Math.round(performance.now()), globalThis.__diagState()])
  const opened = await p.locator(PROFILE_MENU).waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false)
  const late = await p.evaluate(() => [Math.round(performance.now()), globalThis.__diagState(), globalThis.__diag])
  console.log('[DEBUG-2337]', JSON.stringify({ opened, clicks, after, late: late.slice(0, 2) }) + '\n' + late[2].map((l) => '[DEBUG-2337] ' + JSON.stringify(l)).join('\n'))
  if (!opened) throw new Error('[DEBUG-2337] menu not open')
}

const wrapped = async (locator, n) => {
  const count = await locator.count()
  if (count === 0) throw new Error(`the profiles dialog has none of ${locator} to pick`)
  return locator.nth(n % count)
}
const swatchAt = (p, n) => wrapped(p.locator(`${PROFILE_EDITOR} button[data-role=swatch]`), n)
const digitKey = (p, digit) => p.locator(`${PROFILE_EDITOR} button[data-act=digit][data-digit="${digit}"]`)
const pickFromPulldown = (role) => async (p, a) => {
  const select = p.locator(`${PROFILE_EDITOR} select[data-role=${role}]`)
  await select.selectOption({ index: a % await select.locator('option').count() })
}

// How each edit of `PROFILE_EDIT_WORDS` (actions.mjs) is made on the open profiles dialog, by its op.
export const PROFILE_EDITS = {
  new: async (p) => {
    const add = p.locator(`${PROFILE_EDITOR} [data-act=new-profile]`)
    if (await add.isEnabled()) await add.click()
  },
  rename: (p, a) => typeProfileName(p, PROFILE_NAMES[a]),
  delete: async (p, a) => {
    const rows = p.locator(PROFILE_ROWS)
    await wrapped(rows, 0)
    const n = a % await rows.count()
    if (await p.locator(`${PROFILE_ROWS}:nth-child(${n + 1}) button[data-act=delete]`).isEnabled()) await deleteProfileRow(p, n + 1)
  },
  move: async (p, a, b) => {
    const rows = p.locator(PROFILE_ROWS)
    await wrapped(rows, 0)
    const count = await rows.count()
    await dragProfileRow(p, a % count, b % count)
  },
  select: async (p, a) => (await wrapped(p.locator(PROFILE_ROWS), a)).click(ROW_CORNER),
  paint: async (p, a, b) => {
    await (await swatchAt(p, b)).click()
    await digitKey(p, a).click()
  },
  'cell profile': pickFromPulldown('cell-profile'),
  'swatch key': async (p, a, b) => {
    const swatch = await swatchAt(p, a)
    await swatch.focus()
    await swatch.press(SWATCH_KEYS[b])
  },
  'digit key': async (p, a, b) => {
    await digitKey(p, DIGITS[a]).focus()
    await p.keyboard.press(DIGIT_KEYS[b])
  },
  'row key': async (p, a, b) => {
    const button = await wrapped(p.locator(`${PROFILE_EDITOR} [data-act=select]`), a)
    await button.focus()
    await button.press(ROW_KEYS[b])
  },
  'paint drag': async (p, a, b, c) => {
    await (await swatchAt(p, c)).click()
    const from = await digitKey(p, DIGITS[a]).boundingBox({ timeout: BOX_TIMEOUT_MS })
    const to = await digitKey(p, DIGITS[b]).boundingBox({ timeout: BOX_TIMEOUT_MS })
    if (!from || !to) throw new Error('a digit key is not on the page to drag across')
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await p.mouse.down()
    await p.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 })
    await p.mouse.up()
  },
  'clear all': async (p) => {
    const clear = p.locator(`${PROFILE_EDITOR} [data-act=clear]`)
    if (await clear.isEnabled()) await clear.click()
  }
}
/** @param {Partial<import('playwright').Page>} p `actions.test.mjs` passes `{}` for a page that is never reached @param {[op: string, ...numbers: number[]][]} edits */
export async function makeProfileEdits (p, edits) {
  for (const [op, ...numbers] of edits) await choiceIn(PROFILE_EDITS, op, 'profile edit')(p, ...numbers)
}

// Auto Color Cells' profiles dialog. A row, a swatch or an option is counted from 0 and wrapped to how many there are; an edit the dialog's state does not allow, such as a delete of the only profile, is not made.
async function editProfiles (p, edits, save, fromMenu) {
  if (fromMenu) {
    await openPadMenu(p)
    await p.locator(`${PROFILE_MENU} [data-act=edit]`).click()
    await p.locator(PROFILE_EDITOR).waitFor({ state: 'visible' })
    await animationsDone(p.locator(PROFILE_EDITOR))
  } else {
    await AUTO_COLOR_CELLS_DIALOG.open(p)
  }
  await makeProfileEdits(p, edits)
  await closeDialogWith(p, save ? 'Save' : 'Cancel', PROFILE_EDITOR)
}

async function pickProfileFromMenu (p, i) {
  await openPadMenu(p)
  const picks = p.locator(`${PROFILE_MENU} [data-act=pick][data-target=cells]`)
  await picks.nth(i % await picks.count()).click()
  await p.locator(PROFILE_MENU).waitFor({ state: 'detached' })
}

// A press on the page's corner, clear of the dialog and the board, as a player closes a dialog that covers the page.
const pressOverlayAway = async (p, dialog) => {
  await p.mouse.click(2, 2)
  await dialog.waitFor({ state: 'detached', timeout: BOX_TIMEOUT_MS })
}

function envFor (p, puzzle, { beforeReload, reads }) {
  const reach = reachOn(p)
  const openPen = async () => {
    if (!await openPenTool(p)) throw new Error('the pen tool could not be opened')
  }
  const pickPenColor = (color) => reach.press(`.tool-pen button[data-key="${color}"]`)
  // Only the solved dialog is pressed away: a script's dialog left open stays what blocks the next click, and the run fails on it.
  const dismissSolvedDialog = async () => {
    if (!p.diagOn) { p.diagOn = true; await p.evaluate(DIAG, [ARROW, PROFILE_MENU]) }
    const dialog = p.locator('.dialog-overlay .dialog', { hasText: 'Congrats' })
    if (await dialog.count() === 0) return
    await pressOverlayAway(p, dialog)
  }
  const clearControls = () => reach.clearButtons(async () => (await cellCentre(p, Math.floor(puzzle.rows / 2), Math.floor(puzzle.cols / 2))).slice(0, 2))
  const holdColor = (button, pickers) => holdUntil(p, button, pickers, { timeout: HOLD_WAIT_MS, boxTimeout: BOX_TIMEOUT_MS })
  const pickNotes = async () => {
    if (await pickTextAnywhere(p) !== 'textanywhere') throw new Error('Text Anywhere\'s tool could not be picked')
    // A note blocks clicks only while its tool is current, so a button it covers shows only now.
    await clearControls()
  }
  // Pen Tool Extras saves the slider boxes a player unticked as `false` under their key, and nothing while both are ticked.
  const sliderHidden = (name) => p.evaluate(([key]) => Framework.getData('PenColor_sliders')?.[key] === false, [SLIDER_SELECTORS[name].shown])
  // Picking the tool again ends a selection, so a caller that has chosen a note keeps the tool it has.
  const keepNotes = async () => {
    if (await noteTool(p) !== 'textanywhere') await pickNotes()
  }
  const sliderFor = async (name, keepTool = false) => {
    const { selector, tool } = SLIDER_SELECTORS[name]
    if (tool === 'pen') await openPen()
    else if (keepTool) await keepNotes()
    else await pickNotes()
    return p.locator(selector)
  }
  return {
    page: p,
    // A target outside the grid is where the puzzle's clues are: the middle of the cell that would be there. SudokuPad's own links sit over a corner of the board
    // (a click there leaves the page, which no script did), so a point under a link is the nearest cell of the grid instead.
    cellPoint: async (i) => {
      const [row, col] = puzzle.cells[i]
      if (insideGrid(puzzle, [row, col])) return (await cellCentre(p, row, col)).slice(0, 2)
      const point = await gridPoint(p, [row + 0.5, col + 0.5])
      const onLink = await p.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('a')), point)
      return !onLink ? point : (await cellCentre(p, Math.min(Math.max(row, 0), puzzle.rows - 1), Math.min(Math.max(col, 0), puzzle.cols - 1))).slice(0, 2)
    },
    clearControls,
    dismissSolvedDialog,
    async usePen (color) {
      await openPen()
      await pickPenColor(color)
    },
    async useArrowPen (color) {
      await openPen()
      await goToPenPage(p, PAGE_THREE)
      await pickPenColor(color)
    },
    useNotes: pickNotes,
    async turnPenPage () {
      await openPen()
      await reach.press(PAGE_BUTTON)
    },
    undo: () => reach.press('#control-undo'),
    redo: () => reach.press('#control-redo'),
    // A note that an Undo puts back over the button (the drag that cleared it is on the stack) is passed with Ctrl+Z, as a player would; a cover that is no note fails the step.
    undoAll: () => undoAll(p, async () => {
      if (await reach.underNote('#control-undo')) await p.keyboard.press('Control+z')
      else await reach.press('#control-undo')
    }),
    clickColorMode: () => reach.press(COLOR_BUTTON),
    holdColorMode: async (drift) => {
      const { x, y } = await buttonPoint(p)
      await p.mouse.move(x, y)
      await p.mouse.down()
      try {
        if (drift) {
          await p.mouse.move(x, y + COLOR_HOLD_DRIFT_PX, { steps: 4 })
          // A "nothing happened in N ms" check: the hold timer would have fired by now.
          await sleep(COLOR_HOLD_DRIFT_WAIT_MS)
          if (await p.locator(PROFILE_MENU).count() > 0) throw new Error('a hold that drifted off the Auto Color Cells button opened its menu')
        } else {
          await p.locator(PROFILE_MENU).waitFor({ state: 'visible', timeout: HOLD_WAIT_MS })
        }
      } finally {
        await p.mouse.up()
      }
      if (!drift) {
        await p.keyboard.press('Escape')
        await p.locator(PROFILE_MENU).waitFor({ state: 'detached' })
      }
    },
    profileEditor: (edits, save, fromMenu) => editProfiles(p, edits, save, fromMenu),
    pickProfile: (i) => pickProfileFromMenu(p, i),
    // A cell past the grid has no element, so the point is the grid's own.
    async pickNumbering (row, col) {
      await reach.press(`${GRID_LABELS_BUTTON} [data-role="menu"]`, { shows: GRID_LABELS_MENU })
      await reach.press(`${GRID_LABELS_MENU} [data-act="pick"]`)
      await p.mouse.click(...await gridPoint(p, [row + 0.5, col + 0.5]))
      // A point below the board can be off a small window, where no press lands: Escape ends a pick still on, which would eat the next press.
      await p.locator('#adjustable-grid-labels-pick-line').waitFor({ state: 'detached', timeout: 1000 }).catch(() => p.keyboard.press('Escape'))
    },
    restartPuzzle: () => restartPuzzle(p),
    async placeNote (text, i) {
      await pickNotes()
      await p.mouse.click(...await this.cellPoint(i))
      // A click that lands on a note selects it and opens no box; that is a user's click too, not a failure.
      const opened = await p.locator(TEXT_BOX).waitFor({ state: 'attached', timeout: 1500 }).then(() => true, () => false)
      if (opened) await p.keyboard.type(text)
      await finishNote(p)
    },
    noteCentre: () => p.evaluate((selector) => {
      const note = document.querySelector(selector)
      if (!note) return null
      const box = note.getBoundingClientRect()
      return [box.x + box.width / 2, box.y + box.height / 2]
    }, TEXTS),
    async extrasSettings (values, save) {
      await openExtrasEditor(p)
      for (const [key, value] of Object.entries(values)) await setInputValue(p.locator(`${EXTRAS_EDITOR} input[data-setting="${key}"]`), value)
      await closeExtrasEditorWith(p, save ? 'Save' : 'Cancel')
    },
    async sliderPoint (name, fraction, keepTool) {
      if (await sliderHidden(name)) return null
      const box = await (await sliderFor(name, keepTool)).boundingBox({ timeout: BOX_TIMEOUT_MS })
      if (!box) throw new Error(`the ${name} slider is not on the page`)
      return [box.x + TRACK_MARGIN_PX + (box.width - 2 * TRACK_MARGIN_PX) * fraction, box.y + box.height / 2]
    },
    async stepLineMode () {
      await openPen()
      await reach.press(LINE_MODE_BUTTON)
    },
    async tickMarks (names) {
      await openExtrasEditor(p)
      for (const name of MARK_BOXES) await p.locator(`${EXTRAS_EDITOR} input[data-box="marks.${name}"]`).setChecked(names.includes(name))
      await closeExtrasEditorWith(p, 'Save')
    },
    async markPoint (i, side) {
      const row = Math.min(Math.max(puzzle.cells[i][0], 0), puzzle.rows - 1)
      const col = Math.min(Math.max(puzzle.cells[i][1], 0), puzzle.cols - 1)
      const at = [[row + EDGE_INSET, col + 0.5], [row + 0.5, col + 1 - EDGE_INSET], [row + 1 - EDGE_INSET, col + 0.5], [row + 0.5, col + EDGE_INSET], [row, col], [row, col + 1], [row + 1, col], [row + 1, col + 1]]
      return gridPoint(p, at[side])
    },
    holdPenColor: (color) => holdColor(`.tool-pen button[data-key="${color}"]`, COLOR_PICKERS),
    async holdNoteColor (color) {
      await pickNotes()
      await holdColor(`${KEYPAD} button[data-key="${color}"]`, PICKER_BOX)
    },
    setNotePicker: (color, hex) => p.locator(`${PICKER_BOX} input[data-key="${color}"]`).fill(hex),
    setPenPicker: (color, hex) => p.locator(`${COLOR_PICKERS} input[data-key="${color}"]`).fill(hex),
    async penPresets (pick, restore, save) {
      await openExtrasEditor(p)
      if (restore) {
        await dialogButton(p, 'Restore defaults').click()
      } else {
        await pickPreset(p, COLOR_CHOICE, pick)
      }
      await closeExtrasEditorWith(p, save ? 'Save' : 'Cancel')
    },
    async focusSlider (name) {
      if (await sliderHidden(name)) return false
      await (await sliderFor(name)).focus()
      return true
    },
    async leaveSlider (name) { await p.locator(SLIDER_SELECTORS[name].selector).evaluate((el) => el.blur()) },
    async noteBoxDialog (choice, color, save) {
      await pickNotes()
      await p.click(SETTINGS_BUTTON)
      await p.locator(SETTINGS_EDITOR).waitFor({ state: 'visible' })
      await p.locator(`${BOX_PICKS}[data-value="${choice}"]`).click()
      if (choice === 'custom') await p.locator(BOX_CUSTOM_INPUT).fill(color)
      await closeDialogWith(p, save ? 'Save' : 'Cancel', SETTINGS_EDITOR)
    },
    async noteHandle (corner) {
      const handles = p.locator(HANDLES)
      return await handles.count() === 0 ? null : middleOf(await handles.nth(corner).boundingBox({ timeout: BOX_TIMEOUT_MS }))
    },
    visibleHandlePoint: (corner) => reach.visiblePoint(`${HANDLES} >> nth=${corner}`),
    async checkBoxPoint () {
      const boxes = p.locator(CHECK_BOXES)
      return await boxes.count() === 0 ? null : middleOf(await boxes.first().boundingBox({ timeout: BOX_TIMEOUT_MS }))
    },
    // With a note selected the button deletes it and asks nothing, and with no notes there is nothing to ask; otherwise it asks, and the question is
    // answered like a player does: ok presses its Delete button ("Delete" for one note, "Delete all" for more).
    async clearNotes (ok) {
      if (await noteTool(p) !== 'textanywhere') await pickNotes()
      const asks = await p.locator(SELECTED).count() === 0 && await p.locator(TEXTS).count() > 0
      await reach.press(CLEAR_BUTTON)
      if (asks) await closeDialogWith(p, ok ? 'Delete(?: all)?' : 'Cancel', DIALOG)
    },
    // A key held down is time passing, not a verdict waited on a clock.
    holdFor: (ms) => sleep(ms),
    finishNote: () => finishNote(p),
    async pressNotePanel (what) {
      await keepNotes()
      await reach.press(typeof what === 'number' ? `${KEYPAD} button[data-key="${what}"]` : what === 'hide all' ? HIDE_BUTTON : BACKGROUND_BUTTON)
    },
    async setNoteBackground (on) {
      await pickNotes()
      if (await p.locator(BACKGROUND_BUTTON).getAttribute('aria-pressed') !== String(on)) await reach.press(BACKGROUND_BUTTON)
    },
    resize: (size) => p.setViewportSize(size),
    blurFocus: () => p.evaluate(() => {
      window.dispatchEvent(new Event('blur'))
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('focus'))
    }),
    async reload () {
      await beforeReload()
      await saveSettings(p)
      await p.reload({ waitUntil: 'load' })
      // The intro dialog (Resume Puzzle) can show after the board does, which `resumeAfterHistory` alone would not wait for.
      // A solved board shows SudokuPad's "You've already solved this puzzle" dialog instead of an intro: a player presses its overlay, as `dismissSolvedDialog` does.
      const solved = p.locator('.dialog-overlay .dialog', { hasText: 'already solved' })
      await p.getByRole('button', { name: START }).first().or(solved).waitFor({ state: 'visible' })
      if (await solved.count() > 0) await pressOverlayAway(p, solved)
      else await startPuzzle(p)
      await resumeAfterHistory(p)
      await showRules(p, puzzle)
    },
    dragRules: (corner, dx, dy) => reach.dragOver(RULES_PANE, CORNER(corner), [dx, dy]),
    async rulesFont (step, times) {
      // Each press refits the pane and moves the bar, so each goes over the pane first.
      const button = FONT_BUTTON(step)
      for (let i = 0; i < times; i++) {
        // Playwright's click waits for a grayed button to be enabled, so it is pressed as a hand does: a drag of no distance.
        const pressed = await isGrayed(p, button) ? reach.dragOver(RULES_PANE, button, [0, 0]) : reach.pressOver(RULES_PANE, button)
        if (!await pressed) return
      }
    },
    async scrollRules (dy) {
      if (!await reach.hover(RULES_PANE)) return
      await p.mouse.wheel(0, dy)
    },
    // A limit typed is a limit saved only on Save; Restore defaults empties both boxes in the draft, so a Cancel after it undoes it.
    async rulesDialog ({ maxWidth, maxHeight, restore }, save) {
      await settingsScript('auto-rules-resizer.user.js').open(p)
      await p.locator(MAX_WIDTH_INPUT).fill(maxWidth)
      await p.locator(MAX_HEIGHT_INPUT).fill(maxHeight)
      if (restore) await dialogButton(p, 'Restore defaults').click()
      if (save) {
        // A refused text leaves the dialog open with "Not saved" under its box (a failed write says it in the status line); that is its answer, so the dialog is then cancelled.
        await dialogButton(p, 'Save').click()
        const refused = p.locator(`${STATUS}, ${REFUSAL}`).filter({ hasText: 'Not saved' }).first()
        const closed = p.locator(MAX_WIDTH_INPUT).waitFor({ state: 'detached' }).then(() => false)
        if (await Promise.race([closed, refused.waitFor().then(() => true)])) await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
      } else {
        await closeDialogWith(p, 'Cancel', MAX_WIDTH_INPUT)
      }
    },
    async darkPage (color, save, restore = false) {
      await SETTINGS_DIALOGS['dark page'].open(p)
      await p.locator(DARK_PAGE_INPUT).fill(color)
      if (restore) await dialogButton(p, 'Restore defaults').click()
      await closeDialogWith(p, save ? 'Save' : 'Cancel', DARK_PAGE_INPUT)
    },
    // Copy settings answers on the dialog's status line, which is waited for: a press with no answer is a failure. `paste` of settings.mjs waits for the same line.
    async settingsText (script, text, save) {
      const { entry, editor, open } = SETTINGS_DIALOGS[script]
      await open(p)
      if (text === null) {
        await copy(p)
      } else {
        // A refused text is answered with a "Could not paste", which is the answer; a settings object the script should take is not.
        const status = await paste(p, text)
        if (/^Could not paste/.test(status) && isSettingsObject(text)) throw new Error(`pasting ${text} into ${entry} failed: ${status}`)
      }
      await closeDialogWith(p, save ? 'Save' : 'Cancel', editor)
    },
    async restoreDefaults (script, save) {
      const { editor, open } = SETTINGS_DIALOGS[script]
      await open(p)
      await dialogButton(p, 'Restore defaults').click()
      // Auto Color Cells asks first, inside its dialog, when the draft holds profiles of the player's own: the player says Restore defaults, or the restore is skipped.
      const ask = p.locator(`${editor} [data-role="restore-confirm"]`)
      if (await ask.count()) await ask.getByRole('button', { name: 'Restore defaults' }).click()
      await closeDialogWith(p, save ? 'Save' : 'Cancel', editor)
    },
    // Clear error log empties the shared log, which is only a report's context: a failure is a crash signal or a broken rule, read from the page.
    // The links show only while the log has entries, so a link missing from a log with entries is the failure.
    async errorLogButton (script, clear) {
      const { editor, open } = SETTINGS_DIALOGS[script]
      await open(p)
      const name = clear ? 'Clear error log' : 'Copy error log'
      const button = actButton(p, clear ? 'clear-error-log' : 'copy-error-log')
      if (await button.isVisible()) {
        await button.click()
        const status = await p.locator(STATUS).filter({ hasText: /\S/ }).textContent()
        if (!ERROR_LOG_ANSWERS[clear ? 'clear' : 'copy'].test(status)) throw new Error(`${script}'s ${name} answered "${status}"`)
      } else if (await p.evaluate((key) => !['[]', null].includes(window.localStorage.getItem(key)), ERROR_LOG_KEY)) {
        throw new Error(`${script}'s ${name} is not shown though the error log has entries`)
      }
      await closeDialogWith(p, 'Cancel', editor)
    },
    async noteColorPreset (pick, save) {
      const { editor, open } = SETTINGS_DIALOGS['text anywhere']
      await open(p)
      await pickPreset(p, NOTE_COLOR_PRESET, pick)
      await closeDialogWith(p, save ? 'Save' : 'Cancel', editor)
    },
    async noteDialogFromMenu (save) {
      const { editor, open } = SETTINGS_DIALOGS['text anywhere']
      await open(p)
      await closeDialogWith(p, save ? 'Save' : 'Cancel', editor)
    },
    async penDialogFromSettingsButton (save) {
      await openPen()
      await reach.press(PEN_SETTINGS_BUTTON, { shows: EXTRAS_EDITOR })
      await animationsDone(p.locator(EXTRAS_EDITOR))
      await closeExtrasEditorWith(p, save ? 'Save' : 'Cancel')
    },
    async penSliderBoxes ({ thickness, opacity }, save) {
      await openExtrasEditor(p)
      await p.locator(`${EXTRAS_EDITOR} input[data-box="show.thickness"]`).setChecked(thickness)
      await p.locator(`${EXTRAS_EDITOR} input[data-box="show.opacity"]`).setChecked(opacity)
      await closeExtrasEditorWith(p, save ? 'Save' : 'Cancel')
    },
    // A swatch is edited after a preset in the same dialog, which can leave colors missing from the page's palette and put a note on them; Cancel drops both.
    async penSwatchEdit (pick, pen, hex, save) {
      await openExtrasEditor(p)
      await pickPreset(p, COLOR_CHOICE, pick)
      await p.locator(`${EXTRAS_EDITOR} input[data-role="swatch"][data-key="${pen}"]`).fill(hex)
      await closeExtrasEditorWith(p, save ? 'Save' : 'Cancel')
    },
    async uiTweaks ({ hideSelect, wrapButtons, toggleTab, restore }, save) {
      await UI_TWEAKS.open(p)
      reads.uiTweaksOffNote = await p.locator(`.dialog:has(${UI_TWEAKS_DIALOG}) [data-role="off-note"]`).textContent()
      const box = (id) => p.locator(`${UI_TWEAKS_DIALOG} input[data-option="${id}"]`)
      await box('hideSelect').setChecked(hideSelect)
      // Disabled while another script wraps the row.
      if (await box('wrapButtons').isEnabled()) await box('wrapButtons').setChecked(wrapButtons)
      // The Tab option ends where it began: a rule says Tab never switches to letters.
      if (toggleTab) {
        const was = await box('tab').isChecked()
        await box('tab').setChecked(!was)
        await box('tab').setChecked(was)
      }
      if (restore) await dialogButton(p, 'Restore defaults').click()
      await closeDialogWith(p, save ? 'Save' : 'Cancel', UI_TWEAKS_DIALOG)
    }
  }
}

// `coverage` (`createCoverage`) hears this page's script coverage: V8 keeps it per script load, so it is read before a reload and at the end.
/** @param {import('playwright').Browser} browser @param {any} puzzle @param {{ planted?: boolean, plant?: any, coverage?: any }} options */
export async function openTarget (browser, puzzle, { planted, plant, coverage }) {
  const patch = plant && plantPatch(plant)
  const { context, p, errors } = await openPage(browser, {
    // Copy settings and Paste settings of the dialogs use the clipboard.
    contextOptions: { permissions: ['clipboard-read', 'clipboard-write'] },
    seed: async (page, collected) => {
      captureConsoleErrors(page, collected)
      if (planted) await plantEscapeError(page)
      if (coverage) await page.coverage.startJSCoverage({ resetOnNavigation: false })
      await installAll(page, coverage ? (file, code) => tagSource(file, patch ? patch(file, code) : code) : patch)
    }
  })
  // What an action read while its dialog was open, for the snapshot after it.
  const reads = { uiTweaksOffNote: null }
  const readCoverage = async () => { if (coverage) coverage.add(await p.coverage.stopJSCoverage()) }
  const restartCoverage = async () => { if (coverage) await p.coverage.startJSCoverage({ resetOnNavigation: false }) }
  try {
    if (puzzle.data) await openPuzzleId(p, await puzzleIdFor(p, puzzle.data))
    else await startWithTools(p)
    // Tab must have a letter tool to switch to, and a puzzle with rules text shows it for Auto Rules Resizer to fit.
    await p.evaluate(() => Framework.setSetting('toolletter', true))
    await showRules(p, puzzle)
    // The puzzle set says which cells are free: a page that disagrees would send every action to the wrong cell.
    const onPage = await freeCells(p)
    if (JSON.stringify(sortedCells(onPage)) !== JSON.stringify(sortedCells(puzzle.free))) throw new Error(`the ${puzzle.name} puzzle opened with ${onPage.length} free cells that are not the ${puzzle.free.length} of puzzle-set.mjs`)
    return {
      env: envFor(p, puzzle, { reads, beforeReload: async () => { await readCoverage(); await restartCoverage() } }),
      snapshot: async () => ({ errors: [...errors], notices: await p.evaluate((selector) => [...document.querySelectorAll(selector)].map((e) => e.textContent.trim()), NOTICE_BAR), page: { ...await readPageState(p, { expectRules: rulesTextFor(puzzle) !== null }), uiTweaksOffNote: reads.uiTweaksOffNote } }),
      wait: (ms) => sleep(ms),
      errorLog: async () => newestErrorRecords(await p.evaluate((key) => window.localStorage.getItem(key), ERROR_LOG_KEY)),
      close: async () => {
        try {
          await readCoverage()
        } finally {
          await closeRouted(context)
        }
      }
    }
  } catch (error) {
    await closeRouted(context)
    throw error
  }
}

const freeCells = (p) => p.evaluate(() => Framework.app.puzzle.cells.filter((c) => !c.given).map((c) => [c.row, c.col]))
const sortedCells = (cells) => [...cells].sort(([r1, c1], [r2, c2]) => r1 - r2 || c1 - c2)

// `path` is a printed replay path, `<fast-check path>@<command path>`, which replays that one failure on its puzzle. `planted` plants the Escape-during-drag page error; `plant` (`plants.mjs`) swaps one script's text for a planted bug. `config`: a name of `configs.mjs`. `coverage`: a `createCoverage`. `focus`: script files (`focusFiles` of `actions.mjs`) whose actions come up more often.
/**
 * @param {{ browser: import('playwright').Browser, seed: number, runs?: number, minutes?: number, shrinkMinutes?: number, path?: string, planted?: boolean, plant?: any, focus?: string[], config?: string, coverage?: any }} options
 * @returns {Promise<import('./engine.mjs').FuzzResult>}
 */
export async function fuzz ({ browser, seed, runs, minutes, shrinkMinutes, path, planted = false, plant, focus, config = DEFAULT_CONFIG, coverage }) {
  const [fcPath, replayPath] = path == null ? [] : path.split('@')
  const tracked = trackClosing((puzzle) => openTarget(browser, puzzle, { planted, plant, coverage }))
  const result = await runFuzz({
    openTarget: tracked.open,
    puzzles: FUZZ_PUZZLES,
    kinds: KINDS,
    seed,
    runs,
    minutes,
    shrinkMinutes,
    path: fcPath,
    replayPath,
    focus,
    ...configOptions(config)
  })
  // The time limit returns while the last list goes on: closing the browser under it would end the process from a route still in flight,
  // and its page's coverage comes with its close.
  await tracked.allClosed()
  if (!result.failed) return result
  return { ...result, path: `${result.path}@${result.replayPath}`, replayCommand: replayCommand({ seed: result.seed, path: `${result.path}@${result.replayPath}`, planted, plant, focus, config }) }
}

// Runs one hand-written list (`scriptedList`) on `puzzle` with the checks of every run; throws the failure.
/** @param {{ browser: import('playwright').Browser, puzzle: import('./puzzle-set.mjs').Puzzle, steps: any[][] }} options */
export function fuzzScripted ({ browser, puzzle, steps }) {
  return runScript({ openTarget: (p) => openTarget(browser, p, { planted: false }), puzzle, actions: scriptedList(puzzle, steps) })
}
