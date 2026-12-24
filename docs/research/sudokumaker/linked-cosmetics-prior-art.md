# Linking custom constraints and cosmetics in SudokuMaker: prior art

Researched 2026-12-24. Read-only. No downloaded code was run.

Labels: **[read]** = seen in the source or page. **[inferred]** = worked out from code that was read, not tried in the live app. **[model]** = from a small re-implementation I wrote of logic read in the bundle.

App bundle read: live `main-CLLf-nZ4.js`, reports `2026.11.08-800383e`. The recording in `sudokumaker.har` is an older build (`main-IgwNn95P.js`). Bundle strings below are from the live file.

## Answer

1. **Both directions have been built, and so has a third.**
   - Cosmetic to cells: WiggelMc's userscript, live while editing.
   - Cells to cosmetic: three published constraints by curlingclips, run on export only.
   - A solver-ignored built-in element to both cells and cosmetic: curlingclips' Candy Dots and Rossini. Two more of theirs fill only the cells from a built-in.
2. **The nearest finished product is in another app.** SudokuBank shipped "Attach" on 2026-12-13: a custom constraint reads its groups from a drawn constraint. It is drawing to cells, native, and its written rules are the best spec to copy.
3. **I found no userscript that draws cosmetics live from a constraint's cells.** That half is open.
4. **Neither direction covers every constraint.** The catalogue has constraints whose group order is not line order (Zipper Line). A line drawn from those cells is wrong, and cells read from that line are wrong too.
5. **Undo is the main trap for a live link in either direction.** `Api.updatePuzzle` always adds an undo step and offers no grouping. A script that rewrites after every change can make Ctrl+Z appear stuck. **[model]**
6. **The published export-hook drawings probably no longer run.** The app changed `Api.updatePuzzle` on 2026-10-05, and six of the seven depend on the old behaviour. **[inferred; needs a live test]**

## Prior solutions

