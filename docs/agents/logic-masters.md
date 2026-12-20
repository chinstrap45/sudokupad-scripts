# The Logic Masters scripts

Read this before you change `logic-masters-puzzle-preview.user.js`, `logic-masters-list-tools.user.js` or
`src/progress-backup/logic-masters.js`, or query logic-masters.de.

- **What they are**: **Logic Masters Puzzle Preview** (`logic-masters-puzzle-preview.user.js`) and **Logic Masters List Tools**
  (`logic-masters-list-tools.user.js`) run on logic-masters.de, not SudokuPad. Puzzle Preview's first version is juggler's,
  published here with their permission (Chris, 2026-11-21).
- **The registry**: `OTHER_SITE_SCRIPTS` in `script-registry.js` keeps them out of every loop over SudokuPad's scripts
  (`scriptFiles()`), while the homepage (only the dev site's for a `DEV_SCRIPTS` script, #1348) and version checks still cover them
  (`publishedScriptFiles()`).
- **Progress Backup** also matches logic-masters.de, to save a puzzle page's difficulty for its puzzle list
  (`src/progress-backup/logic-masters.js`). It is a SudokuPad script, so `BOTH_SITE_SCRIPTS` in `script-registry.js` lists it and
  `scriptFiles()` covers it.
- **No bulk requests**: no test, check or screenshot requests logic-masters.de, which answered a few requests with a 503:
  `live/logic-masters-puzzle-preview/`, `live/logic-masters-list-tools/` and
  `live/progress-backup/` serve synthetic pages. Debugging a bug by hand may query it, a few requests at a time and never in bulk (Chris, 2026-11-21): it answers 503 after a few dozen requests in a minute or two.
