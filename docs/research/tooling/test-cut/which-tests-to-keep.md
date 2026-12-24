# Which tests deserve to exist: outside evidence and a rubric (2026-12-24)

Tags: **[S]** a source says it. **[I]** my inference. **[S+I]** a source gives the principle, I applied it to this case.
Bracketed numbers are the source list at the end, which says how much of each source was read.

## 1. The rubric (one test file, a few minutes)

Split the file into *checks* (one behaviour with its expected result), not `test()` calls. Ask in order; stop at the first verdict.

| # | Question about the check | If so | Tag |
| --- | --- | --- | --- |
| 0 | Is it on the never-delete list below? | **Keep.** It can still move into a table or a cheaper layer once question 4's break check passes | [S+I] 5, 8, 15 |
| 1 | Is the thing it tests gone (code, feature, frozen migration)? | **Delete** | [S] 91.4% of deleted tests in six Java projects were this kind [17] |
| 2 | Can you name a realistic wrong change to the product that turns it red? If none exists (no assertion, tautology, asserts a mock or the test's own setup) | **Delete**; if the behaviour matters, rewrite it with a real assertion | [S] 6, 9, 14 |
| 3 | Does it go red when code, wording or file layout changes but behaviour does not (repeats a constant, matches source text or prose, pins a call order)? | **Delete, or rewrite** against visible behaviour. A repo rule goes to question 7 | [S] "should be re-written or deleted" [6] |
| 4 | Does another *named* check fail for the same wrong change? Prove it: make the break, run only the other check, see it go red | **Merge or delete** the dearer or vaguer copy. Same path but a different story for the reader: keep | [S] the principle, 3, 4, 5. [I] the break check as proof |
| 5 | Is it a browser test whose result is a computed value, with no layout, focus, real event, storage or host-page call involved? | **Move down** to a unit test, delete the browser copy, keep one browser test showing the wiring works | [S] 5, 7 |
| 6 | Do three or more checks share the same steps and assertions and differ only in data? | **Parameterize**, one named row each. First drop rows that take the same code path. If a row would need an `if` in the body, keep separate tests | [S] 10, 11, 12. [I] the "three" |
| 7 | Is it about the harness, docs or repo tooling? | **Keep** if (a) it tests harness logic that could make a product test pass wrongly, or (b) it compares two things that must agree (a list against the code, a link against a file). A one-file style rule: **move to lint**. Prose wording, or a helper whose failure shows at once in its callers: **delete** | [S] "non-trivial helpers get tests" 1, 13; tools for rules 2; doc against code 24. [I] the split |
| 8 | Do several tests repeat one expensive setup to check facets of one user workflow? | **Merge** into one test with several assertions, each with its own message | [S] 9b. Disputed, § 7 |
| 9 | None of the above | **Keep** | |

**"It has never failed" is not a verdict.** It is a reason to look at a test, starting at question 2. (§ 3)

### Evidence each verdict must state [I]

- **Keep**: the wrong change it would catch, in one sentence, and that no other named check catches it.
- **Delete, redundant**: the surviving check (`file` > name), the break made, and that the survivor went red. "Same coverage" is not evidence.
- **Delete, no value**: the reason (question 1, 2 or 3) and the line that shows it. For question 2, the break that left it green.
- **Merge**: every assertion in the old tests and where it went; any dropped assertion needs its own delete entry.
- **Parameterize**: number of rows before and after, a reason for each dropped row, and that one deliberately broken row fails *under its own name* while the others still run.
- **Move down**: the new test, the break that turns it red, and the browser test left for the wiring.
- **Not sure in a few minutes**: write "keep, unsure". Do not guess.

One break can serve many checks: make it once, run every candidate, record who goes red. Ones that go red together are the merge candidates. Ones that never go red need a second break before question 2 convicts them. The repo's fuzz already plants bugs (`--plant`), so the habit exists.

### Never delete without an exact replacement

"Exact" means the replacement goes red for the same break, shown.

1. A regression test for a bug a user or the owner hit. "We know what bug will come back" [15]. Coplien himself would still drop it after a year without failure; I would not. [S+I]
2. Tests of losing or corrupting a user's data: saved notes, history, backups, settings upgrades, undo. [I, from "risks first", 23]
3. The only check of a given touchpoint with the host page. The host changes without notice and a unit test's stand-in goes stale silently. [S+I, 8]
4. One start-up test per script: loads, control appears, one action works. [I]
5. The only test that separates two sides of a condition (boundary, negative case, error path). Conditional and relational mutants are the ones most often tied to real faults when coverage does not change. [S+I, 19]
6. A test that records a ruling (a frozen file, a refused feature, a header or permission the script needs), unless the ruling is withdrawn. [I]
7. Tests of the harness parts that decide pass or fail: selection of tests, error capture, "did the script load". [S+I, 1]

## 2. Does the evidence support cutting by half?

**Not as a promise, and not by deletion alone.** No source studies a repo like this one: small, one maintainer, mostly browser tests, agent-written. The nearest numbers:

- One suite inspected by hand, test by test: 11 of 82 tests (13%) were really redundant, with no loss of mutation score (51% before and after). Coverage alone called 54 redundant; removing those took the score from 51% to 20%. [16]
- Tool-made reduction across 18 projects: 62.9% of tests removed on average when only statement coverage was kept, losing up to 20.5% of killed mutants. Keeping every killed mutant left suites 11.9 points larger, so roughly half the tests gone with no mutant lost. [18]
- But judged on 1,478 *real* failed builds in 32 projects, reduced suites did much worse. Those that kept mutant kills still missed faults in 10.5% to 36.2% of failed builds; those that kept coverage, 21.3% to 52.2%. [20]
- Turning near-copies into parameterized tests cut executable lines by 36.33%, within the tests that had the smell only (8.59% of tests on average). [21]

So: about half can look free on mutants and still cost real faults. Lines are a different matter from checks. Shared setup, tables, and moving checks out of the browser cut lines and lose no check, so a large cut in *lines* may be possible where a large cut in *checks* is not. [I] Apply the rubric to a sample of files, measure, then forecast. If the honest verdicts reach 25%, report 25%.

For scale: eight agent-assisted industrial repos had 0.15 to 1.58 lines of test per line of source [14]. This repo has about 4.1. That says the ratio is unusual, not which tests are wrong. David Heinemeier Hansson uses the same 4-to-1 figure as his example of over-testing [4].

## 3. What makes a test worth having, and when to delete it

- **Beck, Test Desiderata** (2019) [3]: twelve properties, among them behavioural (goes red when behaviour changes), structure-insensitive, specific, fast, predictive. "No property should be given up without receiving a property of greater value in return."
- **Beck, TDD by Example** [5]: two tests for deletion. *Confidence*: "Never delete a test if it reduces your confidence in the behavior of the system." *Communication*: if two tests take the same path "but they speak to different scenarios for a reader, leave them alone." Redundant on both: "delete the least useful of the two."
- **Beck in "Is TDD Dead?" part 4** [4]: tests with no "delta coverage" (nothing unique) should go unless they communicate something. He deletes early "scaffolding tests". This fits a repo grown test-first: some tests did their job on the day they were written.
- **Beck, Stack Overflow** (2008) [5b]: "test as little as possible to reach a given level of confidence".
- **SWE at Google, ch. 12** [1]: test through public interfaces, test behaviours and not methods, prefer state to interactions. The ideal test never changes unless requirements do.
- **Google, change-detector tests** (Eagle, 2015) [6]: they "provide negative value" and "should be re-written or deleted".
- **Google, cost-benefit of a test** (Picard, 2008) [6b]: "We have become test hoarders." A test's benefit is the bugs it kept from production.
- **Vocke, on Fowler's site** [7]: if lower-level tests cover all conditions, "there's no need to keep a higher-level test". But keep a higher one that "gives you more confidence that your application works correctly".
- **Dodds** (2019) [9a]: "Write tests. Not too many. Mostly integration." Confidence rises as you go up the layers, and so does cost.
- **Fowler, Test Coverage** [7b]: you test too much "if you can remove tests while still having enough"; a sign is small code changes causing long test changes. He is "less convinced" that slowness means too many tests, since slow ones can run later.

### For and against deleting tests that never fail

*For.* Coplien [15]: look first at "tests that have never failed in a year and consider throwing them away", because a run you can predict carries no information. Google's Efficacy team also listed tests that "never failed" among the not useful ones [22b].

*Against, and stronger:*

1. **Never failing is normal.** At Google 91.3% of 5.56 million test targets passed and never failed in the period studied (a month in 2016), and 1.23% found a real breakage or fix. Google's answer was to run them *less often*. [22] Efficacy presubmit also skips runs, with the continuous build behind it. [22b]
2. **You cannot tell which ones will matter.** With perfect foresight about 20% of the tests would have caught every later failure [20]. But no measure available at the time of cutting predicted the loss reliably. [20]
3. **Failures that do come are mostly worth having.** In 61 Java projects 74% of non-flaky failures were product bugs, and 26% wrong or outdated tests. [25]
4. **The record is short.** In a young repo, or where failures happen on a worker's machine before a push, a clean CI history says little. [I]

A test that *cannot* fail is a different thing, and everyone agrees on deleting it.

## 4. Empirical evidence, with conditions

| Finding | Conditions | Source |
| --- | --- | --- |
| Average share of failed builds where the reduced suite missed a fault: up to 52.2% (coverage-based), up to 36.2% (mutant-based) | 1,478 failed builds, 32 Java projects on Travis; the range depends on how failures are mapped to faults | 20 |
| Deleting by hand also loses things: 20% of the redundant tests developers deleted reduced coverage or mutation score | 24,431 deleted tests, 7 Java projects; 92% of the redundant ones came from one project | 17 |
| Coverage correlates only low to moderately with fault finding once suite size is held fixed | 31,000 generated suites, 5 Java systems, judged by mutants | 26 |
| 73% of real faults are tied to a common mutant; 27% are not | 357 real faults, 5 Java programs | 19 |
| Mutation score against real faults: 0.05 to 0.20 correlation at fixed suite size, yet the top-scoring suites do find more | Defects4J and CoreBench | 27 |
| A mutant would have flagged 70% of high-priority bugs at the change that caused them | 1,502 bugs at Google | 28 |
| 64% of failed builds had more than one failed test | 61 Java projects | 25 |

**Reading:** a surviving break proves a gap. A killed break is good but not complete proof of redundancy, since about a quarter of real faults look like no standard mutant. So choose breaks that resemble this repo's past bugs. [I]

### Tests written by AI agents

- **Pasternak et al.** (Nov 2026) [29], agents refilling removed unit tests. Mutation score 0.82 Claude, 0.78 Cursor, 0.72 Codex, 0.63 human. Volume differs far more: a Claude test covers 2.2 production lines, a human one 8.5, a Codex one 11.6. Vacuous tests (still green with the function stubbed out): 13.5% Claude, 12.3% Cursor, 8.1% Codex, 10.7% human. **Against the expected story**, their overlap measure is *lower* for agents (0.16) than humans (0.25). Quality falls as projects grow.
- **Pinto** (Dec 2026) [14], eight agent-assisted industrial repos: 0% to 30% of tests had only a weak assertion ("a value is present"), and files with full line coverage killed zero mutants.
- **Leith** (Aug 2026) [30]: recent Claude-written Python tests were no weaker than Django's or Pandas's. When the related fix was reverted, 96.6% went red against 97.7% and 95.4%. The AI tests came from the author's own tools.
- **Chen et al.** (Feb 2026) [31]: in SWE-bench runs, whether an agent wrote tests made little difference to whether the task was solved.
- None studies browser tests, or a suite grown over months by agents. The fair prior: agent tests are mostly real, but many and small, and roughly one in eight may be hollow. That supports *merging* more than *mass deletion*. [I]

## 5. When to parameterize, and how

**For.** Google's Go style guide: use tables "when many different test cases can be tested using similar testing logic" [10]. In a survey of 49 people 83.4% preferred the refactored tests; readability (66.1%) and debugging (68.8%) got weaker support [21].

**Against.** Google's "Data Driven Traps" (2008) [11]: a loop in one test makes it "hard to identify a failing test assertion", tables grow "faster than linearly", and rows repeat one code path. The Go guide says split when rows need different logic [10]. SWE at Google: remove repetition to make tests clearer, "not solely in the name of reducing repetition" [1]. Maintainers in [21] wait until there are many cases.

**node:test (Node 24).** The test-runner page has no table or `each` feature; the word "parameterize" is not on it [12]. Use a plain loop that makes named tests. I ran three forms on Node 24.15:

| Form | One bad row |
| --- | --- |
| Loop *around* `test(name, ...)` | Named failure, other rows run, each row can be picked with `--test-name-pattern` |
| `await t.test(name, ...)` in a loop | Named failure, other rows still run, parent fails too. Docs: rows do not run if the parent's name misses the pattern, and rows awaited one by one are not shuffled by `--test-randomize` |
| Loop *inside* one test with bare asserts | Stops at the first bad row; later rows never run. **Avoid** |

**Playwright** [13b] shows the same loop around `test()`, needs unique names, and offers projects for whole-suite options.

**One page or fresh pages for light/dark, window size, which script?**
- Playwright recommends a fresh context per test: contexts are "fast and cheap to create", and cleaning up between tests is easy to forget [13b].
- It also documents sharing one page across tests in serial mode, then says "It is usually better to make your tests isolated" [13b].
- `page.emulateMedia` and `page.setViewportSize` change theme and size on an open page [13b]. I found no Playwright advice for or against looping over them in one page.
- My rule [I]: share a page when the row only changes *how the same state is drawn* and the test writes nothing (theme, size, zoom). Use a fresh page when the row changes *what is loaded or stored* (which script, saved settings, injection time), or when start-up in that state is what is tested. Resizing an open page does not test loading at that size, so keep one fresh-page row for that.

## 6. Harness, docs and tooling; the fuzz

**Harness.** Sources agree: shared test infrastructure is "its own separate product" and "must always have its own tests" [1]. Google's Kuefler: "any nontrivial test utility" should have tests [13]. Meszaros: test utility methods holding complex algorithms, but unit tests for unit tests are "not a practical solution" [13c]. Nobody gives a size limit. 8,000 lines testing 10,000 is not wrong by any source, but the larger question is whether the harness needs 10,000 lines: deleting harness code deletes its tests too. [I]

**Docs and conventions.** Google strongly prefers tools to people for enforceable rules, and leaves judgement calls to people [2]. Willison's documentation tests check that each option in the code is *mentioned* in the docs, and he says they cannot check quality [24]. GitLab does this with linters and link checks, not unit tests [24b]. A test that pins a sentence is a change detector by [6]'s definition. [I]

**Fuzz against hand-written interaction tests.** The evidence says they complement each other.
- One industrial web app: scripted Selenium and random Testar found 12 failures in all and shared **one**, a planted one. Scripts found broken processes, random found visible errors in less-used states. Event coverage was 3.06% and 8.37%. A small case study. [32]
- 40 Python projects: about 15% of caught mutants were caught by both property tests and unit tests. The paper's headline, that a property test catches about 50 times as many mutants, is contested: an unreviewed reanalysis comparing tests on the same mutant gets a ratio of 1.06 with a range of 0.31 to 6.81. [33, 33b]
- fast-check's own docs: property tests are not "a substitute for traditional example-based testing" [34].

This repo's fuzz fails on a crash signal or a broken general rule (`live/README.md` § The fuzz run). It can replace a hand test whose only assertion is "no error after these actions" or one of those rules, if a planted break shows the fuzz finds it reliably. It cannot replace one that asserts a specific *right result*. A crash the fuzz found is best kept as one short replay. [I]

**The recording.** A test against a recording shows the script works with *that* host version. Only re-recording notices a change; Google pairs replay with a continuous record run for this reason [8]. Playwright says "only test what you control" [13b]. So check that *your script* works on the host, and delete tests that only assert how the host behaves, unless a script depends on it and nothing else would show the break. [S+I]

## 7. Where the sources disagree

- **Never-failing tests:** Coplien says discard; Google's practice is to run less often; Beck looks at unique value instead. I follow Beck.
- **One behaviour per test, or fewer longer tests:** SWE at Google wants one behaviour each [1]. Dodds wants whole workflows with many assertions, since modern output shows which one failed [9b]. For browser tests, where setup dominates, I side with Dodds; for unit tests, with Google. [I]
- **DAMP or DRY:** Google leans to some repetition for clarity [1, 11]. A drive to cut lines pulls the other way, so a table that is harder to read than the copies is a loss.
- **Reduction is safe or not:** mutant studies say mostly safe [18]; real failures say risky [20]. Weigh the second more.
- **Agent tests are weak or fine:** [14] says often hollow, [30] says as good as human ones.

## 8. Not verified

- The published text of Beck's book. I read a 2002 draft PDF with the question heading; the full deletion passage comes from two independent reader copies that match, which place it in ch. 32.
- Rothermel et al. 1998: abstract only (the full PDF was refused). It says minimization can "severely" compromise fault detection.
- Sources marked (extract) below were read as the search tool's extracts, not in full.
- No source gives numbers for sharing one browser page across data rows, or for tests of docs and conventions.
- Pasternak's text says Claude writes "over seven times as many tests" as humans; its table's averages are 299 and 263. I used neither.

## Sources

1. *Software Engineering at Google*, ch. 12 Unit Testing (2020). https://abseil.io/resources/swe-book/html/ch12.html
2. Same, ch. 8 Style Guides and Rules. https://abseil.io/resources/swe-book/html/ch08.html
3. Beck, Test Desiderata, 2019-10-18. https://medium.com/@kentbeck_7670/test-desiderata-94150638a4b3 ; https://testdesiderata.com/
4. Beck, Fowler, Hansson, "Is TDD Dead? Part IV" (extract of the video transcript). https://www.youtube.com/watch?v=dGtasFJnUxI
5. Beck, *Test-Driven Development by Example*, "When should you delete tests?" Copies: https://stanislaw.github.io/2016-01-25-notes-on-test-driven-development-by-example-by-kent-beck.html ; https://wiki.g15e.com/pages/When%20to%20delete%20tests ; draft: https://www2.cs.uh.edu/~rsingh/documents/software_design/TDD.pdf . 5b. Beck's answer, 2008-09-30. https://stackoverflow.com/questions/153234/how-deep-are-your-unit-tests
6. Eagle, Change-Detector Tests Considered Harmful, 2015-01-27. https://testing.googleblog.com/2015/01/testing-on-toilet-change-detector-tests.html . 6b. Picard, Cost-Benefit Analysis of a Test, 2008-03-12. https://testing.googleblog.com/2008/03/cost-benefit-analysis-of-test.html
7. Vocke, The Practical Test Pyramid. https://martinfowler.com/articles/practical-test-pyramid.html . 7b. Fowler, Test Coverage. https://martinfowler.com/bliki/TestCoverage.html
8. *Software Engineering at Google*, ch. 14 Larger Testing. https://abseil.io/resources/swe-book/html/ch14.html
9. 9a. Dodds, Write tests, 2019-07-13. https://kentcdodds.com/blog/write-tests . 9b. Dodds, Write fewer, longer tests. https://kentcdodds.com/blog/write-fewer-longer-tests
10. Google Go Style Decisions, Table-driven tests. https://google.github.io/styleguide/go/decisions.html
11. Data Driven Traps, 2008-09-04. https://testing.googleblog.com/2008/09/tott-data-driven-traps.html ; Tests Too DRY? Make Them DAMP, 2019-12. https://testing.googleblog.com/2019/12/testing-on-toilet-tests-too-dry-make.html
12. Node.js 24, Test runner. https://nodejs.org/docs/latest-v24.x/api/test.html
13. Kuefler, Don't Put Logic in Tests, 2014-07-31. https://testing.googleblog.com/2014/07/testing-on-toilet-dont-put-logic-in.html . 13b. Playwright docs: https://playwright.dev/docs/test-parameterize , /browser-contexts , /test-retries , /emulation , /best-practices . 13c. Meszaros, http://xunitpatterns.com/Goals%20of%20Test%20Automation.html (extract)
14. Pinto, Do AI-Generated Tests Verify Anything?, 2026-12-14. https://arxiv.org/abs/2612.22284
15. Coplien, Why Most Unit Testing is Waste. https://bulldozer00.blog/wp-content/uploads/2015/03/why-most-unit-testing-is-waste.pdf (a repost; the original host did not answer)
16. Koochakzadeh and Garousi, 2010 (extract). https://onlinelibrary.wiley.com/doi/10.1155/2010/932686
17. Bhatta, Kendemah, Jha, Understanding Test Deletion in Java Applications, MSR 2025. https://hifromajay.github.io/papers/msr25.pdf
18. Shi et al., Balancing Trade-Offs in Test-Suite Reduction, FSE 2014 (extract). https://dl.acm.org/doi/10.1145/2635868.2635921
19. Just et al., Are Mutants a Valid Substitute for Real Faults?, FSE 2014 (extract). https://homes.cs.washington.edu/~rjust/publ/mutants_real_faults_fse_2014.pdf
20. Shi et al., Evaluating Test-Suite Reduction in Real Software Evolution, ISSTA 2018. https://mir.cs.illinois.edu/marinov/publications/ShiETAL18TSRinReal.pdf
21. What's DAT Smell?, ASE 2025 (extract). https://superhangdu.com/publications/ase-25/conference-paper.pdf
22. Memon et al., Taming Google-Scale Continuous Testing, 2017. https://research.google.com/pubs/archive/45861.pdf . 22b. Spragins, Efficacy Presubmit, 2018-09-17. https://testing.googleblog.com/2018/09/efficacy-presubmit.html
23. Arrenbrecht, Risk-Driven Testing, 2014-05-30. https://testing.googleblog.com/2014/05/testing-on-toilet-risk-driven-testing.html
24. Willison, Documentation unit tests, 2018-07-28 (extract). https://simonwillison.net/2018/Jul/28/documentation-unit-tests/ . 24b. GitLab, Documentation testing (extract). https://docs.gitlab.com/development/documentation/testing/
25. Labuschagne, Inozemtseva, Holmes, FSE 2017 (extract). https://www.cs.ubc.ca/~rtholmes/papers/fse_2017_labuschange.pdf
26. Inozemtseva and Holmes, ICSE 2014 (abstract). https://dl.acm.org/doi/10.1145/2568225.2568271
27. Papadakis et al., ICSE 2018 (extract). https://dl.acm.org/doi/10.1145/3180155.3180183
28. Petrović et al., ICSE 2021 (extract). https://homes.cs.washington.edu/~rjust/publ/mutation_testing_practices_icse_2021.pdf
29. Pasternak et al., Can Coding Agents Write and Transpile Unit Tests?, v2 2026-11-20. https://arxiv.org/abs/2611.21797
30. Leith, The Quality of Claude AI-authored Python Tests, 2026-08-15 (extract). https://arxiv.org/abs/2608.15188
31. Chen et al., Rethinking the Value of Agent-Generated Tests, 2026-02-08 (abstract and parts). https://arxiv.org/abs/2602.07900
32. Bons et al., Scripted and scriptless GUI testing, 2023 (extract). https://doi.org/10.1016/j.infsof.2023.107172
33. Ravi and Coblenz, OOPSLA 2025 (extract). https://dl.acm.org/doi/10.1145/3764068 . 33b. Kashyap's reanalysis, Dec 2026, unreviewed. https://github.com/Harsh23Kashyap/pbt-within-mutation-reanalysis
34. fast-check, Why property-based testing. https://fast-check.dev/docs/introduction/why-property-based/

Papers not marked (extract) or (abstract) were opened and read in the relevant parts, not cover to cover.
