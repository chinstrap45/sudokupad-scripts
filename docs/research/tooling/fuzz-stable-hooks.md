# Would stable `data-role` hooks have spared feature PRs their fuzz edits? (2026-12-19, #1751)

Asked by #1740 (Q1, option D); the ruling to measure first is in `docs/research/tooling/test-cost-1740.md` § Rulings. Research
only: no code was changed.

**Answer: no.** None of the 41 commits read would have gone without its `live/fuzz/` edit. 3 of them held a few lines a hook
would have saved, inside a diff that a behaviour change forced anyway.

## Method

Each commit's `git show <sha> -- live/fuzz` diff was read; for the long ones (sweeps, `4b946ef7`, `6e4a4893`) only the
changed lines that name a selector, a label or an import, so their class (c) is judged from those and the subject.

- **First sample:** the 16 commits `test-cost-1740.md` lists (10 feature PRs, the type check, five sweeps), 2026-12-02 to
  2026-12-11.
- **Second sample:** the 30 days before 2026-12-01. `live/fuzz/` began on 2026-11-08, so it covers 23 days. It takes every
  commit that touched `live/fuzz/` while doing other work (a script change, a sweep, CI or docs): 25 commits. Left out, as in
  the first sample: commits whose own job was the fuzz, `133bc7f6` (a fuzz smoke repair after UI Tweaks stopped saving default
  keys, which is behaviour) among them.
- The first sample is that note's list, not every commit since 12-01. It misses one that did other work, `5f24d5c2` (the
  `dev`/`main` split: one comment string in `pr-verdict.mjs`, class (c)); it is not in the counts.
- Commits after the history that note read (`6bb2c0e0`) are in neither sample.

**Classes.** (a) a selector or label followed a rename, which a kept `data-role` hook would have avoided. (b) behaviour
changed, so the fuzz had to change anyway (a comment or a new test that follows the behaviour counts here). (c) a type, sweep
or refactor edit, or one unrelated to either. A commit gets one class, the one that forced the edit; "(a) lines" marks a (b)
commit that also held rename lines.

## First sample

| Commit | Date | Class | Evidence from the `live/fuzz/` diff |
|---|---|---|---|
| `6e4a4893` | 12-02 | c | Sweep: `act-where-it-is.mjs` and `visible-point.mjs` removed, `reach.mjs` added. |
| `eaccac6a` | 12-02 | c | Sweep: local names `item` became `entry` and `note`. |
| `ca620144` | 12-03 | c | Sweep: one test follows `limitFromBox`'s new second argument. |
| `0b6e5f03` | 12-03 | c | Sweep: test assertions tightened, two tests cut. |
| `d6ed3ca7` | 12-03 | c | Sweep: comments removed. |
| `b7258c1d` | 12-03 | b | The error log links now hide on an empty log, so the action and its expected answers changed. |
| `4b946ef7` | 12-04 | c | Type check: JSDoc casts and annotations. |
| `e97ecbfe` | 12-05 | b | `undo-to-start` now allows the givens' opening colors. |
| `e2e8bea2` | 12-05 | b | Comment only: the profile limit rose to 20, the fuzz's bound stayed at 6. |
| `9bc3a817` | 12-05 | b | The paste error's message changed, and a test matches that text. No element is involved. |
| `f2a6e966` | 12-05 | b, (a) lines | A grayed A button needs a drag instead of a click. Also `button:has-text("f+")` became an `aria-label` selector. |
| `f7116069` | 12-05 | b | The new default layout put a nudged note's handle over a button (PR #1534), so `reach.mjs` learned to clear it. |
| `8188668f` | 12-06 | b | A refused value is now explained in a new element under its box, which the action also waits for. |
| `fb1b7315` | 12-06 | b | Comments and a test name: notes now follow Undo. |
| `90c9f4d4` | 12-10 | b, (a) lines | The Digit mode and its pulldown went. Also the button-title pattern and the step labels followed the new name. |
| `fec0132c` | 12-11 | b | A pasted mode is now ignored, so two tests expect other results. |

## Second sample

