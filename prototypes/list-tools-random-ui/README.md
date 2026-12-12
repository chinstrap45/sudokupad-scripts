# PROTOTYPE, throwaway: List Tools' Random controls

Never merged. Three rounds that settled #1632's follow-up redesign (Chris, 2026-12-12):

- `index.html`: four layouts on a mock page (`?variant=A|B|C|D`). Chosen: B, the split button (one click repeats the last list), with D's "Random from this search" beside a search's permanent link.
- `add-lists.html`: four ways to add a list (`?variant=`). Chosen: B, "+ Add this search" in the menu, with D's "Manage lists..." dialog for rename, reorder, remove and add by pasted link.
- `buttons.html`: four button styles on the mock (all rejected: they did not match the site).
- `lm/proto.js`: three styles in Logic Masters' own CSS (`?style=1|2|3`). Chosen: 2, site buttons in the corner with the list in a white `.box` above. It ran on a local copy of a Logic Masters search page with the site's `base.css` and `rp.css`; that copy is the site's own markup, so it is not committed here. To rerun, save a search page next to `proto.js`, strip its scripts, point its CSS links at local copies and add `<script src="proto.js"></script>`.
