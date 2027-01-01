/* eslint-env browser */
import { CUSTOM, KEY, LINES, groupsInputOf, linesOf, setLink } from './link.js'
import { paintList, unpaintOthers } from './list.js'

const ROW_CLASS = 'linked-cosmetics-row'
const HAND = ''
const DEFAULT_NAME = 'Cosmetic lines'
const GONE = 'gone'

/** The "Cells from" row on the open custom constraint's card, the card that has the app's groups strip. Only its own row is touched.
 * @param {import('./link.js').SudokuMakerApi} api */
export function paintRow (api) {
  const puzzle = api.getPuzzle()
  const strip = document.querySelector('.ConstraintEditorUI .GroupsTabStrip')
  const card = strip?.closest('.ConstraintEditorUI')
  const custom = puzzle && card ? puzzle.allConstraints[[...document.querySelectorAll('.ConstraintEditorUI')].indexOf(card)] : undefined
  const form = custom?.config.type === CUSTOM && groupsInputOf(custom) !== undefined ? strip?.parentElement : null
  for (const stray of document.querySelectorAll(`.${ROW_CLASS}`)) if (!form || stray.parentElement !== form) stray.remove()
  unpaintOthers(form && custom?.config.style?.[KEY] ? form : null)
  if (!puzzle || !custom || !form) return
  const all = puzzle.allConstraints
  const drawings = all.filter((element) => element.config.type === LINES)
  const names = drawings.map((element) => element.name || DEFAULT_NAME)
  const labels = names.map((name, i) => names.filter((other) => other === name).length > 1 ? `${name} (${i + 1})` : name)
  const linked = linesOf(all, custom)
  const gone = Boolean(custom.config.style?.[KEY]) && !linked
  const signature = JSON.stringify([custom.id, linked?.id, gone, drawings.map((element, i) => [element.id, labels[i]])])
  const old = form.querySelector(`.${ROW_CLASS}`)
  if (!(old instanceof HTMLElement && old.dataset.signature === signature)) paintSelect(api, form, old, custom, signature, drawings, labels, linked, gone)
  // A card with no key has had its list taken off by `unpaintOthers`.
  if (custom.config.style?.[KEY]) paintList(api, form, custom, form.querySelector(`.${ROW_CLASS}`))
}

/** The "Cells from" row, rebuilt whenever what it shows changes.
 * @param {import('./link.js').SudokuMakerApi} api @param {Element} form @param {Element | null} old @param {import('./link.js').Element} custom @param {string} signature
 * @param {import('./link.js').Element[]} drawings @param {string[]} labels @param {import('./link.js').Element | undefined} linked @param {boolean} gone */
function paintSelect (api, form, old, custom, signature, drawings, labels, linked, gone) {
  const select = document.createElement('select')
  select.append(...gone ? [new Option('The lines element is gone', GONE, true, true)] : [], new Option('Set by hand', HAND), ...drawings.map((element, i) => new Option(labels[i], String(element.id), false, element.id === linked?.id)))
  select.addEventListener('change', () => select.value !== GONE && setLink(api, custom.id, select.value === HAND ? undefined : Number(select.value)))
  const label = document.createElement('label')
  label.textContent = 'Cells from'
  const row = document.createElement('div')
  row.className = `FormRow ${ROW_CLASS}`
  row.dataset.signature = signature
  row.append(label, select)
  old?.remove()
  form.prepend(row)
}
