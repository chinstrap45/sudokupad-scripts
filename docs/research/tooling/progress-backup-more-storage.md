# Can Progress Backup keep more than 64 MB? (2026-12-21)

Follows `docs/research/tooling/progress-backup-storage-limit.md`. Each claim is **measured** (here, on this date), **read** (source named) or
**inferred**. Tampermonkey 5.5.1 (its build is minified; identifiers are quoted from it), Playwright 1.64.1's Chromium and Firefox, headless, WSL2.

## Verdict

- In Chrome the limit is one 64 MiB message that carries **every Tampermonkey script that runs on the page, with all its stored values**.
  Past it **no Tampermonkey script runs on that page**, ours or anyone's (measured). No grant or API avoids it.
- Firefox has no such limit up to the 240 MB tried (measured).
- 64 MB is about **11,700 puzzles** of an ordinary solver, against about **930** in SudokuPad's own store (sizes measured, counts computed).
- **Recommended: no second store.** Keep a budget of about 40 MB (about 6,800 puzzles) and, over it, drop the oldest pictures and then
  the oldest progress texts, keeping each puzzle's record. An inferred 15 to 25 lines, no new grant. This reopens the ruling
  that the script sets no cap (Chris, 2026-12-15), which was made before it was known that going over stops the user's other scripts too.

## 1. The cause