| Commit | Date | Class | Evidence from the `live/fuzz/` diff |
|---|---|---|---|
| `7fc716e3` | 11-08 | c | A test follows a workflow file's key, `TITLE:` to `title:`. |
| `f8d4b864` | 11-09 | c | Audit: plant source strings and a lib loader follow refactored code. |
| `f34168d5` | 11-09 | c | Audit: helpers moved to `board.mjs` and `session.mjs`. |
| `2341bc39` | 11-09 | c | Draw Tool renamed: file paths, export names and the tool id. No hook covers these. |
| `41119f25` | 11-09 | c | The fuzz's own step name `note transparency` became `note opacity`. No selector changed. |
| `d7eb56b6` | 11-13 | b | A regression test for a new fix (a popup menu press opens no note). |
| `5d8e3c4c` | 11-14 | c | Spec refactor: each action kind declares its scripts; dialog helpers moved. |
| `412197cd` | 11-14 | c | Test rewrite: one assertion widened. |
| `f5ca2ce9` | 11-14 | c | Comments cut. |
| `6b97a35d` | 11-17 | b, (a) lines | Refused limits, an in-dialog restore question, another swatch order. Also the `OK` button became `Delete`, and the title read `Color by digit` became `Color by Digit`. |
| `07896a71` | 11-21 | c | Plant source strings follow refactored code. |
| `4b1d33f3` | 11-21 | c | One comment's file path. |
| `f36cedb4` | 11-21 | c | An exported constant renamed, `NUDGE_REPEAT_MS` to `HELD_REPEAT_MS`. |
| `9f469a71` | 11-21 | c | Audit spec: test harness and report parsing. |
| `c04951d1` | 11-21 | b | The fuzz clears a note off the second point it presses on a button. |
| `267ffcb8` | 11-21 | c | CI: adds `pr-verdict.mjs`. |
| `b5521f47` | 11-21 | c | Tests moved in as old end-to-end tests were retired. |
| `1587954c` | 11-21 | b | A regression test for a new fix (reload after Restart and Undo). |
| `beaeaaf9` | 11-22 | c | Wording sweep: a test's sample notice text. |
| `7a58af55` | 11-22 | c | Siblings refactor: plant source strings and comments. |
| `a901d8fd` | 11-22 | c | Audit: helpers and imports moved. |
| `e5ecbc55` | 11-22 | c | Docs moved: paths in comments. |
| `0b9f9f86` | 11-25 | b | The color mode became checkboxes, so saved values and plants changed. |
| `9691fec0` | 11-26 | b | A regression test for a new fix (controls column after a shrink). |
| `23ff4717` | 11-28 | b | A new script: a new plant and counts that no longer say six. |

## Counts

| Sample | Commits | (a) | (b) | (c) | (b) with (a) lines |
|---|---|---|---|---|---|
| 12-02 to 12-11 | 16 | 0 | 10 | 6 | 2 |
| 11-08 to 11-30 | 25 | 0 | 7 | 18 | 1 |
| Total | 41 | 0 | 17 | 24 | 3 |

The (a) lines are a handful: an `f+` text selector, two button-title patterns, one `OK` button, and step labels, which are the
fuzz's own words and which no hook touches.

## The size of the move

**`actions.mjs` holds no element selector.** It names `env` methods and its own step labels. The selectors are in `fuzz.mjs`,
`page-state.mjs` and, for most, constants imported from the live fixtures (`live/*/*-fixtures.mjs`, `scripts.mjs`,
`board.mjs`, `settings.mjs`, `pen.mjs`), which the other live tests share. So a renamed id or class is already often a fixture
edit and no `live/fuzz/` edit at all. Moving only `actions.mjs` and `page-state.mjs` would change little.

Of the two files the question names, that leaves `page-state.mjs`: 7 selectors in two scripts (6 of Text Anywhere's, and
`#control-colorbydigit`), all imported constants.

The full move, counted by hand on `d4dbd2d7` over what `fuzz.mjs`, `page-state.mjs` and `reach.mjs` reach. These are script-made
elements named by id or class; SudokuPad's own elements cannot take a hook from us, and selectors already on a `data-*`
attribute need none.

| Script | Selectors | Which |
|---|---|---|
| Text Anywhere | 17 | `#text-anywhere-layer`, `-dialog`, `-opacity`, `-size`; classes `-background`, `-hide-all`, `-clear`, `-picker`, `-settings`, `-text`, `-textbox`, `-text-bg`, `-check`, `-resize`, `-selected`, `-selection`, `-nudging` |
| Pen Tool Extras | 6 | `-thickness`, `-opacity`, `-settings`, `-picker`, `-editor`, `-page` |
| Auto Rules Resizer | 4 (+1 by `aria-label`) | the font bar, the two drag corners as one pattern, max width, max height; the two A buttons |
| Auto Color Cells | 3 | `#control-colorbydigit`, `#color-by-digit-editor`, `#color-by-digit-menu` |
| Dark Page | 1 | `#dark-page-input` |
| UI Tweaks | 1 | `#ui-tweaks-dialog` |

**32 id or class selectors, and one label selector, in six scripts.** All six would gain attributes in `src/`.

**Estimated, not measured:** about 40 attribute lines in `src/`, about 33 constant lines in the fixtures and the fuzz, six
version raises and rebuilt files, in one heavy-tier PR (one worker session with its review). The classes and ids stay, since
the scripts' CSS and code use them, so each hooked element would carry two names, and nothing would keep a new selector on the
hook without one more test.

Hooks would also not cover what a player reads and the fuzz matches: dialog buttons by their words (`dialogButton`), a settings
dialog by its script's name (`openScriptDialog`), and Auto Color Cells' mode read from the button's title.

## Recommendation

**Do not make the move.** Cost of this: nothing now, and on the sample's rate about one commit in 14 keeps a line or two of
rename work in `live/fuzz/`, inside an edit it was making anyway. The move would cost the PR above and would have saved no
commit its fuzz edit.

The cheaper habit is the one already in the code: put a new fuzz selector in the script's fixtures file, so a rename is one
edit there.
