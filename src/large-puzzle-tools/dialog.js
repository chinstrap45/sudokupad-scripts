import { showSettingsDialog, snapshotStore } from '../../lib/settings-dialog.js'
import { tableKeys, changedRows } from '../../lib/settings-table.js'
import { switchRow, rangeRow, choiceRow, rowRules } from '../../lib/dialog-rows.js'
import { CLASS_PREFIX } from './names.js'
import { largePuzzleNote } from './first-run.js'
import { MINIMAP_CORNERS } from './minimap-geometry.js'
import { SPEED_FIXES, MINIMAP, MINIMAP_CORNER, MINIMAP_SIZE, MINIMAP_SIZE_RANGE, OPTION_ROWS, DEFAULT_OPTIONS, READERS, saveOptions, copiedSettings, pastedOptions, sizeText } from './options.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
export const NOTE_ATTRIBUTE = 'data-large-puzzle-note'
const DIALOG_CSS = [`#${DIALOG_ID} p { margin: 6px 0; }`, ...rowRules(`#${DIALOG_ID}`, CLASS_PREFIX)].join('\n')
/** @type {Record<string, string>} */
const CORNER_LABELS = { 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right', 'top-left': 'Top left', 'top-right': 'Top right' }

const SWITCHES = [SPEED_FIXES, MINIMAP]

const BODY = `<p ${NOTE_ATTRIBUTE}></p>` +
  switchRow(CLASS_PREFIX, { id: SPEED_FIXES, label: 'Speed fixes', hint: 'Speeds up a very large puzzle where SudokuPad is slow: a puzzle with a lot of saved progress opens in seconds, and the checks after each digit or mark are quick. The conflicts shown are the same. Off, SudokuPad does its own work.' }) +
  switchRow(CLASS_PREFIX, { id: MINIMAP, label: 'Minimap when zoomed in', hint: 'With SudokuPad\'s Test Large Puzzle UI on and the board zoomed in, a small picture of the whole board sits in a corner of the window, with a box round the part on screen. Press it to move the board there.' }) +
  choiceRow(CLASS_PREFIX, MINIMAP_CORNER, 'Corner', 'The map sits in this corner of the window. The top corners are below the top bar.', MINIMAP_CORNERS.map((corner) => [corner, CORNER_LABELS[corner]])) +
  rangeRow(CLASS_PREFIX, { name: MINIMAP_SIZE, label: 'Minimap size', hint: "The map's longer side, in px. It shrinks to fit a small window.", range: MINIMAP_SIZE_RANGE })

/**
 * Returns a function that opens the dialog. `largePuzzleOn` reads SudokuPad's setting, under the `setting` feature, which a SudokuPad without that call turns off; the dialog then says nothing is wrong.
 * `store` is the saved options' and `saved` the feature that reads them at startup. `options` reads the options now in force and `applyOptions` puts new ones in force.
 * @param {{ guard: any, script: { name: string, version: string }, dialogs: any, entry: any, saved: any, store: any, setting: any, largePuzzleOn: () => boolean, options: () => Record<string, any>, applyOptions: (next: Record<string, any>) => void }} context
 */
export function createDialog ({ guard, script, dialogs, entry, saved, store, setting, largePuzzleOn, options, applyOptions }) {
  const snapshot = () => snapshotStore(store, tableKeys(OPTION_ROWS), () => {
    const was = options()
    return () => applyOptions(was)
  })
  return function openDialog () {
    const draft = { ...options() }
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: script.name,
      detailsPage: 'large-puzzle-tools.html',
      version: script.version,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed: () => changedRows(OPTION_ROWS, draft, options()).length > 0,
      snapshot,
      feature: entry,
      save: () => {
        saveOptions(store, draft)
        applyOptions({ ...draft })
      },
      copyPaste: {
        copied: () => saved.runInDialog(() => copiedSettings(store)),
        readers: READERS,
        apply: (values) => {
          const next = pastedOptions(options(), values)
          saveOptions(store, next)
          applyOptions(next)
          OPTION_ROWS.filter((row) => row.key in values).forEach((row) => {
            draft[row.name] = next[row.name]
            showDraft(row.name)
          })
        }
      },
      restore: () => OPTION_ROWS.forEach((row) => {
        draft[row.name] = DEFAULT_OPTIONS[row.name]
        showDraft(row.name)
      })
    })
    if (!body) return
    /** @param {string} name */
    const field = (name) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-option="${name}"]`))
    /** @param {string} name */
    const showDraft = (name) => {
      if (SWITCHES.includes(name)) field(name).checked = draft[name]
      else field(name).value = String(draft[name])
      if (name === MINIMAP_SIZE) body.querySelector(`output[data-readout="${name}"]`).textContent = sizeText(draft[name])
    }
    body.innerHTML = BODY
    body.querySelector(`[${NOTE_ATTRIBUTE}]`).textContent = largePuzzleNote(setting.run(largePuzzleOn, () => false))
    OPTION_ROWS.forEach((row) => {
      showDraft(row.name)
      // `input` fires at every step of a drag, `change` only when it is let go.
      field(row.name).addEventListener(row.name === MINIMAP_SIZE ? 'input' : 'change', entry.bind((/** @type {any} */ event) => {
        draft[row.name] = SWITCHES.includes(row.name) ? event.target.checked : row.name === MINIMAP_SIZE ? Number(event.target.value) : event.target.value
        showDraft(row.name)
      }))
    })
  }
}
