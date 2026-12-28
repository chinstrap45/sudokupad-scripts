// Copy and Paste of the Megapack's dialog (#2131): one line of text with the switches and every setting the scripts' own Copy buttons carry, to move a Megapack to another browser.
// The text is the scripts' own copies side by side, since each script's keys start with its own name, plus `megapack_switches`; each value goes through that script's reader.
import { isPlainObject } from '../../lib/basics.js'
import { pasteReport, snapshotStore, undoAll } from '../../lib/settings-dialog.js'
import { saveRow } from '../../lib/settings-table.js'
import { saveEnveloped } from '../../lib/store.js'
import { LOOK_KEY, OLD_SIDE_KEYS, SETTING_ROWS as GRID_LABEL_ROWS, READERS as GRID_LABEL_READERS, upgradeSaved, upgradedSides, copiedSettings as copiedGridLabels } from '../adjustable-grid-labels/saved.js'
import { PROFILES_KEY } from '../auto-color-cells/profiles.js'
import { MODE_KEY, PRELOAD_ROWS, READERS as COLOR_CELLS_READERS, copiedSettings as copiedColorCells, savedMode, storedMode } from '../auto-color-cells/saved-settings.js'
import { LIMITS, READERS as RESIZER_READERS, copiedSettings as copiedResizer } from '../auto-rules-resizer/limits.js'
import { SETTING_ROWS as DARK_PAGE_ROWS, READERS as DARK_PAGE_READERS, copiedSettings as copiedDarkPage } from '../dark-page/page-color.js'
import { OPTION_ROWS as LARGE_PUZZLE_ROWS, READERS as LARGE_PUZZLE_READERS, copiedSettings as copiedLargePuzzle } from '../large-puzzle-tools/options.js'
import { COLORS_KEY as PEN_COLORS_KEY, READERS as PEN_READERS, copiedSettings as copiedPen } from '../pen-tool-extras/colors.js'
import { SETTING_ROWS as PEN_ROWS } from '../pen-tool-extras/settings.js'
import { COLORS_KEY as NOTE_COLORS_KEY } from '../../lib/note-keys.js'
import { withNewKeys } from '../text-anywhere/keys.js'
import { LOOKS as NOTE_LOOKS, READERS as NOTE_READERS, copiedSettings as copiedNotes, saveLook } from '../text-anywhere/saved-looks.js'
import { COLOR_PAGES_KEY, PALETTE_KEY, leftOutNote, savedPalette, withCopiedPages } from '../ui-tweaks/color-pages.js'
import { OPTION_ROWS as TWEAK_ROWS, READERS as TWEAK_READERS, copiedSettings as copiedTweaks } from '../ui-tweaks/options.js'
import { saveChoice, snapshotChoice } from './choice.js'
import { partsOn, savedSwitches } from './switches.js'

export const SWITCHES_COPY_KEY = 'megapack_switches'

// What a Copy does not carry, in the words the dialog and its message use.
export const NOT_CARRIED_NOTE = 'Not carried: Logic Masters List Tools\' saved lists, which stay in Logic Masters, and Puzzle History, notes and the error log.'

// Auto Color Cells reads an install with saved profiles and no saved mode as on, so profiles pasted into an install that never saved a mode would turn it on; the mode it reads now is saved with them.
/** @param {Store} store @param {any} state */
function savedProfilesKeepingMode (store, state) {
  const mode = storedMode(store)
  saveEnveloped(store, PROFILES_KEY, state)
  if (!savedMode(store.getData(MODE_KEY))) store.setData(MODE_KEY, mode)
}

// Undefined on a SudokuPad with no color tool and no saved palette: the pages are then left out, and the message says so, as in UI Tweaks' own Paste.
/** @param {Store} store */
const paletteOf = (store) => savedPalette(store.getData(PALETTE_KEY)) ?? Framework.app?.tools?.colour?.palette
/** @param {Store} store @param {Record<string, string>[]} pages */
function addColorPages (store, pages) {
  const palette = paletteOf(store)
  if (!palette) return
  const next = withCopiedPages(palette, pages)
  if (next !== palette) store.setData(PALETTE_KEY, next)
}

