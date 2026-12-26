/* global PuzzleTools, SvgRenderer, Checker */
import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { limitRightDrag } from '../../lib/right-drag.js'
import { createDialog } from './dialog.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow } from './first-run.js'
import { skipReplayChecks } from './fast-reopen.js'
import { createQuickChecks, wrapChecks } from './quick-checks.js'
import { skipMeasurements } from './quick-text.js'
import { createMinimap } from './minimap.js'
import { createMarkTiles } from './mark-tiles.js'
import { HALO_LAYER_ID } from '../../lib/ui-tweaks-halo.js'
import { SPEED_FIXES, DEFAULT_OPTIONS, readOptions } from './options.js'

const SETTINGS_POLL_MS = 100
const SETTINGS_WAIT_MS = 10000

// `guard` is the entry's; `skips` is filled with what a feature's failure undoes (`FEATURES`' `onSkip`s).
/**
 * Starts the script on a SudokuPad page, with the entry's `guard` and `script`.
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ name: string, version: string, skips: Record<string, () => void> }} script
 */
export function runPage (guard, script) {
  const { firstRun, boardLock, fastReopen, quickChecks, quickText, markTiles, minimap, saved, settings: settingsEntry } = guard.features
  const marker = guard.storeFor(firstRun)
  const savedStore = guard.storeFor(saved)
  const dialogs = guard.dialogsFor(settingsEntry)
  const largePuzzleOn = () => Boolean(Framework.getSetting(LARGE_PUZZLE))

  // The minimap reads the options at each call; its `optionsChanged` is put here once Large Puzzle UI is there.
  let options = DEFAULT_OPTIONS
  const minimapOf = createMinimap(guard, { options: () => options })
  let updateMinimap = () => {}
  let updateTiles = () => {}
  /** @param {Record<string, any>} next the options by name */
  const applyOptions = (next) => {
    options = next
    updateMinimap()
    updateTiles()
  }
  script.skips.minimap = minimapOf.remove
  // UI Tweaks' halo of the marks is drawn in the tiles, under the marks (#2003).
  const tiles = createMarkTiles(guard, {
    grid: () => ({ rows: Framework.app.puzzle.rows, cols: Framework.app.puzzle.cols }),
    cell: () => SvgRenderer.CellSize,
    board: () => Framework.app.svgRenderer.getElem(),
    halo: () => document.getElementById(HALO_LAYER_ID),
    puzzleTools: () => PuzzleTools,
    isOn: () => options[SPEED_FIXES]
  })
  script.skips.markTiles = tiles.remove
  const openDialog = createDialog({ guard, script, dialogs, entry: settingsEntry, saved, store: savedStore, setting: firstRun, largePuzzleOn, options: () => options, applyOptions })

  // The marker is written once the setting is on and saved, so a refused turn-on is tried again at the next run. `setSetting` saves only 500 ms after its last
  // call, and a page left sooner would keep the marker with no setting turned on, for ever.
  const turnOnOnce = () => firstRun.run(() => {
    if (!turnsOnNow(marker.getData(TURNED_ON_KEY))) return
    Framework.setSetting(LARGE_PUZZLE, true)
    Framework.saveSettings()
    marker.setData(TURNED_ON_KEY, true)
  })

  // `Framework.getApp` resolves before SudokuPad reads its saved settings, and a save made before that writes the one setting over all of them (as Pen Tool Extras' turn-on knows).
  const turnOnOnceSettingsRead = (waited = 0) => {
    // A page torn down while waiting (no `Framework` any more) ends the wait.
    if (typeof Framework === 'undefined') return
    if (Framework.settingsInitialized) turnOnOnce()
    else if (waited < SETTINGS_WAIT_MS) setTimeout(() => turnOnOnceSettingsRead(waited + SETTINGS_POLL_MS), SETTINGS_POLL_MS)
  }

  const start = () => {
    turnOnOnceSettingsRead()
    options = saved.run(() => readOptions(Framework), () => DEFAULT_OPTIONS)
    boardLock.whenPresent(() => limitRightDrag(boardLock, Framework.features.largepuzzle, () => true))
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
    markTiles.whenPresent(() => {
      updateTiles = tiles.refresh
      tiles.start()
    })
    minimap.whenPresent(() => {
      updateMinimap = minimapOf.optionsChanged
      minimapOf.start()
    })
    addSettingsEntry(dialogs, settingsEntry, { name: 'largepuzzletools', content: script.name, open: openDialog })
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
