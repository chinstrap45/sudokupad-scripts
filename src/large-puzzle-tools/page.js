import { addSettingsEntry } from '../../lib/settings-dialog.js'
import { limitRightDrag } from '../../lib/right-drag.js'
import { createDialog } from './dialog.js'
import { LARGE_PUZZLE, TURNED_ON_KEY, turnsOnNow } from './first-run.js'

/**
 * Starts the script on a SudokuPad page, with the entry's `guard` and `script`.
 * @param {ReturnType<typeof import('../../lib/sudokupad.js').createGuard>} guard
 * @param {{ name: string, version: string }} script
 */
export function runPage (guard, script) {
  const { firstRun, boardLock, settings: settingsEntry } = guard.features
  const marker = guard.storeFor(firstRun)
  const dialogs = guard.dialogsFor(settingsEntry)
  const largePuzzleOn = () => Boolean(Framework.getSetting(LARGE_PUZZLE))
  const openDialog = createDialog({ guard, script, dialogs, entry: settingsEntry, store: marker, setting: firstRun, largePuzzleOn })

  // The marker is written once the setting is on and saved, so a refused turn-on is tried again at the next run. `setSetting` saves only 500 ms after its last
  // call, and a page left sooner would keep the marker with no setting turned on, for ever.
  const turnOnOnce = () => firstRun.run(() => {
    if (!turnsOnNow(marker.getData(TURNED_ON_KEY))) return
    Framework.setSetting(LARGE_PUZZLE, true)
    Framework.saveSettings()
    marker.setData(TURNED_ON_KEY, true)
  })

  const start = () => {
    turnOnOnce()
    boardLock.whenPresent(() => limitRightDrag(boardLock, Framework.features.largepuzzle, () => true))
    addSettingsEntry(dialogs, settingsEntry, { name: 'largepuzzletools', content: script.name, open: openDialog })
  }
  guard.start(start)
}
