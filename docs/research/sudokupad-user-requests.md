# What SudokuPad solvers ask for, ranked by how often it recurs

Read on 2026-11-29, to choose script ideas from demand rather than invention. The question: which feature requests and complaints
about SudokuPad recur among solvers, and which of them could a userscript meet that SudokuPad and the known userscripts
(`docs/research/other-sudokupad-userscripts.md`) do not already.

## How it was read

Searches run, exactly as typed:

- Exa web search: "reddit sudokupad feature request wish it had", "sudokupad annoying bug complaint r/sudoku",
  "forum.logic-masters.de SudokuPad feature suggestion thread", "SudokuPad missing feature I wish sudokupad could",
  "reddit r/sudoku \"sudokupad\" wish there was a feature", "reddit cracking the cryptic sudokupad suggestion",
  "sudokupad lost my progress puzzle storage limit delete old", "Logic Masters Forum SudokuPad Wunsch Funktion Feature Thread",
  "Sven's SudokuPad trello board feature requests vote", "forum.enjoysudoku.com SudokuPad Sven app opinion features".
- WebSearch (reddit.com only): "sudokupad feature request reddit", "sudokupad wish annoying setting". Both returned no reddit.com
  page, only the store and Steam pages below.
- Reddit's own search, opened through crawl4ai: r/sudoku `sudokupad feature` (posts) and `sudokupad wish` (comments);
  r/cracking_the_cryptic `sudokupad feature` (no results: the subreddit is r/crackingthecryptic); r/crackingthecryptic
  `sudokupad`; all of Reddit `sudokupad request`, `sudokupad "I wish"` (comments), `sudokupad lost progress`,
  `sudokupad highlight pencil marks` (comments), `sudokupad remove pencil marks automatically` (comments, no results).
