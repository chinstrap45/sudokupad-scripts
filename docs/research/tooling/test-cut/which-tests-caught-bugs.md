# Which tests caught real bugs, and which only cost time

Evidence for the test cut (#2014). Read 2026-12-24 on `dev` at e57c51a9. Nothing was run or changed.
"Confirmed" means read in an issue, PR, log or ledger row. "Inferred" is marked.

## Bottom line

1. **Browser tests found nearly all the script faults that tests are recorded as finding.** Of the 125 bug issues that were real
   script faults, 30 came from tests: 8 from the nightly, 10 from the fuzz, 12 from writing a new live test or first running the
   suite in Firefox. No bug issue credits a unit test. The other 95 came from people, audits and reviews.
2. **Most red results were not script faults.** Nightly: 8 of 28 issues led to one (6 distinct faults). Fuzz: 10 of 49 (8 distinct).
   The 12 issues filed because an existing live test failed in a worker's run: 0 of 12.
3. **The files with proof are few.** Section 3 names them. Most other live files have no recorded catch. That is not proof they are
   worthless: the record misses most of what workers see (section 5).
4. **Conventions, docs and type-check tests are what workers hit most.** They were red in many more full `npm test` runs than script unit
   tests were, and GitHub's CI has no red run whose cause was a wrong script behaviour.
5. **At least one real nightly alarm was dismissed.** #1631 (a Tampermonkey 30-second timeout) was closed as a one-off, then #1641 traced
   that failure to a real fault. #1505 was probably the same. So "only false alarms" is weak when the cause was never found.

## 1. How the 218 bug issues were found

I sorted all 218 by reading the body, and the closing comment or PR for all nightly and fuzz issues. For the other rows, whether an
issue was a script fault is mostly my reading of its body (inferred). That column includes wrong looks and small behaviour gaps.

| Source | Issues | Real script faults | Test, harness or fuzz at fault | Other |
|---|---|---|---|---|
| Chris (or a tester) using the scripts | 37 | 31 | 1 | 5 site or pictures |
| Audits, consistency surveys, code reading, retests | 54 | 43 | 5 | 6 tooling |
| Speed measurements with Chris | 4 | 4 | 0 | 0 |
| Review of a PR | 9 | 9 | 0 | 0 |
| A worker or agent saw it on screen (not a test) | 12 | 8 | 0 | 4 tools, docs, SudokuPad |
| A new live test being written, or the first Firefox run | 13 | 12 | 1 | 0 |
| Nightly watch (live suite and Tampermonkey), with follow-ups | 28 | 8 (6 distinct) | 17 | 2 GitHub, 1 open |
| Fuzz (nightly, pull request, by hand) | 49 | 10 (8 distinct) | 31 | 2 SudokuPad, 4 infrastructure or tools, 2 open |
| A worker's run of an existing live test | 12 | 0 | 12 | 0 |
| **Total** | **218** | **125** | **67** | **26** |

"Approved by Chris" was not counted as Chris finding it. #737 (Chris) was closed as never reproduced.

**Nightly, real script faults (confirmed):**

| Issue | Fault | Test that caught it |
|---|---|---|
| #735 | Pen panel lost its tray end when both sliders are hidden (one check of about ten) | `pen-tool-extras-panel-layout.live.mjs` |
| #1179 | UI Tweaks' right-drag limit turned off when Large Puzzle loads late | Tampermonkey test |
| #1320 | Puzzle Preview showed a picture before its cache was saved | `logic-masters-puzzle-preview.live.mjs` |
| #1641 | Every script quit silently if Tampermonkey ran it before SudokuPad | Tampermonkey test |
| #1660 | Dark Page's white first frame on SudokuPad 0.620.0 (its other red check was the test's fault) | `dark-page.live.mjs` |
| #1837, #1908, #1909 | A removed puzzle comes back after a late Start Puzzle | `puzzle-history.live.mjs` |

- #1837's own red checks were mostly timing in the tests; the script fault came out while fixing them. #1909's later red checks (12-24)
  were Firefox layout and timing; its triage says none is a script doing the wrong thing to a board.
- SudokuPad's own change was a cause twice: #1660 (0.620.0), and a font it dropped that broke a UI Tweaks check (PR #1841).
- **Nightly, not a script fault:** #437, #441, #1013, #1059, #1211, #1269, #1314, #1315, #1322, #1504, #1505, #1518, #1549, #1567, #1614,
  #1624, #1631. GitHub outage or setup: #520, #820. Open: #1836. #1013 and #1549 were closed because they stopped, with no cause proven.
- #1641's brief names #1631 as the same failure. **Inferred:** #1059 and #1505 show the same 30-second symptom, so they were probably real too.
  The table still counts all three as test faults.
- 25 of 46 scheduled nights were red. 6 of those nights held a confirmed script fault. Up to 4 more (11-20, 12-04, 12-10, 12-11) show
  #1641's symptom.

**Fuzz, real script faults (confirmed):** #829, #899, #1011, #1015, #1061, #1189 (with #1213), #1308, #1545 (with #1551).
- #899, #1015 and #1189 are one kind of fault: Auto Rules Resizer pushing the controls off the window.
- The nightly fuzz found #899, #1015, #1061, #1189, #1213 and #1551. The others came from pull-request or hand runs.
- The repo's own count (`docs/research/tooling/test-cost-1740.md`, 5 of 33) covers fewer issues. My count adds #829, #1011, #1015, #1545.
- The last new fault was #1545/#1551, on 2026-12-05. Every fuzz issue resolved since was the fuzz's own rule or harness.
- 20 of 52 nightly fuzz runs were red, and 20 of 463 pull-request fuzz runs.

## 2. By kind of test

Lines are `wc -l` today; seconds are from `live/file-seconds.json` (#2011). Kinds are split by file name, so edges are approximate.

| Kind | Files | Lines | Seconds | Real faults known | False alarms known |
|---|---|---|---|---|---|
| Per-script live | 128 | 32,857 | 2,713 | #735, #1320, #1660, #1908; Firefox #1810, #1811, #1813; workers' runs below | #126, #387, #415, #437, #441, #647, #774, #1087, #1567, #1758, #1837 and more |
| Settings-dialog live | 8 | 1,235 | 509 | #1814 (Firefox), #1248 (5 scripts at once), Dark Page swatches (12-06) | #884, part of #1909, two reds on 12-13 |
| Attack live | 14 | 3,099 | 364 | #606, #608, #633, #634, #636; #1812 (Firefox) | attack 78 in 7 red watch runs (#1031, #1211, #1269); #644, #1592, #1594, #1614 |
| Other cross-script live | 5 | 301 | 46 | `startup`: a pen panel fault at two injection times (PR #76, before today's file) | none found |
| Harness, site, picture live | 10 | 1,095 | 162 | none found | #645, #1218, #1315, #1504, #1559, slideshow timeout (12-24) |
| Tampermonkey | 5 | 955 | not known | #1179, #1641 | #1322, #1624 |
| Fuzz engine and smoke | 34 | 5,628 | 25 (part) | 8 distinct (section 1) | 31 issues |
| Fuzz's own unit tests | 21 | 4,819 | not known | none in a script | plants tests go red when script text moves |
| Script unit tests | 35 | 13,387 | not known | none in the issues; a stale `VERSION` constant (12-04) | broken by most intended changes (section 4) |
| `lib/` unit tests | 32 | 5,286 | not known | none in the issues | few seen |
| Live harness unit tests | 14 | 2,960 | not known | none in a script | few seen |
| Live helpers (not tests) | 34 | 4,351 | - | - | - |
| Repo tooling, docs, conventions, site | 36 + helpers | 4,809 | not known | a homepage card that disagreed with its script; name clashes in the built file (12-16, 12-20) | see CI below |

**Regressions caught in a worker's run before merge (confirmed in PR text or a session transcript).** None has an issue:
- `ui-tweaks-right-drag.live.mjs`: a notice bar covered the dialog's Cancel button (spec #1650, 12-13), and an early fix for #1179 delayed
  the settings entry (PR #1222).
- `pen-tool-extras-guard.live.mjs`, or the failsafe file before it: line erase switched off when it should stay on (PR #1236).
- A live test (file not named): the pen message covered the settings entries (PR #1485).
- Adjustable Grid Labels' hover test: leftover drawing definitions with 4 sides (PR #1305).
- The shared dialog layout test: Dark Page's new swatches had a 1 px control and no label (12-06). Most likely
  `settings-controls.live.mjs` (inferred from its test names).

**Local logs.** 32 kept logs of this repo's own jobs hold a failing check (35, less 3 that were planted or red on purpose). My filter counts
any log that names a live file, so it is wider than "about 10".

| Cause | Logs | Which |
|---|---|---|
| Flaky or faulty test | 14 | 8 are one welcome-bar test (#1758: it pressed Escape before SudokuPad's opening timer) |
| Intended change, or work half done | 9 | `live-1625`, `live-1639`, `seam-1644b`, `live-changed-spec-1650b`, `impl1730-marks`, `acc-live-1703`, `t1709b`, `t1709d`, `seam-1993-unit` |
| Version line behind the base | 4 | `seam-1770`, `merge-seam-ss-1781`, `spec-1761-test`, `seam-1909b` |
| Firefox layout, timing or stopped files | 4 | `full-ff-1791`, `ff-final2-1791`, `ff-1909`, `ff-1909b` |
| Odd environment | 1 | `crap-audit-sudokupad-2` |

- No kept log shows a finished change breaking a script. `full-ff2-1791` (attack 59, Tab in Firefox) is counted as flaky or faulty, but I did
  not confirm its cause. The reasons for `acc-live-1703`, `seam-1847` and `seam-1993` are also inferred.

**GitHub CI: 28 red runs of about 2,100, none for wrong script behaviour.**

| Reason | Runs |
|---|---|
| Wording, paths, names, glossary, site text, changelog line | 13 |
| Broken workflow file | 6 |
| Deliberate probes | 3 |
| Unfinished work pushed on purpose | 2 |
| Frozen handover file changed | 2 |
| Version not raised; `look.test.mjs` (reason not read) | 1 each |

**Ledger of deliberate breaks** (11,345 rows for this repo, 11,113 with a known result after corrections):
- 9,561 went red and 1,552 went unnoticed (14%). Workers' own breaks: 4% unnoticed. Reviewers': 17%. Breaks at a call site: 30%.
- So a review often found a test that could not fail. Most of the 67 worker greens with a recorded outcome led to a better or rewritten test (46).
- Only about 3,400 reds name the failing test, all from ticket 1113 on. I matched about 2,500 of them to a file by name.
- 1,187 of the 3,838 breaks with a known target (31%) were in the harness, fuzz, tooling, docs or site, not in a script or `lib/`.
- A red here proves the test can fail for that break. It does not show the break was likely, or that no other test would catch it.

## 3. Proven valuable: do not cut without an exact replacement

The proof is for the named check, not for every line of the file.

| File | Lines | Seconds | Proof |
|---|---|---|---|
| `live/tampermonkey/install.tampermonkey.mjs` | 135 | nightly | #1179, #1641: nothing else runs real Tampermonkey |
| `live/startup.live.mjs` | 79 | 21 | now holds #1641's check; startup timing also broke in PR #76 |
| `live/dark-page/dark-page.live.mjs` (first-frame checks) | 788 | 53 | #1660 |
| `live/puzzle-history/puzzle-history.live.mjs` (removal checks) | 1,616 | 99 | #1908 |
| `live/logic-masters-puzzle-preview/…live.mjs` (second-load cache) | 438 | 246 | #1320 |
| `live/pen-tool-extras/pen-tool-extras-panel-layout.live.mjs` (tray) | 220 | 8 | #735; `lib/panel.test.js` now also has a case |
| `live/ui-tweaks/ui-tweaks-right-drag.live.mjs` (no Large Puzzle) | 158 | 14 | covered Cancel button (12-13); PR #1222 |
| `live/pen-tool-extras/pen-tool-extras-guard.live.mjs` | 354 | 51 | PR #1236 |
| `live/attacks-sudokupad.live.mjs` (49, 50) | 216 | 16 | #606 |
| `live/attacks-puzzle-shapes.live.mjs` (68, fog) | 202 | 23 | #633 |
| `live/attacks-storage.live.mjs` (73) | 172 | 46 | #634 |
| `live/attacks-input.live.mjs` (71) | 229 | 23 | #636 |
| `live/text-anywhere/text-anywhere-attack-gestures.live.mjs` (11, 12, 17) | 323 | 34 | #608, #1812; holds #1308's regression case |
| `live/dialog-overlay-press.live.mjs` | 35 | 19 | #1248: red for five scripts when written |
| `live/settings-footer.live.mjs` (Tab at 1024x220) | 173 | 165 | #1814; slow for one catch |
| `live/settings-controls.live.mjs` | 160 | 20 | Dark Page swatches (file inferred) |
| `live/text-anywhere/text-anywhere-note-undo.live.mjs` | 165 | 17 | #1811 in Firefox |
| `live/ui-tweaks/ui-tweaks-marks.live.mjs` (center-mark caps) | 1,002 | 90 | #1813 in Firefox |
| Adjustable Grid Labels' `reach` and `band` files | 483 | 70 | #1810 in Firefox (4 sides, art past the grid) |
| The fuzz (`live/fuzz/`, engine and rules) | 5,628 | nightly | 8 distinct faults, none new since 12-05 |

These files hold the regression case for a fuzz-found fault, so keep that case: `auto-rules-resizer.live.mjs` (#899, #1015),
`test/auto-rules-resizer.test.js` (#1189), `text-anywhere-box` and `-page` (#1061), `text-anywhere-controls-space` (#829),
and `auto-color-cells-undo` (#1011 by the ticket's named seam, #1545).

## 4. Only false alarms on record, or edited with every intended change

**Only false alarms on record (confirmed; most were later fixed):**
- Attack 78's time budget and size (`attacks-display.live.mjs`): 7 red watch runs, no script fault. Attack 76 in the same file: one red, no cause found.
- `look-picture.live.mjs`: red on 11-29 and 12-04, and in a local run on 12-20. All were the test or harness.
- `error-log.live.mjs` (72 s): #645 and #1218, both the test. `harness-fresh-pages.live.mjs`: #1559.
- `adjustable-grid-labels-off-button.live.mjs`: four red nights (12-05, 12-06, 12-08, 12-13). #1567 and #1660 blamed the test's planted fault.
- `auto-rules-resizer-welcome-bar.live.mjs`: #1758 only.
- Attacks 19 to 48 (`text-anywhere-attacks`, `pen-tool-extras-attacks`, `auto-color-cells-attacks`): none found a fault when written
  (PRs #604 and #613). Later, 21c was one of three red checks for #1811, which `note-undo` also showed.

**Edited most often.** Share of the script's later commits that changed existing lines in the file (mass edits left out):

| File | Edited | Share |
|---|---|---|
| `test/pen-tool-extras.test.js` | 76 of 132 | 58% |
| `test/auto-color-cells.test.js` | 65 of 119 | 55% |
| `live/ui-tweaks/ui-tweaks-marks.live.mjs` | 14 of 26 | 54% |
| `test/adjustable-grid-labels.test.js` | 21 of 49 | 43% |
| `test/text-anywhere.test.js` | 61 of 154 | 40% |
| `test/ui-tweaks.test.js`, `dark-page`, `auto-rules-resizer` | 67 of 182 | 36 to 38% |

- On average, script unit tests were edited in 20% of their script's commits, per-script live files in 6%, attack files in 3%.
- `test/site.test.js` changed in 184 commits, the most of any test. The repo's own study found one defect caught in 147 of them.
- High edit rates partly reflect one big file per script. They show upkeep, not that the file is useless.
- **Flaky fixes:** no file stands out by commit subject. The repeats are by check: attack 78, the off-button plant, attacks 12 and 12c,
  the welcome bar, the look picture.

## 5. What this cannot show

- **The blind spot is large.** The bug list and logs hold 32 red runs. Session transcripts since 2026-11-09 hold 298 full `npm test` or live
  runs with a failure mark in the output and no sign of a planted fault. About 41 named no failing test (usually the standing `todo` for #606),
  leaving about 257. So the kept logs show roughly one red full run in eight.
- Counting single-file runs too, about 1,990 red results look unplanted. Many are tests written first and seen red on purpose, so that is a ceiling.
- **What those hidden reds were (from test names, 211 `npm test` runs; a run can count twice):** conventions and docs 48, type check 37,
  since-deleted spec tests 34, script unit tests 32, site 20, fuzz's own tests 13, version line 12, `lib/` 7, harness 6, unplaced 41.
- I read the agent's next message for 46 red live runs and a random 60 of all 298. Most were expected changes, stale stand-ins, wording, paths
  or flakes. A few were real regressions (section 2). I did not count them exactly, and the next message often gives no cause.
- So "no recorded catch" is weak evidence for script unit tests and per-script live files. It is stronger for the nightly, the fuzz
  and GitHub CI, because each of those leaves a record every time.
- A test can also stop a fault by making the author think, or by being the only written rule. No record shows that.
- A shipped fault that Chris or an audit found is one no test caught. I did not check, for each, whether a test nearby should have.
- Firefox faults came from one switch-on, so those files are proven for a new browser, not for day-to-day changes.
- Lines and seconds are not evidence of value. A cut chosen by them should still keep the checks in section 3.
