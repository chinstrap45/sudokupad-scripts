# SudokuMaker in the live tests

Read this before you write a live test that opens SudokuMaker (https://sudokumaker.app/), or change `live/sudokumaker-cache.mjs`
(#2373, spec #1977). It follows `docs/adr/0007-*` as SudokuPad's recording does (`live/README.md` § The recording).

- **The recording** is SudokuMaker's own code, so it is never committed, never an artifact and never in the Actions cache: it lives
  outside the repo, in `${XDG_CACHE_HOME:-~/.cache}/sudokupad-scripts/live/sudokumaker.har`, beside SudokuPad's (`SUDOKUMAKER_HAR` moves it).
  "SudokuPad's own code is never published" (`AGENTS.md`) covers it (Chris, 2026-12-24: "It should never be published").
- **How it is made and kept**: `live/sudokumaker-cache.mjs` reuses `ensureRecording`, `answerMiss` and `closeRouted` of `live/cache.mjs`.
  With no recording a run records one, under a lock. One older than a day is checked with one plain request for the app's page:
  the page names its main script by a hashed file name (`/assets/main-<hash>.js`), so another name is a new build. A new build
  replaces the recording and the same build keeps it. `LIVE_REFRESH=1` records at once (the nightly watch sets it).
  `LIVE_OFFLINE=1` never touches the network, and a request the recording lacks is aborted and fails the run naming its URL.
  Without it the request is fetched and merged into the file.
- **No puzzle is sent or kept.** A puzzle rides in the page's `?puzzle=` address. The recording routes that document request to
  `/`, so the server is asked for the app's one page and the recording holds `/`. The recorder keeps GETs only, and
  `keepable` drops any address with `puzzle=`.
- **Open a page** with `openSudokuMaker(browser)` of `live/sudokumaker-linked-cosmetics/sudokumaker-page.mjs`, and close it with
  `closeSudokuMaker(context)`. Each page gets a fresh context, and the context blocks service workers: the app's service worker
  takes over a reused context's second page. `linkFor(doc)` writes a link in the app's own form (`D` and the deflated JSON,
  base64url). A test's puzzle is made up (`madeUpPuzzle()`), never anyone else's.
- **What the tests rely on**: `Api` on the page (`Api.getPuzzle()` holds `name`, `spec.size` and `allConstraints`, each
  `{ id, enabled, config }` where `config` is the document's element, its `type` a number: 1000 custom constraint, 2000 Cosmetic
  lines). A document whose `type` is a string (`'2000'`) loads as the default 9x9 board with none of its elements.
- **Browsers**: Chromium records; Firefox replays. Firefox asks for the page's icons at once, so the recorder fetches each
  `<link rel=icon>` and the manifest too.
- **The hand-over** (#2378, `live/sudokumaker-linked-cosmetics/hand-over.mjs`): Playtest (`PlayButton`) and the Share dialog's SudokuPad tab ("To clipboard") make the puzzle the same way (`toPlayablePuzzleData`, then each element's
  `sudokuPad` hook) and send it in one `POST https://sudokupad.app/admin/createlink` whose body is `{ puzzle: 'scl' + LZ-compressed JSON, base64 }`; Playtest then opens `https://sudokupad.app/<shortid>` in a popup. A live test answers every request to
  sudokupad.app on its context with `catchHandOver` (the POST with a made-up short link, the popup with an empty page), so nothing reaches SudokuPad, decodes the body with `decompressBase64`, and asserts the requests it saw are exactly those.
  The export holds the lines (`lines`, each a `wayPoints` list) and not a custom constraint's groups, which only its own code reads; a lines element draws only with `style.color` and `style.thickness`. `id` is a hash of the saved puzzle, so a linked puzzle's
  differs from the same puzzle set by hand (the key sits in two `style` objects): the test compares everything else.
- **The sibling** `~/src/sudokumaker-custom-constraints` (its `app-dom`, `app-session` and `app-cache` modules) records the same app
  for its solver. Read it for the app's traps; nothing here depends on it, since CI has no such checkout.

# SudokuMaker Linked Cosmetics (#2374, spec #1977)

`src/sudokumaker-linked-cosmetics/`, built to `sudokumaker-linked-cosmetics.user.js`, matches `https://sudokumaker.app/*` with no grants and is in `DEV_SCRIPTS`. It is a
script for setting puzzles, so the Megapack never holds it (ADR 0016).

- **The link** is a key under `linkedCosmetics` in the `config.style` of the **linked constraint** and its **lines element**. A constraint uses the first lines element of the
  list that has its key. Element ids do not survive a reload and are never saved.
- **The "Cells from" row** is added to the open custom constraint's card (the one with the app's groups strip, matched to its element by its place in the list).
  Picking a lines element replaces the constraint's groups in one `Api.updatePuzzle`; "Set by hand" deletes the key and keeps the groups.
- **It writes** every 100 ms at most, never while a pointer button is down or `Api.busy` is set, and only when the groups differ. The app writes the line into
  `config.lines` while the pen is still down, so a write then would fight the drawing.
- **Undo** (#2375): the app's `Api` has no undo events and no way to join two steps, so the script's write is an undo step of its own on top of the setter's
  (`src/sudokumaker-linked-cosmetics/undo.js`). It remembers the puzzle before and after each write. "Before" coming back right after "after" is the setter's undo of the
  script's step, so it calls `Api.triggerAction('undo')` once more; "before" coming back from anywhere else may be a redo, so it calls `'redo'` for its own step; it
  writes only when neither explains the change. With no link in the puzzle it reads nothing and calls neither, so undo is the app's own. A press that lands
  while its redo settles is told by the state the redo itself landed on, read before that turn, never by the state the tick found: a press of undo takes the puzzle back
  to the tick's own state, and a write there would drop the setter's redo steps (#2387).
- **The list of lines** (#2376, `src/sudokumaker-linked-cosmetics/list.js`) replaces the app's group tabs and Value box on a linked card (a card whose constraint has the key, even when its lines element is gone).
  It hides `.GroupsTabStrip` and `.groupControls` with a rule, leaving them in the page: the app keeps which group is selected in them and draws its highlight. A row is
  a group, in the groups' order; its box is written with `Api.updatePuzzle` (one undo step) on `change`, and Enter focuses the next row's box. The list's nodes are updated
  in place every tick and a box being typed in is left alone, so its text, cursor and the list's scroll survive a redraw. Draw clicks the lines element's card.
  An unlinked card has no list and no hiding rule on it. The card says when the lines element is gone, when a line gives no cells
  (`lineProblems`) and when a line has a center outside the grid.
- **Picking, flip and delete** (#2377, `src/sudokumaker-linked-cosmetics/board.js`, and the list and link modules beside it). A press on a row (anywhere but its two buttons) clicks the matching tab of the app's hidden strip, and the app draws that group's cells
  on the board, numbered in order; the row that matches the strip's active tab carries `picked` and `aria-current`. A press on the board maps to a cell through the `getScreenCTM()` of the board's
  first `g[transform^="scale("]` (`svg.SudokuSvg > g > g`): the pan and zoom sit on the groups above it, so the map holds with the board zoomed or moved, and it is the same map
  `getIdFromCoordsSafe` takes. `groupToPick` takes the first group that holds the cell, then the next, wrapping. While a card with the list is open and selected (the app keeps the card a setter has just left in the page for a while, and a line is drawn while the lines element's card is the open one), a capture listener on `window` swallows every pointer,
  mouse and touch press, move and release that starts on the board (`stopImmediatePropagation`), so the app never edits the group; a card closed or unlinked has no list, and the board is the app's own. The tab
  is clicked in a `setTimeout` after the press's `pointerup`: a click made inside the swallowed `pointerdown`, or while the button is down, does not select the tab (Firefox shows it). Flip reverses one group's cells in one `Api.updatePuzzle` and leaves the line's points,
  so no write follows, and `groupsFor` keeps a group's direction when the line is extended. Delete removes the group and the line that gave it (`lineOfGroup`: the groups follow the lines that pass a cell) in one update.
  A live test reads the numbered cells (`g[transform^="translate("]` holding a `text`) for the selection, and finds a cell's place through the board's transform.
- **The board's place moves** with the puzzle: with a line already drawn the board lays out small at the top left, so a live test that draws with the mouse uses a puzzle with
  no drawn line, where `GRID` holds.
- **Parts it needs**: `Api.getPuzzle`, `Api.updatePuzzle`, `Api.triggerAction`, the puzzle's `allConstraints` and `helpers.cellIds.getIdFromCoordsSafe` and `getCoordsFromId`. With one missing it does nothing to the page and logs one console error.
- **Live tests** (`live/sudokumaker-linked-cosmetics/sudokumaker-linked-cosmetics.live.mjs`) set the board's place by constants read off a picture at `VIEWPORT`; draw with the mouse once,
  and change a lines element through `Api.updatePuzzle` elsewhere. The app puts the puzzle in the page's address after an edit, which the reopen test reads back.
