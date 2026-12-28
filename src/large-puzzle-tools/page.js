/* global PuzzleTools, SvgRenderer, Checker */
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { offerWelcomeBar } from '../../lib/welcome-bar.js'
import { lockBoard } from '../../lib/right-drag.js'
import { createDialog } from './dialog.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, WELCOME_LINE, turnsOnNow } from './first-run.js'
import { skipReplayChecks } from './fast-reopen.js'
import { createQuickChecks, wrapChecks } from './quick-checks.js'
import { skipMeasurements } from './quick-text.js'
import { endPressOnPan } from './quick-drag.js'
import { createMinimap } from './minimap.js'
import { createBoardWheel } from './board-wheel.js'
import { SCRIPT_ID } from './names.js'
import { createMarkTiles } from './mark-tiles.js'
import { HALO_LAYER_ID } from '../../lib/ui-tweaks-halo.js'
import { SPEED_FIXES, DEFAULT_OPTIONS, readOptions } from './options.js'

const SETTINGS_POLL_MS = 100
const SETTINGS_WAIT_MS = 10000

// `guard` is the entry's; each feature is handed what its failure undoes, beside the code that draws it.
/**
 * Starts the script on a SudokuPad page, with the entry's `guard` and `script`.
 * @param {Guard} guard
 * @param {{ name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { firstRun, boardLock, fastReopen, quickChecks, quickText, quickDrag, markTiles, minimap, boardWheel, saved, welcomeBar, settings: settingsEntry } = guard.features
  const marker = guard.storeFor(firstRun)
  const savedStore = guard.storeFor(saved)
  const dialogs = guard.dialogsFor(settingsEntry)
  const largePuzzleOn = () => Boolean(Framework.getSetting(LARGE_PUZZLE))

  // The minimap reads the options at each call; its `optionsChanged` is put here once Large Puzzle UI is there.
  let options = DEFAULT_OPTIONS
  const minimapOf = createMinimap(guard, { options: () => options })
  let updateMinimap = () => {}
  const wheelOf = createBoardWheel(guard, { options: () => options, panBy: minimapOf.panBy })
  let updateWheel = () => {}
  let updateTiles = () => {}
  /** @param {Record<string, any>} next the options by name */
  const applyOptions = (next) => {
    options = next
    updateMinimap()
    updateTiles()
    updateWheel()
  }
  minimap.onSkip(minimapOf.remove)
  boardWheel.onSkip(wheelOf.remove)
  // UI Tweaks' halo of the marks is drawn in the tiles, under the marks (#2003).
  const tiles = createMarkTiles(guard, {
    grid: () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols }),
    cell: () => SvgRenderer.CellSize,
    board: () => Framework.app.svgRenderer.getElem(),
    halo: () => document.getElementById(HALO_LAYER_ID),
    puzzleTools: () => PuzzleTools,
    isOn: () => options[SPEED_FIXES]
  })
  markTiles.onSkip(tiles.remove)
  const openDialog = createDialog({ guard, script, dialogs, entry: settingsEntry, saved, store: savedStore, setting: firstRun, largePuzzleOn, options: () => options, applyOptions })

  // The marker is written once the setting is on and saved, so a refused turn-on is tried again at the next run. `setSetting` saves only 500 ms after its last
  // call, and a page left sooner would keep the marker with no setting turned on, for ever.
  const turnOnOnce = () => firstRun.run(() => {
    if (!turnsOnNow(marker.getData(TURNED_ON_KEY))) return
    Framework.setSetting(LARGE_PUZZLE, true)
    Framework.saveSettings()
    marker.setData(TURNED_ON_KEY, true)
  })

  const offerBar = () => offerWelcomeBar({
    script: SCRIPT_ID,
    name: script.name,
    // A solver who turned the setting off before answering the bar is not told that it is on.
    about: firstRun.run(largePuzzleOn, () => false) ? { line: WELCOME_LINE } : undefined,
    store: guard.storeFor(welcomeBar),
    feature: welcomeBar,
    settings: settingsEntry,
    open: openDialog
  })

  // `Framework.getApp` resolves before SudokuPad reads its saved settings, and a save made before that writes the one setting over all of them (as Pen Tool Extras' turn-on knows).
  const onceSettingsRead = (waited = 0) => {
    // A page torn down while waiting (no `Framework` any more) ends the wait.
    if (typeof Framework === 'undefined') return
    if (Framework.settingsInitialized) turnOnOnce()
    else if (waited < SETTINGS_WAIT_MS) return setTimeout(() => onceSettingsRead(waited + SETTINGS_POLL_MS), SETTINGS_POLL_MS)
    offerBar()
  }

  const start = () => {
    options = saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS)
    boardLock.whenPresent(() => lockBoard(boardLock, Framework.features.largepuzzle))
    fastReopen.whenPresent(() => skipReplayChecks(fastReopen, Framework.features.conflictchecker, Framework.app, () => options[SPEED_FIXES]))
    quickChecks.whenPresent(() => {
      const quick = createQuickChecks({
        checker: () => Checker,
        seenCageCells: () => PuzzleTools.seenCageCells,
        app: () => Framework.app,
        setting: () => Framework.getSetting('conflictchecker')
      })
      wrapChecks(quickChecks, Checker, Framework.app.puzzle, quick, () => options[SPEED_FIXES])
    })
    quickText.whenPresent(() => skipMeasurements(quickText, SvgRenderer.prototype, () => options[SPEED_FIXES]))
    quickDrag.whenPresent(() => endPressOnPan(quickDrag, Framework.features.largepuzzle, Framework.app, () => options[SPEED_FIXES]))
    markTiles.whenPresent(() => {
      updateTiles = tiles.refresh
      tiles.start()
    })
    minimap.whenPresent(() => {
      updateMinimap = minimapOf.optionsChanged
      minimapOf.start()
    })
    boardWheel.whenPresent(() => {
      updateWheel = wheelOf.optionsChanged
      wheelOf.start()
    })
    addSettingsEntry(dialogs, settingsEntry, { name: 'largepuzzletools', content: script.name, open: openDialog })
    // Last, since the bar's button opens the entry's dialog.
    onceSettingsRead()
  }
  // SudokuPad declares Checker, PuzzleTools and SvgRenderer with `const`, so the guard is handed them.
  guard.start(start, {
    roots: () => ({
      Checker: typeof Checker === 'undefined' ? undefined : Checker,
      PuzzleTools: typeof PuzzleTools === 'undefined' ? undefined : PuzzleTools,
      SvgRenderer: typeof SvgRenderer === 'undefined' ? undefined : SvgRenderer
    })
  })
}
