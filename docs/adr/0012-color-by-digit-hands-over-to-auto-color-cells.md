# Color by Digit hands over to Auto Color Cells at its old install address

Status: accepted, 2026-12-10 (Chris, spec #1618; #1620). Applies the handover of
`docs/adr/0003-scripts-stay-at-the-root-the-old-install-address-is-a-frozen-handover.md` again, which
`docs/adr/0011-the-old-install-address-is-removed.md` had retired for Text Anywhere.

Color by Digit lost its digit coloring (#1619) and was renamed Auto Color Cells, at `auto-color-cells.user.js`. Every installed copy
checks `color-by-digit.user.js` on `main` for updates, so that file stays as the **handover**: Color by Digit 0.28.0 raised to 0.28.1,
with `@updateURL` and `@downloadURL` naming `auto-color-cells.user.js`, its `@homepageURL` and its dialog's help link naming
`auto-color-cells.html`, the old `@name` `SudokuPad Color by Digit` and the same
`@namespace`. A copy installed from the old address updates to the handover, and its next check fetches the new file into the same
dashboard row under the new `@name`. `npm run test:tampermonkey`'s old-copy case follows both steps.

Nobody edits it: `test/auto-color-cells-handover.test.js` fails when its bytes change, and `script-registry.js` (`HANDOVERS`) keeps it
off every list of published scripts, so `sync-lib.js`, the site, the fuzz and the version check pass it by. A finding raised inside it
is acted on in `auto-color-cells.user.js` or `lib/`.

The old details page, `site/color-by-digit.html`, is a redirect to `auto-color-cells.html`, as Text Anywhere's old page is to
`text-anywhere.html`, so an old copy's `@homepageURL` and help link, and any outside link, still land.

The dev site gets no handover: `HANDOVERS` keeps `color-by-digit.user.js` off its list, as Text Anywhere's old address was, so a
"Color by Digit (dev)" copy installed from the dev site finds no file at its update address and keeps running its old code, under
the same script id and keys as an "Auto Color Cells (dev)" copy beside it. Whoever has one removes it from Tampermonkey by hand and
installs Auto Color Cells from the dev site.

`SCRIPT_ID` stays `color-by-digit`, and every `ColorByDigit_` key and DOM id built from the id stays, so saved profiles carry over
with no copy.

What it costs: one frozen 4,000-line file at the root. Installed copies reach the handover only on a promotion to `main`
(`docs/agents/promotion.md`). Tampermonkey's own scheduled check, rather than the dashboard's button the test clicks, is not known to
accept the changed `@updateURL` by itself (`docs/research/tooling/tampermonkey-in-playwright.md` § Driving an update check): the spec
owed one check in Chris's own Tampermonkey after the promotion, which Chris waived (2026-12-11): the dashboard-button path
passed in real Tampermonkey, and his own copy is a dev copy, which gets no handover. Removing the handover is a later decision, as ADR 0011 was.
