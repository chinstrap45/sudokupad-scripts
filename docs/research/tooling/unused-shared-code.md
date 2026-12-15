# How much copied shared code each script never calls (2026-12-15)

Asked in triage of #1681 (author in `src/` with esbuild, which would drop unused shared functions) and #1056 (split
`lib/sudokupad.js` and `lib/settings-dialog.js` if scripts use little of them): how much of the code `node sync-lib.js` copies
into each script between `// <lib:name>` markers does that script never reach?

**Answer: 192 of 14,193 copied lines, about 1%.** Dropping every unused shared function would shrink the seven SudokuPad scripts
by 192 of 26,070 lines. Neither a bundler nor a split of the two large modules buys installed size worth having.

## Per script, at `dev` `9977db47`

| Script | Lines | Copied (lib) | Never reached | Most of it in |
|---|---|---|---|---|
| `adjustable-grid-labels.user.js` | 3,763 | 2,245 | 18 | settings-dialog 13, plain 5 |
| `auto-color-cells.user.js` | 4,090 | 2,122 | 40 | settings-dialog 13, color-math 10 |
| `auto-rules-resizer.user.js` | 2,736 | 1,700 | 21 | settings-dialog 11, plain 8 |
| `dark-page.user.js` | 1,787 | 1,477 | 27 | settings-dialog 13, plain 8 |
| `pen-tool-extras.user.js` | 4,693 | 2,387 | 42 | color-math 19, oklab 19 |
| `text-anywhere.user.js` | 6,503 | 2,778 | 21 | puzzle-index 9, color-math 7 |
| `ui-tweaks.user.js` | 2,498 | 1,484 | 23 | settings-dialog 13, plain 5 |

The handover `color-by-digit.user.js` and the two Logic Masters scripts (no marked blocks) are left out.

## How it was counted

Each script was parsed with the repo's `acorn`. A declaration (function, class or variable) at the level of a marked block is
one unit. The roots are every identifier the script's own code (outside the marked blocks) names; a unit is reached when a root
or a reached unit names it, followed to a fixed point. "Never reached" is the summed line span of the units left over.
Property names (`a.b`, `{ b: 1 }`) are not counted as references. The count was run twice, with and without the script's
test-only `module.exports` list as a root, and gave the same numbers, so exports do not hide unused code.

What it cannot see: a function called only through a computed name (`obj[name]()`) would count as unused, which can only make
the real figure smaller. It counts lines, not bytes.
