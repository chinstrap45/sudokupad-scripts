/* eslint-env browser */
import { addCornerMenu, addPuzzleButtons, openedPuzzle, addSearchRandom } from './controls.js'
import { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, ignoreUrl, stopObservingUrl, puzzleUrl, OBSERVATION_LIST } from './site.js'
import { RANDOMS_KEY, savedRandoms, allLists, savedAs, addList, renameList, moveList, removeList, defaultList, setDefault } from './lists.js'

// The tests in test/ require the built file for these names (build.js hands them to module.exports).
export { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, allLists, savedAs, addList, renameList, moveList, removeList, defaultList, setDefault, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST }

function init () {
  const corner = addCornerMenu()
  const puzzle = openedPuzzle()
  if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id)
  addSearchRandom()
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
}
