import { inBrowser, launch } from '../../lib/boot.js'
import { groupsFor, lineCells, lineProblems } from './lines.js'
import { pendingWrites, setLink, syncGroups } from './link.js'
import { partsOf, runPage } from './page.js'
import { createKeeper } from './undo.js'

// Keep equal to @version: GM_info is absent without Tampermonkey.
const VERSION = '0.1.0'
const SCRIPT_ID = 'sudokumaker-linked-cosmetics'

// The built file's module.exports holds these names.
export { VERSION, lineCells, lineProblems, groupsFor, pendingWrites, setLink, syncGroups, partsOf, createKeeper }

// Alone: it runs on SudokuMaker, where the Megapack never holds it (ADR 0016).
launch(SCRIPT_ID, () => inBrowser(runPage), { alone: true })
