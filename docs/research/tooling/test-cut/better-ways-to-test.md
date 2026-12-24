# A better way to test this repo

Research note, 2026-12-24, on `dev` at e57c51a9. Nothing in the repo was changed; no test, browser or install was run. **[M]** = measured here, **[D]** = read in official docs or tool source, **[I]** = my inference or estimate.

**Recommendation: keep `node:test` and the Playwright library, and add no dependency.** No tool on the list removes much of the test code. The lines are in one-page-per-case tests, repeated set-up, hand-written page readers, and browser tests of behaviour that could be checked once or without a page. Four changes, in order:

1. During the cut, find which tests uniquely catch a planted fault (small script, parts already in the repo).
2. One 19-line page helper plus case tables, file by file.
3. Test behaviour every script shares once.
4. Move decisions out of page code, only where change 1 shows an expensive browser test is the sole guard.

Separate quick win: `test/typecheck.test.js` takes 67 s of the 85 s `npm test`, and `npm run lint` then runs the type check again [M].

## 1. Where the lines and the time go

Method: an acorn script gave each line to the innermost statement holding it, so shares are good to a few points, not exact. Times are from the green nightly watch of 2026-12-20 (run 50568359017) and the CI run of 2026-12-24 (51654480515).

| Part [M] | Lines | Tests |
|---|---|---|
| Live tests, outside the fuzz (165 files) | 38,587 | 2,004 calls, 190 of them in loops |
| Unit tests: scripts / `lib/` / repo, site and workflows | 13,716 / 5,286 / 3,857 | 1,361 / 461 / 323 |
| Tests of the harness and the fuzz | 8,090 | 887 |
| Harness code / fuzz code | 4,995 / 5,628 | |

| Share of lines [M] | Live | Script unit |
|---|---|---|
| Assertions (live: 3 points of it also wait) | 17% | 32% |
| Reading the page, or arranging values | 18% | 20% |
| `describe`/`it`/`try`/loop lines | 15% | 23% |
| Helpers and fakes in the file | 14% | 7% |
| Driving the page (clicks, keys, drags) | 10% | - |
| Hooks, opening, closing | 7% | - |
| Imports and top constants | 7% | not split out |
| Waiting on its own | 2% | - |
| Blank and comments | 11% | 12% (blank only) |

- **Literal copying is small.** Tests at least 50% alike within a file: 144 of 2,004 live tests (1,112 lines) and 212 unit tests (1,239 lines). Tables alone therefore save about 3-5%. Any plan that expects parameterizing to halve the suite is wrong.
- **Set-up repeats more.** Live files hold 397 open lines, 376 context closes, 258 `let context/p/errors`, 271 "no errors" assertions, 93 "raised no error" tests and 412 `try`/`finally` lines.
- **Settings are the largest topic:** 293 live tests (4,560 lines, 19% of live test lines) touch a settings dialog.
- **Live time, Chromium:** 2,836 tests, 1,012 s wall at 4 files at once, 3,957 s of test and hook time. The 520 tests of 2 s or more hold 59% of test time. About 670 tests that open or reload their own page average 2.4 s; about 2,130 that share one average 0.8 s (matched by title; 125 unmatched).
- **Fixed sleeps are not the problem:** 38 s in total.

## 2. What to change, in order

### Change 1: a "who catches what" table, before deleting

**What.** Plant one small fault at a time and record every test that fails. A test that is the only catcher of a fault stays. A test that never is becomes a candidate for a person to judge, not an automatic deletion.
**Replaces.** Guessing during the cut. The fuzz already has the parts: `live/fuzz/mutants.mjs` (105 lines, three kinds of fault) and `live/fuzz/coverage.mjs` (73 lines, V8 coverage in Chromium). It found 11,035 possible faults in the eight SudokuPad scripts [M].
**Lines and time saved.** None itself; it makes the other savings safe.
**Cost [I].** 100-150 lines, deleted after the cut or kept as an occasional score.
- Unit: `npm test` without the type check is roughly 20 s for everything, so one script's own file should take about a second. 200 faults in each of 8 scripts is about half an hour.
- Live: one script's live tests average about 90 s at 4 files at once. 30 faults in each of 8 scripts is about 6 runner-hours, split over jobs. Run them on GitHub, not on the shared box, and use coverage first to skip faults no live test reaches.

