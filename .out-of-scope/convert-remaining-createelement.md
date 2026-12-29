# Converting the remaining createElement calls

The 86 calls to `createElement` and `createElementNS` left in `src/` and `lib/` are not converted to the shared `element()` of
`lib/element.js` as a project of its own. New code may use the helper, and a file changed for another reason may switch over.

## Why this is out of scope

- A player sees no difference, and every converted script has to be tested again.
- The calls are spread thin: no file has more than eight, so each conversion saves a few lines.
- Some sit in the drawing code for very large boards (`mark-tiles.js`, `halo.js`), where a call may change only if a timing shows no
  loss.

Chris ruled this on 2026-12-29. The cost accepted: two ways to build an element stay in the code.

## Prior requests

- #2203 — "Convert the remaining createElement calls to the shared element()"
