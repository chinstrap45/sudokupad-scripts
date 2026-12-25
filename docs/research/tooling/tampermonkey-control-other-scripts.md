# Can one userscript switch off or remove another in Tampermonkey? (2026-12-24)

Asked for the Megapack (`docs/adr/0016-an-optional-combined-script-beside-the-separate-ones.md`): it holds scripts a user may also have installed
one by one. Tampermonkey 5.5.1, the copy the Tampermonkey test fetched, was read (minified); its documentation and tracker were read; nothing was run.

## Verdict

No. A script can find another only by what it leaves on the page, and only the user (or a tool the user connects) switches a script off. What works is
an agreement between our own scripts: the separate copy looks for the Megapack and does not start.

## What was read

- **The API list** (<https://www.tampermonkey.net/documentation.php?locale=en>) has no call that lists, switches off, updates or removes a script. The
  `GM_` and `GM.` names in 5.5.1's code add none, apart from an undocumented `GM.backgroundControl`, which was not followed up.
- **`window.external.Tampermonkey.isInstalled(name, namespace)`** says whether a script is installed and enabled. It only reads, and Tampermonkey puts it
  only on a fixed list of sites (tampermonkey.net, greasyfork.org, sleazyfork.org, openuserjs.org, userstyles.org, userscript.zone, scriptcat.org).
  SudokuPad and github.io are not on it, and its author answered "Unfortunately this is not possible" for `*.github.io`
  (<https://github.com/Tampermonkey/tampermonkey/issues/322>). So our homepage cannot say "installed" either.
- **Message Passing**, documented for 5.6 and later (<https://www.tampermonkey.net/documentation.php?locale=en&q=message_passing>), lets scripts send each
  other messages. It switches nothing off, and a `@grant none` script, as seven of ours are, does not get it. The page itself already does that job.
- **Tampermonkey's MCP server** (<https://github.com/Tampermonkey/tampermonkey-mcp>) lists, edits and, from 5.6, deletes scripts. It needs a second
  extension and a program on the user's machine, so it is no route for users.

## Size of a Megapack (measured, a throwaway esbuild bundle at `164acfd7`)

| | One bundle of the eight SudokuPad scripts | The eight separate files |
| --- | --- | --- |
| Size | 669 KB (342 KB minified) | 1,090 KB |
| gzip | 183 KB (128 KB minified) | 307 KB |
| Compile in Node, median of 25 | 12 ms | 19 ms |

The shared code in `lib/` is 104 KB of it, once instead of eight times. Page load in a browser was not measured.

## Proved in a real Tampermonkey (2026-12-25, #2005)

Run with `node --test live/tampermonkey/megapack.tampermonkey.mjs` (Chromium, Tampermonkey as `npm run test:tampermonkey`
fetches it), the built `puzzle-megapack.user.js` served from 127.0.0.1:

1. **Every part starts and works under one header** with Puzzle History's four `GM_` permissions and `@run-at document-start`:
   the eight SudokuPad parts each did their representative action of `live/scripts.mjs` on the recorded puzzle page with no page
   error or skip line, the two Logic Masters parts put their controls on a stand-in for the portal, and the redirect part opened
   a Penpa+ link on the fork. The Megapack installed, then updated over an earlier copy (the offer was not "Install"), and the
   dashboard listed it once at the checkout's `@version`.
2. **A settings entry is a reliable sign of an older separate copy.** Each SudokuPad script, installed alone from main (from the
   checkout where main has none yet), added its entry to SudokuPad's settings, named as its dialog names it, with no check of
   the Megapack's.

Not covered: Puzzle History's Logic Masters part cannot be seen from a page (its only effect is a value in Tampermonkey's
storage), so on the stand-in it is shown to raise no error only.
