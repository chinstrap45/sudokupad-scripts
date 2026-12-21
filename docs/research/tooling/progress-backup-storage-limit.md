# How much can one script keep with `GM_setValue`? (2026-12-15, #1693)

## Verdict

About **64 MB** in all. At 66 MB (20,000- or 60,000-character values) every value reads back and the script starts. A step later (68 MB
at 20,000, 72 MB at 60,000) the next page load **does not run the script at all**: nothing is reported as an error where it wrote,
and the script cannot read, restore or prune what it holds. The limit follows bytes, not the number of values.

The cause (checked 2026-12-21, `docs/research/tooling/progress-backup-more-storage.md`): Tampermonkey sends the page one message with every
script that runs there and all their stored values, and Chrome limits one extension message to 64 MiB. So the 64 MB is **shared by all of the
page's scripts**, and past it none of them runs, not only this one. Firefox ran with 240 MB.

Progress Backup sets no cap (Chris, 2026-12-15). A cap, when added, must hold the total well under 64 MB.

| One saved progress | Puzzles that fit |
| --- | --- |
| 1,000 characters (a synthetic full solve) | about 60,000 (extrapolated) |
| 20,000 characters | about 3,300 |

The synthetic solve (81 cells, four centre marks and a digit each, 700 actions, typed as fast as the page takes them) saved 1,017
characters. A real solve has more actions, so it is larger: posted solves by an ordinary solver average 5,400 characters, about 11,700 puzzles
(measured 2026-12-21, same note).

## Time under the limit

| Stored | Page load until the script runs | Reading every value |
| --- | --- | --- |
| 1 to 8 MB | 0.2 to 0.5 s | 6 to 50 ms |
| 40 MB | 0.9 s | 40 ms |
| 60 MB | 1.3 s | 20 ms |

A write costs the page about 0.3 ms a value of 20,000 characters. Tampermonkey then stores the whole store again: 0.3 s at 5 MB, 1.7 s at 50 MB
(2026-12-21).

## How it was taken

`node docs/research/tooling/progress-backup-storage-probe.mjs <puzzles per batch> <batches> [characters]`: a real Tampermonkey in
Playwright's Chromium (WSL2, 32 cores), a probe script writing `{ v, data: { text, time } }` values in batches, a fresh page after each
batch reading every one back. Runs: 1000 x 8 at 1,017 characters; 200 x 20 at 20,000; 100 x 16 at 60,000. Not run: Windows,
another userscript manager.