/**
 * Each script that keeps settings in SudokuPad's page: the id of its part, what its own Copy reads (`copied`) and Paste checks (`readers`, `upgrade`), and how a checked value is saved.
 * `before` runs ahead of a paste that holds any of the script's settings, on the settings saved here.
 * `rows` are saved as the script's dialog saves them (`save`, a row at a time), and `raw` is the value of a key that is no row, and `alsoWrites` the keys that `raw` and `before` touch beside the ones it reads, so a failed paste puts them back.
 * @type {{ id: string, readers: Record<string, Reader>, upgrade?: (data: any) => any, copied: (store: Store) => string, before?: (store: Store) => void, rows: SettingsRow[], save?: (store: Store, row: SettingsRow, value: unknown) => void, raw?: Record<string, (store: Store, value: any) => void>, alsoWrites?: string[] }[]}
 */
export const SCRIPTS = [
  // `upgradeSaved` marks the look as settled (LOOK_KEY): label settings with no mark read as an old install, which gets the earlier look.
  { id: 'adjustable-grid-labels', readers: GRID_LABEL_READERS, upgrade: upgradedSides, copied: copiedGridLabels, before: upgradeSaved, rows: GRID_LABEL_ROWS, alsoWrites: [LOOK_KEY, ...OLD_SIDE_KEYS] },
  { id: 'color-by-digit', readers: COLOR_CELLS_READERS, copied: copiedColorCells, rows: PRELOAD_ROWS, raw: { [PROFILES_KEY]: savedProfilesKeepingMode }, alsoWrites: [MODE_KEY] },
  { id: 'auto-rules-resizer', readers: RESIZER_READERS, copied: copiedResizer, rows: LIMITS },
  { id: 'dark-page', readers: DARK_PAGE_READERS, copied: copiedDarkPage, rows: DARK_PAGE_ROWS },
  { id: 'large-puzzle-tools', readers: LARGE_PUZZLE_READERS, copied: copiedLargePuzzle, rows: LARGE_PUZZLE_ROWS },
  { id: 'pen-tool-extras', readers: PEN_READERS, copied: copiedPen, rows: PEN_ROWS, raw: { [PEN_COLORS_KEY]: (store, colors) => store.setData(PEN_COLORS_KEY, colors) } },
  { id: 'text-anywhere', readers: NOTE_READERS, upgrade: withNewKeys, copied: copiedNotes, rows: NOTE_LOOKS, save: saveLook, raw: { [NOTE_COLORS_KEY]: (store, colors) => store.setData(NOTE_COLORS_KEY, colors) } },
  { id: 'ui-tweaks', readers: TWEAK_READERS, copied: copiedTweaks, rows: TWEAK_ROWS, raw: { [COLOR_PAGES_KEY]: addColorPages }, alsoWrites: [PALETTE_KEY] }
]

/** @param {any} data @param {string[]} ids @returns {Record<string, boolean> | undefined} the switches of known parts, or undefined when the text names none */
export function readSwitches (data, ids) {
  if (!isPlainObject(data)) return undefined
  const known = Object.entries(data).filter(([id]) => ids.includes(id))
  if (known.length === 0 || known.some(([, on]) => typeof on !== 'boolean')) return undefined
  return /** @type {Record<string, boolean>} */ (Object.fromEntries(known))
}

/** @param {string[]} ids @returns {Record<string, Reader>} */
export const megapackReaders = (ids) => ({
  [SWITCHES_COPY_KEY]: (data) => readSwitches(data, ids),
  ...Object.assign({}, ...SCRIPTS.map(({ readers }) => readers))
})

/** @param {any} data */
export const upgradedCopy = (data) => SCRIPTS.reduce((upgraded, { upgrade }) => (upgrade ? upgrade(upgraded) : upgraded), data)

