/* global PuzzleTools, SvgRenderer */
import { hasChord, writeStyle } from '../../lib/basics.js'
import { BOARD_SELECTOR } from '../../lib/sudokupad.js'
import { scrollsUnder, wheelClaimed } from '../../lib/board-wheel.js'
import { offerWelcomeBar } from '../../lib/welcome-bar.js'
import { writeOrRestore, addSettingsEntry, pasteReport, showSettingsDialog, snapshotStore, undoAll } from '../../lib/settings-dialog.js'
import { rowIsCapped } from '../../lib/bottom-row.js'
import { settingsDraft } from '../../lib/settings-draft.js'
import { SCRIPT_ID, SCRIPT_NAME, CLASS_PREFIX, STYLE_ID } from './names.js'
import { SIZE_NAMES, BOARD_TEXT_NAMES, sizeText, MARK_HALO, HALO_STRENGTH, OPTION_ROWS, READERS, optionsTable, DEFAULT_OPTIONS, copiedSettings, readOptions } from './options.js'
import { LETTER_MODE_KEY, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop } from './letter-keys.js'
import { wheelDelta, accumulateWheel, steppedIndex } from './wheel.js'
import { boardIsLocked, limitRightDrag } from '../../lib/right-drag.js'
import { COLOR_PAGES_KEY, PALETTE_KEY, colorPageCss, paintablePalette, savedPalette, addColorPage, removeColorPage, lastAddedPage, withoutAddedPages, samePalette, withCopiedPages, leftOutNote } from './color-pages.js'
import { buildBoardCss } from './board-css.js'
import { showHalo } from './halo.js'
import { createScreenshotButton } from './screenshot-button.js'
import { sampleBoardSvg, fitCageLabelBox } from './sample.js'
import { DIALOG_ID, DIALOG_STYLE_ID, DIALOG_CSS, ROW_HIDDEN, dialogBody } from './dialog-rows.js'

/** @typedef {Parameters<typeof samePalette>[0]} Palette SudokuPad's color palette: its colors by key, and the keys of each page */
/** @import { Options } from './options.js' */
/** @import { KeyEntry } from './letter-keys.js' */

// `guard` is the entry's; each feature is handed what its failure undoes, beside the code that draws it.
/**
 * @param {Guard} guard
 * @param {{ version: string }} entry
 */