**Dependencies.** None; acorn is already here.
**Risks.** A sample misses faults, and some faults change nothing. These three kinds never plant a wrong colour, a missing listener or a SudokuPad change, so tests of looks and of SudokuPad touchpoints can score zero and still matter. Bug history (the other research) must overrule a zero. Coverage alone must not decide: it shows a line ran, not that anything checked it.
**Smallest trial.** Adjustable Grid Labels, unit tests only, 100 faults, one afternoon. Read ten "never the only catcher" tests by hand. Drop the idea if more than two or three are plainly worth keeping.
**Why not StrykerJS.** Its tap runner supports `node:test` but "doesn't support fine-grained test reporting. A test is always a test file" [D: stryker-mutator.io/docs/stryker-js/tap-runner, v10.2]. With files of 1,200-2,300 lines it cannot name the redundant test. Its switch for turning a fault on does not reach a script injected into a browser page without a hand-made bridge (the repo's `docs/research/tooling/fuzz-hit-rate.md`).

### Change 2: one page helper and case tables

**What.** `usePage(files, options)` opens the page, closes it, and fails any test whose page raised an error (section 3, 19 lines). Cases that differ in values become rows. Checks on the same page state share one opened page.
**Replaces.** The set-up lines listed above, and most of the 93 separate "raised no error" tests.
**Saves [I].** About 3,000-5,000 of 38,587 live lines: roughly 1,600 of set-up counted above, 300-1,100 of near-copies, and the rest from plainer locators in place of `evaluate` blocks. Section 3 saves 46% in one file, but I picked that file because it repeats itself; do not multiply it out. Time: if a third of the self-opened pages go, about 400-500 s of test time, or 2 minutes of wall time at 4 at once.
**Cost.** Mechanical, one file per change; old and new styles run side by side.
**Dependencies.** None. The installed `playwright` 1.64.1 already contains `expect` (`playwright/test`), and `expect(1).toBe(1)`, `expect.poll` and `toMatchObject` worked in plain Node [M]. Use it only where it shortens a file; a second assertion style is itself footprint.
**Risks.** A test with several checks stops at its first failure, so join only checks of one state. Errors must stay checked per test, as the helper does.
**Smallest trial.** Land section 3's file. Run it in Chromium and Firefox, then plant three faults (hole size, band colour, no refit) and check each still fails.

### Change 3: shared behaviour tested once

**What.** For settings dialogs, Copy/Paste, off buttons, the welcome bar, arrow menus and sliders: test the logic in `lib/`, keep one live table over all scripts, and let each script's own files test only what is particular to it. `live/scripts.mjs` already has the per-script table, and `settings-controls` and `settings-copy-paste` already loop over it, so this extends a pattern that works.
**Replaces.** Per-script repeats. Files whose names say settings, dialog, off button, welcome, guard, bar, menu, slider or panel hold 6,159 live lines in 48 files [M].
**Saves [I].** 2,000-3,000 lines, if about half of those only restate the shared behaviour. This is the weakest number here; it overlaps change 2.
**Cost.** Medium: each file has to be read. **Dependencies.** None.
**Risks.** A script can wire the shared part wrongly, so every script keeps its row in the live table.
**Smallest trial.** The save-failure tests of two scripts: move them to the table, unplug the wiring in one script, and check that its row fails.

### Change 4: decisions as plain functions

**What.** Where a drag, snap or undo rule can only be reached through a page, split it into "state in, decision out", test that as a table in Node, and keep one or two live tests that the wiring works.
**Replaces.** Some of the slow tests: 84 tests of 5 s or more hold 22% of test time [M]. **Saves.** No honest estimate before change 1.
**Cost.** Source changes, so real risk; do it only where change 1 shows a costly test is the sole guard. **Dependencies.** None.
**Risk.** A decision tested against a wrong idea of SudokuPad passes. The live wiring test is what notices.
**Smallest trial.** The snap rule of Text Anywhere (`text-anywhere-snap.live.mjs`, 295 lines). Drop the idea if the source grows by more than the tests shrink.
**For the few timing tests left:** `page.clock` (Playwright library, usable today) fakes `Date`, timers and animation frames, and must be installed before other clock calls [D: playwright.dev/docs/clock]. It can end the case that skips itself on a slow box. It saves little time.

### Would the Playwright Test runner pay for itself? No.

It is already installed, so the dependency is free; the rewrite is not: 165 files. It could replace `settle.mjs`, `evidence.mjs`, part of `node-test.js`, the result parsing in `watch.mjs` and the planned job splitter: some hundreds of lines [I]. The bulk stays: `cache.mjs` (515 lines: version check, lock, stubs, merging misses), `session`, `page`, `settings`, `scripts`, and the Firefox workarounds.
- Its tables are ordinary `forEach` loops [D: playwright.dev/docs/test-parameterize], which `node:test` runs equally well.
- Sharding balances by the number of files or tests; the page mentions no balancing by measured time [D: playwright.dev/docs/test-sharding]. #2011 splits by time.
- Its real gains are fixtures and per-test retries. Change 2 gives the first in 19 lines, and #2011 already plans one re-run.
- **SudokuPad's code:** its traces "record network activity" with snapshots on [D: playwright.dev/docs/api/class-tracing], so bodies must be stripped before upload, as `evidence.mjs` does now. That code would have to be rebuilt around the runner.

Look again if the repo ever starts over, or if retries and reports become the main pain.

## 3. One real file, rewritten

`live/adjustable-grid-labels/adjustable-grid-labels-band.live.mjs`: **367 lines (22 KB) now, 197 lines (11 KB) rewritten**, plus the 19-line helper once for all files. Pages opened: 19 before, 13 after. It passes `node --check` and StandardJS; **it has never been run**.

Dropped on purpose: the ring puzzle in two of three injection modes (the first loop covers modes), the direct read of the saved `frame` key (the reload check covers it), and the separate dialog test (its swatch checks moved into the Light frame test). Added: the hole shrinks back, and stays in view, in both art rows.

`live/pages.mjs`:
```js
import { afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { openWith, useBrowser } from './session.mjs'

// Call at the top of a test file. Returns `open`, which opens a page for the running test; the page is closed after it, and an error the page raised fails it.
export function usePage (files, defaults = {}) {
  const browser = useBrowser()
  let opened
  afterEach(async () => {
    const { context, errors = [] } = opened ?? {}
    opened = undefined
    await context?.close()
    assert.deepEqual(errors, [], 'the page raised no error')
  })
  return async ({ scripts = files, ...options } = {}) => {
    opened = await openWith(browser(), scripts, { ...defaults, ...options })
    return opened.p
  }
}
```

The test file:
```js
/* global Framework */
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { reloadWith } from '../session.mjs'
import { usePage } from '../pages.mjs'
import { readUntil, settle } from '../settle.mjs'
import { loadInPlace, puzzleIdFor } from '../puzzles.mjs'
import { clickCell } from '../board.mjs'
import { closeDialogWith, openScriptDialog } from '../settings.mjs'
import { DIALOG, LABELS, MENU, openMenu, RING, plantEarlierInstall } from './adjustable-grid-labels-fixtures.mjs'
import { decode } from '../pixels.mjs'

const [LABELS_ONLY, BOTH] = [['adjustable-grid-labels.user.js'], ['adjustable-grid-labels.user.js', 'dark-page.user.js']]
const openPage = usePage(BOTH, { seed: plantEarlierInstall })
const CELL = 64
const FRAME = '#adjustable-grid-labels-frame'
const BANDS = '#adjustable-grid-labels rect'

const open = async ({ sides = 4, ...options } = {}) => {
  const p = await openPage(options)
  await p.locator(LABELS).first().waitFor({ state: 'attached' })
  if (sides === 2) {
    await openMenu(p)
    await p.locator(`${MENU} [data-sides="2"]`).click()
    await settle(() => p.locator(LABELS).count(), 18)
  }
  return p
}
// Draws a box past the grid as a puzzle's art would, or with no box takes it away.
const setArt = (p, box) => p.evaluate((attributes) => {
  document.getElementById('planted-art')?.remove()
  if (attributes) {
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    for (const [name, value] of Object.entries({ id: 'planted-art', ...attributes })) art.setAttribute(name, value)
    document.getElementById('overlay').appendChild(art)
  }
  Framework.app.puzzle.trigger('progressloaded')
}, box)
const boxesOf = (p, selector) => p.locator(selector).evaluateAll((rects) => rects.map((r) => ['x', 'y', 'width', 'height'].map((n) => Math.round(Number(r.getAttribute(n)) * 1e6) / 1e6 + 0)))
const holeIs = async (p, wanted) => assert.deepEqual(await settle(async () => (await boxesOf(p, FRAME))[0], wanted), wanted)
const viewBox = (p) => p.locator('#svgrenderer').getAttribute('viewBox')
const look = (p) => p.evaluate(() => {
  const css = (selector, name) => window.getComputedStyle(document.querySelector(selector))[name]
  return {
    frame: document.getElementById('adjustable-grid-labels-frame') !== null,
    box: css('#svgrenderer', 'backgroundColor'),
    page: css('body', 'backgroundColor'),
    band: css('#adjustable-grid-labels rect', 'fill'),
    numbers: css('#adjustable-grid-labels text', 'fill')
  }
})
const screen = async (p) => {
  const { data, width } = await decode(p, await p.screenshot())
  return (x, y) => [...data.subarray((Math.floor(y) * width + Math.floor(x)) * 4).subarray(0, 3)]
}
const onScreen = (p, selector) => p.locator(selector).evaluateAll((elements) => elements.map((e) => e.getBoundingClientRect().toJSON()))

const whiteOutsideHole = async (p) => {
  const [[box], [hole], at] = [await onScreen(p, '#svgrenderer'), await onScreen(p, FRAME), await screen(p)]
  let white = 0
  // The box's own fractional edge leaves a sliver of the page in its last pixel row and column.
  for (let y = Math.ceil(box.top); y < box.bottom - 1; y++) {
    for (let x = Math.ceil(box.left); x < box.right - 1; x++) {
      const inside = x >= hole.left - 2 && x <= hole.right + 2 && y >= hole.top - 2 && y <= hole.bottom + 2
      if (!inside && at(x, y).every((c) => c === 255)) white++
    }
  }
  return white
}

describe('Adjustable Grid Labels\' frame on a Dark Page', { concurrency: false }, () => {
  for (const mode of ['before-start', 'after-start', 'document-idle']) {
    it(`injected ${mode}: the box is the page color around a hole under the puzzle`, async () => {
      const p = await open({ mode })
      const found = await readUntil(() => look(p), (value) => value.frame)
      assert.equal(found.box, found.page)
      assert.equal(await p.locator(`#svgrenderer > ${FRAME}:first-child`).count(), 1, 'the first child, outside the label group')
      assert.equal(await whiteOutsideHole(p), 0)
    })
  }

  it('no pixel of the box\'s outer edge is lighter than the page color', async () => {
    const p = await open()
    const page = (await readUntil(() => look(p), (value) => value.frame)).page.match(/\d+/g).map(Number)
    const [[box], at] = [await onScreen(p, '#svgrenderer'), await screen(p)]
    const [x0, y0, x1, y1] = [box.left, box.top, box.right, box.bottom].map(Math.floor)
    const edge = []
    for (let y = y0 + 1; y < y1; y++) for (const x of [x0 - 1, x0, x1, x1 + 1]) edge.push([x, y])
    for (let x = x0 + 1; x < x1; x++) for (const y of [y0 - 1, y0, y1, y1 + 1]) edge.push([x, y])
    assert.deepEqual(edge.filter(([x, y]) => at(x, y).some((c, i) => c > page[i] + 2)), [])
  })

  // The hole holds the grid and the art past it, as far out on the opposite side: [x, y, width, height] in board units.
  const grid = 9 * CELL
  for (const { name, sides, puzzle, art, hole } of [
    { name: '2 sides: no numbers at the bottom and right', sides: 2, hole: [0, 0, grid, grid] },
    { name: 'the ring puzzle\'s 11x11 grid', puzzle: RING, hole: [0, 0, 11 * CELL, 11 * CELL] },
    { name: 'art past the top, left and right', art: { x: -3, y: -32, width: grid + 23, height: grid + 22 }, hole: [-20, -32, grid + 40, grid + 64] },
    // Two cells out is past the box fitted for 4 sides, so only a fit made after the art can hold the hole.
    { name: '2 sides, art past the left and bottom', sides: 2, art: { x: -2 * CELL, y: 0, width: 11 * CELL, height: 11 * CELL }, hole: [-2 * CELL, -2 * CELL, 13 * CELL, 13 * CELL] }
  ]) {
    it(`the hole, with no white outside it: ${name}`, async () => {
      const p = await open({ sides })
      if (puzzle) await loadInPlace(p, undefined, { source: await puzzleIdFor(p, puzzle) })
      if (art) await setArt(p, art)
      await holeIs(p, hole)
      const held = async () => {
        const [x, y, width, height] = (await viewBox(p)).split(' ').map(Number)
        return hole[0] >= x && hole[1] >= y && hole[0] + hole[2] <= x + width && hole[1] + hole[3] <= y + height
      }
      assert.equal(await settle(held, true), true, 'the viewBox holds the hole')
      assert.equal(await whiteOutsideHole(p), 0)
      if (!art) return
      await setArt(p, null)
      await holeIs(p, [0, 0, grid, grid])
    })
  }

  it('a second dark color chosen in Dark Page colors the box and the bands, and the hole stays light', async () => {
    const p = await open()
    await p.evaluate(() => Framework.setData('DarkPage_color', '#223344'))
    await reloadWith(p, BOTH)
    const chosen = 'rgb(34, 51, 68)'
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    const { box, page, band } = await readUntil(() => look(p), (value) => value.frame && value.box === chosen)
    assert.deepEqual([box, page, band], [chosen, chosen, chosen])
    assert.equal(await whiteOutsideHole(p), 0)
  })

  it('a Light frame is drawn as on a normal page, in the chosen colors, and is saved; Dark brings the frame back', async () => {
    const p = await open()
    const setting = (name) => p.locator(`${DIALOG} [data-setting="${name}"]`)
    const bandText = p.locator(`${DIALOG} [data-readout="band"]`)
    const dark = await readUntil(() => look(p), (value) => value.frame)
    assert.equal(dark.band, dark.box)
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    assert.equal(await setting('highlightColor').inputValue(), '#262626', '15% white over Dark Page\'s black')
    await setting('frame').selectOption('light')
    assert.equal(await setting('highlightColor').inputValue(), '#d3d1ca', 'the band tint')
    await setting('band').fill('#eeeeee')
    await setting('highlightColor').fill('#a9d4f5')
    const light = await readUntil(() => look(p), (value) => !value.frame)
    assert.deepEqual([light.band, light.numbers], ['rgb(238, 238, 238)', 'rgb(34, 34, 34)'])
    assert.notEqual(light.box, light.page)
    await closeDialogWith(p, 'Save', DIALOG)
    await clickCell(p, 4, 4)
    const highlights = p.locator('#adjustable-grid-labels rect.adjustable-grid-labels-band')
    await highlights.first().waitFor({ state: 'attached' })
    assert.deepEqual([...new Set(await highlights.evaluateAll((rects) => rects.map((r) => r.style.fill)))], ['rgb(169, 212, 245)'])
    await reloadWith(p, BOTH)
    await p.locator(LABELS).first().waitFor({ state: 'attached' })
    assert.deepEqual(await settle(() => look(p), light), light)
    await openScriptDialog(p, 'Adjustable Grid Labels', DIALOG)
    await setting('frame').selectOption('dark')
    await p.locator(FRAME).waitFor({ state: 'attached' })
    assert.equal(await bandText.textContent(), '#eeeeee')
    await p.locator(`${DIALOG} [data-act="default-band"]`).click()
    assert.equal(await bandText.textContent(), 'default')
  })
})

