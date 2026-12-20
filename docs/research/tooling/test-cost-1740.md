# What the fuzz, the site test and `.audit-ignore.md` cost and catch (2026-12-15, #1740)

Measured for #1740, which an outside review (Gemini, 2026-12-15) filed: is `live/fuzz/`, `test/site.test.js` and
`.audit-ignore.md` worth its upkeep? Figures are from git history at `6bb2c0e0`, the tracker and GitHub Actions. Where a
figure is an estimate it says so.

## Size

- `live/fuzz/`: 50 files, 9,478 lines. About 1,000 of them are measurement tools (`plants*`, `mutants*`), 164 the
  per-PR verdict script, plus `.github/workflows/fuzz-pr.yml` (127). The rest is the hunt (actions, rules, engine,
  reach) and its tests.
- `test/site.test.js`: 942 lines against ~860 lines of `site/` html, css and js.
- `.audit-ignore.md`: 531 lines, 79 sections; 39 commits since 2026-11-04.

## The fuzz

**Findings.** 33 failure reports (21 filed by the nightly, 12 by hand from fuzz runs), classified by each fix's file list:

| Class | Count | Issues |
|---|---|---|
| Real script bug | 5 | #899, #1061, #1189, #1308, #1551 |
| The fuzz's own rule or harness was wrong | 22 | #668, #902, #943, #1058, #1143, #1568, #1642; #880, #888, #908, #944, #1007, #1054, #1060, #1062, #1067, #1068, #1187, #1188, #1213, #1429, #1613 |
| SudokuPad or GitHub | 4 | #731, #743, #821, #1212 |
| Open | 2 | #1609, #1643 (30 s waits on a loaded runner) |

Of the five script bugs, #1551 had already been found by hand (#1545), and #899 and #1189 are one Auto Rules Resizer
layout bug class found twice. No user had reported the other three. The last real bug it found was #1551, on 2026-12-05;
everything since is rule or harness work.

**The PR fuzz.** 200 runs: 189 passed, 5 failed, 6 cancelled. None of the 5 reds was a bug the PR itself brought: 3 were
the real bugs above, already on `main` (#1308, #1551 twice), and 2 were noise or not read.

**Catch rate.** 22 of 135 fuzzed mutants (16%, #723, 2026-11-10); hand-planted bugs 38 to 41 of 60 hunts (#727).
`docs/research/tooling/fuzz-planted-bugs.md` has the runs.

**Cost.**
- 95 commits touched `live/fuzz/` (21% of 448 since 2026-11-08; 23 of 154, 15%, since 2026-12-01).
- Growth has flattened: +5,211 lines in week 46, about +50 net in week 50.
- Since 2026-12-01, 10 feature PRs also had to change `live/fuzz/`, because the actions and rules name the scripts' UI:
  `fec0132c`, `90c9f4d4`, `fb1b7315`, `8188668f`, `f7116069`, `f2a6e966`, `9bc3a817`, `e2e8bea2`, `e97ecbfe`, `b7258c1d`. So did
  the type check (`4b946ef7`) and five sweep commits (`d6ed3ca7`, `0b6e5f03`, `ca620144`, `eaccac6a`, `6e4a4893`).
- CI minutes are free (public repo): the PR fuzz used 1,957 minutes over 200 runs (median 5.8), the nightly 1,286 over 42
  (median 31), 18 of those 42 red.

## The site test

- **Caught:** one defect in 147 commits, a homepage card that disagreed with its script's `@description` (CI run
  45240497525, 2026-11-23, reverted by `7cd0e458`). Nothing found shows it catching a broken install link, a missing
  page or a wrong prod or dev link.
- **Upkeep:** 285 commits changed `site/`; 135 of them (47%) also had to change `site.test.js`. About 130 of its 147
  commits are that upkeep, and about 15 added a rule (estimate from subjects). 75 agent sessions saw it fail.
- **What it holds** (line counts approximate):

  | Group | Lines | Kind |
  |---|---|---|
  | Install links, prod and dev links, redirects | ~150 | structural |
  | Pictures and slideshows | ~330 | mostly structural |
  | Meta, titles, fonts | ~70 | structural |
  | `@description` and README rows agree with the site | ~60 | structural |
  | Pages workflow | ~20 | structural |
  | Exact wording (troubleshooting text, card lines, "never says middle button") | ~480 | wording pins |

## `.audit-ignore.md`

- Every audit skill reads it, and `all-audits` passes it into each audit prompt. Only entries with a `- match:` line are
  filtered by code; the rest are prose the model must honour.
- **It works:** #831 reported 283 findings suppressed, and #1716 and #1717 dropped already-ruled findings by it. No audit
  read re-raised an ignored finding.
- **Stale entries:** #1714 found 2. A sample of 15 sections found 1 partly stale.

## Rulings (Chris, 2026-12-15)

- The nightly fuzz keeps growing, measured by its mutant score: each new action or rule names the mutants it newly
  catches (`live/README.md` § Measuring the fuzz: mutants). A freeze was proposed and turned down.
- The 16% is stale: it predates #926, #935 and #936, which each went after a class of its misses. The sweep runs again on
  GitHub Actions for a fresh baseline, then monthly, with planted bugs as the check that the fuzz still works.
- First score work: mark mutants no player could see and leave them out of the score; go after boundary flips.
- The nightly skips nights when nothing it tests changed. Stable `data-role` hooks for the actions are measured first
  (measured: `docs/research/tooling/fuzz-stable-hooks.md`).
- The PR fuzz hunt goes; its smoke run for a fuzz change stays.
- The site test loses its exact-wording pins and keeps its structural checks and its "never says X" pins.
- `.audit-ignore.md` stays as it is.
