/* global PuzzleTools, SvgRenderer */
import { hasChord, writeStyle } from '../../lib/basics.js'
import { BOARD_SELECTOR } from '../../lib/sudokupad.js'
import { offerWelcomeBar } from '../../lib/welcome-bar.js'
import { snapshotStore, writeOrRestore, addSettingsEntry, showSettingsDialog } from '../../lib/settings-dialog.js'
import { rowIsCapped } from '../../lib/bottom-row.js'
import { tableKeys, changedRows, pastedNames } from '../../lib/settings-table.js'
import { SCRIPT_ID, SCRIPT_NAME, CLASS_PREFIX, STYLE_ID, HALO_STYLE_ID } from './names.js'
import { SIZE_NAMES, sizeText, MARK_HALO, OPTION_ROWS, DEFAULT_OPTIONS, readOptions, saveChangedOptions, READERS, copiedSettings, pastedOptions } from './options.js'
import { LETTER_MODE_KEY, letterKeyHandlers, setLetterModeUnder, opensOnDigits, isHeldTabToStop } from './letter-keys.js'
import { wheelDelta, accumulateWheel, steppedIndex } from './wheel.js'
import { limitRightDrag } from '../../lib/right-drag.js'
import { colorPageCss, paintablePalette, addColorPage, removeColorPage, lastAddedPage, addedPageCount, withoutAddedPages, samePalette } from './color-pages.js'
import { buildBoardCss, buildHaloCss } from './board-css.js'
import { watchHaloCopies, isWatchingHalo } from './halo.js'
import { sampleBoardSvg, fitCageLabelBox } from './sample.js'
import { DIALOG_ID, DIALOG_STYLE_ID, DIALOG_CSS, dialogBody } from './dialog-rows.js'

/** @typedef {Parameters<typeof samePalette>[0]} Palette SudokuPad's color palette: its colors by key, and the keys of each page */
/** @import { Options } from './options.js' */
/** @import { KeyEntry } from './letter-keys.js' */

// `guard` is the entry's; `skips` is filled with what a feature's failure undoes (`FEATURES`' `onSkip`s).
/**
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ version: string, skips: Record<string, () => void> }} entry
 */
