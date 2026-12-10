# Coverage-guided fuzzing, a separate state oracle and a warm page pool

The UI fuzz (`live/fuzz/`) stays a seeded random walk over each script's actions, checked by `live/fuzz/rules.mjs`. It does not
feed coverage back into which actions it picks, carry a second reference model of Undo, Redo, Restart and Reload, or keep a pool
of warm Playwright pages between lists.

## Why this is out of scope

Chris ruled on 2026-12-10 not to take these up. The request was an unverified suggestion from another model, and its evidence did
not hold up against the code:

- It said `coverage.mjs` only prints `neverRunReport`. In fact `live/fuzz/mutants-run.mjs` reads the coverage of every run to
  tell whether a planted mutant's code ever ran, and `live/fuzz/plants-run.mjs` can turn it on. What is true is that coverage
  does not steer the walk.
- The state oracle it proposed is in part what `live/fuzz/rules.mjs` already is: the invariants a page must keep across Undo,
  Reload and a mode change.

The fuzz already finds real failures as it stands (the `Fuzz:` fixes on `dev`), and nothing showed a class of bug the walk misses
that steering, a second oracle or warm pages would catch. A later request can come back with that evidence: a planted bug the
fuzz does not catch, or a run budget the cold start is shown to eat.

## Prior requests

- #1616 — "Evaluate coverage-guided UI fuzzing, state oracle, and warm page pool"