export function runPage (guard, { version: scriptVersion }) {
  const { saved, letterKeys, rightDrag, screenshotButton, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features

  let options = DEFAULT_OPTIONS
  /** @type {{ tool: typeof ToolLetter.tool, original: KeyEntry[] } | null} */
  let swapped = null

  /** @param {Options} chosen */
  function applyLetterKeys (chosen) {
    letterKeys.run(() => {
      if (swapped) swapped.tool.keyHandlers = swapped.original
      swapped = null
      if (!chosen.tab && !chosen.buttonOnly) return
      const tool = ToolLetter.tool
      const changed = letterKeyHandlers(tool.keyHandlers, chosen)
      if (!changed) throw new Error('the letter tool has no Tab binding to the toggle')
      swapped = { tool, original: tool.keyHandlers }
      tool.keyHandlers = changed
    })
  }

  // Wrapped once, reading the options at each call.
  function wrapSetLetterMode () {
    letterKeys.run(() => letterKeys.wrap(ToolLetter.tool, 'setLetterMode', function (stock, letterMode, tempSwitch) {
      return setLetterModeUnder(options, this, stock, letterMode, tempSwitch)
    }))
  }

  // SudokuPad's letter tool has no blur handler, so a temporary switch whose key is released in another window stays on.
  function listenForBlur () {
    window.addEventListener('blur', () => letterKeys.run(() => {
      if (options.tab && ToolLetter.tool.tempSwitch) ToolLetter.tool.setLetterMode()
    }))
  }

  // Runs once, at startup, whether or not SudokuPad's letter tool has read the saved mode yet.
  /** @param {Store} store */
  function openOnDigits (store) {
    letterKeys.run(() => {
      if (!opensOnDigits(store.getData(LETTER_MODE_KEY), options)) return
      store.setData(LETTER_MODE_KEY, false)
      const tool = ToolLetter.tool
      if (!tool.letterMode) return
      // Only an enabled tool has a number pad to redraw.
      if (tool.isEnabled) tool.setLetterMode(false)
      else tool.letterMode = false
    })
  }

  const COLOR_STYLE_ID = `${CLASS_PREFIX}color-pages`
  /** @param {Palette} palette */
  const writeColorRules = (palette) => writeStyle(COLOR_STYLE_ID, colorPageCss(palette))

  // setColor, the edit mode's write, changes only the variable the rules already read, so setPalette is the one method to follow.
  function showColorPages () {
    colorPages.run(() => {
      const tool = Framework.app.tools.colour
      colorPages.wrap(tool, 'setPalette', function (stock, palette) {
        const result = stock(paintablePalette(palette) ?? palette)
        writeColorRules(this.palette)
        return result
      })
      // SudokuPad may have read the saved palette before this ran.
      if (!tool.palette) return
      const renamed = paintablePalette(tool.palette)
      if (!renamed) return writeColorRules(tool.palette)
      tool.setPalette(renamed)
      tool.savePalette(renamed)
    })
  }

  const currentPalette = () => colorPages.run(() => Framework.app.tools.colour.palette)

  // The palette another tab may have saved since this one read it: the dialog's adds and removes are made on this, not on the tab's copy.
  const storedPalette = () => savedPalette(Framework.getData(PALETTE_KEY)) ?? currentPalette()

  // A Save action: a throw goes to the dialog, which says so and puts the options back, and the tool gets its earlier palette again.
  /** @param {((palette: Palette) => Palette | null)[]} steps what the dialog did to the pages, in order */
  function savePalette (steps) {
    colorPages.runInDialog(() => {
      const tool = Framework.app.tools.colour
      const stored = storedPalette()
      const next = steps.reduce((palette, step) => step(palette) ?? palette, stored)
      // Both are asked, since another tab may have saved since this one read the palette.
      if (samePalette(next, stored) && samePalette(next, tool.palette)) return
      writeOrRestore(() => {
        const was = tool.palette
        return () => tool.setPalette(was)
      }, () => {
        tool.setPalette(next)
        tool.savePalette(next)
      })
    })
  }

  // A failed paste puts the palette back with the options: the saved one, and the tool's.
  const snapshotPalette = () => snapshotStore(savedOptionsStore, [PALETTE_KEY], () => {
    const was = currentPalette()
    return () => colorPages.run(() => { if (was) Framework.app.tools.colour.setPalette(was) })
  })

  // The board is put at the centre when the option comes on with Large Puzzle UI at zoom 1, since no right-drag can then do it.
  let recentreBoard = () => {}

  // The board's rules, then the halo, which writes its own rule before its copies. With the halo off, SudokuPad's own outline stays on the text.
  function showBoard (shown = options) {
    writeStyle(STYLE_ID, buildBoardCss(shown))
    showHalo(shown, digitHalo)
  }

  // The dialog's Board text rows show on the board as they are changed: the saved options with the draft's board text, until the dialog closes.
  /** @param {Options} draft */
  function previewBoardText (draft) {
    const shown = { ...options }
    for (const name of BOARD_TEXT_NAMES) shown[name] = draft[name]
    // The copies come and go with Off; a size or strength is a style rule alone, so a drag does not redraw them.
    showBoard(shown)
  }

  /** @type {(on: boolean) => void} */
  let showScreenshotButton = () => {}

  /** @param {Options} next */
  function applyOptions (next) {
    const rightDragTurnedOn = next.rightDrag && !options.rightDrag
    options = next
    if (rightDragTurnedOn) recentreBoard()
    showBoard()
    applyLetterKeys(next)
    showScreenshotButton(next.screenshotButton)
  }

  digitHalo.onSkip(() => showBoard())
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the options at startup (lib/settings-dialog.js).
  const savedOptionsStore = guard.storeFor(saved)

  function openDialog () {
    const { draft, changed, snapshot, save, restore, paste } = settingsDraft({ table: optionsTable, store: savedOptionsStore, current: () => options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read), canRestore: (name) => !field(name).disabled })
    // The draft's palette, once Add, Remove or Restore defaults has changed the pages.
    /** @type {Palette | null} */
    let pages = null
    // The changes that lead to the draft's pages, to be made again on the palette as saved when Save is pressed.
    /** @type {((palette: Palette) => Palette | null)[]} */
    let pageSteps = []
    const draftPalette = () => pages ?? currentPalette()
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: scriptVersion,
      detailsPage: 'ui-tweaks.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changed() || pageSteps.length > 0,
      centerOverBoard: false,
      snapshot,
      feature: settingsEntry,
      save: () => {
        save()
        // Last, so a failure here still has the options' snapshot to go back to.
        if (pageSteps.length > 0) savePalette(pageSteps)
      },
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(savedOptionsStore)),
        readers: READERS,
        report: (values, skipped, from) => pasteReport(Object.keys(values).length, skipped, from) + leftOutNote(storedPalette(), values[COLOR_PAGES_KEY]),
        snapshot: () => undoAll([snapshot(), snapshotPalette()]),
        apply: (values) => {
          const copied = values[COLOR_PAGES_KEY]
          // First, since the options' paste fills the draft, which a failure after it would leave filled. With the pages' feature off the rest still goes in.
          if (copied && !colorPages.off) savePalette([(palette) => withCopiedPages(palette, copied)])
          paste(values)
          if (copied) redraftAdds()
          drawSample()
        }
      },
      restore: () => restoreDefaults(),
      // A Board text row has shown its change on the board; closing without Save puts the saved ones back (a Save has made them the saved ones).
      onClosed: () => previewBoardText(options)
    })
    if (!body) return
    /** @param {string} name */
    const field = (name) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-option="${name}"]`))
    const drawSample = () => {
      previewBoardText(draft)
      const holder = body.querySelector(`.${CLASS_PREFIX}sample-holder`)
      if (!holder) return
      holder.innerHTML = sampleBoardSvg(draft, { compactMarks: Boolean(Framework.getSetting('compactmarks')) })
      fitCageLabelBox(holder)
    }
    /** @param {string} name */
    const showDraft = (name) => {
      if (SIZE_NAMES.includes(name)) {
        field(name).value = String(draft[name])
        body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText(name, draft[name])
        if (name === MARK_HALO) field(HALO_STRENGTH).closest(`.${CLASS_PREFIX}option`).classList.toggle(ROW_HIDDEN, draft[MARK_HALO] === 0)
      } else field(name).checked = draft[name]
    }
    // After a paste of pages an unsaved Remove or Restore defaults would take them out again, so only the unsaved Adds that still have room stay in the draft.
    const redraftAdds = () => {
      const adds = pageSteps.filter((step) => step === addColorPage)
      pages = null
      pageSteps = []
      colorPages.run(() => adds.forEach((add) => {
        const more = add(draftPalette())
        if (!more) return
        pages = more
        pageSteps.push(add)
      }))
      showPageButtons()
    }
    const restoreDefaults = () => {
      // A disabled switch keeps its saved value: the player cannot see or undo a change to it.
      restore()
      drawSample()
      colorPages.run(() => {
        const palette = draftPalette()
        if (!palette) return
        pages = withoutAddedPages(palette) ?? pages
        pageSteps = [withoutAddedPages]
      })
      showPageButtons()
    }
    body.innerHTML = dialogBody()
    /**
     * @param {string} name
     * @param {string} why
     */
    const disable = (name, why) => {
      field(name).disabled = true
      field(name).parentElement.querySelector('small').textContent = why
    }
    // Another script's row cap (Auto Color Cells, Adjustable Grid Labels) is the same rule, so Wrap buttons would change nothing.
    if (rowIsCapped(document, STYLE_ID)) disable('wrapButtons', 'Auto Color Cells or Adjustable Grid Labels already wraps this row, so this has no effect.')
    if (screenshotButton.off) disable('screenshotButton', 'Off because SudokuPad changed.')
    if (boardIsLocked()) disable('rightDrag', 'Large Puzzle Tools always does this, so this has no effect.')
    /** @param {string} act */
    const colorPageButton = (act) => /** @type {HTMLButtonElement} */ (body.querySelector(`[data-color-page="${act}"]`))
    function showPageButtons () {
      const palette = draftPalette()
      colorPageButton('add').disabled = !palette || !addColorPage(palette)
      colorPageButton('remove').disabled = !palette || !removeColorPage(palette)
    }
    for (const act of ['add', 'remove']) {
      colorPageButton(act).addEventListener('click', settingsEntry.bind((event) => {
        const change = event.currentTarget.dataset.colorPage === 'add' ? addColorPage : removeColorPage
        colorPages.run(() => {
          const current = draftPalette()
          pages = change(current) ?? pages
          if (change === addColorPage) return pageSteps.push(addColorPage)
          // A page added in this dialog is the last one, and its Remove drops the Add: another tab may have saved a page under the same keys.
          if (pageSteps.at(-1) === addColorPage) return pageSteps.pop()
          // A removal is replayed on the saved palette by the page the player saw go, not by its place.
          const keys = lastAddedPage(current)
          pageSteps.push((palette) => removeColorPage(palette, keys))
        })
        showPageButtons()
      }))
    }
    showPageButtons()
    OPTION_ROWS.forEach((row) => {
      showDraft(row.name)
      const sized = SIZE_NAMES.includes(row.name)
      // `input` fires at every step of a drag, `change` only when it is let go.
      field(row.name).addEventListener(sized ? 'input' : 'change', settingsEntry.bind((event) => {
        draft[row.name] = sized ? Number(event.target.value) : event.target.checked
        showDraft(row.name)
        // A Keys and buttons switch changes nothing the sample shows.
        if (BOARD_TEXT_NAMES.includes(row.name)) drawSample()
      }))
    })
    drawSample()
  }

  function listenForHeldTab () {
    document.addEventListener('keydown', (event) => {
      letterKeys.run(() => {
        if (!swapped || !options.tab) return
        const toolOn = Object.values(Framework.app.tools).includes(swapped.tool)
        if (isHeldTabToStop(event, { toolOn, dialogOpen: document.querySelector('.dialog') !== null })) event.preventDefault()
      })
    }, true)
  }

  const TOOL_BAR = '.controls-tool'
  // The buttons in the order they are drawn: the bar fills a column down, then the next one, and another script's button can sit out of page order.
  // A button of the bar that selects no tool (another script's replay button) is left out: pressing it changes no tool, so stepping would stop on it.
  function toolButtonsOnScreen () {
    return /** @type {HTMLElement[]} */ ([...document.querySelectorAll(`${TOOL_BAR} > button`)])
      .filter((button) => Object.hasOwn(Framework.app.tools, button.dataset.control) && button.getClientRects().length > 0)
      .map((button) => ({ button, box: button.getBoundingClientRect() }))
      .sort((a, b) => Math.round(a.box.left) - Math.round(b.box.left) || a.box.top - b.box.top)
      .map(({ button }) => button)
  }

  /** @param {number} steps */
  function stepTool (steps) {
    const buttons = toolButtonsOnScreen()
    if (buttons.length === 0) return
    // A SudokuPad without a current tool name would read as "on no button" and stick on the first or last one, so the feature turns off instead.
    if (typeof Framework.app.tool !== 'string') throw new Error('SudokuPad\'s app has no current tool name')
    const current = buttons.findIndex((candidate) => candidate.id === `control-${Framework.app.tool}`)
    const button = buttons[steppedIndex(current, buttons.length, steps)]
    const { left, top, width, height } = button.getBoundingClientRect()
    // SudokuPad acts on a button's press, not its click, and ignores a press at (0, 0) as a keyboard's simulated click.
    // No `view`: the Megapack runs in Tampermonkey's sandbox, whose `window` an event refuses (#2124).
    button.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: left + width / 2, clientY: top + height / 2 }))
  }

  // SudokuPad's Large Puzzle UI zooms on `#board`'s own capture listener, which reads `deltaY` alone, so this window capture listener runs first: it keeps a
  // plain wheel from the board and passes a Shift+wheel on as its own wheel event (docs/research/large-puzzle-ui-right-drag.md).
  function listenForWheel () {
    let state = { rest: 0, at: 0 }
    window.addEventListener('wheel', (event) => wheel.run(() => {
      if (!options.wheelMode || !event.isTrusted || hasChord(event)) return
      const target = /** @type {Element} */ (event.target)
      const overBoard = target.closest?.(BOARD_SELECTOR)
      if (!overBoard && !target.closest?.(TOOL_BAR)) return
      // Over the tool bar the walk stops at the bar, so a page that scrolls (a short window) does not take the wheel.
      if (scrollsUnder(target, overBoard ?? target.closest?.(TOOL_BAR))) return
      // Over a board that Large Puzzle Tools' two-finger scroll has the wheel on, it moves or zooms the board, whichever script's listener runs first (lib/board-wheel.js).
      if (overBoard && wheelClaimed(event, Framework.features?.largepuzzle)) return
      const delta = wheelDelta(event)
      if (delta === 0) return
      if (event.shiftKey) {
        if (!overBoard) return
        event.preventDefault()
        event.stopPropagation()
        const { clientX, clientY, deltaMode } = event
        document.querySelector(BOARD_SELECTOR).dispatchEvent(new window.WheelEvent('wheel', { bubbles: true, cancelable: true, clientX, clientY, deltaMode, deltaY: delta }))
        return
      }
      event.preventDefault()
      event.stopPropagation()
      const next = accumulateWheel(state, delta, performance.now())
      state = next.state
      if (next.steps !== 0) stepTool(next.steps)
    }), { capture: true, passive: false })
  }

  const start = () => {
    listenForWheel()
    showColorPages()
    wrapSetLetterMode()
    showScreenshotButton = createScreenshotButton(guard)
    applyOptions(saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS))
    openOnDigits(savedOptionsStore)
    rightDrag.whenPresent(() => { recentreBoard = limitRightDrag(rightDrag, Framework.features.largepuzzle, () => options.rightDrag) })
    listenForHeldTab()
    listenForBlur()
    addSettingsEntry(dialogs, settingsEntry, { name: 'uitweaks', content: SCRIPT_NAME, open: openDialog })
    offerWelcomeBar({ script: SCRIPT_ID, name: SCRIPT_NAME, store: guard.storeFor(welcomeBar), feature: welcomeBar, settings: settingsEntry, open: openDialog })
  }
  // SudokuPad declares ToolLetter, PuzzleTools and SvgRenderer with `const`, so the guard is handed them.
  guard.start(start, {
    roots: () => ({
      ToolLetter: typeof ToolLetter === 'undefined' ? undefined : ToolLetter,
      PuzzleTools: typeof PuzzleTools === 'undefined' ? undefined : PuzzleTools,
      SvgRenderer: typeof SvgRenderer === 'undefined' ? undefined : SvgRenderer
    })
  })
}
