/* eslint-env browser */
import { CUSTOM, LINES, groupsInputOf, linesOf, setLink } from './link.js'

const ROW_CLASS = 'linked-cosmetics-row'
const HAND = ''
const DEFAULT_NAME = 'Cosmetic lines'

/** The "Cells from" row on the open custom constraint's card, the card that has the app's groups strip. Only its own row is touched.
 * @param {import('./link.js').SudokuMakerApi} api */
export function paintRow (api) {
  const puzzle = api.getPuzzle()
  const strip = document.querySelector('.ConstraintEditorUI .GroupsTabStrip')
  const card = strip?.closest('.ConstraintEditorUI')
  const custom = puzzle && card ? puzzle.allConstraints[[...document.querySelectorAll('.ConstraintEditorUI')].indexOf(card)] : undefined
  const form = custom?.config.type === CUSTOM && groupsInputOf(custom) !== undefined ? strip?.parentElement : null
  for (const stray of document.querySelectorAll(`.${ROW_CLASS}`)) if (!form || stray.parentElement !== form) stray.remove()
  if (!puzzle || !custom || !form) return
  const all = puzzle.allConstraints
  const drawings = all.filter((element) => element.config.type === LINES)
  const names = drawings.map((element) => element.name || DEFAULT_NAME)
  const labels = names.map((name, i) => names.filter((other) => other === name).length > 1 ? `${name} (${i + 1})` : name)
  const linked = linesOf(all, custom)
  const signature = JSON.stringify([custom.id, linked?.id, drawings.map((element, i) => [element.id, labels[i]])])
  const old = form.querySelector(`.${ROW_CLASS}`)
  if (old instanceof HTMLElement && old.dataset.signature === signature) return
  const select = document.createElement('select')
  select.append(new Option('Set by hand', HAND), ...drawings.map((element, i) => new Option(labels[i], String(element.id), false, element.id === linked?.id)))
  select.addEventListener('change', () => setLink(api, custom.id, select.value === HAND ? undefined : Number(select.value)))
  const label = document.createElement('label')
  label.textContent = 'Cells from'
  const row = document.createElement('div')
  row.className = `FormRow ${ROW_CLASS}`
  row.dataset.signature = signature
  row.append(label, select)
  old?.remove()
  form.prepend(row)
}