/**
 * The text Copy puts on the clipboard: one line.
 * @param {Store} store SudokuPad's saved data
 * @param {string[]} ids every part's id
 * @param {unknown} savedOn what is stored under the switches' key
 */
export function copiedText (store, ids, savedOn) {
  const on = partsOn(savedOn, ids)
  return JSON.stringify(Object.assign({ [SWITCHES_COPY_KEY]: Object.fromEntries(ids.map((id) => [id, on.includes(id)])) }, ...SCRIPTS.map(({ copied }) => JSON.parse(copied(store)))))
}

/** @param {Record<string, any>} values @param {Record<string, Reader>} readers */
const holdsAny = (values, readers) => Object.keys(readers).some((key) => Object.hasOwn(values, key))

/** @param {Store} store @param {Record<string, any>} values the checked values, by key */
export function writeSettings (store, values) {
  for (const { readers, before, rows, save = saveRow, raw = {} } of SCRIPTS) {
    if (before && holdsAny(values, readers)) before(store)
    for (const row of rows) if (Object.hasOwn(values, row.key)) save(store, row, values[row.key])
    for (const [key, write] of Object.entries(raw)) if (Object.hasOwn(values, key)) write(store, values[key])
  }
}

/** @param {Record<string, any>} values @returns {string[]} the ids of the scripts the values hold settings of */
export const scriptsIn = (values) => SCRIPTS.filter(({ readers }) => holdsAny(values, readers)).map(({ id }) => id)

/** @param {Record<string, any>} values the checked values @param {number} skipped @param {string} [from] */
export function pasteMessage (values, skipped, from) {
  const scripts = scriptsIn(values).length
  const switches = Object.hasOwn(values, SWITCHES_COPY_KEY)
  if (from) return pasteReport(0, 0, from)
  const skip = skipped ? `skipped ${skipped} value${skipped === 1 ? '' : 's'} that did not check out` : ''
  if (!switches && scripts === 0) return skipped ? `Pasted nothing; ${skip}.` : 'Nothing to paste: the text is not Megapack settings.'
  const set = [switches ? 'the switches' : '', scripts ? `the settings of ${scripts} script${scripts === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ')
  return `Pasted ${set}${skip ? `; ${skip}` : ''}. Reload the page for them to take effect.`
}

/**
 * What the dialog's Copy and Paste use. `show` puts the pasted switches in the dialog's boxes, so a Save afterwards does not undo the paste.
 * @param {{ ids: string[], pageStore: Store, feature: Feature }} context `pageStore` is SudokuPad's saved data
 * @param {(on: string[]) => void} show
 * @returns {CopyPaste}
 */
export function copyPasteOf ({ ids, pageStore, feature }, show) {
  const readers = megapackReaders(ids)
  const keys = [...Object.keys(readers).filter((key) => key !== SWITCHES_COPY_KEY), ...SCRIPTS.flatMap(({ alsoWrites = [] }) => alsoWrites)]
  return {
    copied: () => feature.runInDialog(() => copiedText(pageStore, ids, savedSwitches())),
    copiedMessage: `Settings copied. ${NOT_CARRIED_NOTE}`,
    readers,
    upgrade: upgradedCopy,
    report: (values, skipped, from) => pasteMessage(values, skipped, from) + (Object.hasOwn(values, COLOR_PAGES_KEY) ? leftOutNote(paletteOf(pageStore), values[COLOR_PAGES_KEY]) : ''),
    // The pasted settings are in two places, so a snapshot of both puts both back.
    snapshot: () => undoAll([snapshotStore(pageStore, keys), snapshotChoice()]),
    apply: (values) => {
      const pasted = values[SWITCHES_COPY_KEY]
      if (pasted) saveChoice(ids, pasted)
      writeSettings(pageStore, values)
      // Boxes ticked and not yet saved stay as they are unless the paste carried switches.
      if (pasted) show(partsOn(savedSwitches(), ids))
    }
  }
}
