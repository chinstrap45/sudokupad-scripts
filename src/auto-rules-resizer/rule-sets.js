import { isPlainObject } from '../../lib/basics.js'

// SudokuPad puts the rules of the selected cells' grid in this section, after the rules shown with every grid.
const SECTION = '.gridrulessection'

/** @typedef {{ title?: string, author?: string }} RuleSet One of `metadata.grids`, with its rules and the area of the board they are for. */

/**
 * The sets of rules a puzzle shows by the selected cell, each for an area of the board. Most puzzles have no list, which SudokuPad reads as an empty one too.
 * @param {any} puzzle SudokuPad's `app.puzzle`
 * @returns {RuleSet[]}
 */
function ruleSets (puzzle) {
  const grids = puzzle.currentPuzzle?.metadata?.grids
  return Array.isArray(grids) ? grids.filter(isPlainObject) : []
}

// SudokuPad's own markup of a set, so its styles give the set the height it has when it is shown. The spaces count too: rules that scroll get their width from their average character.
/**
 * @param {any} puzzle
 * @param {RuleSet} set
 */
function setElement (puzzle, set) {
  const el = document.createElement('div')
  el.className = 'gridrules'
  const [inSet, inTitle] = ['\n\t\t\t', '\n\t\t\t\t']
  el.innerHTML = `${inSet}<div class="titleandauthor">${inTitle}<span class="title"></span>${inTitle}<span class="author"></span>${inSet}</div>${inSet}${puzzle.getRules(true, set)}\n\t\t`
  el.querySelector('.title').textContent = set.title
  el.querySelector('.author').textContent = `by ${set.author || 'Unknown'}`
  return el
}

/**
 * Puts every set in the pane in place of the one shown, all in one grid cell, so the pane is as tall as with its tallest set at any width and font, and one layout measures them all.
 * The section of the set shown is hidden and not taken out, which keeps text the player selected in it.
 * @param {HTMLElement} rules
 * @param {any} puzzle
 */
function showAllSets (rules, puzzle) {
  const sets = ruleSets(puzzle).map((set) => setElement(puzzle, set))
  if (sets.length === 0) return null
  const section = /** @type {HTMLElement | null} */ (rules.querySelector(SECTION))
  const common = [...rules.childNodes].filter((node) => node !== section).map((node) => node.textContent).join('')
  const all = document.createElement('div')
  all.append(...sets)
  const styled = section?.getAttribute('style')
  if (section) {
    section.style.display = 'none'
    section.after(all)
  } else rules.append(all)
  // A grid's items keep their margins to themselves, where a lone set's joins the margin of what is above it.
  const { marginTop, marginBottom } = window.getComputedStyle(sets[0])
  Object.assign(all.style, { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'start', marginTop, marginBottom })
  for (const el of sets) Object.assign(el.style, { gridArea: '1 / 1', margin: '0' })
  return {
    text: () => common + sets.reduce((tallest, el) => (el.offsetHeight > tallest.offsetHeight ? el : tallest)).textContent,
    remove () {
      all.remove()
      if (styled) section.setAttribute('style', styled)
      else section?.removeAttribute('style')
    }
  }
}

export { ruleSets, showAllSets }
