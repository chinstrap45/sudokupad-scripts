/* eslint-env browser */
import { onDocumentReady } from '../../lib/boot.js'
import { addCornerMenu, addPuzzleButtons, openedPuzzle, addSearchRandom } from './controls.js'
import { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, ignoreUrl, stopObservingUrl, puzzleUrl, OBSERVATION_LIST } from './site.js'
import { RANDOMS_KEY, savedRandoms, allLists, savedAs, addList, renameList, moveList, removeList, defaultList, setDefault } from './lists.js'

// The script's exports: the built file's module.exports holds the same names.
export { overviewUrl, parseOverview, idsOfKinds, pickPuzzle, savedRandoms, allLists, savedAs, addList, renameList, moveList, removeList, defaultList, setDefault, ignoreUrl, stopObservingUrl, puzzleUrl, RANDOMS_KEY, OBSERVATION_LIST }

function init () {
  const corner = addCornerMenu()
  const puzzle = openedPuzzle()
  if (puzzle) addPuzzleButtons(corner, puzzle.opened, puzzle.id)
  addSearchRandom()
}

onDocumentReady(init)
