# Where SudokuPad draws board text

Read from the recorded SudokuPad 0.616.0 on 2026-12-13, through `npm run look` with Outlines on digits on. The puzzle was a 9x9 built for the look: 28 killer cages covering every cell, 7 givens, two overlays with text (one outside the grid, one rounded with a white background) and one underlay with text. Each text's group is the nearest ancestor `g` with an id.

| Group | Text | Count | Stroke | Drawn beside |
|---|---|---|---|---|
| `#cell-givens` | `text.cell-given` | 7 | 2px | nothing else in the group |
| `#cages` | `text.cage-killer.cage-label` | 28 | 2px | a `rect` (the total's white label box), with the cage's dashed outline in the same group |
| `#overlay` | `text` (no class) | 2 | 2px | its overlay's `rect` |
| `#underlay` | `text` (no class) | 1 | 2px | its underlay's `rect` |

- Entered digits (`#cell-values`), center marks (`#cell-candidates`) and corner marks (`#cell-pencilmarks`) hold only their own text (`docs/research/sudokupad-color-tool.md`, `docs/research/digit-outline-halo/README.md`).
- So a filter on a whole group outlines only text in the five cell groups. In `#cages`, `#overlay` and `#underlay` the same filter would also outline the cage lines and the shapes, so an outline there goes on each `text`.
- A cage total sits on SudokuPad's own opaque white label box. With Outlines on digits on, its 2px stroke barely shows on a colored cell, because the box already separates the total from the color (pictures taken by hand, not kept).