describe('Adjustable Grid Labels\' bands on a normal page', { concurrency: false }, () => {
  it('with four sides they join at every corner, and there is no frame', async () => {
    const p = await open({ scripts: LABELS_ONLY })
    const [top, bottom, left, right] = await boxesOf(p, BANDS)
    assert.deepEqual([top[0], top[0] + top[2]], [left[0], right[0] + right[2]], 'the top band spans left to right')
    assert.deepEqual([left[1], left[1] + left[3]], [top[1], bottom[1] + bottom[3]], 'the left band spans top to bottom')
    assert.equal(await p.locator(FRAME).count(), 0)
  })

  it('the new-install look is fitted to the grid and its bands, not to the runs past them', async () => {
    // Firefox counted a run's wide stroke and drew the puzzle at half size.
    const p = await open({ scripts: LABELS_ONLY, seed: undefined })
    assert.equal(await settle(() => viewBox(p), '-48 -48 640 640'), '-48 -48 640 640')
  })

  it('with 2 sides they join at the top left and run to the box\'s right and bottom edges, with art past the grid too', async () => {
    const p = await open({ scripts: LABELS_ONLY, sides: 2 })
    const [top, left] = await boxesOf(p, BANDS)
    assert.deepEqual([top[0], left[1]], [left[0], top[1]], 'joined at the top left')
    assert.deepEqual([top[0] + top[2], left[1] + left[3]], [9 * CELL, 9 * CELL], 'each stops at the grid\'s edge')
    const runToTheEdges = async () => {
      const [[box], [t, l], at] = [await onScreen(p, '#svgrenderer'), await onScreen(p, BANDS), await screen(p)]
      assert.deepEqual([at(box.right - 2, t.top + t.height / 2), at(l.left + l.width / 2, box.bottom - 2)], [[0xe4, 0xe1, 0xd8], [0xe4, 0xe1, 0xd8]])
    }
    const fitted = await viewBox(p)
    for (let i = 0; i < 2; i++) {
      await p.evaluate(() => window.dispatchEvent(new window.Event('resize')))
      await p.waitForTimeout(300) // "nothing happened" check: the box stays where the fit put it
    }
    assert.equal(await viewBox(p), fitted, 'the viewBox after two more fits')
    await runToTheEdges()
    await setArt(p, { x: -3, y: -32, width: 9 * CELL + 23, height: 9 * CELL + 52 })
    await readUntil(() => viewBox(p), (view) => view !== fitted)
    await runToTheEdges()
  })
})
```

## 4. Considered and rejected

- **Playwright Test runner:** see section 2; it rewrites 165 files to remove a few hundred lines.
- **Vitest 5.1 (MIT):** in Node it does what `node:test` does. Its browser mode runs tests in an iframe from its own dev server [D: vitest.dev/guide/browser], which does not fit injecting a userscript into a recorded site.
- **Playwright's component "story gallery"** [D: playwright.dev/docs/test-components]: needs a dev server and a gallery page; our dialogs are already reachable on the real page.
- **jsdom 31.3, happy-dom 21, linkedom:** jsdom lists layout as out of scope and returns zeros from `getBoundingClientRect` [D: jsdom README]. 426 live lines read geometry and 463 read computed colours [M]. One could replace the hand-written fake DOMs in `lib/` tests, but at 7-9 MB for a few hundred lines [I].
- **`toHaveScreenshot`:** rendering "can vary based on the host OS, version, settings, hardware" and headless mode [D: playwright.dev/docs/test-snapshots]. It needs one picture per browser and platform, changes whenever SudokuPad does, and works only in the runner. A committed picture of the page shows SudokuPad's look, though it is no served file: a question for the owner.
- **Aria snapshots as the main check:** no colour or position in them, and roles and names are a small part of what these tests check. `locator.ariaSnapshot()` with `assert.equal` works without the runner and suits one dialog-structure check per script inside change 3. Limited to our own dialog it holds none of SudokuPad's files.
- **`routeFromHAR`:** replaces only the serving step of `cache.mjs`. The recording must stay out of git and artifacts either way.
- **fast-check in place of the fuzz:** the fuzz already runs on fast-check's model-based commands and shrinking. Its 5,628 lines are actions, rules, planted faults and reporting, which no library supplies.
- **StrykerJS:** see change 1. **Coverage as sole judge:** see change 1.
- **Node's own snapshots, shards and `--test-rerun-failures`** (Node 24 docs): snapshots hide what a test claims; shards split by file, not time; the rerun flag may serve #2011's single re-run.
- **Fake timers everywhere:** only 38 s of fixed sleeps to win.

## 5. Not verified

- No recommendation was tried. Every line and time saving is an estimate.
- The rewritten file has not run in either browser. Most likely to need repair: the screenshot-based white check, which now reads the whole page's picture, and whether the root-level `afterEach` behaves with the harness's evidence capture.
- The cost of change 1 with live tests, and how many faults leave a script's behaviour the same.
- How much of the 6,159 shared-behaviour lines is really repeated: chosen by file name, not by reading all 48 files.
- Near-copies were compared only within a file, so copies between scripts are not counted.
- Live times predate the latest commits, and time per file was matched by test title.
- Whether `toMatchAriaSnapshot` works outside the runner; its source has a "must be called during the test" error, which suggests not.
- Whether a committed picture of the SudokuPad page is acceptable: only the owner can say.
