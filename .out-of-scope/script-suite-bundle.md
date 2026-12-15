# A bundle of every script in one install

This repo ships one install per script. There is no "ChinStrap Suite" file that carries every script, with a switch for each,
beside the standalone ones.

## Why this is out of scope

Chris ruled on 2026-12-15 (triage of #1684), after both passes on the Gemini Neon review that proposed it:

- **The reasons given did not hold.** The two "cross-script startup race" bugs it cited are not races: #1641 is a nightly
  Tampermonkey test failure and #1249 an input bug in Pen Tool Extras. A search of the tracker found no race between scripts.
- **No user has asked.** Every install issue on the tracker is about Tampermonkey's install page stalling (#1200, #1204), none
  about the number of scripts to install.
- **Two forms of every script cost real work.** Each script would be built, tested in real Tampermonkey (`npm run
  test:tampermonkey`) and promoted twice. A user who installs the bundle and a standalone script runs that script twice, under the
  same saved keys.

The cost accepted: someone who wants every script clicks Install once per script.

What would reopen it: users asking for one install. Once the scripts are built from ES modules (#1681, ADR 0013), a bundle is
cheap to generate, so the cost above is the only thing it waits on.

## Prior requests

- #1684 — "Evaluate shipping an optional generated ChinStrap Suite bundle"