- **Read**, Chromium `extensions/common/mojom/message_port.mojom`: `kMaxMessageBytes = 67108864`; `extensions/renderer/api/messaging/messaging_util.cc`
  refuses a larger message with "Message exceeded maximum allowed size of 64MiB." Chrome's messaging page also gives 64 MiB
  (<https://developer.chrome.com/docs/extensions/develop/concepts/messaging>).
- **Read**, Tampermonkey's `background.js` and `content.js`: the page sends one `prepare` message, and the answer holds `scripts`, each with
  its `code`, `requires` and whole `storage`. `page.js` answers `GM_getValue`, `GM.getValue`, `GM_getValues` and `GM_listValues` from that copy, so the async
  and multi-value calls preload everything as well.
- **Measured** (`progress-backup-shared-limit-probe.mjs A40 save B40`): scripts A and B with 40 MB each, and C with no store. With A alone filled, all three
  ran. With both, none of the three ran, and the service worker logged the sentence above.
- **Read**: Tampermonkey's bug for it is open since 2023, <https://github.com/Tampermonkey/tampermonkey/issues/1787> (duplicate: #2360). The changelogs
  (<https://www.tampermonkey.net/changelog.php?more=true&show=dhdg>, `show=gcal`, `show=fire`) list no fix and the `GM_setValue` documentation names no quota.
  No `@storageName` or shared store is documented in the header list. The extension holds `unlimitedStorage`, so the disk is not the limit.
- **The one setting that changes it**: Config mode Advanced, "Content Script API" = "UserScripts API Dynamic", the maintainer's suggestion in #1787 (that reporter
  said it did not help). **Measured**: one script with 80 MB ran. But with two scripts over 64 MB in total, the second read
  its store as **empty** on every later page, in two runs; with 5 MB each both were right. Whether its values were lost or only not
  shown was not checked. So it is a rescue for a store already over the limit (inferred), never something to ask of users.
- **Firefox**, **measured** (same probe, `A40 B40 A60 A100`): 200 MB in A and 40 MB in B, all three scripts ran, page ready in 1.3 s. **Read**: Firefox's
  `ipc_channel.h` caps one IPC message at 256 MB (`kMaximumMessageSize`); whether that applies here, and anything over 240 MB, is untried.
- **Each save rewrites the whole store.** **Read**: `GM_setValue` ends in one `storage.local.set` of the script's single `@st#<uuid>` value. **Measured**: one
  5,000-character save is stored after 0.26 s with 5 MB held, 0.7 s with 20 MB, 1.7 s with 50 MB. The script copies every minute while a puzzle
  changes, so 20 MB held means about 1.2 GB written per hour of solving (inferred, disk bytes not measured). A second reason to stay well under the limit.

## 2. How large a saved progress is

**Read** from the recorded `script.js` and `puzpatcher.bundle.js`: a saved progress is JSON `{puzzleId, time, replay, shortid}`, and `replay` is JSON text with
`type: 'clzw'` and `data`. `data` is the action list, one letter per kind, cells in hex, then `_` and the time since the last action in 50 ms steps, put through
LZ-string and written as base64. So it **is** already compressed. Every action counts, undone ones and selections included.

**Measured** with `progress-backup-size-measure.mjs` on 163 replays people posted in public, decoded by SudokuPad's own code and put back into the saved form:
60 from gmpuzzles.com (blog posts' replay links), 70 of the 218 in GitHub `ErfanMoosaviMonazzah/puzzle-solutions`, 28 in `mcknight99/CPSC-coursework`, 5 in
`KoolShow/Sudoku-vania`. None is kept in this repo. None is Chris's.

| Source | Median actions | Median minutes | Saved progress, median / mean / largest | Characters per action |
| --- | --- | --- | --- | --- |
| puzzle-solutions (ordinary variant solves) | 1,370 | 31 | 4,995 / 5,371 / 16,591 | 3.4 |
| gmpuzzles (a fast expert) | 719 | 3 | 1,844 / 1,984 / 4,156 | 2.3 |
| CPSC-coursework (short solves) | 274 | 67 | 934 / 1,048 / 1,934 | 2.6 |
| Sudoku-vania (giant grids) | 3,459 | 83 | 12,728 / 49,500 / 202,998 | 4.9 |

Size follows the number of actions. Waiting longer between them adds little: the third source averages 33 s an action and 2.6 characters. One value costs
222 bytes more inside Tampermonkey's message (JSON inside JSON).

**How many fit** (computed from those means, 1.3 MB of this repo's scripts taken off, no records or pictures): 11,700 at the ordinary mean,
29,800 at the fast one. With a 300-byte record (assumed): 11,100. With a 7 KB picture for every puzzle, not only the last 90 days: about 5,100.
Pictures for 90 days at 5 puzzles a day are about 3 MB.

## 3. SudokuPad's own store

- **Chrome**: 10 MiB per origin, counted as 2 bytes a character, keys included, so 5,242,880 characters. **Read**: Chromium `storage_area.mojom`
  (`kPerStorageAreaQuota = 10485760`) and `storage_area_map.cc` (`QuotaForString`: `length() * sizeof(UChar)`).
- **Firefox**: 5,242,880 characters as well. **Read**: `StaticPrefList.yaml` (`dom.storage.default_quota` 5 * 1024 KB) and `dom/localstorage/ActorsParent.cpp`, which
  adds up key and value lengths in UTF-16 units. The site (all subdomains) gets 25 MB.
- **Read**, `ensureLocalStorageQuota` in `script.js`: when fewer than 200,000 characters are free, it says "You have too many old puzzles!" and offers to
  delete the oldest progress until about 200,000 characters are freed, or to save all of it to a zip file first.
- That is about 930 ordinary solves (computed). Our store holds about 12 times as many.

## 4. The options, best first

"Survives" is: survives clearing sudokupad.app's site data.

| Option | Survives | Holds | The user does | Chrome / Firefox | Code | What goes wrong |
| --- | --- | --- | --- | --- | --- | --- |
| 1. A budget of about 40 MB, oldest dropped first, records kept | yes | 6,800 puzzles, then the newest | nothing | yes / yes | 15 to 25 lines | an old replay goes; other scripts' stores also count and cannot be seen |
| 2. Export to a file before dropping (a Blob link; `GM_download` not needed), import by file input | yes, in Downloads | the disk | one click, and keeps the file | yes / yes | 40 to 60 lines | the file is lost or never made |
| 3. Recompress: undo LZ-string, `deflate-raw`, base64 | yes | 1.2 times (1.3 with times apart) | nothing | 103+ / 113+ | 40 lines, async | reads SudokuPad's format; a wrong unpack loses the backup |
| 4. Trim old solves: no times | yes | about 2 times | nothing | yes / yes | 30 lines and SudokuPad's encoder | replay timing and solve time go |
| 5. A folder the user picks (File System Access) | the files do, the permission does not | the disk | picks a folder, allows it again at times | 86+ / **no** | 80 lines or more | Chrome only |
| 6. IndexedDB of another site, opened as its own tab | yes | gigabytes | lives with a tab opening | yes / yes | 100 lines or more, a page to host | tabs, popup blocking, the other site can be cleared too |
| 7. A second script | yes | 64 MB more, only if it never runs on SudokuPad | installs it and opens its page | yes / not needed | a whole script | on the same page it shares the 64 MiB (measured) |
| 8. The "Dynamic" setting | yes | 80 MB seen | changes an Advanced setting | yes / not needed | none | another script's store read as empty (measured) |
| 9. An iframe of another site (IndexedDB, OPFS, Cache API) | **no** | gigabytes | nothing | - | - | cleared with the page's site |
| 10. Tampermonkey's sync or backup | backup yes | - | manual export | yes / yes | none | adds no room; sync sends no stored values |
| 11. `GM_cookie` | on another domain | kilobytes | nothing | - | - | too small, and sent to that site |

Notes on the rows:

- **3 and 4, measured** on the 163 replays: against SudokuPad's `data`, `deflate-raw` as base64 is 0.80, with the times in their own list 0.75, and without
  times 0.45. Compressing the saved text as it is gains nothing (1.00), because it is base64 already. Denser text does not help much: the limit counts UTF-8 bytes,
  so packing 15 bits into a wide character costs 3 bytes; base91 would gain about 8% on base64 (computed). Chrome's `CompressionStream` has no Brotli or
  Zstandard (MDN's browser-compat-data; the Chromium run refused both).
- **5, read**: `showDirectoryPicker` needs a click, and MDN's compat data lists Chrome 86 and no Firefox. A folder handle is kept in the
  origin's IndexedDB (<https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api>), here sudokupad.app's, so clearing the site means picking
  the folder again. `GM_setValue` keeps JSON, so it cannot hold the handle (inferred). Not run.
- **6**: the only site at hand with no server is the scripts' GitHub Pages site. As a page of its own its storage is first-party, and Chrome allows an origin 60% of the disk (MDN,
  Storage quotas and eviction criteria). Not run. Logic Masters, where the script also runs, would hold it with no new page, but only when the user happens to visit.
- **9, read**: Chrome and Firefox both keep an embedded site's storage apart per top-level site
  (<https://privacysandbox.google.com/cookies/storage-partitioning>, MDN State Partitioning). Chromium's `browsing_data_filter_builder.h` says a deletion by default
  removes "the origin and everything embedded on it"; Firefox's `ClearDataService.sys.mjs` clears third-party storage partitioned under the site. Not run through either browser's own dialog.
- **2**: `GM_download`'s documentation says the file ending must be on the user's allowed list, and Tampermonkey 5.5.0 asks for a downloads permission, so a plain
  Blob link is simpler. SudokuPad's own "Download All Replays" covers only what its store still holds.
- **10, read**: in `background.js` a sync writes `setSource` and `setMeta` only; the zip export can include storage (changelog 3.8).
- Also looked at: `GM_saveTab` (lasts as long as the tab), `GM_getResourceText` (read only), Tampermonkey 5.6's script-to-script messages (beta;
  documented as best effort, both ends must be running).

## Recommendation

1. **The budget**, with the pictures. Add up the stored lengths when the page loads; over 40 MB, drop pictures oldest first, then progress texts of solved puzzles
   oldest first. The total leaves about 24 MB for other people's scripts.
2. **The export file** only if someone reaches the budget and wants the old replays.
3. Leave compression, folders and other sites alone: each costs more code than the budget and none removes the need for it.

A user already over the limit in Chrome cannot be helped by the script, because it does not run. Tampermonkey's Utilities export still worked for the reporter of #1787, and
the "Dynamic" setting should let the script run once to prune (inferred from the 80 MB run).

## Not verified

Chrome on Windows and stock Firefox; disk bytes written per save; whether the "Dynamic" setting loses values or only hides them; options 2, 5 and 6 in a browser;
Firefox past 240 MB; real sizes of Chris's own solves.

## Running the probes

`node docs/research/tooling/progress-backup-shared-limit-probe.mjs <steps>` (`LIVE_BROWSER=firefox` for Firefox; its header lists the steps). Runs:
`A40 save B40`; `A5 save A15 save A30 save`; `dynamic A40 save B40 A40`; `dynamic B40 wait wait A40 wait B40 wait A80 wait`; `dynamic B5 A5 wait B5`; Firefox `A40 B40 A60 A100`.
`node docs/research/tooling/progress-backup-size-measure.mjs <folder of .replay files>` prints the sizes; the folder is yours to fill.
