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
- **The sibling** `~/src/sudokumaker-custom-constraints` (`examples/_shared/app-dom.mjs`, `app-session.mjs`, `app-cache.mjs`) records the same app
  for its solver. Read it for the app's traps; nothing here depends on it, since CI has no such checkout.
