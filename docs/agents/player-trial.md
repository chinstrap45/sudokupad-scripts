# The player trial

An agent uses one script the way a player would, and a second one must reproduce each problem before Chris sees it. How to run it, with both agents'
briefs, is the `user-trial` skill: read `~/.agents/skills/user-trial/SKILL.md`, then this page for what it needs to know here.

**When** (Chris, 2026-12-24): before every promotion, on each script whose behavior changed since the last one (`docs/agents/promotion.md`). Each
confirmed bug is also a bug to plant when that script's tests are judged (#2014).

- **The door**: a scratch script built on the `live/` helpers and the recording (`live/README.md`), headless, one browser at a time, under
  `job-run --name player-<script> --timeout 600 --memory 3G -- node <script>`. Never the live sites: the Logic Masters scripts and Penpa+ Redirect run on
  the made-up pages their live tests serve.
- **Read first**: the script's page in `docs/` and `site/`, `docs/shared.md` and the script's `GLOSSARY.md` entries; the source and `live/<script name>/` stay closed until step 5.
- **Tasks to include**: two with every other script on, one in Firefox, one on a puzzle with its own id (the recorded puzzle has none, which hid a bug), a
  puzzle pack stepped through, Replay's Load File, a Restart after a reload, and a reload after undo all and redo all.
- **What the player sees is the window**: for a script that draws, one Firefox task photographs the real window after something is removed or undone
  (headed, under `xvfb-run`). A Playwright screenshot redraws the page first, so it hides a line Firefox left painted (#2347).
- **Leave a page by real navigation**, never `flushSave`: #1945 was missed because the live tests reload before the next move, and a player does not.
- **The control** is the same steps without the script; the second agent also runs `origin/main`'s copy, to say whether players already have the bug.
- **Unsupported**, so no problem: phones, tablets and SudokuPad's own dark mode.