| Solution | Direction | Link | Setup effort | Order and values | Undo | Unchanged constraint code? | Last updated | Licence |
|---|---|---|---|---|---|---|---|---|
| [WiggelMc, Automatic Custom Groups 3.10](https://gist.github.com/WiggelMc/a96d8592c90df6c62c4308b5008cea74) | cosmetic → cells, live | tags in element names: `[FOR:id/tag]`, `[ID:id]` | script, plus tags on both elements | app's line order; `value` is a JSON string | separate step per write; likely stuck Ctrl+Z | **No**: `group.value` must be parsed as JSON | 2025-10-25 | none stated |
| [dmchurch, JSON postproc](https://gist.github.com/dmchurch/9e43f85588c4ef90e231f94afc7bd0f7) | none itself; runs a hook on export | function `postprocessJSON` in the constraint's code | script, plus code per constraint | whatever the author writes | edits the exported JSON only, so none | No: needs the hook added | script version 2025-03-10; gist touched 2026-05-30 | none stated |
| curlingclips, [Bit Clocks](https://tinyurl.com/2alkk4xw), [Clock Faces](https://tinyurl.com/22f38fg8), [Quad Sums](https://tinyurl.com/27r84966) | cells → cosmetic symbols, on export | same element name | JSON postproc; then press Playtest or Share | position from the cell, look from `value` | one "Update puzzle" step per export | No: built into each | not dated | none stated |
| curlingclips, [Candy Dots](https://tinyurl.com/2cusn4hh), [Rossini](https://tinyurl.com/2cp6ydj7) | solver-ignored built-in → cells **and** symbols, on export | same name, plus type, plus `solverIgnored` | as above, plus the built-in element | value maps to colour or code | as above | No: built into each | not dated | none stated |
| curlingclips, [Negative Killer Cages](https://tinyurl.com/2bvz4pph), [RC Arrows](https://tinyurl.com/2bk4lhfv) | built-in cages or arrows → cells, on export | all enabled killer cages; or all solver-ignored arrows, with the value in the element's name | as above | cells and value from the built-in | as above | No: built into each | not dated | none stated |
| curlingclips, [Chinese Whispers](https://tinyurl.com/2a3pse2p), [First Seen](https://tinyurl.com/2yam99ow) | built-in is both drawing and rule | custom code swaps the solver components of a built-in | none for the setter | from the built-in | not affected | No: code is written for it | not dated | none stated |
| [f-puzzles new constraints](https://github.com/dclamage/SudokuSolver/blob/dev/UserScripts/fpuzzles-newconstraints.js) (dclamage, "Rangsk") 1.17 | constraint → cosmetic, on export | generated lines carry `isNewConstraint: true`, removed on import | one script | the constraint's own line | no edit to the puzzle | n/a (other app) | 2026-05-20 | GPL-3.0 (repo) |
| [SudokuBank Attach](https://sudokubank.com/changelog) V1.9.1 | drawing → cells, native and live | one custom constraint attached to one drawn constraint | pick "Attach", or "Add custom rule" on the drawing | documented per element type | native | Yes, if it reads `input.groups` | 2026-12-13 | closed |

## 1. Userscripts and scripted constraints

### WiggelMc, Automatic Custom Groups [read, all of 3.10 and all 23 revisions]

**How it works**
- It watches the whole page with a `MutationObserver` on `document.body` and also runs every 500 ms.
- Change test: it compares a JSON string of all constraints plus givens with the last one.
- It collects groups from enabled elements with `[FOR:…]` in the name: lines, cages, symbols. Givens go to the reserved id `Given`.
- It writes `constraint.config.input.groups` for enabled custom constraints with `[ID:…]`.

**History** (all within 28 hours, 2025-10-24 to 25)
- 1.0 to 2.3: groups were plain `{value, cells}`. Lines with any point off a cell centre were dropped.
- **3.01 changed the contract**: real data moved into a JSON string in `group.value`, and `cells` became "for debugging only". This allowed off-centre points, clues outside the grid, and extra properties.
- The cost of that change: an ordinary published constraint no longer works with it. The 1.x form did suit unchanged code.

**What it gets wrong**
- **Undo.** Undoing the script's write changes the puzzle, so the script writes again. That adds a new step and discards redo. In my model of the app's history logic, five Ctrl+Z presses in a row changed nothing. **[model]**
- It calls `updatePuzzle` on *every* detected change, even when no group changed. The app records a step without checking for a difference. So any edit to a constraint adds a dead undo step, even with no tags in use. **[inferred]**
- It finds the target by its full name. Two custom constraints with the same name share one entry.
- It overwrites hand-made groups on any tagged constraint (documented by the author).
- Turning an element off removes its groups. It ignores `solverIgnored`.
- One leftover check reads `name`, which there is `window.name`, not the constraint's name. It does nothing useful.
- Nothing on the page shows that a link exists or that a tag is mistyped.

**Known user.** One catalogue entry depends on it: [XY-Sandwiches](https://tinyurl.com/2yq7bxy9) by Wiggel. Its puzzle uses `XY Sandwiches [ID:XYSandwiches]` and `XY Sandwich Clues [FOR:XYSandwiches/Clue]`, and the code parses `group.value`.

The gist has no forks and no comments.

### Export hooks [read]

- dmchurch's script replaces `JSON.stringify`. When the value looks like SudokuPad output it runs each enabled custom constraint's `postprocessJSON`.
- If a hook throws, export fails: the header says "the Play button will not work".
- Of the 187 catalogue puzzles I decoded, **27 contain `postprocessJSON`**. Most add hidden cages for conflict checks, not drawings. **Seven call `Api.updatePuzzle`**, all by curlingclips.

Two problems with drawing this way:
- **The first export is stale.** The app builds the SudokuPad object, then stringifies it, and the hook runs during that last step. New cosmetics reach the puzzle but not the export in progress. **[inferred]**
- **They probably broke on 2026-10-05.**
  - Six of the seven find themselves with `constraint.config?.input == input`.
  - The app now hands the updater a deep copy: `const L={...ye(C),get spec()…}`. So that comparison should always be false.
  - All six then read a property of `undefined`, which throws and blocks export.
  - A September 2025 build, kept in [rich-27/sudokumaker-deobfuscation-attempt](https://github.com/rich-27/sudokumaker-deobfuscation-attempt), passed the live puzzle instead (`o = () => { t(n); }`).
  - **[inferred; not run]**

These hooks also push new elements with `id: -1`. Two such constraints in one puzzle would share an id. Leave `id` out: the app fills it with `id:N.id||Ae()`.

### Others checked

- [yusitnikov/sudokumaker-mcp](https://github.com/yusitnikov/sudokumaker-mcp) (MIT, pushed 2026-10-02). Edits a live puzzle through `window.Api`. Not a cosmetic linker, but very useful:
  - typed schemas for about 50 element types and the `Api` surface;
  - it dry-runs each edit on a copy "so a rejected write leaves no half-applied edit and no spurious undo entry";
  - its notes say `window.Api` "exposes no undo/redo history", so it reads the undo label from the toolbar tooltip.
- [SudokuMaker-Community/sudokumaker-community-vscode](https://github.com/SudokuMaker-Community/sudokumaker-community-vscode) (2026-02-15). Load and save bridge. No linking.
- WiggelMc's other gists: YAML save, URL postproc, save key, and [Code Hooks](https://gist.github.com/WiggelMc/54732e4cdae051085a7d69c3fa59e71c) 0.05 ("Work in Progress"). Code Hooks rewrites the solver worker's code. No linking.
- [ISS export](https://dev-sudokucolors.netlify.app/sm2iss/) by gdc, 0.29. Its page says "Cosmetic elements (lines, shapes, cosmetic cages) are ignored" and custom constraints need an `issExport()` function. **Consequence:** the groups must be real `cells`, or this export loses them.

## 2. What constraint authors tell setters today

Source: the [community spreadsheet](https://docs.google.com/spreadsheets/d/1C5rQaYlDJb3HVzHJSp5UibgM9uo57fwRdxgUOl8t7nA/edit?gid=0), both tabs. I resolved 189 links and decoded 187. The other two are `/p/` short links, which I did not open.

**Hand duplication is the norm** [read, counted]
- 119 of the 187 puzzles have a custom constraint with cells in its groups. 110 of those also contain cosmetic elements.
- 997 groups have two or more cells. 156 match a cosmetic line over the same cells, and 41 match a cosmetic cage.
- That is 197 hand-copied groups in 45 puzzles. Symbols are not counted, so the real figure is higher.

**Order** [read, counted]
- Of the 156 line matches: 123 same order, 29 reversed, 4 the same cells in another order.
- [Zipper Line](https://tinyurl.com/2b2995m2) by sirxemic: groups list cells in pairs from the middle out. Example: group `r6c4 r7c4 r6c5 r5c3 …`, drawn as two lines that branch at r6c4. Neither direction can copy cells straight across.
- Factor Lines and Anti-Factor Lines: diagonal steps in the drawn line carry an extra point at the cell corner (`r1c5 r1.5c4.5 r2c4`). A line reader must drop points that are not cell centres.

**Advice given**
- Stostone (Chameleon): "Use cosmetic lines and cosmetic text for the visual indications of borders and region clues."
- Candy Dots: trigger the hook by "clicking 'Playtest'"; this "will automatically place the cosmetics and also build the input groups".
- Chinese Whispers: "No need to set up input groups, just draw whisper lines as usual."
- [curlingclips on issue #25](https://github.com/SudokuMaker/issues/issues/25): "My arrow-based zipper line constraint might be useful. You just draw arrows."

**Chris-Tophski** (CC0-1.0)
- [Issue #5](https://github.com/Chris-Tophski/SudokuMakerConstraints/issues/5), 2025-08-22, open: "you have to keep groups and the corresponding cosmetics in sync". They propose "a JS section for a set of cosmetics", which is drawing to cells.
- [constraints/cages/README.md](https://github.com/Chris-Tophski/SudokuMakerConstraints/blob/main/constraints/cages/README.md), 2025-10-19: groups "have to be applied to the same positions as the cosmetic cages".

## 3. What the app offers

**Input types.** Only cell groups in practice.
- The definition holds a list, `definition.input`, and the code has a branch for types other than `raw`. That branch renders a generic panel with no cell or line tool passed to it. **[inferred]**
- The editor only ever adds one: `a.input.push({id:"groups",label:"Groups",params:{type:"raw"}})`.
- All decoded constraints with an input use exactly that.

**`style` does nothing for a custom constraint.**
- It starts as `style:{}`. The `Q.Custom` registration has `label`, `preview`, `editor` and `reorient`, but no `renderers`. The cosmetic types do have `renderers`.
- I found no SudokuPad export handler for `Q.Custom` either.
- It could hold link settings. On load, a constraint keeps only top-level keys the app knows (`i in s.config&&(s.config[i]=e[i])`), and `style` is one of them. So data in `style` should survive save and load. **[inferred]**

**Ids do not survive a reload.** Loading runs `load(e,t){return{id:Ae(),name:e.name,…` and saving omits the id. A link must be stored by name or inside the config.

**A built-in can be a visual carrier. This is an official feature.**
- Changelog, 2025-07-05: "You can now make the solver ignore constraints, effectively turning them into cosmetics."
- The solver uses `e.enabled&&!e.solverIgnored`; drawing and export use `enabled` only.
- Custom code still cannot see the ignored element, because the solver never receives it. A userscript can.
- Thermometers use a directed line editor (`directed:""`), so they keep direction. Cosmetic lines do not store direction explicitly.

**Line order from the cosmetic editor.**
- Each edit rebuilds all lines from a graph and walks them from an end point.
- In my model, a line drawn in one stroke kept its draw order in 20,000 of 20,000 random cases. With four separate lines, 19 of 19,960 flipped. Extending a line from its start flips it (`1-2-3` plus `0` gives `3-2-1-0`).
- So WiggelMc's warning is right, but the common case is better than it sounds. **[model]**

**`Api.updatePuzzle(fn, description)`**
- One call is one undo step. The default label is "Update puzzle"; a second argument sets the label.
- No check for "nothing changed", and no merge option. The app's internal history can merge steps (`Amend`, `Overwrite`), but the `Api` wrapper does not pass that through.
- `Api.triggerAction("undo")` exists. There are no undo events and no history access.
- Since 2026-10-05 it "only allows changes to whitelisted fields": author, name, comment, messages, export settings, cells, constraints. Constraints are enough for either direction.

**Changelog since the recording:** one entry, 2026-11-08. It adds flip and rotate. Custom groups and cosmetics are both transformed, so a link should survive. **[inferred]**

**Upstream plans**
- [SudokuMaker/issues#5](https://github.com/SudokuMaker/issues/issues/5) is **by sirxemic**, who fixes bugs in that tracker, so this looks like the developer's own wish. It asks to define the look in the Constraint Maker, *or* to link custom constraints "to existing cosmetics (or other constraints)". Open, no comments.
- The older [feature sheet](https://docs.google.com/spreadsheets/d/1kZP6IMSnZWHU9T6J52FiVS2HV_j2bhWZFg6wDrfDD78/edit) lists "True Constraint Maker (allow to define what kind of elements to place and render)".
- On [issue #29](https://github.com/SudokuMaker/issues/issues/29) sirxemic mentions a "solver/custom constraints refactoring" in progress. **A native version could replace this script.**
- Nearby, not the same: #13 (hide an element from export), #33 (start from a built-in rule), #25 (ziplines). I read all 50 titles and the full text of #1, #5, #13, #14, #17, #25, #29 and #33.

## 4. Other tools

| Tool | What comes first |
|---|---|
| **SudokuBank** | Either. Draw groups by hand, or attach to a drawing. |
| **f-puzzles + dclamage** | The constraint tool. You draw a Renban line once and it is both rule and picture. A plain cosmetic copy is added on export only. |
| [f-puzzles Lockout Lines](https://gist.github.com/wooferzfg/06f9f490b2290d629d7fbcee71e099fb) (wooferzfg, 2022-07-27) | Same pattern, with marker `isLLConstraint`. |
| [Interactive Sudoku Solver](https://sigh.github.io/Interactive-Sudoku-Solver/help/custom-constraints) (sigh, MIT) | Cells. Select cells, then add the rule. Order is selection order. |
| [Penpa+](https://github.com/swaroopg92/penpa-edit) | Drawing only. Its "Constraints (Beta)" menu helps find elements for a puzzle type. |

**SudokuBank details worth copying** [read in the site's own Guide and Reference text]
- Cosmetic Lines are "the usual choice: they have no rule of their own for players to mistake yours for."
- "Each drawn thing becomes one group, and redrawing it changes the groups straight away."
- While attached, the drawing "stops meaning its usual rule".
- Order is fixed and documented: lines start "from the end that comes first in reading order". Thermometers go bulb outward. Cages are in reading order.
- Branching lines stay one group. The script follows `group.links`, a list of drawn segments.
- Text on a mark becomes the group's value.
- One drawing serves one custom constraint. There are named warnings for a missing target, a disabled partner, and marks off the grid.
- Before 1.9.1 it had only hand-placed groups. The developer added this so "you no longer have to mark out the same cells twice".

**dclamage's undo note** ([wiki](https://github.com/dclamage/SudokuSolver/wiki/fpuzzles-integration), 2025-03-25): a feature is turned off while redo is available "to avoid accidentally interfering with your undo/redo actions". Same hazard, same style of fix.

## 5. Setter discussion

Little is public.
- The clearest complaints are the two issues above (Chris-Tophski #5, SudokuMaker #5).
- [SudokuMaker User Guide](https://kammer.xyz/blog/sudokumaker/) (kammer.xyz, undated): editing hand-made groups meant having to "click through each one of the various cages and change their selected cells". They used one big group and worked out the parts in code.
- [Logic Masters thread 2494](https://forum.logic-masters.de/showthread.php?tid=2494), Oct to Nov 2026: about curved lines, not linking. It does show that cosmetics often get hand-tuned after setting.
- [YouTube playlist](https://www.youtube.com/playlist?list=PLukVQg4JIcRhv2sxR5c_E11XwSGUaW6vn) by Chameleon (Yura Sitnikov), 8 videos. I read only the titles.
- Reddit: none found, using two web searches and one exa search. **Discord is not readable, and much of this community talks there.**

## Evidence for and against each direction

### Drawing is the source, script fills the cells

For:
- SudokuBank chose it. WiggelMc built it. Chris-Tophski asked for it. sirxemic lists it as an option.
- Setters get the app's full drawing tools: colour, thickness, layers, text.
- One drawing carries text, so it can fill `value`.
- Works with unchanged constraints if the script writes plain `cells` and `value`. WiggelMc 1.x did this; 3.x stopped.

Against:
- Order is not guaranteed. 29 of 156 catalogue line matches run opposite to the group.
- Branches split into several lines. Zipper-style order cannot be recovered.
- Off-centre points and clues outside the grid have no cell. This is what pushed WiggelMc to the JSON form.
- A symbol on an edge or corner does not say which cell comes first.

### Cells are the source, script draws the cosmetic

For:
- Order and value are exactly what the setter entered.
- Works with unchanged constraint code, since the script never touches the input.
- f-puzzles scripts and curlingclips' three constraints use it.
- Generated drawings are easy to rebuild, so a bad one costs little.
- One recipe per constraint (line colour, or symbol by value) could cover every group.

Against:
- Entering cells in SudokuMaker is the poorer tool: it shows numbered cells, not a line.
- Cell order may not be a drawable path (Zipper Line).
- The setter needs somewhere to choose the look, and hand edits to a generated drawing get overwritten.
- 800 of 997 catalogue groups had no line or cage copy. Many use symbols or custom art, which need more than one recipe. curlingclips wrote bespoke drawing code each time.
- No live version was found, so nobody has tested how it feels.

### Third option: a solver-ignored built-in is the source

- It has proper drawing tools, a value, and (for thermometers and arrows) a stored direction.
- Rossini and Candy Dots fill both cells and cosmetics from one.
- It needs a built-in with a suitable shape. It is also exported as drawn, so its look must be acceptable or hidden.

## Reuse

- **Plain groups**: write real `cells` and a plain `value`. Keep ISS export and existing constraints working.
- **SudokuBank's rules** for order, links and warnings.
- **dclamage's marker idea**: mark generated elements so they can be found, replaced and never mistaken for hand-made ones.
- **curlingclips' same-name convention** as a readable link, with a stored link in `style` as an alternative to test.
- **`solverIgnored`** built-ins as an accepted source.
- **Compare before writing**, and skip the call when nothing changes.
- **sudokumaker-mcp's schemas** (MIT) for config shapes.

## Avoid

- Rewriting right after an undo.
- Writing on every page change.
- Using `id` as the stored link, or pushing `id: -1`.
- Finding an element inside `updatePuzzle` by object identity.
- Drawing only at export time.
- Packing data into `value` as JSON.
- Copying WiggelMc's or dmchurch's code: neither gist states a licence. dclamage's is GPL-3.0. Reuse the ideas.

## Not covered

- Nothing was tried in the live app. All **[inferred]** and **[model]** items need that.
- Discord. Greasy Fork (returned 403). OpenUserJS (search page gave no matches). Video content and transcripts.
- Two catalogue puzzles behind `/p/` links: "Hide diagonal segments in corners of fog" and "Yin-Yang", both SudokuFan.
- SudokuPad's own editor tools, sudokulab and other setting apps: not examined.
- GitHub code search only covers indexed files, and gists are not in it. I listed WiggelMc's and dmchurch's gists directly; other people's gists could be missed.

## For a live test

1. Does Ctrl+Z really stick with WiggelMc's script running?
2. Do Candy Dots or Clock Faces still work with JSON postproc on the current app?
3. Does data in a custom constraint's `style` survive save, share link and "Update" in the code editor?
4. Does calling `updatePuzzle` mid-drag break the drag or close the open editor?
5. Can the script tell an undo from an edit in time, for example from the toolbar label, and skip its write?
6. Does a line drawn in one stroke keep its order in the real editor?