export function runPage (guard, { version: scriptVersion, skips }) {
  const { saved, letterKeys, rightDrag, colorPages, wheel, welcomeBar, digitHalo, settings: settingsEntry } = guard.features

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
  // No saved palette, or one that cannot be read as a palette, is the tab's own: SudokuPad's default is held until a color changes.
  const PALETTE_KEY = 'ToolColor_palette'
  /** @param {Palette} own the tab's palette */
  const storedPalette = (own) => {
    const stored = Framework.getData(PALETTE_KEY)
    return (stored && paintablePalette(stored)) ?? (stored?.colors && Array.isArray(stored.pages) ? stored : own)
  }

  const addedPagesSaved = () => colorPages.runInDialog(() => addedPageCount(storedPalette(Framework.app.tools.colour.palette)) > 0)

  // A Save action: a throw goes to the dialog, which says so and puts the options back, and the tool gets its earlier palette again.
  /** @param {((palette: Palette) => Palette | null)[]} steps what the dialog did to the pages, in order */
  function savePalette (steps) {
    colorPages.runInDialog(() => {
      const tool = Framework.app.tools.colour
      writeOrRestore(() => {
        const was = tool.palette
        return () => tool.setPalette(was)
      }, () => {
        const next = steps.reduce((palette, step) => step(palette) ?? palette, storedPalette(tool.palette))
        tool.setPalette(next)
        tool.savePalette(next)
      })
    })
  }

  // The board is put at the centre when the option comes on with Large Puzzle UI at zoom 1, since no right-drag can then do it.
  let recentreBoard = () => {}

  // With the halo's copies off, SudokuPad's own outline stays on the text.
  function writeBoardStyle (shown = options) {
    const wanted = digitHalo.off ? { ...shown, [MARK_HALO]: 0 } : shown
    writeStyle(STYLE_ID, buildBoardCss(wanted))
    writeStyle(HALO_STYLE_ID, buildHaloCss(wanted))
  }

  /** @param {boolean} wanted */
  function setHaloCopies (wanted) {
    if (wanted === isWatchingHalo()) return
    watchHaloCopies(wanted, digitHalo)
  }

  // The dialog's size sliders show on the board while they are dragged: the saved options with the draft's sizes, until the dialog closes.
  /** @param {Options} draft */
  function previewSizes (draft) {
    const shown = { ...options }
    for (const name of SIZE_NAMES) shown[name] = draft[name]
    // The copies come and go with Off; a size or strength is a style rule alone, so a drag does not redraw them.
    // The style comes first: copies made before SudokuPad's own stroke is off would keep it.
    writeBoardStyle(shown)
    setHaloCopies(Boolean(shown[MARK_HALO]) && !digitHalo.off)
  }

  /** @param {Options} next */
  function applyOptions (next) {
    const rightDragTurnedOn = next.rightDrag && !options.rightDrag
    options = next
    if (rightDragTurnedOn) recentreBoard()
    writeBoardStyle()
    setHaloCopies(Boolean(next[MARK_HALO]) && !digitHalo.off)
    applyLetterKeys(next)
  }

  skips.digitHalo = () => {
    writeBoardStyle()
    watchHaloCopies(false, digitHalo)
  }
  const dialogs = guard.dialogsFor(settingsEntry)
  // Save and Copy go through the store of the feature that reads the options at startup (lib/settings-dialog.js).
  const savedOptionsStore = guard.storeFor(saved)
  const snapshotSave = () => snapshotStore(savedOptionsStore, tableKeys(OPTION_ROWS), () => {
    const was = options
    return () => applyOptions(was)
  })

  function openDialog () {
    const draft = { ...options }
    // The draft's palette, once Add, Remove or Restore defaults has changed the pages.
    /** @type {Palette | null} */
    let pages = null
    // Each change to the pages, kept to be made again on the palette as saved when Save is pressed.
    /** @type {((palette: Palette) => Palette | null)[]} */
    let pageSteps = []
    // The options Restore defaults set: a Save writes them even where this tab's copy already shows the default.
    const restored = new Set()
    const draftPalette = () => pages ?? currentPalette()
    // A palette that cannot be read counts as changed, so Save tries to write the draft and says that it cannot.
    const pagesChanged = () => {
      if (pages === null) return false
      const palette = currentPalette()
      return !palette || !samePalette(pages, palette)
    }
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: SCRIPT_NAME,
      version: scriptVersion,
      detailsPage: 'ui-tweaks.html',
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changedRows(OPTION_ROWS, draft, options).length > 0 || restored.size > 0 || pagesChanged(),
      centerOverBoard: false,
      snapshot: snapshotSave,
      feature: settingsEntry,
      save: () => {
        saveChangedOptions(savedOptionsStore, draft, options, restored)
        applyOptions({ ...draft })
        // Last, so a failure here still has the options' snapshot to go back to.
        // Restore defaults also takes out a page another tab saved, which this tab's palette does not show.
        if (pagesChanged() || (pageSteps.includes(withoutAddedPages) && addedPagesSaved())) savePalette(pageSteps)
      },
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(savedOptionsStore)),
        readers: READERS,
        apply: (values) => {
          const next = pastedOptions(options, values)
          saveChangedOptions(savedOptionsStore, next, options, pastedNames(OPTION_ROWS, values))
          applyOptions(next)
          OPTION_ROWS.filter((row) => row.key in values).forEach((row) => {
            draft[row.name] = next[row.name]
            showDraft(row.name)
          })
          drawSample()
        }
      },
      restore: () => restoreDefaults(),
      // A dragged slider has shown its step on the board; closing without Save puts the saved sizes back (a Save has made them the saved ones).
      onClosed: () => previewSizes(options)
    })
    if (!body) return
    /** @param {string} name */
    const field = (name) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-option="${name}"]`))
    const drawSample = () => {
      previewSizes(draft)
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
      } else field(name).checked = draft[name]
    }
    const restoreDefaults = () => {
      // A disabled switch keeps its saved value: the player cannot see or undo a change to it.
      OPTION_ROWS.filter((row) => !field(row.name).disabled).forEach((row) => {
        draft[row.name] = DEFAULT_OPTIONS[row.name]
        restored.add(row.name)
        showDraft(row.name)
      })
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
    // Another script's row cap (Auto Color Cells, Adjustable Grid Labels) is the same rule, so Wrap buttons would change nothing.
    if (rowIsCapped(document, STYLE_ID)) {
      field('wrapButtons').disabled = true
      field('wrapButtons').parentElement.querySelector('small').textContent = 'Auto Color Cells or Adjustable Grid Labels already wraps this row, so this has no effect.'
    }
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
        // A switch changes nothing the sample shows.
        if (sized) drawSample()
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

  // Something that scrolls under the pointer (a Text Anywhere note with text past its box) keeps the wheel, whichever script's listener runs first.
  /**
   * @param {Element} target
   * @param {Element | null | undefined} boundary
   */
  function scrollsUnder (target, boundary) {
    for (let element = target; element && element !== boundary; element = element.parentElement) {
      const { overflowY } = window.getComputedStyle(element)
      if ((overflowY === 'auto' || overflowY === 'scroll') && element.scrollHeight > element.clientHeight) return true
    }
    return false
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
