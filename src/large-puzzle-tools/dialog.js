import { showSettingsDialog } from '../../lib/settings-dialog.js'
import { settingsDraft } from '../../lib/settings-draft.js'
import { hiddenRowClass, hiddenRowRule, switchRow, rangeRow, choiceRow, rowRules } from '../../lib/dialog-rows.js'
import { CLASS_PREFIX } from './names.js'
import { largePuzzleNote } from './first-run.js'
import { MINIMAP_CORNERS } from './minimap-geometry.js'
import { SPEED_FIXES, WHEEL_MOVES, MINIMAP, MINIMAP_CORNER, MINIMAP_SIZE, MINIMAP_SIZE_RANGE, OPTION_ROWS, optionsTable, sizeText } from './options.js'

export const DIALOG_ID = `${CLASS_PREFIX}dialog`
const DIALOG_STYLE_ID = `${DIALOG_ID}-style`
export const NOTE_ATTRIBUTE = 'data-large-puzzle-note'
// Corner and Minimap size do nothing while the minimap is off.
const MINIMAP_ROWS = [MINIMAP_CORNER, MINIMAP_SIZE]
const DIALOG_CSS = [`#${DIALOG_ID} p { margin: 6px 0; }`, hiddenRowRule(`#${DIALOG_ID}`, CLASS_PREFIX), ...rowRules(`#${DIALOG_ID}`, CLASS_PREFIX)].join('\n')
/** @type {Record<string, string>} */
const CORNER_LABELS = { 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right', 'top-left': 'Top left', 'top-right': 'Top right' }

const SWITCHES = [SPEED_FIXES, WHEEL_MOVES, MINIMAP]

const BODY = `<p ${NOTE_ATTRIBUTE}></p>` +
  switchRow(CLASS_PREFIX, { id: SPEED_FIXES, label: 'Speed fixes', hint: 'Very large puzzles open and check faster.' }) +
  switchRow(CLASS_PREFIX, { id: WHEEL_MOVES, label: 'Two-finger scroll moves the board', hint: 'When zoomed in, a touchpad scroll or a mouse wheel moves the board, and a pinch or Ctrl+wheel zooms it.' }) +
  switchRow(CLASS_PREFIX, { id: MINIMAP, label: 'Minimap when zoomed in', hint: 'Shows a small copy of the board. Press it to move there.' }) +
  choiceRow(CLASS_PREFIX, MINIMAP_CORNER, 'Corner', MINIMAP_CORNERS.map((corner) => [corner, CORNER_LABELS[corner]])) +
  rangeRow(CLASS_PREFIX, { name: MINIMAP_SIZE, label: 'Minimap size', hint: 'It shrinks to fit a small window.', range: MINIMAP_SIZE_RANGE })

/**
 * Returns a function that opens the dialog. `largePuzzleOn` reads SudokuPad's setting, under the `setting` feature, which a SudokuPad without that call turns off; the dialog then says nothing is wrong.
 * `store` is the saved options' and `saved` the feature that reads them at startup. `options` reads the options now in force and `applyOptions` puts new ones in force.
 * @param {{ guard: any, script: { name: string, version: string }, dialogs: any, entry: any, saved: any, store: any, setting: any, largePuzzleOn: () => boolean, options: () => Record<string, any>, applyOptions: (next: Record<string, any>) => void }} context
 */
export function createDialog ({ guard, script, dialogs, entry, saved, store, setting, largePuzzleOn, options, applyOptions }) {
  return function openDialog () {
    const { draft, changed, snapshot, save, restore, copyPaste } = settingsDraft({ table: optionsTable, store, current: options, apply: applyOptions, show: (name) => showDraft(name), runInDialog: (read) => saved.runInDialog(read) })
    const body = showSettingsDialog(dialogs, {
      prefix: CLASS_PREFIX,
      name: script.name,
      detailsPage: 'large-puzzle-tools.html',
      version: script.version,
      off: guard.off,
      bodyId: DIALOG_ID,
      styleId: DIALOG_STYLE_ID,
      css: DIALOG_CSS,
      changed,
      snapshot,
      feature: entry,
      save,
      copyPaste,
      restore
    })
    if (!body) return
    /** @param {string} name */
    const field = (name) => /** @type {HTMLInputElement} */ (body.querySelector(`[data-option="${name}"]`))
    /** @param {string} name */
    const showDraft = (name) => {
      if (SWITCHES.includes(name)) field(name).checked = draft[name]
      else field(name).value = String(draft[name])
      if (name === MINIMAP) MINIMAP_ROWS.forEach((row) => field(row).closest(`.${CLASS_PREFIX}option`).classList.toggle(hiddenRowClass(CLASS_PREFIX), !draft[MINIMAP]))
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