- GitHub through `gh`: every issue, open and closed, of `SudokuPad/sudokupad-web-issues` (Sven's public issue repo, 55 issues);
  the issues of `yusitnikov/sudokupad-sven-magic`, `thatcomputerguy0101/sudokupad_extensions`, `mj6robinson/SudokuPad-Extra-Tools`
  and `yusitnikov/sudokupad-bet-tree` (one issue between them, none a request); `gh search issues sudokupad` (60 results, none a
  solver's request about SudokuPad itself).
- Steam: the discussions index of Sven's SudokuPad (app 1706870) and every thread linked from it.
- SudokuPad 0.616.0's own source, from the live tests' recording (`~/.cache/sudokupad-scripts/live/sudokupad.har`), to check
  whether a request is already met (cited where used).

Opened as full pages (50): the issue list and 20 issue bodies with comments on `sudokupad-web-issues` (#16, #22, #23, #24, #25,
#28, #32, #34, #35, #36, #38, #39, #44, #46, #47, #48, #49, #51, #52, #54, #56; titles only for the rest); the Steam discussions
index and 13 threads; 9 Reddit search pages; 6 Reddit threads (1jlc7xq, 184hylj, 18u173a, 1kbeukv, 1rigdub, 1hbcrw4).

Seen only as search extracts (the extract held the whole post quoted, but the page was not opened): Apple App Store and Google
Play reviews of the SudokuPad app; svencodes.itch.io comments; the Steam threads "Feature Request: option to change colours",
"Making other sudoku variants", "idea: pencil mark settings", "Question about settings." and "where updates?"; Logic Masters
pages (forum threads 2203 and 2235, and the comments of puzzles 000MQQ, 000RPZ and 000UAE); a Hacker News thread; a
Quarter to Three forum thread; Reddit comments shown inside a search result page (the "Sudoku App" and "Best CtC episodes?"
comments); the Extended Checks userscript page; game-solver.com and gamebrain.co review digests; a Codeberg LibreWolf issue;
the ShopTalk podcast transcript with Sven (2024-06-10).

Not reached: old.reddit.com (login wall), Reddit through WebFetch (refused) and Exa fetch (`SOURCE_NOT_AVAILABLE`); YouTube
comments (not tried: search results returned only YouTube's page chrome); Sven's Trello vote board (linked from a Steam post,
no URL surfaced); the Discord. The Logic Masters forum was searched only through Exa; no forum page was fetched, so no 503 risk.

Counting: one count per distinct person asking, from posts read (page or extract). A "+1" reply counts as a person. Review
digests that rewrite App Store reviews without names (game-solver.com, gamebrain.co) are not counted.

## Ranked: requests a userscript could meet

Already done? is against SudokuPad 0.616.0 and the userscripts in `docs/research/other-sudokupad-userscripts.md`.

| # | Request | People | Citing posts | Already done? | Userscript-feasible? |
|---|---|---|---|---|---|
| 1 | Highlight every cell whose pencil marks hold digit N (not only placed digits), ideally from the number pad or a key | 5 | "Highlight notes", dawnalison, 2022-02-20, https://steamcommunity.com/app/1706870/discussions/0/3191366986200567365/ (with +1s from Spoon Of Doom, 2022-12-16, and yaoancheng, 2024-12-02, same thread); "Fantastic App" review, stepwisecliche, 2021-12-24, https://apps.apple.com/us/app/svens-sudokupad/id1570622073 (extract: "highlight all cells with corner marked 5s ... Currently, I have to have a corner marked 5 with no other corner marks"); MrTemple, c. 2025, https://www.reddit.com/r/crackingthecryptic/comments/18u173a/comment/mso1c6z/ ("when highlighting all numbers it would also highlight where those pencil marks are") | Partly. SudokuPad's smart select matches a cell's whole mark set, not one candidate (`other-sudokupad-userscripts.md` § smart select; stepwisecliche says the same). SudokuPad_Extensions' "double and triple click to select every cell with a digit or mark" may cover it: read from a search extract only, never run | Yes: read each cell's centre and corner marks and draw a highlight layer over matches; a hold on a pad digit or a key picks N |
| 2 | Keep my puzzle progress safe: progress lost, wiped or corrupted, and a way to back it up | 7 (4 in the native apps) | Lordsman, c. 2022, https://svencodes.itch.io/sudokupad/comments (extract, desktop app); everlastingwonder, 2026-03-13, https://logic-masters.de/Raetselportal/Raetsel/zeigen.php?chlang=en&id=000MQQ (extract, web); "If I were king of SudokuPad…", Pale_Cause_3707, 2023-12-29, https://www.reddit.com/r/crackingthecryptic/comments/18u173a/if_i_were_king_of_sudokupad/ (iOS app); "Puzzle progress occasionally gets corrupted", timhutton, 2025-01-29, https://github.com/SudokuPad/sudokupad-web-issues/issues/46 (web, Android Firefox); Tommie Thompson, 2023-09-06, and Alaska P, 2026-06-21, https://play.google.com/store/apps/details?hl=en_US&id=com.svencodes.sudokupad (extract, Android app); "Where my puzzles are stored in my computer?", o famoso degusta forte, 2025-01-10, https://steamcommunity.com/app/1706870/discussions/0/592886010360103096/ (wants a backup) | Partly: the web app offers "Save All Progress to File" only in the dialog shown when storage is full (`script.js`, 0.616.0). Native-app losses are out of scope | Yes for the web: keep a rolling copy of each puzzle's saved progress in Tampermonkey's own storage, which survives clearing site data, with a restore. Not an undo point, so not Checkpoints (#267) |
| 3 | A list of my in-progress and solved puzzles on this device | 2 | Pale_Cause_3707 (above, 18u173a: "The big loss for me is the list of puzzles I've completed, and more importantly those I have in progress"); Izual_Rebirth, 2023-12-29, https://www.reddit.com/r/crackingthecryptic/comments/18u173a/comment/kfhlm6p/ ("Keep track of what you've done") | No list found in the web app's settings or menus (not searched for by hand beyond the source) | A local one, yes: SudokuPad keeps progress per puzzle in the browser's storage, so a script can list it. The cross-device half is server-side (row 1 of the dropped list) |
| 4 | Difficulty rating shown with the puzzle | 3 | "Request: Difficulty Rating", discohagen, 2025-05-17, https://github.com/SudokuPad/sudokupad-web-issues/issues/49; Peter Shadel, 2024-02-18, Play page above (extract: "see the puzzle difficulty from Logic Masters Deutschland somewhere in the app"); Pale_Cause_3707 (above) | No | Server-side for SudokuPad's own ratings. A local version: a script running on both sites could carry the Logic Masters rating from the portal page the solver clicked through, with no extra request to logic-masters.de |
| 5 | Conflict checker false positives: knight's-move checking switched on by the word "knight" in the rules; duplicates flagged across separate Kakuro runs | 2 | astr0creep, 2024-07-09, https://forum.logic-masters.de/archive/index.php?thread-2203.html= (extract; eap314 replies 2025-07-02 that it reads the word "knight" and nothing can be done); Zro Dfects, undated ("197 days ago" on the indexed page), https://svencodes.itch.io/sudokupad/comments (extract) | No: `script.js` `Checker.createPuzzleInfo` and `RulesParser.hasAntiKnight` read it from the rules text | Yes for the knight case: a per-puzzle switch that drops the rules-text guess. The Kakuro case needs the run regions, which the puzzle may not carry |
| 6 | Corner (pencil) marks laid out in keypad positions (1 top left, 9 bottom right) | 2 | "idea: pencil mark settings", weldonbowls, 2022-09-14, and Jibster, 2023-10-29, https://steamcommunity.com/app/1706870/discussions/0/3479616387706007366/ (extract) | Unknown: SudokuPad has an experimental "Alternate Pencilmarks" toggle (`app-settings.js`, `altmarks`) whose effect was not read | Likely: corner marks are SVG text a script can move. Check `altmarks` first |
| 7 | Mac Safari: SudokuPad swallows Cmd+` (switch window) | 2 | bpietsch, 2022-11-01, https://github.com/SudokuPad/sudokupad-web-issues/issues/29 (title only); hillcrest-reedley, 2024-02-21, https://github.com/SudokuPad/sudokupad-web-issues/issues/42 (title only) | No (both open) | Probably: stop SudokuPad's handler for that one chord. Tampermonkey on Safari is a paid extension; untested |
| 8 | A sum calculator for any target, not only killer cages: target and cell count, repeats allowed, combinations toggled off as eliminated | 1 (+1 met) | "Request: Advanced Sum calculator", zafkiel-P, 2025-03-09, https://github.com/SudokuPad/sudokupad-web-issues/issues/47. Filtering cage totals (mr. mindor via Discord, #16) was added in 0.181.0 | Partly: Calculate Cell Sums and the Killer Calculator exist; external pages (sudokustreak.com) do the rest | Yes: `docs/research/sudokupad-killer-calculator.md` has how a script hooks the calculator |
| 9 | Show the solve time in the "already solved" dialog, with Copy | 1 | "Request: Time of the solved puzzle", cezariuszmarek, 2022-09-18, https://github.com/SudokuPad/sudokupad-web-issues/issues/22 | No: the dialog has Save Replay, View Solution and Restart (`docs/research/sudokupad-already-solved-dialog.md`) | Yes, if the saved progress holds the time |
| 10 | Hide the time in the results pop-over when Hide Timer is on | 1 | peterwilsoncc, 2024-01-15, https://github.com/SudokuPad/sudokupad-web-issues/issues/39 | No (open) | Yes: a style rule or dialog hook |
| 11 | Flag marks that a corner-mark pattern rules out (all corner N's of a box in one row clear N from the rest of that row) | 1 | logiclrd, 2026-06-22, https://github.com/SudokuPad/sudokupad-web-issues/issues/56 | No: Check Pencilmarks only compares against placed digits | Yes |
| 12 | A spare row of aid-memoire cells for notes (used primes, pseudo digits) | 1 | Dicebar, 2024-05-29, https://github.com/SudokuPad/sudokupad-web-issues/issues/44 | Partly: Text Anywhere puts typed notes beside the board, but not cells that take marks and colors | Partly |
| 13 | Letter tool types the wrong letter on non-QWERTY layouts | 1 | keithjgrant, 2024-11-20, https://github.com/SudokuPad/sudokupad-web-issues/issues/45 (title only) | No (open) | Probably: map `key` instead of `code`. Read `docs/agents/keys.md` first |
| 14 | Timer stays paused on the first puzzle after Delete Old Progress | 1 | mellamokb, 2026-03-09, https://github.com/SudokuPad/sudokupad-web-issues/issues/54 | No (open bug) | Yes: resume the timer when that dialog closes |
| 15 | F4 to pause and resume, as in Penpa+ | 1 | cezariuszmarek, 2022-10-08, https://github.com/SudokuPad/sudokupad-web-issues/issues/25 | No (open) | Yes, after `docs/agents/keys.md` |
| 16 | Replay: wrong time after a replay, conflict checker forced on, last steps skipped | 1 | jtcorbett, 2022-12-01, https://github.com/SudokuPad/sudokupad-web-issues/issues/34 | Unknown in 0.616.0 | Unclear; bugs in SudokuPad's replay |

Reading the table: only row 1 and row 2 recur beyond two people. Row 1 is the one request with five askers across three sites
and five years (2021 to 2025) that no userscript is known to meet in full. Rows 3 to 7 have two or three askers each.

## Dropped

| Request | People | Citing posts | Why dropped |
|---|---|---|---|
| Accounts and sync across devices | 4 | stepwisecliche (App Store, above); Peter Shadel (Play, above); Pale_Cause_3707 and Izual_Rebirth (18u173a, above) | Server-side, not a userscript; Sven's own plan (ShopTalk 619, https://shoptalkshow.com/619/; demo page https://sudokupad.app/demo/accountsui.html, extract). The local half is row 3 |
| Finding puzzles: a catalogue, search by setter, curated lists | 5 | "Sudokupad", crkws1, 2023-11-26, https://www.reddit.com/r/sudoku/comments/184hylj/sudokupad/; "Searchable puzzles on sudokupad?", Muckinstein, 2026-03-02, https://www.reddit.com/r/crackingthecryptic/comments/1rigdub/searchable_puzzles_on_sudokupad/; DiceCupMerlin, 2022-05-25, https://steamcommunity.com/app/1706870/discussions/0/3198114775611005836/; Izual_Rebirth and Pale_Cause_3707 (18u173a) | Server-side; answered in-thread by Logic Masters and https://ctc-catalogue.com/ |
| The native apps lag the web app (fog, colors, pen, no updates) | 15 | e.g. Ian Denker, 2022-11-15 (App Store, extract); northerpl and Hot puzz, 2023 (Steam "where updates?", extract); "Is this application dead?", 2022-07-07 to 2024-05-23, https://steamcommunity.com/app/1706870/discussions/0/3415433928535959093/; "Fog?", Maddie™ and four more, 2023-10-13 to 2026-02-10, https://steamcommunity.com/app/1706870/discussions/0/6770657417430376591/; "Less function than the web app", melchicyra, 2024-02-16, https://steamcommunity.com/app/1706870/discussions/0/4361242944249871296/; regular_hammock, 2025-04-30, https://www.reddit.com/r/crackingthecryptic/comments/1kbeukv/am_i_doing_it_wrong_or_could_svens_sudokupad_app/ (with melodious_crabshack, sagar1101, TangerineX, Due-Principle8766) | The native apps only Sven can update; phones and tablets are out of scope (`.out-of-scope/phones-and-tablets.md`). The loudest complaint read |
| Auto-remove pencil marks when a digit is placed | 4 | stepwisecliche (App Store); I_Like_Quiet, 2023-12, https://www.reddit.com/r/crackingthecryptic/comments/18u173a/comment/kfksjav/; MrTemple (above); NeilGirdhar, 2023-07-21, https://github.com/SudokuPad/sudokupad-web-issues/issues/38 | Done by SudokuPad Extra Tools (auto erase marks) and Sven Magic; SudokuPad's Check Pencilmarks shows them red |
| Create variant puzzles inside the app | 5 | CptSunshine, LyaVanLou, GamingRob, 2022, https://steamcommunity.com/app/1706870/discussions/0/3198119742674983233/ (extract); gnyst001 (itch.io, extract); 熊老板, 2023-10-11, https://steamcommunity.com/app/1706870/discussions/0/6770657417423833255/ | Setting tools exist (SudokuMaker, f-puzzles); native-app requests |
| Custom or colour-blind-friendly colours | 4 | Tibo and Red, 2022, https://steamcommunity.com/app/1706870/discussions/0/3198119742677279271/ (extract); NeilGirdhar, 2023-02-28, https://github.com/SudokuPad/sudokupad-web-issues/issues/35 and #36; sagar1101, 2022-10, r/crackingthecryptic "Best CtC episodes?" (extract) | Done in the web app: Import/Export Color Palette (bernhard-herzog on #36; `feature-customcolors.js`) |
| Show which digits are wrong | 2 | Rose Redfoxx, 2022-09-01, https://steamcommunity.com/app/1706870/discussions/0/3422194223899817996/ (extract); Ian Denker (App Store, irregular puzzles) | Done by the Extended Checks userscript (https://dev-sudokucolors.netlify.app/extendedchecks/, extract: checks digits, marks, colors, lines, and rewinds to the last good state). Not listed in `other-sudokupad-userscripts.md` before this note |
| Fill all candidates | 2 | Raccooninyourtrash, 2025-04-23 (App Store, extract); NeilGirdhar #38 | Done by Sven Magic, SudokuPad Tools and SudokuPad Extra Tools |
| Copy a row's digits for a solution code | 2 | oIi123, 2025-04-27, https://github.com/SudokuPad/sudokupad-web-issues/issues/48; The Pi Guy, 2026-08-11, https://logic-masters.de/Raetselportal/Raetsel/zeigen.php?chlang=en&id=000UAE (extract) | Done: Copy Cells Button, Cell Copy/Paste, Sudokupad copy cells, Aran-Fey's script |
| Modifier keys dead in Firefox/LibreWolf | 3 | SergioVJr, 2024-01-17, #40 and forkerino, 2025-09-12, #53 (titles only); fluffy-critter, 2024-12-21, https://codeberg.org/librewolf/issues/issues/2165 (extract) | A browser privacy setting (`privacy.resistFingerprinting`, per the LibreWolf thread), not SudokuPad |
| Mark solved digits on puzzles with no solution | 1 | cezariuszmarek, 2022-09-18, https://github.com/SudokuPad/sudokupad-web-issues/issues/23 | Done: 0.616.0's Mark Solved Digits counts rows when `solution` is undefined (`feature-marksolveddigits.js`) |
| Auto-pause on switching away | 1 | stepwisecliche (App Store) | Done: the timer stops while the page is hidden |
| Zoom on huge puzzles | 1 | Zone Q11, 2025-04-15, https://steamcommunity.com/app/1706870/discussions/0/600775809837370767/ | Done on the web: Test Large Puzzle UI |
| Coloured borders round cells | 1 | melchicyra (Steam, above) | Done on the web (pen tool); Pen Tool Extras extends it |
| Multi-touch selection, double-tap to deselect | 1 | yusitnikov, #2 | Phones and tablets are out of scope |

None of the requests read touches the co-op room (parked) or setter hints (#1167). The progress backup in row 2 is not
Checkpoints (#267, wontfix): it restores lost saves, not a point before a guess.

## Coverage

- Reddit is thin for this question: across 9 searches, 6 threads were about SudokuPad and only 18u173a ("If I were king of
  SudokuPad…") is a wish list. r/sudoku is mostly classic-sudoku help, and r/crackingthecryptic is small.
  Matching on Reddit was by full thread for the 6 threads opened, by extract for comments seen in search results.
- `SudokuPad/sudokupad-web-issues` is the richest source per page but small: 55 issues, most by Sven himself (killroy42) in
  2022. Matching there was by full issue for the 20 bodies read, by title for the rest.
- Steam: every thread on the index was read in full or as an extract; most are about the native app.
- Logic Masters forum: no thread about SudokuPad features surfaced in two searches; the SudokuPad mentions found sit in puzzle
  comments. Not fetched directly.
- enjoysudoku.com: one search, no SudokuPad thread surfaced.
- Not found in what was read: a request for anything this repo's scripts already do (pen marks, notes on the board, coloring by
  digit, dark page, rules pane size, grid labels) beyond row 12 and the cell borders row. That says nothing past these pages.
